import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { sha256 } from '../src/log/hash.ts';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { classify } from '../src/agents/scout.ts';
import { initialEvidence, trials } from '../src/agents/trials.ts';
import { Night } from '../src/night.ts';
import * as pytest from '../src/tools/pytest.ts';
import { mirror, nightId, query } from './helpers.ts';
import { project, testId } from './repair-helpers.ts';

const patch = 'b'.repeat(40);
const tree = { cwd: '/patch', branch: 'nightjar/fix-login' };
const other = 'test_ent844.py::test_expired';
const third = 'test_server.py::test_other';
const pass = (testId: string) => ({ testId, outcome: 'passed' as const, durationMs: 12 });
const fail = (id: string) => ({ ...pass(id), outcome: 'failed' as const, errorSignature: 'AssertionError', traceback: `failed assertion ${id}` });
const clean = [pass(testId), pass(other), pass(third)];
const flaky = [pass(testId), fail(other), pass(third)];
const control = [fail(testId), pass(other), pass(third)];

afterEach(() => vi.restoreAllMocks());

function setup() {
  const { root, repo, git, commitSha, night, target, finding } = project();
  const { config, ledger } = night;
  config.verifyShuffledSuites = 2;
  config.verifyRepeats = 1;
  const controller = new AbortController();
  target.signal = controller.signal;
  const scout = { config, ledger, target, commitSha };
  const survey = ledger.beginIteration({ phase: 'survey', commitSha, iteration: 1, testSelector: target.selector }, 'scout')!;
  ledger.completeIteration(survey.id, control, { agent: 'scout' });
  const members = [{ ...finding, polluter: '', failingSeeds: [survey.seed] }];
  const run = vi.spyOn(pytest, 'runPytest').mockImplementation(async (_, mode) => ({
    results: 'count' in mode ? [pass(mode.testId)] : clean,
  }));
  const check = async () => {
    const proof = initialEvidence(members);
    await trials(scout, tree, patch, members, proof);
    return proof;
  };
  const restart = async () => {
    await night.stop();
    const next = new Night(root, nightId);
    onTestFinished(() => next.stop());
    target.signal = new AbortController().signal;
    scout.ledger = next.ledger;
  };
  const verifyBase = (context: pytest.Target) => {
    expect(context.repo).not.toBe(repo);
    expect(context.repo).toMatch(/^.+\/worktrees\/base-[a-f0-9]+$/);
    expect(context.cwd).toBe(join(context.repo, config.targetWorkdir));
    expect(context.files).toEqual(target.files);
    expect(context.args).toEqual(target.args);
    const listing = git('worktree', 'list', '--porcelain');
    expect(listing).toContain(`worktree ${context.repo}\nHEAD ${commitSha}\ndetached`);
    expect(execFileSync('/usr/bin/git', ['status', '--porcelain'], { cwd: context.repo, encoding: 'utf8', timeout: 5000 })).toBe('');
  };
  return { scout, check, root, repo, git, run, restart, controller, verifyBase, seed: survey.seed };
}

test('a short survey misses a victim: the base reproduces it, extends only this baseline and supplies patrol evidence', async () => {
  const { scout, root, run, check, git, verifyBase, seed } = setup();
  let detached = '';
  run.mockResolvedValueOnce({ results: flaky }).mockImplementationOnce(async (target, mode) => {
    verifyBase(target);
    detached = target.repo;
    expect(mode).toEqual({ seed });
    return { results: [fail(testId), fail(other), pass(third)] };
  }).mockResolvedValueOnce({ results: [pass(testId)] }).mockResolvedValueOnce({ results: flaky });
  const proof = await check();
  expect(proof.reason).toBeUndefined();
  expect(proof.baseline).toEqual([other]);
  expect(proof.comparisons).toEqual([{ testId: other, seed, decision: 'pre-existing' }]);
  expect(proof.counts[0]!.passes).toBe(4);
  expect(existsSync(detached)).toBe(false);
  expect(git('worktree', 'list', '--porcelain')).not.toContain('detached');
  expect(git('status', '--porcelain')).toBe('');
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(5);
  expect(mirror(root, 'run.log').split(`pre-existing on base: ${other} with seed ${seed}`)).toHaveLength(2);
  const { ledger, commitSha, target } = scout;
  expect(ledger.repairs.traces(other, commitSha, target.selector)).toEqual([`failed assertion ${other}`]);
  expect([...ledger.scout.samples(commitSha, target.selector)].map(row => row.testId)).toEqual([testId, other, third, other]);
  run.mockResolvedValue({ results: [fail(other)] });
  await classify(scout);
  expect(query(root, `SELECT test_id, runs, failures, failing_seeds FROM flaky_tests WHERE status='classified' ORDER BY rowid`))
    .toContainEqual({ test_id: other, runs: 2, failures: 1, failing_seeds: JSON.stringify([seed]) });
});

