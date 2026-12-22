import { LocalSandbox } from '@future-agi/omega-core';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { fix } from '../src/agents/fixer.ts';
import { wilson } from '../src/agents/scout.ts';
import { estimateMs } from '../src/agents/trials.ts';
import { recheckPending, verify } from '../src/agents/verifier.ts';
import { Night } from '../src/night.ts';
import { pages } from '../src/report/pages.ts';
import { GitHub, GitHubUnavailable } from '../src/tools/github.ts';
import * as pytest from '../src/tools/pytest.ts';
import * as sonar from '../src/tools/sonar.ts';
import { nightId, query, mirror } from './helpers.ts';
import { brief, checkout, file, testId } from './repair-helpers.ts';

const prepare = 'test_order.py::test_polluter';
const sibling = 'test_order.py::test_environment[a.b::c]';
const always = 'other.py::test_server';
const pass = (id: string) => ({ testId: id, outcome: 'passed' as const, durationMs: 1 });
const fail = (id: string) => ({ ...pass(id), outcome: 'failed' as const, errorSignature: 'AssertionError',
  traceback: `Assertion failure in ${id}\ntoken=private\nsynthetic-only` });
const results = [pass(prepare), pass(testId), pass(sibling), fail(always)];
const pull = { number: 17, url: 'https://github.com/goodchanges/trinity/pull/17' };
const issue = { key: 'rule-1', rule: 'python:test', message: 'fix this token=private', component: file, issueStatus: 'OPEN' as const };
const done = (session: string) => ({ stdout: JSON.stringify({ session_id: session, provider: 'google',
  configured_model: 'gemini-3.5-flash-lite', exit_code: 0, exit_classification: 'success', outcome: { status: 'completed' } }),
  stderr: '', timedOut: false, cancelled: false, exitCode: 0 });

beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', 'synthetic-only');
  vi.stubEnv('SONARQUBE_TOKEN', 'synthetic-only');
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.useRealTimers(); });

async function setup(options: { single?: boolean; real?: boolean; rejectedDiff?: boolean } = {}) {
  const { root, git, commitSha } = checkout();
  const night = new Night(root, nightId);
  onTestFinished(() => night.stop());
  const { ledger, config } = night;
  config.verifyRepeats = 2;
  config.verifyFreshRuns = 2;
  config.verifyShuffledSuites = 2;
  if (options.real) config.targetTestPaths = ['unit/test_order.py'];
  const controller = new AbortController();
  const target = pytest.targetFor(root, config, controller.signal, vi.fn());
  const scout = { ledger, config, target, commitSha };
  const seeds: number[] = [];
  const survey = (iteration: number) => ledger.beginIteration({ phase: 'survey', testSelector: target.selector,
    commitSha, iteration }, 'scout')!;
  if (options.real) {
    for (let i = 1; !seeds.length && i < 20; i++) {
      const work = survey(i);
      const replay = await pytest.runPytest(target, { seed: work.seed });
      if ('infra' in replay) throw new Error(replay.infra);
      ledger.completeIteration(work.id, replay.results, { agent: 'scout' });
      if (replay.results.some(row => row.testId === testId && row.outcome === 'failed')) seeds.push(work.seed);
    }
    expect(seeds).toHaveLength(1);
  } else {
    for (const i of [1, 2]) {
      const work = survey(i);
      seeds.push(work.seed);
      ledger.completeIteration(work.id, [pass(prepare), fail(testId), i === 1 ? fail(sibling) : pass(sibling), fail(always)], { agent: 'scout' });
    }
  }
  const finding = { testId, kind: 'order-dependent' as const, commitSha, failures: seeds.length, runs: 4,
    signatures: ['AssertionError'], failingSeeds: seeds, polluter: prepare, ...wilson(seeds.length, 4) };
  ledger.scout.record(finding);
  if (!options.single) ledger.scout.record({ ...finding, testId: sibling, failures: 1, ...wilson(1, 4), failingSeeds: [seeds[0]!],
    polluter: '', reason: 'fails when run alone: needs state that an earlier test sets up' });
  ledger.repairs.group(target);
  ledger.repairs.decide('detective', testId, { status: 'briefed', brief });
  const tirion = vi.spyOn(LocalSandbox.prototype, 'run').mockImplementation(async cmd => {
    const path = join(cmd.cwd!, file);
    const n = tirion.mock.calls.length;
    const text = readFileSync(path, 'utf8').replace('state.append(1)', 'state.clear()');
    const patch = options.rejectedDiff && n === 1 ? text.replace('assert not state', 'pass') : text;
    writeFileSync(path, patch + `\n# round ${n}\n`);
    return done(`session-${n}`);
  });
  await fix(scout, nightId);
  const cwd = tirion.mock.calls[0]![0].cwd!;
  const publish = vi.spyOn(GitHub.prototype, 'publish').mockResolvedValue(pull);
  const conclude = vi.spyOn(GitHub.prototype, 'conclude').mockResolvedValue();
  const gate = vi.spyOn(sonar, 'pollGate').mockResolvedValue({ status: 'OK', passed: true });
  const issues = vi.spyOn(sonar, 'newIssues').mockResolvedValue([issue]);
  const run = vi.spyOn(pytest, 'runPytest');
  if (!options.real) run.mockImplementation(async (_, mode) => {
    if ('pair' in mode) return { results: mode.pair.map(pass) };
    if ('count' in mode) {
      const prefix = mode.testId.endsWith(']') ? `${mode.testId.slice(0, -1)}-` : `${mode.testId}[`;
      return { results: mode.count === 1 ? [pass(mode.testId)] : [pass(`${prefix}1-2]`), pass(`${prefix}2-2]`)] };
    }
    return { results };
  });
  const rows = () => query(root, `SELECT status, gate_status, pr_url, notes FROM flaky_tests ORDER BY rowid`) as
    { status: string; gate_status: string; pr_url: string; notes: string }[];
  return { scout, night, root, cwd, git, target, controller, rows, publish, conclude, tirion, run, gate, issues, seeds, finding,
    verify: () => verify(scout, nightId) };
}

