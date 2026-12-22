import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import * as fixer from '../src/agents/fixer.ts';
import * as verifier from '../src/agents/verifier.ts';
import { Night } from '../src/night.ts';
import * as pytest from '../src/tools/pytest.ts';
import { deadline, patrol } from '../src/workflow/patrol.ts';
import { mirror, nightId, query } from './helpers.ts';
import { checkout, testId } from './repair-helpers.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

test.each([
  ['2026-12-21T17:00Z', 'Asia/Kolkata', '07:00', '2026-12-22T01:30Z'],
  ['2026-12-21T01:29Z', 'Asia/Kolkata', '07:00', '2026-12-21T01:30Z'],
  ['2026-12-21T01:30:55Z', 'Asia/Kolkata', '07:00', '2026-12-21T01:30Z'],
  ['2026-03-08T06:00Z', 'America/New_York', '02:30', '2026-03-08T07:00Z'],
  ['2026-11-01T04:00Z', 'America/New_York', '01:30', '2026-11-01T05:30Z'],
])('computes the original local deadline from %s in %s', (created, zone, end, expected) => {
  expect(deadline(created, zone, end)).toBe(Date.parse(expected));
});

const start = Date.parse('2026-12-21T01:29:00Z');
const pass = { testId, outcome: 'passed' as const, durationMs: 1 };
const fail = { ...pass, outcome: 'failed' as const, errorSignature: 'AssertionError' };
function setup() {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(start);
  vi.stubEnv('GEMINI_API_KEY', '');
  const { root, repo, git, commitSha } = checkout();
  const controller = new AbortController();
  const log = vi.fn();
  function open() {
    const night = new Night(root, nightId);
    onTestFinished(() => night.stop());
    const { config, ledger } = night;
    config.shiftEnd = '07:00';
    config.timezone = 'Asia/Kolkata';
    const target = pytest.targetFor(root, config, controller.signal, log);
    ledger.shift.start({ commitSha, planned: 1, fingerprint: 'patrol', selector: target.selector }, 6);
    return { config, commitSha, target, ledger, night, nightId };
  }
  const shift = open();
  const work = shift.ledger.beginIteration({ phase: 'survey', commitSha, testSelector: shift.target.selector, iteration: 1 }, 'scout')!;
  shift.ledger.completeIteration(work.id, [pass], { agent: 'scout' });
  const run = vi.spyOn(pytest, 'runPytest');
  return { root, repo, git, shift, open, run, log, controller, seed: work.seed };
}

test('new seeds on base discover a mixed test, run the handoffs, then stop launching work at the cutoff', async () => {
  const { shift, root, repo, run, seed } = setup();
  const fix = vi.spyOn(fixer, 'fix');
  const verify = vi.spyOn(verifier, 'verify');
  const gates = vi.spyOn(verifier, 'recheckPending');
  const seeds: number[] = [];
  run.mockImplementation(async (target, mode) => {
    expect(target.repo).toBe(repo);
    if ('seed' in mode) {
      seeds.push(mode.seed);
      vi.setSystemTime(start + seeds.length * 30_000);
      return { results: [seeds.length === 1 ? fail : pass] };
    }
    return { results: [fail] };
  });
  await patrol(shift);
  expect(seeds).toHaveLength(2);
  expect(new Set([seed, ...seeds]).size).toBe(3);
  expect(fix).toHaveBeenCalledTimes(2);
  expect(verify).toHaveBeenCalledTimes(2);
  expect(gates.mock.calls.map(call => call[2])).toEqual(Array(2).fill({ until: start + 60_000, final: false }));
  expect(gates.mock.invocationCallOrder[1]).toBeGreaterThan(verify.mock.invocationCallOrder[0]!);
  expect(run).toHaveBeenCalledTimes(7); // two suites and five fresh solos, no reclassification
  expect(query(root, `SELECT test_id, runs, failing_seeds, status FROM flaky_tests`)).toEqual([
    { test_id: testId, runs: 2, failing_seeds: JSON.stringify([seeds[0]]), status: 'needs-human' },
  ]);
  expect(mirror(root, 'run.log')).toContain('detective-not-configured');
  await shift.night.stop();
}, 15_000);

test.each(['seed', 'pipeline'])('an interruption in the patrol %s resumes pending work, not another night', async point => {
  const { shift, root, run, open } = setup();
  run.mockResolvedValue({ results: [pass] });
  if (point === 'seed') run.mockRejectedValueOnce(new Error('stopped'));
  else vi.spyOn(fixer, 'fix').mockRejectedValueOnce(new Error('stopped'));
  await expect(patrol(shift)).rejects.toThrow('stopped');
  await shift.night.stop();
  vi.setSystemTime(start + 2 * 60_000);
  const resumed = open();
  await patrol(resumed);
  await patrol(resumed);
  expect(run).toHaveBeenCalledTimes(point === 'seed' ? 2 : 1);
  expect(run.mock.calls[0]![1]).toEqual(run.mock.calls.at(-1)![1]);
  expect(query(root, `SELECT iteration, status FROM iterations WHERE phase='patrol'`)).toEqual([{ iteration: 1, status: 'done' }]);
  expect(resumed.ledger.effects.get('patrol:1')).toBe(true);
});

test('exhausted Git reads during patrol are recorded before any pytest job', async () => {
  const { shift, repo, run, log } = setup();
  shift.target.repo = join(repo, 'missing');
  await expect(patrol(shift)).rejects.toThrow('Git operation failed');
  expect(log).toHaveBeenCalledWith('patrol refused: cannot read Git status after three attempts');
  expect(run).not.toHaveBeenCalled();
});

test.each(['wrong branch', 'dirty'])('refuses a %s checkout, and never switches or changes it', async mode => {
  const { repo, run, log, git, shift } = setup();
  if (mode === 'dirty') writeFileSync(join(repo, 'local'), 'keep');
  else git('switch', '-q', '-c', 'topic');
  await patrol(shift);
  expect(log).toHaveBeenCalledWith(expect.stringContaining('clean base branch'));
  expect(run).not.toHaveBeenCalled();
  expect(git('branch', '--show-current')).toBe(mode === 'dirty' ? 'main' : 'topic');
});