test('a single inconclusive shuffled failure adds a distinct fresh suite and counts the confirmation, never base', async () => {
  const { root, run, check } = setup();
  run.mockResolvedValueOnce({ results: clean }).mockResolvedValueOnce({ results: [pass(testId)] })
    .mockResolvedValueOnce({ results: flaky }).mockResolvedValueOnce({ results: control }).mockResolvedValueOnce({ results: clean });
  const proof = await check();
  expect(proof.reason).toBeUndefined();
  expect(proof.baseline).toEqual([]);
  expect(proof.counts[0]).toMatchObject({ passes: 6, failures: 0 });
  const { seeds, runs } = proof.stages.at(-1)!;
  expect(runs).toBe(4);
  expect(new Set(seeds).size).toBe(3);
  expect(run.mock.calls.slice(2, 5).map(([, mode]) => mode)).toEqual(Array(3).fill({ seed: seeds[0] }));
  expect(proof.comparisons).toEqual([{ testId: other, seed: seeds[0], decision: 'inconclusive' }]);
  expect(query(root, `SELECT seed FROM iterations WHERE phase IN ('base-check','patch-confirm')`)).toEqual(Array(2).fill({ seed: seeds[0] }));
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(7);
});

test.each(['base', 'confirmation', 'extra suite'])('reopening during the %s retries only that unfinished iteration with its seed', async point => {
  const { check, restart, controller, run, seed, root, git } = setup();
  const interrupted = { base: 2, confirmation: 3, 'extra suite': 7 }[point]!;
  run.mockImplementation(async (target, mode) => {
    if (run.mock.calls.length === interrupted) {
      controller.abort();
      throw new Error('stopped');
    }
    if (run.mock.calls.length === 1) return { results: flaky };
    if ('count' in mode) return { results: [pass(testId)] };
    return { results: target.repo === tree.cwd ? clean : control };
  });
  await expect(check()).rejects.toThrow(/abort/i);
  expect(git('worktree', 'list', '--porcelain')).not.toContain('detached');
  expect(query(root, `SELECT status FROM iterations WHERE status='running'`)).toEqual([{ status: 'running' }]);
  await restart();
  const proof = await check();
  expect(proof.reason).toBeUndefined();
  expect(proof.comparisons).toEqual([{ testId: other, seed, decision: 'inconclusive' }]);
  expect(run.mock.calls[interrupted]![1]).toEqual(run.mock.calls[interrupted - 1]![1]);
  expect(run).toHaveBeenCalledTimes(8);
  expect(query(root, `SELECT phase, seed, status FROM iterations WHERE phase IN ('base-check','patch-confirm') ORDER BY iteration_id`))
    .toEqual(['base-check', 'patch-confirm'].map(phase => ({ phase, seed, status: 'done' })));
  expect(query(root, `SELECT * FROM verification_attribution`)).toHaveLength(1);
  expect(mirror(root, 'run.log').split(`inconclusive: ${other} with seed ${seed}`)).toHaveLength(2);
});

test('one comparison covers mixed failures; repair gets only the confirmed regression and never a baseline trace', async () => {
  const { check, run, root } = setup();
  const both = [pass(testId), fail(other), fail(third)];
  run.mockResolvedValueOnce({ results: both }).mockResolvedValueOnce({ results: flaky }).mockResolvedValueOnce({ results: both });
  const proof = await check();
  expect(proof.reason).toBe(`replay: new failure: ${third}`);
  expect(proof.rejection?.failingTestIds).toEqual([third]);
  expect(proof.rejection?.output).toContain(`failed assertion ${third}`);
  expect(proof.rejection?.output).not.toContain(other);
  expect(proof.baseline).toEqual([other]);
  expect(query(root, 'SELECT decision FROM verification_attribution ORDER BY rowid')).toEqual([{ decision: 'pre-existing' }, { decision: 'regression' }]);
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(3);
});

test.each([
  ['base order', { results: control.toReversed() }, 'base check: selection or order changed'],
  ['base infra', { infra: 'missing report' }, 'base check: missing report'],
  ['base skip', { results: [pass(testId), { ...pass(other), outcome: 'skipped' as const }, pass(third)] }, 'base check: comparison test skipped'],
  ['confirmation order', { results: clean.toReversed() }, 'patch confirmation: selection or order changed'],
  ['confirmation infra', { infra: 'timeout' }, 'patch confirmation: timeout'],
] as const)('an unreliable %s rejects without sending a speculative repair', async (point, result, reason) => {
  const { check, run } = setup();
  run.mockResolvedValueOnce({ results: flaky });
  if (point.startsWith('confirmation')) run.mockResolvedValueOnce({ results: control });
  run.mockResolvedValueOnce('results' in result ? { results: [...result.results] } : result);
  const proof = await check();
  expect(proof.reason).toContain(reason);
  expect(proof.rejection).toBeUndefined();
  expect(proof.comparisons).toEqual([]);
});