test('replays every failing seed once in the patch, checks pair, isolated members and fresh suites, then one PR', async () => {
  const ctx = await setup();
  const { run, seeds, cwd, rows, publish, conclude, gate, root } = ctx;
  await ctx.verify();
  await ctx.verify();
  expect(rows(), mirror(root, 'run.log')).toMatchObject(Array(2).fill({ status: 'ready-for-human', gate_status: 'OK', pr_url: pull.url }));
  const modes = run.mock.calls.map(([, mode]) => mode);
  expect(modes.slice(0, 7)).toEqual([{ seed: seeds[0] }, { seed: seeds[1] }, { pair: [prepare, testId] },
    { testId, count: 2 }, { testId: sibling, count: 2 }, { testId: sibling, count: 1 }, { testId: sibling, count: 1 }]);
  expect(new Set(modes.filter(mode => 'seed' in mode).map(mode => mode.seed)).size).toBe(4);
  expect(run.mock.calls.every(([target]) => target.repo === cwd && target.cwd === join(cwd, 'tests'))).toBe(true);
  expect(publish).toHaveBeenCalledOnce();
  expect(conclude).toHaveBeenCalledWith(pull, expect.stringContaining('gate: `OK`'), true);
  const body = publish.mock.calls[0]![0];
  for (const expected of [testId, sibling, ...seeds.map(String), '2/4', '0/7', '0/8', 'passing all 7 runs would be about 1 in 3.', 'session-1',
    'diff policy: passed', 'replay: passed', 'isolate: passed', 'shuffled: passed', brief.hypothesis, always]) expect(body).toContain(expected);
  expect(body).toContain(`\`${prepare}\` → \`${testId}\``);
  const log = mirror(root, 'run.log');
  expect(log).toMatch(/estimated verification \d+ ms from survey/);
  for (const name of ['diff policy', 'replay', 'isolate', 'shuffled']) {
    expect(log).toMatch(new RegExp(`${name} passed \\(\\d+\\) in \\d+ ms`));
  }
  expect(log.indexOf('estimated verification')).toBeLessThan(log.indexOf('diff policy passed'));
  const evidence = JSON.parse(rows()[0]!.notes).verification;
  expect(evidence.odds).toBe((1 - wilson(2, 4).lower95) ** 7);
  const report = pages(ctx.scout.ledger.report.snapshot(nightId), 'Morning. Coffee. Birds.');
  for (const page of [report.markdown, report.html]) {
    expect(page).toContain('0/7 (0%)');
    expect(page).toContain('0/8 (0%)');
  }
  expect(gate.mock.calls[0]!.slice(0, 3)).toEqual(['test_fork', 17, evidence.sha]);
  expect(query(root, `SELECT seed FROM iterations WHERE phase='replay' ORDER BY iteration LIMIT 2`)).toEqual(seeds.map(seed => ({ seed })));
});

function baseRepeats(ctx: Awaited<ReturnType<typeof setup>>, pattern: boolean[], solos = 5, sha = ctx.scout.commitSha) {
  const { ledger, config } = ctx.scout;
  config.isolationRepeats = pattern.length;
  const key = { testSelector: testId, commitSha: sha };
  for (let iteration = 1; iteration <= solos; iteration++) {
    const job = ledger.beginIteration({ ...key, phase: 'solo', iteration }, 'scout')!;
    ledger.completeIteration(job.id, [pass(testId)], { agent: 'scout' });
  }
  const job = ledger.beginIteration({ ...key, phase: 'isolation', iteration: 1 }, 'scout')!;
  const rows = pattern.map((ok, i) => (ok ? pass : fail)(`${testId}[${i + 1}-${pattern.length}]`));
  ledger.completeIteration(job.id, rows, { agent: 'scout' });
}

test('only the qualifying group member gets 60 fresh processes, with actual counts in the ledger, PR and reports', async () => {
  const ctx = await setup();
  baseRepeats(ctx, [true, false, false]);
  const { ledger } = ctx.scout;
  vi.spyOn(ledger.verification, 'timings').mockReturnValue({ suite: 100, solo: 10, test: 1 });
  // Two replays + two shuffles, one pair, 60 replacement solos, two additional solos and a strict double.
  expect(estimateMs(ctx.scout, ledger.repairs.members(testId))).toBe(4 * 100 + 63 * 10 + 11);
  await ctx.verify();
  const modes = ctx.run.mock.calls.flatMap(([, mode]) => 'count' in mode ? [mode] : []);
  expect(modes.filter(mode => mode.testId === testId)).toEqual(Array(60).fill({ testId, count: 1 }));
  expect(modes.filter(mode => mode.testId === sibling).map(mode => mode.count)).toEqual([2, 1, 1]);
  const verified = JSON.parse(ctx.rows()[0]!.notes).verification;
  expect(verified).toMatchObject({ freshInstead: 60, passes: 65, failures: 0, odds: (1 - ctx.finding.lower95) ** 65 });
  expect(JSON.parse(ctx.rows()[1]!.notes).verification).not.toHaveProperty('freshInstead');
  const { markdown, html } = pages(ledger.report.snapshot(nightId), 'Morning.');
  for (const body of [ctx.publish.mock.calls[0]![0], ctx.conclude.mock.calls[0]![1], markdown, html]) {
    expect(body).toContain('Could not run twice in one process on the unpatched base; checked in 60 fresh processes instead.');
    expect(body).toContain('0/65');
    expect(body).toContain('0/8');
  }
});

test.each(['intermittent', 'rerunnable', 'missing solo', 'other commit', 'one observation'])('%s base evidence never excuses patch repeat failures', async mode => {
  const ctx = await setup({ single: true });
  const pattern = mode === 'one observation' ? [true] : [true, mode === 'rerunnable', ['rerunnable', 'intermittent'].includes(mode)];
  baseRepeats(ctx, pattern, mode === 'missing solo' ? 4 : 5, mode === 'other commit' ? 'other' : ctx.scout.commitSha);
  ctx.scout.config.verifyRepeats = 200;
  ctx.scout.config.maxVerifyRepairRounds = 0;
  const original = ctx.run.getMockImplementation()!;
  ctx.run.mockImplementation((target, job) => 'count' in job ? Promise.resolve({ results: Array.from({ length: job.count },
    (_, i) => (i ? fail : pass)(`${testId}[${i + 1}-${job.count}]`)) }) : original(target, job));
  await ctx.verify();
  expect(ctx.run.mock.calls.at(-1)![1]).toEqual({ testId, count: 200 });
  expect(ctx.rows()[0]).toMatchObject({ status: 'rejected', notes: expect.stringContaining('isolation failed') });
  expect(JSON.parse(ctx.rows()[0]!.notes).verification).toMatchObject({ passes: 4, failures: 199 });
  expect(ctx.publish).not.toHaveBeenCalled();
});

test('replacement solos stop on a failure and count only completed trials', async () => {
  const ctx = await setup({ single: true });
  baseRepeats(ctx, [true, false, false]);
  ctx.scout.config.maxVerifyRepairRounds = 0;
  const original = ctx.run.getMockImplementation()!;
  ctx.run.mockImplementation((target, job) => ctx.run.mock.calls.length === 5
    ? Promise.resolve({ results: [fail(testId)] }) : original(target, job));
  await ctx.verify();
  expect(ctx.rows()[0]!.status).toBe('rejected');
  expect(ctx.run).toHaveBeenCalledTimes(5);
  expect(JSON.parse(ctx.rows()[0]!.notes).verification).toMatchObject({ passes: 4, failures: 1, freshInstead: 2,
    odds: (1 - ctx.finding.lower95) ** 5 });
  expect(ctx.publish).not.toHaveBeenCalled();
});

test('four survey observations and 230 clean checks use one conservative Wilson sentence in all three views', async () => {
  const ctx = await setup({ single: true });
  ctx.scout.config.verifyRepeats = 225; // two replays, the pair and two shuffled suites
  const original = ctx.run.getMockImplementation()!;
  ctx.run.mockImplementation((target, mode) => 'count' in mode
    ? Promise.resolve({ results: Array.from({ length: mode.count }, (_, i) => pass(`${mode.testId}[${i + 1}-${mode.count}]`)) })
    : original(target, mode));
  await ctx.verify();
  const sentence = 'If the test were still broken at its lowest plausible old failure rate (15%), the chance of passing all 230 runs would be about 1 in 10^16.';
  const { markdown, html } = pages(ctx.scout.ledger.report.snapshot(nightId), 'Morning. Coffee. Birds.');
  for (const page of [ctx.publish.mock.calls[0]![0], ctx.conclude.mock.calls[0]![1], markdown, html]) {
    expect(page).toContain(sentence);
    expect(page).toContain('0/230');
    expect(page).not.toMatch(/\de-\d+|10\^16%/);
  }
});

test('real pytest replays the recorded order, the direct pair, repeats and shuffled suites on a clean patch', async () => {
  const ctx = await setup({ single: true, real: true });
  await ctx.verify();
  expect(ctx.rows(), mirror(ctx.root, 'run.log')).toMatchObject([{ status: 'ready-for-human' }]);
  expect(ctx.run).toHaveBeenCalledTimes(5);
  expect(ctx.git('rev-parse', 'HEAD')).toBe(ctx.scout.commitSha);
  expect(ctx.git('status', '--porcelain')).toBe('');
}, 45_000);

test.each([
  ['wrong order', { results: results.toReversed() }, 'selection or order changed'],
  ['sibling skipped', { results: [pass(prepare), pass(testId), { ...pass(sibling), outcome: 'skipped' as const }, fail(always)] }, `skipped: ${sibling}`],
  ['missing report', { infra: 'missing pytest report' }, 'missing pytest report'],
  ['new collection failure', { infra: 'collection error' }, 'collection error'],
] as const)('stops on the first replay: %s', async (_, result, reason) => {
  const ctx = await setup();
  ctx.scout.config.maxVerifyRepairRounds = 0;
  ctx.run.mockResolvedValueOnce('results' in result ? { results: [...result.results] } : result);
  await ctx.verify();
  expect(ctx.rows()).toMatchObject(Array(2).fill({ status: 'rejected', notes: expect.stringContaining(reason) }));
  expect(ctx.run).toHaveBeenCalledOnce();
  expect(ctx.publish).not.toHaveBeenCalled();
  expect(ctx.gate).not.toHaveBeenCalled();
});

test.each([
  [3, [pass(prepare), fail(testId)], `failed: ${testId}`],
  [3, [{ ...pass(prepare), outcome: 'skipped' as const }, pass(testId)], 'polluter skipped'],
  [4, [pass(testId)], 'incomplete isolation'],
  [4, [pass('unrelated'), pass('other')], 'wrong isolated test'],
  [6, [fail(sibling)], `isolation failed: ${sibling}`],
  [8, results.filter(row => row.testId !== sibling), `not run: ${sibling}`],
] as const)('rejects at invocation %i: %s', async (at, failures, reason) => {
  const ctx = await setup();
  ctx.scout.config.maxVerifyRepairRounds = 0;
  const original = ctx.run.getMockImplementation()!;
  ctx.run.mockImplementation((target, mode) => ctx.run.mock.calls.length === at
    ? Promise.resolve({ results: [...failures] }) : original(target, mode));
  await ctx.verify();
  expect(ctx.run).toHaveBeenCalledTimes(at);
  expect(ctx.rows()).toMatchObject(Array(2).fill({ status: 'rejected', notes: expect.stringContaining(reason) }));
  expect(ctx.publish).not.toHaveBeenCalled();
});

test.each([1, 9])('a new failure at invocation %i that passes on base and fails again on the patch stays rejected', async at => {
  const ctx = await setup();
  ctx.scout.config.maxVerifyRepairRounds = 0;
  const original = ctx.run.getMockImplementation()!;
  ctx.run.mockImplementation((target, mode) => [at, at + 2].includes(ctx.run.mock.calls.length)
    ? Promise.resolve({ results: [fail(prepare), ...results.slice(1)] }) : original(target, mode));
  await ctx.verify();
  expect(ctx.rows(), mirror(ctx.root, 'run.log')).toMatchObject(Array(2).fill({ status: 'rejected', notes: expect.stringContaining(`new failure: ${prepare}`) }));
  expect(ctx.run).toHaveBeenCalledTimes(at + 2);
  expect(ctx.run.mock.calls.slice(-3).map(([, mode]) => mode)).toEqual(Array(3).fill(ctx.run.mock.calls[at - 1]![1]));
  expect(ctx.publish).not.toHaveBeenCalled();
  expect(ctx.gate).not.toHaveBeenCalled();
});

test.each([true, false])('only the exact collector failure in the baseline is tolerated (matches=%s)', async matches => {
  const ctx = await setup();
  ctx.scout.config.maxVerifyRepairRounds = 0;
  const { ledger, commitSha, target } = ctx.scout;
  const known = 'collection:server.py: ImportError';
  const work = ledger.beginIteration({ phase: 'survey', commitSha, testSelector: target.selector, iteration: 3 }, 'scout')!;
  ledger.completeIteration(work.id, [fail(known), ...results], { agent: 'scout' });
  const collector = matches ? known : 'collection:server.py: ValueError';
  ctx.run.mockResolvedValueOnce({ results: [fail(collector), ...results] });
  await ctx.verify();
  if (matches) expect(ctx.publish.mock.calls[0]![0]).toContain(known);
  else expect(ctx.rows()[0]).toMatchObject({ status: 'rejected', notes: expect.stringContaining(`new failure: ${collector}`) });
});

test('diff policy is rerun before pytest and rejects changes made after Fixer settled', async () => {
  const ctx = await setup();
  ctx.scout.config.maxVerifyRepairRounds = 0;
  const path = join(ctx.cwd, file);
  writeFileSync(path, readFileSync(path, 'utf8').replace('assert not state', 'pass'));
  await ctx.verify();
  expect(ctx.run).not.toHaveBeenCalled();
  expect(ctx.publish).not.toHaveBeenCalled();
  expect(ctx.rows()[0]!.notes).toContain('assertions-reduced');
});

test('records publication failure without exposing the exception', async () => {
  const ctx = await setup();
  ctx.publish.mockRejectedValueOnce(new Error('secret-network-diagnostic'));
  await ctx.verify();
  expect(ctx.rows()[0]).toMatchObject({ status: 'needs-human', notes: expect.stringContaining('publication') });
  expect(ctx.gate).not.toHaveBeenCalled();
  expect(mirror(ctx.root, 'run.log')).not.toContain('secret-network-diagnostic');
  await recheckPending(ctx.scout, nightId, { final: false, until: Infinity });
  await recheckPending(ctx.scout, nightId, { final: true, until: 0 });
  expect(ctx.publish).toHaveBeenCalledOnce();
});

async function pendingGitHub(step: 'publish' | 'conclude') {
  const ctx = await setup();
  vi.useFakeTimers({ toFake: ['Date'] });
  const start = Date.now();
  ctx[step].mockRejectedValueOnce(new GitHubUnavailable());
  await ctx.verify();
  expect(ctx.rows()).toMatchObject(Array(2).fill({ status: 'github-pending',
    pr_url: step === 'publish' ? null : pull.url, gate_status: step === 'publish' ? null : 'OK' }));
  const proof = JSON.parse(ctx.rows()[0]!.notes).verification;
  expect(proof).toMatchObject({ passes: 7, failures: 0, sha: expect.stringMatching(/^[a-f0-9]{40}$/) });
  const check = (final = false) => recheckPending(ctx.scout, nightId, { final, until: final ? 0 : start + 3600_000 });
  return { ...ctx, proof, check, start };
}