test('a member failure does not hide a discovery or a regression on the very same seed', async () => {
  const { check, run, seed } = setup();
  run.mockResolvedValueOnce({ results: [fail(testId), fail(other), fail(third)] })
    .mockResolvedValueOnce({ results: flaky }).mockResolvedValueOnce({ results: [pass(testId), pass(other), fail(third)] });
  const proof = await check();
  expect(proof.reason).toBe(`replay: failed: ${testId}`);
  expect(proof.comparisons).toEqual([{ testId: other, seed, decision: 'pre-existing' }, { testId: third, seed, decision: 'regression' }]);
  expect(proof.rejection?.failingTestIds).toEqual([testId, third]);
  expect(proof.rejection?.output).toContain(`failed assertion ${testId}`);
  expect(proof.rejection?.output).toContain(`failed assertion ${third}`);
  expect(proof.rejection?.output).not.toContain(other);
  expect(proof.counts).toMatchObject([{ passes: 1, failures: 1 }]);
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(3);
});

test('three newly proven bystanders cannot crowd a regression out of the repair traces', async () => {
  const { check, run } = setup();
  const noisy = [pass(testId), fail('a'), fail('b'), fail('c')];
  const broken = [...noisy, fail(third)];
  run.mockResolvedValueOnce({ results: clean }).mockResolvedValueOnce({ results: [pass(testId)] })
    .mockResolvedValueOnce({ results: broken }).mockResolvedValueOnce({ results: [...noisy, pass(third)] })
    .mockResolvedValueOnce({ results: broken });
  const proof = await check();
  expect(proof.reason).toBe(`shuffled: new failure: ${third}`);
  expect(proof.rejection?.failingTestIds).toEqual([third]);
  expect(proof.rejection?.output).toContain(`failed assertion ${third}`);
  expect(proof.rejection?.output).not.toMatch(/failed assertion [abc]/);
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(5);
});

test('recovery respects a faster later seed that already proved a bystander on base', async () => {
  const { check, run, scout, restart } = setup();
  scout.config.surveyConcurrency = 2;
  scout.config.verifyShuffledSuites = 3;
  const slow = Promise.withResolvers<void>();
  run.mockResolvedValueOnce({ results: clean }).mockResolvedValueOnce({ results: [pass(testId)] })
    .mockImplementationOnce(async () => { await slow.promise; return { results: flaky }; })
    .mockResolvedValueOnce({ results: flaky }).mockResolvedValueOnce({ results: flaky })
    .mockImplementationOnce(async () => { slow.resolve(); return { results: clean }; });
  const proof = await check();
  expect(proof.reason).toBeUndefined();
  expect(proof.comparisons).toEqual([{ testId: other, seed: proof.stages.at(-1)!.seeds[1], decision: 'pre-existing' }]);
  await restart();
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(6);
});

test('a bystander first failing on confirmation gets its own attribution, not speculative repair', async () => {
  const { check, run } = setup();
  run.mockResolvedValueOnce({ results: flaky }).mockResolvedValueOnce({ results: [fail(testId), pass(other), fail(third)] })
    .mockResolvedValueOnce({ results: [pass(testId), pass(other), fail(third)] });
  const proof = await check();
  expect(proof.comparisons.map(row => row.decision)).toEqual(['inconclusive', 'pre-existing']);
  expect(proof.stages.at(-1)?.seeds).toHaveLength(3);
  expect(proof.reason).toBeUndefined();
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(7);
});

test.each(['symlink', 'unowned'])('never runs in or removes a %s base checkout', async mode => {
  const { check, root, run, repo, git } = setup();
  const parent = join(root, 'worktrees');
  const cwd = join(parent, `base-${sha256(`${patch}:2`).slice(0, 24)}`);
  if (mode === 'symlink') symlinkSync(repo, parent);
  else mkdirSync(cwd, { recursive: true });
  run.mockResolvedValueOnce({ results: flaky });
  await expect(check()).rejects.toThrow(/Unsafe|Unowned/);
  expect(run).toHaveBeenCalledOnce();
  expect(existsSync(mode === 'symlink' ? parent : cwd)).toBe(true);
  expect(git('status', '--porcelain')).toBe('');
});

test('a group member failing only during the confirmation still rejects and is counted', async () => {
  const { check, run } = setup();
  run.mockResolvedValueOnce({ results: flaky }).mockResolvedValueOnce({ results: control }).mockResolvedValueOnce({ results: control });
  const proof = await check();
  expect(proof.rejection).toMatchObject({ failingTestIds: [testId], reason: `failed: ${testId}` });
  expect(proof.counts).toMatchObject([{ passes: 1, failures: 1 }]);
  expect(run).toHaveBeenCalledTimes(3);
});