test.each(['publish', 'conclude'] as const)('%s: retry survives restart and patrol uses the same proof at most once per ten minutes', async step => {
  const ctx = await pendingGitHub(step);
  await reopen(ctx);
  await ctx.verify();
  vi.setSystemTime(ctx.start + 599_999);
  await ctx.check();
  expect(ctx[step]).toHaveBeenCalledOnce();
  ctx[step].mockRejectedValueOnce(new GitHubUnavailable());
  vi.setSystemTime(ctx.start + 600_000);
  await ctx.check();
  expect(ctx[step]).toHaveBeenCalledTimes(2);
  expect(ctx.rows()[0]!.status).toBe('github-pending');
  vi.setSystemTime(ctx.start + 1_199_999);
  await ctx.check();
  expect(ctx[step]).toHaveBeenCalledTimes(2);
  vi.setSystemTime(ctx.start + 1_200_000);
  await ctx.check();
  await ctx.check(true);
  expect(ctx[step]).toHaveBeenCalledTimes(3);
  expect(ctx.rows()).toMatchObject(Array(2).fill({ status: 'ready-for-human', gate_status: 'OK', pr_url: pull.url }));
  expect(JSON.parse(ctx.rows()[0]!.notes).verification).toEqual(ctx.proof);
  expect(ctx.gate).toHaveBeenCalledOnce();
  expect(ctx.gate.mock.calls[0]![2]).toBe(ctx.proof.sha);
  if (step === 'conclude') expect(ctx.publish).toHaveBeenCalledOnce();
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(ctx.run).toHaveBeenCalledTimes(9);
  expect(ctx.issues).not.toHaveBeenCalled();
});

test.each(['publish', 'conclude'] as const)('%s: final check bypasses patrol throttle once and can recover', async step => {
  const ctx = await pendingGitHub(step);
  await ctx.check(true);
  await ctx.check(true);
  expect(ctx[step]).toHaveBeenCalledTimes(2);
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
  expect(ctx.gate).toHaveBeenCalledOnce();
  if (step === 'publish') expect(ctx.gate.mock.calls[0]![5]).toBe(120_000);
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(ctx.run).toHaveBeenCalledTimes(9);
});

test.each(['publish', 'conclude'] as const)('%s: final outage reports the local branch and counts the group once, never ready', async step => {
  const ctx = await pendingGitHub(step);
  const { branch } = ctx.scout.ledger.repairs.patched(true)[0]!;
  if (step === 'publish') ctx.scout.ledger.effects.start(`pr-create:${branch}:main`, 'pr-create');
  ctx[step].mockRejectedValueOnce(new GitHubUnavailable(step === 'publish'));
  await ctx.check(true);
  await ctx.check(true);
  expect(ctx[step]).toHaveBeenCalledTimes(2);
  const reason = step === 'publish' ? 'no PR was opened' : 'PR update unconfirmed';
  expect(ctx.rows()).toMatchObject(Array(2).fill({ status: 'needs-human',
    notes: expect.stringContaining(`verified locally; GitHub was unreachable, ${reason}; local branch ${branch}`) }));
  const views = pages(ctx.scout.ledger.report.snapshot(nightId), 'Morning.');
  const detail = step === 'publish' ? 'no PR confirmed on GitHub' : 'GitHub PR update unconfirmed';
  for (const page of [views.markdown, views.html]) {
    expect(page).toContain(`0 fixes ready for review, 1 verified locally but ${detail}`);
    expect(page).toContain(`2 without a gate-confirmed fix. Repair groups: 1 verified locally but ${detail}.`);
    expect(page).toContain(branch);
    expect(page).not.toMatch(/Review PR:|No fixes tonight|never analysed/);
  }
  expect(ctx.tirion).toHaveBeenCalledOnce();
});

test('a crash inside a patrol retry keeps the claim until the next slot or the final pass', async () => {
  const ctx = await pendingGitHub('publish');
  const interrupted = async () => {
    ctx.controller.abort();
    throw new Error('stopped');
  };
  vi.setSystemTime(ctx.start + 600_000);
  ctx.publish.mockImplementationOnce(interrupted);
  await expect(ctx.check()).rejects.toThrow(/abort/i);
  await reopen(ctx);
  await ctx.check();
  expect(ctx.publish).toHaveBeenCalledTimes(2);
  await ctx.check(true);
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
  expect(ctx.publish).toHaveBeenCalledTimes(3);
});

test('a restart cannot extend the final GitHub deadline or claim an ambiguous create never arrived', async () => {
  const ctx = await pendingGitHub('publish');
  const { branch } = ctx.scout.ledger.repairs.patched(true)[0]!;
  ctx.publish.mockImplementationOnce(async () => {
    ctx.scout.ledger.effects.start(`pr-create:${branch}:main`, 'pr-create');
    ctx.controller.abort();
    throw new Error('stopped');
  });
  await expect(ctx.check(true)).rejects.toThrow(/abort/i);
  await reopen(ctx);
  vi.setSystemTime(ctx.start + 120_001);
  await ctx.check(true);
  expect(ctx.rows()[0]).toMatchObject({ status: 'needs-human', notes: expect.stringContaining('PR creation unconfirmed') });
  expect(ctx.publish).toHaveBeenCalledTimes(2);
  expect(ctx.gate).not.toHaveBeenCalled();
});

test('a transport failure after a late OK retries only the conclusion; identity refusal on retry stays final', async () => {
  const ctx = await pendingGate();
  vi.setSystemTime(Date.now() + 600_000);
  ctx.conclude.mockRejectedValueOnce(new GitHubUnavailable()).mockRejectedValueOnce(new Error('unsafe'));
  await ctx.check();
  expect(ctx.rows()[0]).toMatchObject({ status: 'github-pending', gate_status: 'OK' });
  vi.setSystemTime(Date.now() + 600_000);
  await ctx.check();
  await ctx.check(true);
  expect(ctx.rows()[0]).toMatchObject({ status: 'needs-human', notes: expect.stringContaining('late PR head check or update failed') });
  expect(ctx.conclude).toHaveBeenCalledTimes(2);
  expect(ctx.gate).toHaveBeenCalledTimes(2);
  expect(ctx.publish).toHaveBeenCalledOnce();
});

async function pendingGate(status = 'TIMEOUT') {
  const ctx = await setup();
  vi.useFakeTimers({ toFake: ['Date'] });
  ctx.gate.mockResolvedValueOnce({ status, passed: false });
  await ctx.verify();
  expect(ctx.rows()).toMatchObject(Array(2).fill({ status: 'gate-pending', gate_status: status, pr_url: pull.url }));
  expect(ctx.conclude).not.toHaveBeenCalled();
  expect(ctx.issues).not.toHaveBeenCalled();
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(mirror(ctx.root, 'run.log')).not.toMatch(/gate repair round|gate \w+ failed/);
  const until = Date.now() + 3600_000;
  return { ...ctx, check: (final = false, cutoff = until) => recheckPending(ctx.scout, nightId, { final, until: cutoff }) };
}

test('late OK survives restart, respects the PR throttle and never repeats a passed stage, push or repair', async () => {
  const ctx = await pendingGate();
  const start = Date.now();
  const sha = ctx.gate.mock.calls[0]![2];
  await ctx.verify();
  await ctx.check();
  expect(ctx.gate).toHaveBeenCalledOnce();
  vi.setSystemTime(start + 600_000);
  ctx.gate.mockResolvedValueOnce({ status: 'UNAVAILABLE', passed: false });
  await ctx.check();
  expect(ctx.gate.mock.calls[1]).toEqual(['test_fork', pull.number, sha, ctx.target.signal, undefined, 60_000, true]);
  await reopen(ctx);
  vi.setSystemTime(start + 1_199_999);
  await ctx.check();
  expect(ctx.gate).toHaveBeenCalledTimes(2);
  vi.setSystemTime(start + 1_200_000);
  await ctx.check();
  await ctx.check(true);
  expect(ctx.gate.mock.calls.map(args => args[2])).toEqual([sha, sha, sha]);
  expect(ctx.conclude).toHaveBeenCalledExactlyOnceWith(pull, expect.stringContaining('gate: `OK`'), true);
  expect(ctx.rows()).toMatchObject(Array(2).fill({ status: 'ready-for-human', gate_status: 'OK', pr_url: pull.url }));
  expect(ctx.scout.ledger.report.snapshot(nightId).findings.every(row => row.status === 'ready-for-human')).toBe(true);
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(ctx.publish).toHaveBeenCalledOnce();
  expect(ctx.run).toHaveBeenCalledTimes(9);
});

test('late ERROR with time left spends exactly the first gate round and verifies the new commit', async () => {
  const ctx = await pendingGate('HTTP_503');
  vi.setSystemTime(Date.now() + 600_000);
  ctx.gate.mockResolvedValueOnce({ status: 'ERROR', passed: false });
  await ctx.check();
  expect(ctx.conclude.mock.calls.map(args => args[2])).toEqual([false, true]);
  expect(ctx.issues).toHaveBeenCalledOnce();
  expect(ctx.tirion).toHaveBeenCalledTimes(2);
  expect(ctx.run).toHaveBeenCalledTimes(18);
  expect(ctx.rows()[0]).toMatchObject({ status: 'ready-for-human', gate_status: 'OK' });
  expect(JSON.parse(ctx.rows()[0]!.notes).cursor.gate).toBe(1);
  const [first, late, repaired] = ctx.gate.mock.calls.map(args => args[2]);
  expect(late).toBe(first);
  expect(ctx.git('rev-parse', `${repaired}^`)).toBe(first);
});

test.each(['ERROR', 'TIMEOUT', 'HTTP_502'])('final %s without time left explains the manual decision on the PR and in the ledger', async status => {
  const ctx = await pendingGate('UNAVAILABLE');
  ctx.gate.mockResolvedValueOnce({ status, passed: false });
  await ctx.check(true, 0);
  await ctx.check(true, 0);
  expect(ctx.gate).toHaveBeenCalledTimes(2);
  expect(ctx.gate.mock.calls[1]!.slice(5)).toEqual([120_000, false]);
  const reason = status === 'ERROR' ? 'gate ERROR: no time for repair before shiftEnd' : 'verified locally; SonarQube never analysed this commit';
  expect(ctx.rows()).toMatchObject(Array(2).fill({ status: 'needs-human', gate_status: status, notes: expect.stringContaining(reason) }));
  expect(ctx.conclude).toHaveBeenCalledExactlyOnceWith(pull, expect.stringContaining(status === 'ERROR' ? 'gate: `ERROR`' : reason), false);
  expect(ctx.issues).not.toHaveBeenCalled();
  expect(ctx.tirion).toHaveBeenCalledOnce();
});

test('a changed PR head during late approval fails closed without trying a repair', async () => {
  const ctx = await pendingGate();
  ctx.conclude.mockRejectedValueOnce(new Error('GitHub operation failed or unsafe'));
  await ctx.check(true);
  expect(ctx.rows()[0]).toMatchObject({ status: 'needs-human', notes: expect.stringContaining('late PR head check or update failed') });
  expect(ctx.issues).not.toHaveBeenCalled();
  expect(ctx.publish).toHaveBeenCalledOnce();
});

test('a restart during the last check keeps its original two-minute deadline, not a fresh poll', async () => {
  const ctx = await pendingGate('INVALID_RESPONSE');
  ctx.gate.mockImplementationOnce(async () => { ctx.controller.abort(); throw new Error('interrupted'); });
  await expect(ctx.check(true)).rejects.toThrow(/abort/i);
  await reopen(ctx);
  vi.setSystemTime(Date.now() + 85_000);
  await ctx.check(true);
  expect(ctx.gate.mock.calls.map(args => args[5])).toEqual([600_000, 120_000, 35_000]);
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
  expect(ctx.publish).toHaveBeenCalledOnce();
});

test('a crash after the late result reuses the decision but still reconciles the PR head and label', async () => {
  const ctx = await pendingGate();
  ctx.conclude.mockImplementationOnce(async () => { ctx.controller.abort(); ctx.controller.signal.throwIfAborted(); });
  await expect(ctx.check(true)).rejects.toThrow(/abort/i);
  await reopen(ctx);
  await ctx.check(true);
  expect(ctx.gate).toHaveBeenCalledTimes(2);
  expect(ctx.conclude).toHaveBeenCalledTimes(2);
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
});

test('repairs redacted new issues on the same branch and repeats every check on the new SHA', async () => {
  const ctx = await setup();
  ctx.gate.mockResolvedValueOnce({ passed: false, status: 'ERROR' });
  ctx.scout.config.autoMerge = true;
  await ctx.verify();
  expect(ctx.rows(), mirror(ctx.root, 'run.log')).toMatchObject(Array(2).fill({ status: 'merged', gate_status: 'OK' }));
  expect(ctx.issues).toHaveBeenCalledWith('test_fork', pull.number, ctx.controller.signal);
  expect(ctx.tirion).toHaveBeenCalledTimes(2);
  const cmd = ctx.tirion.mock.calls[1]![0];
  expect(cmd.cwd).toBe(ctx.cwd);
  expect(cmd.stdin).toContain('python:test');
  expect(cmd.stdin).not.toContain('private');
  expect(ctx.run).toHaveBeenCalledTimes(18);
  expect(ctx.publish).toHaveBeenCalledTimes(2);
  expect(ctx.publish.mock.calls[1]![0]).toContain('session-2');
  expect(ctx.conclude.mock.calls.map(args => args[2])).toEqual([false, true]);
  const [first, last] = ctx.gate.mock.calls.map(args => args[2]);
  expect(ctx.git('rev-parse', `${last}^`)).toBe(first);
  expect(ctx.git('rev-parse', `${first}^`)).toBe(ctx.scout.commitSha);
}, 15_000);

test('caps gate repairs even when every repair has a new issue', async () => {
  const ctx = await setup();
  ctx.gate.mockResolvedValue({ passed: false, status: 'WARN' });
  await ctx.verify();
  expect(ctx.issues).toHaveBeenCalledTimes(2);
  expect(ctx.tirion).toHaveBeenCalledTimes(3);
  expect(ctx.gate).toHaveBeenCalledTimes(3);
  expect(ctx.conclude.mock.calls.every(args => !args[2])).toBe(true);
  expect(ctx.rows()[0]).toMatchObject({ status: 'needs-human', pr_url: pull.url, gate_status: 'WARN',
    notes: expect.stringContaining('round limit') });
}, 20_000);

test.each(['matching', 'wrong-sha', 'wrong-pr', 'unsafe-mode'])('handles a %s CE receipt without guessing a task', async mode => {
  const ctx = await setup();
  ctx.scout.config.maxGateRounds = 0;
  ctx.publish.mockImplementationOnce(async body => {
    const sha = /Commit: `([a-f0-9]+)`/.exec(body)![1]!;
    const receipt = { project: 'test_fork', pr: mode === 'wrong-pr' ? 2 : pull.number,
      sha: mode === 'wrong-sha' ? 'b'.repeat(40) : sha, ceTaskId: 'task-17' };
    const path = join(ctx.root, 'state', `sonar-${sha}.json`);
    writeFileSync(path, JSON.stringify(receipt), { mode: 0o600 });
    if (mode === 'unsafe-mode') chmodSync(path, 0o666);
    return pull;
  });
  await ctx.verify();
  if (mode === 'matching') {
    expect(ctx.gate.mock.calls[0]![4]).toBe('task-17');
    expect(ctx.rows()[0]!.status).toBe('ready-for-human');
  } else {
    expect(ctx.gate).not.toHaveBeenCalled();
    expect(ctx.conclude).toHaveBeenCalledWith(pull, expect.stringContaining('UNVERIFIED'), false);
    expect(ctx.rows()[0]).toMatchObject({ status: 'needs-human', pr_url: pull.url });
  }
});

test.each([true, false])('a late sibling reuses the branch, checking previous full-suite results before credit (passes=%s)', async passes => {
  const ctx = await setup({ single: true });
  ctx.scout.config.maxVerifyRepairRounds = 0;
  const { ledger } = ctx.scout;
  if (!passes) ctx.run.mockResolvedValueOnce({ results: [pass(prepare), pass(testId), fail(sibling), fail(always)] });
  await ctx.verify();
  const sha = JSON.parse(ctx.rows()[0]!.notes).verification.sha;
  const branch = ctx.git('branch', '--list', 'nightjar/*', '--format=%(refname:short)');
  const key = `publish:${branch}:${sha}`;
  ledger.effects.start(key, 'publish');
  ledger.effects.finish(key, pull);
  ledger.scout.record({ ...ctx.finding, testId: sibling, failures: 1, failingSeeds: [ctx.seeds[0]!],
    polluter: '', reason: 'fails when run alone' });
  ledger.repairs.group(ctx.target);
  await fix(ctx.scout, nightId);
  await ctx.verify();
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(ctx.rows(), mirror(ctx.root, 'run.log')).toMatchObject(Array(2).fill({ status: passes ? 'ready-for-human' : 'rejected', pr_url: pull.url }));
  expect(ctx.conclude).toHaveBeenLastCalledWith(pull, expect.stringContaining(sibling), passes);
  expect(ctx.run).toHaveBeenCalledTimes(passes ? 9 : 6);
  expect(ctx.publish).toHaveBeenCalledTimes(passes ? 2 : 1);
}, 15_000);

test.each([true, false])('late cross-file members extend only a resolvable surveyed scope (selected=%s)', async selected => {
  const ctx = await setup({ single: true });
  await ctx.verify();
  const { ledger } = ctx.scout;
  const other = selected ? 'test_classification.py::test_prepare' : 'test_unknown.py::test_other';
  ledger.scout.record({ ...ctx.finding, testId: other });
  ledger.repairs.group(ctx.target);
  if (selected) {
    const files = [file, 'tests/unit/test_classification.py'];
    const saved = ledger.repairs.patched()[0]!.brief;
    expect(JSON.parse(saved)).toMatchObject({ testIds: [testId, other], memberTestFiles: files, filesToTouch: files });
  } else {
    expect(ledger.repairs.patched()).toEqual([]);
    expect(ctx.rows().map(row => row.status)).toEqual(['ready-for-human', 'needs-human']);
  }
  expect(ctx.tirion).toHaveBeenCalledOnce();
});

test('no new issues means no speculative Fixer work, even with autoMerge enabled', async () => {
  const ctx = await setup();
  ctx.scout.config.autoMerge = true;
  ctx.gate.mockResolvedValueOnce({ status: 'NONE', passed: false });
  ctx.issues.mockResolvedValueOnce([]);
  await ctx.verify();
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(ctx.rows()[0]).toMatchObject({ status: 'needs-human', gate_status: 'NONE', notes: expect.stringContaining('no new issues') });
});

test('a rejected gate repair never updates the remote and keeps the original PR for review', async () => {
  const ctx = await setup();
  ctx.gate.mockResolvedValueOnce({ status: 'ERROR', passed: false });
  ctx.scout.config.maxVerifyRepairRounds = 0;
  ctx.tirion.mockResolvedValueOnce(done('no-changes'));
  await ctx.verify();
  expect(ctx.publish).toHaveBeenCalledOnce();
  expect(ctx.rows()[0]).toMatchObject({ status: 'rejected', gate_status: 'ERROR', pr_url: pull.url,
    notes: expect.stringContaining('gate edit rejected') });
});

const rejected = [pass(prepare), fail(testId), fail(sibling), fail(always)];
const summary = '== failed in 2s ==';

function feedback(ctx: Awaited<ReturnType<typeof setup>>) {
  const command = ctx.tirion.mock.calls[1]![0];
  expect(command.cwd).toBe(ctx.cwd);
  expect(command.stdin).toContain(brief.hypothesis);
  expect(command.stdin).not.toMatch(/diagnostic-21|private|synthetic-only/);
  return JSON.parse(String(command.stdin).split('\n').at(-1)!);
}

test.each([
  [1, 'replay', rejected, [testId, sibling]],
  [6, 'isolate', [fail(sibling)], [sibling]],
  [8, 'shuffled', [fail(prepare), ...results.slice(1)], [prepare]],
] as const)('repairs invocation %i (%s) with only its redacted failure traces and rechecks everything on a new commit', async (at, stage, failures, ids) => {
  const ctx = await setup();
  const original = ctx.run.getMockImplementation()!;
  ctx.run.mockImplementation((target, mode) => ctx.run.mock.calls.length === at || (stage === 'shuffled' && ctx.run.mock.calls.length === at + 2)
    ? Promise.resolve({ results: [...failures], summary }) : original(target, mode));
  const repair = ctx.tirion.getMockImplementation()!;
  ctx.tirion.mockImplementationOnce(async cmd => {
    const grants = query(ctx.root, `SELECT status, json_extract(result_json, '$.maxModelRequests') AS requests
      FROM side_effects WHERE kind='model' AND status='reserved'`);
    expect(grants).toEqual([{ status: 'reserved', requests: 40 }]);
    return repair(cmd);
  });
  await ctx.verify();
  await ctx.verify();
  const log = mirror(ctx.root, 'run.log');
  expect(ctx.rows(), log).toMatchObject(Array(2).fill({ status: 'ready-for-human' }));
  expect(ctx.tirion).toHaveBeenCalledTimes(2);
  expect(ctx.publish).toHaveBeenCalledOnce();
  expect(ctx.publish.mock.calls[0]![0]).toContain('session-2');
  expect(log.match(/verify repair round 1/g)).toHaveLength(1);
  expect(log.match(/diff policy passed/g)).toHaveLength(2);
  const detail = feedback(ctx);
  const mode = ctx.run.mock.calls[at - 1]![1];
  expect(detail).toMatchObject({ stage, failingTestIds: ids, seed: 'seed' in mode ? mode.seed : expect.any(Number) });
  expect(detail.output).toBe([...ids.map(id => `${id} — failed\nAssertion failure in ${id}\n[REDACTED]\n[REDACTED]`), summary].join('\n'));
  for (const body of [ctx.publish.mock.calls[0]![0], ctx.conclude.mock.calls[0]![1]]) {
    const history = body.split('### Verification failures (including earlier attempts)')[1]!;
    for (const id of ids) expect(history).toContain(`Assertion failure in ${id}`);
    expect(history).not.toContain(always);
    expect(history).not.toContain('base-check');
    expect(body).toContain(`- \`${always}\``);
  }
  const checked = at + (stage === 'shuffled' ? 2 : 0);
  expect(ctx.run).toHaveBeenCalledTimes(checked + 9);
  expect(ctx.run.mock.calls[checked]![1]).toEqual({ seed: ctx.seeds[0] });
  expect(log + JSON.stringify(query(ctx.root, 'SELECT * FROM verification_diagnostics'))).not.toMatch(/diagnostic-21|private|synthetic-only/);
}, 15_000);

test('self-pollution: 199/200 failures give the same useful evidence to repair, PR and both reports', async () => {
  const ctx = await setup({ single: true });
  ctx.scout.config.verifyRepeats = 200;
  const original = ctx.run.getMockImplementation()!;
  const message = '== 199 failed, 1 passed, 31 warnings in 8.2s ==';
  ctx.run.mockImplementation(async (target, mode) => {
    if (!('count' in mode)) return original(target, mode);
    const first = ctx.tirion.mock.calls.length === 1;
    const repeated = Array.from({ length: 200 }, (_, i) => {
      const id = `${mode.testId}[${i + 1}-200]`;
      return !first || !i ? pass(id) : { ...fail(id), traceback: 'assert previous is None\nE shared state\ntoken=private' };
    });
    return { results: repeated, summary: first ? message : '200 passed in 2s' };
  });
  await ctx.verify();
  expect(ctx.tirion).toHaveBeenCalledTimes(2);
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
  const { output, failingTestIds } = feedback(ctx);
  expect(failingTestIds).toEqual([testId]);
  const pattern = 'repeat 1 passed, repeats 2-200 failed (199/200); the test leaks state into its own reruns; reset that state in setup or teardown';
  expect(output).toBe([...[2, 3, 4].map(i => `${testId}[${i}-200] — failed\nassert previous is None\nE shared state\n[REDACTED]`), pattern, message].join('\n'));
  const { ledger } = ctx.scout;
  const { markdown, html, failures } = pages(ledger.report.snapshot(nightId), 'Good morning. Coffee. Birds.');
  for (const view of [markdown, html]) {
    expect(view).toContain('verification-failures.md');
    expect(view).not.toMatch(/assert previous is None|private|synthetic-only|\[5-200\]/);
  }
  for (const page of [ctx.publish.mock.calls[0]![0], ctx.conclude.mock.calls[0]![1], failures]) {
    expect(page.replaceAll('\n    ', '\n')).toContain(output);
    expect(page).not.toMatch(/private|synthetic-only|\[5-200\]/);
  }
  expect(ledger.report.pullHistory('nightjar/different-group')).toEqual({ baseline: [], failures: [] });
  expect(query(ctx.root, `SELECT count(*) AS n FROM verification_diagnostics JOIN iterations USING(iteration_id) WHERE phase='isolate'`)).toEqual([{ n: 1 }]);
  expect(query(ctx.root, `SELECT count(traceback) AS n FROM test_results JOIN iterations USING(iteration_id) WHERE phase='isolate'`)).toEqual([{ n: 0 }]);
}, 20_000);

test.each(['pre-existing', 'inconclusive'])('a %s bystander gets evidence but no Tirion edit or rejection', async decision => {
  const ctx = await setup();
  const unexpected = [fail(prepare), ...results.slice(1)];
  ctx.run.mockResolvedValueOnce({ results: unexpected }).mockResolvedValueOnce({ results: decision === 'pre-existing' ? unexpected : results });
  await ctx.verify();
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
  expect(ctx.publish).toHaveBeenCalledOnce();
  const body = ctx.publish.mock.calls[0]![0];
  for (const page of [body, ctx.conclude.mock.calls[0]![1]]) {
    expect(page).toContain('### Other failures observed on the base (not caused by this patch)');
    expect(page).toContain(`- \`${always}\``);
    expect(page).toMatch(/### Verification failures \(including earlier attempts\)\n\nNone$/);
    expect(page).not.toMatch(/Assertion failure in|base-check|synthetic-only|private/);
  }
  const snapshot = ctx.scout.ledger.report.snapshot(nightId);
  const { html, markdown, failures } = pages(snapshot, 'Good morning. Coffee. Birds.');
  for (const view of [html, markdown]) {
    expect(view).toContain('verification-failures.md');
    expect(view).not.toMatch(/Assertion failure in|private|synthetic-only/);
  }
  expect(failures).toContain(`Assertion failure in ${prepare}`);
  expect(failures).not.toMatch(/private|synthetic-only/);
  if (decision === 'pre-existing') {
    expect(snapshot.findings).toContainEqual(expect.objectContaining({ testId: prepare, status: 'awaiting patrol', runs: 3, failures: 1 }));
    expect(body).toContain(`- \`${prepare}\``);
    expect(body).not.toContain('pre-existing on base:');
    expect(failures).toContain('base-check');
    for (const view of [html, markdown]) expect(view).toContain('pre-existing');
  } else {
    expect(failures).toContain('inconclusive');
    expect(body).toContain(`inconclusive with seed ${ctx.seeds[0]}`);
    expect(snapshot.findings.map(row => row.testId)).not.toContain(prepare);
    expect(body).toContain('0/9');
    expect(body).toContain('0/10');
  }
}, 15_000);

test('infrastructure failure is reported and blocks publication without speculative repair', async () => {
  const ctx = await setup();
  ctx.run.mockResolvedValueOnce({ infra: 'missing report', reports: [{ testId, outcome: 'error', traceback: 'setup error token=private' }] });
  await ctx.verify();
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(ctx.rows()[0]!.status).toBe('rejected');
  expect(ctx.publish).not.toHaveBeenCalled();
  const snapshot = ctx.scout.ledger.report.snapshot(nightId);
  expect(snapshot.diagnostics).toHaveLength(1);
  expect(snapshot.diagnostics[0]).toContain(`${testId} — error\nsetup error [REDACTED]\nmissing report`);
});

test('the repair must restore every forbidden file and keep the original allowed paths', async () => {
  const ctx = await setup();
  const other = 'tests/unit/test_classification.py';
  const path = join(ctx.cwd, other);
  const base = readFileSync(path, 'utf8');
  writeFileSync(path, base + '\n# outside the brief\n');
  ctx.tirion.mockImplementationOnce(async cmd => {
    expect(cmd.stdin).toContain('restore these files to the base version and make the fix only in the allowed files');
    expect(cmd.stdin).not.toContain('unless needed');
    writeFileSync(path, base);
    return done('restored');
  });
  await ctx.verify();
  expect(feedback(ctx)).toMatchObject({ reasons: ['outside-allowed-paths'], offendingPaths: [other], allowedPaths: [file] });
  const reason = `outside-allowed-paths: ["${other}"]; allowed paths: ["${file}"]`;
  expect(feedback(ctx).reason).toContain(reason);
  expect(mirror(ctx.root, 'run.log')).toContain(reason);
  expect(JSON.parse(ctx.rows()[0]!.notes).brief.filesToTouch).toEqual([file]);
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
});

test('an initial Fixer diff rejection gets its machine-readable reasons before any pytest launch', async () => {
  const ctx = await setup({ rejectedDiff: true });
  expect(ctx.rows()[0]!.status).toBe('diff-rejected');
  ctx.tirion.mockImplementationOnce(async cmd => {
    expect(ctx.run).not.toHaveBeenCalled();
    const path = join(cmd.cwd!, file);
    writeFileSync(path, ctx.git('show', `HEAD:${file}`).replace('state.append(1)', 'state.clear()') + '\n');
    return done('restored');
  });
  await ctx.verify();
  expect(feedback(ctx)).toMatchObject({ stage: 'diff policy', reasons: ['assertions-reduced'], failingTestIds: [testId, sibling],
    locations: [{ reason: 'assertions-reduced', path: file, line: 15 }] });
  expect(mirror(ctx.root, 'run.log')).toContain(`assertions-reduced at ${file}:15`);
  expect(ctx.rows()[0]!.status, mirror(ctx.root, 'run.log')).toBe('ready-for-human');
  expect(ctx.run).toHaveBeenCalledTimes(9);
  expect(ctx.publish).toHaveBeenCalledOnce();
  expect(ctx.git('rev-parse', `${ctx.gate.mock.calls[0]![2]}^`)).toBe(ctx.scout.commitSha);
}, 15_000);

test.each([0, 1, 2])('an unchanged failing scenario stays rejected after exactly %i funded repairs', async limit => {
  const ctx = await setup();
  ctx.scout.config.maxVerifyRepairRounds = limit;
  ctx.run.mockResolvedValue({ results: rejected, summary });
  await ctx.verify();
  await ctx.verify();
  expect(ctx.tirion).toHaveBeenCalledTimes(limit + 1);
  expect(ctx.run).toHaveBeenCalledTimes(limit + 1);
  expect(ctx.publish).not.toHaveBeenCalled();
  expect(ctx.rows()[0]).toMatchObject({ status: 'rejected', notes: expect.stringContaining(`replay: failed: ${testId}`) });
}, 15_000);

test('an unfunded verify repair never invokes Tirion or publishes a failing group', async () => {
  const ctx = await setup();
  ctx.scout.config.budgets.pools['gemini-3.5-flash-lite'] = 79;
  ctx.run.mockResolvedValueOnce({ results: rejected, summary });
  await ctx.verify();
  expect(ctx.tirion).toHaveBeenCalledOnce();
  expect(ctx.publish).not.toHaveBeenCalled();
  expect(ctx.rows()[0]).toMatchObject({ status: 'rejected', notes: expect.stringContaining('budget-reached') });
});

test('gate feedback and verify feedback have independent limits, turn receipts and parent commits', async () => {
  const ctx = await setup();
  ctx.scout.config.maxGateRounds = 1;
  ctx.gate.mockResolvedValueOnce({ status: 'ERROR', passed: false });
  const original = ctx.run.getMockImplementation()!;
  ctx.run.mockImplementation((target, mode) => ctx.run.mock.calls.length === 10
    ? Promise.resolve({ results: rejected, summary }) : original(target, mode));
  await ctx.verify();
  expect(ctx.rows()[0]!.status, mirror(ctx.root, 'run.log')).toBe('ready-for-human');
  expect(ctx.tirion).toHaveBeenCalledTimes(3);
  expect(ctx.tirion.mock.calls[1]![0].stdin).toContain('python:test');
  expect(ctx.tirion.mock.calls[2]![0].stdin).toContain('Assertion failure in ' + testId);
  expect(ctx.publish).toHaveBeenCalledTimes(2);
  const shas = ctx.gate.mock.calls.map(args => args[2]);
  expect(ctx.git('rev-parse', `${shas[1]}^^`)).toBe(shas[0]);
  expect(JSON.parse(ctx.rows()[0]!.notes).cursor).toMatchObject({ gate: 1, verify: 1 });
}, 20_000);

async function reopen(ctx: Awaited<ReturnType<typeof setup>>) {
  await ctx.night.stop();
  const night = new Night(ctx.root, nightId);
  onTestFinished(() => night.stop());
  ctx.scout.ledger = night.ledger;
  ctx.target.signal = new AbortController().signal;
}

test.each(['failed job', 'Tirion receipt', 'cursor'])('restart after the %s neither loses feedback nor repeats a completed verify turn', async cut => {
  const ctx = await setup();
  ctx.run.mockResolvedValueOnce({ results: rejected, summary });
  const store = ctx.scout.ledger.verification;
  if (cut === 'failed job') {
    const timing = store.timing.bind(store);
    vi.spyOn(store, 'timing').mockImplementation((branch, stage, start) => {
      timing(branch, stage, start);
      if (stage.name === 'replay') ctx.controller.abort();
    });
  } else {
    const advance = store.advance.bind(store);
    vi.spyOn(store, 'advance').mockImplementationOnce((...args) => {
      if (cut === 'cursor') advance(...args);
      ctx.controller.abort();
      ctx.controller.signal.throwIfAborted();
    });
  }
  await expect(ctx.verify()).rejects.toThrow(/abort/i);
  await reopen(ctx);
  await ctx.verify();
  expect(ctx.rows()[0]!.status, mirror(ctx.root, 'run.log')).toBe('ready-for-human');
  expect(ctx.run).toHaveBeenCalledTimes(10);
  expect(ctx.tirion).toHaveBeenCalledTimes(2);
  expect(feedback(ctx)).toMatchObject({ stage: 'replay', seed: ctx.seeds[0], output: expect.stringContaining('Assertion failure in ' + testId) });
  expect(ctx.publish).toHaveBeenCalledOnce();
  expect(mirror(ctx.root, 'run.log').match(/verify repair round 1/g)).toHaveLength(1);
  expect(query(ctx.root, `SELECT status FROM side_effects WHERE kind='tirion'`)).toEqual([{ status: 'done' }, { status: 'done' }]);
}, 20_000);

test('an interruption between trials reuses every committed result and retries only the in-flight seed', async () => {
  const ctx = await setup();
  ctx.run.mockResolvedValueOnce({ results }).mockImplementationOnce(async () => {
    ctx.controller.abort();
    throw new Error('interrupted');
  });
  await expect(ctx.verify()).rejects.toThrow(/abort/i);
  await reopen(ctx);
  await ctx.verify();
  expect(ctx.run).toHaveBeenCalledTimes(10);
  expect(ctx.run.mock.calls[1]![1]).toEqual(ctx.run.mock.calls[2]![1]);
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
  expect(ctx.tirion).toHaveBeenCalledOnce();
});

test('resuming a gate poll after rework never revisits an older PR head or restarts its deadline', async () => {
  const ctx = await setup();
  ctx.gate.mockResolvedValueOnce({ status: 'ERROR', passed: false }).mockImplementationOnce(async () => {
    ctx.controller.abort();
    throw new Error('interrupted');
  });
  await expect(ctx.verify()).rejects.toThrow(/abort/i);
  await reopen(ctx);
  await ctx.verify();
  expect(ctx.gate.mock.calls[2]![2]).toBe(ctx.gate.mock.calls[1]![2]);
  expect(ctx.gate.mock.calls[2]![5]).toBeLessThan(ctx.gate.mock.calls[1]![5]!);
  expect(ctx.tirion).toHaveBeenCalledTimes(2);
  expect(ctx.run).toHaveBeenCalledTimes(18);
  expect(ctx.conclude.mock.calls.map(args => args[2])).toEqual([false, true]);
  expect(ctx.rows()[0]!.status).toBe('ready-for-human');
}, 15_000);
