import { setImmediate } from 'node:timers/promises';
import { afterEach, expect, test, vi } from 'vitest';
import { estimateMs, initialEvidence, trials } from '../src/agents/trials.ts';
import { pullBody } from '../src/report/pull.ts';
import * as pytest from '../src/tools/pytest.ts';
import { mirror, query } from './helpers.ts';
import { brief, project } from './repair-helpers.ts';

const pass = (testId: string) => ({ testId, outcome: 'passed' as const, durationMs: 10 });
const fail = (testId: string) => ({ ...pass(testId), outcome: 'failed' as const });
const tree = { cwd: '/patch', branch: 'nightjar/fix-login' };
const sha = 'c'.repeat(40);

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

function setup() {
  const { night, finding, target, root, commitSha } = project();
  const { ledger, config } = night;
  config.surveyConcurrency = 4;
  const ids = Array.from({ length: 8 }, (_, i) => `test_login.py::test_${i}`);
  const scout = { ledger, config, target, commitSha };
  vi.useFakeTimers({ toFake: ['Date'] });
  const survey = ledger.beginIteration({ phase: 'survey', commitSha, iteration: 1, testSelector: target.selector }, 'scout')!;
  vi.setSystemTime(Date.now() + 240_000);
  ledger.completeIteration(survey.id, ids.map(fail), { agent: 'scout' });
  const members = ids.map(testId => ({ ...finding, testId, reason: 'fails when run alone', polluter: '', failingSeeds: [survey.seed] }));
  for (const testSelector of ids) {
    const solo = ledger.beginIteration({ phase: 'solo', commitSha, iteration: 1, testSelector }, 'scout')!;
    vi.setSystemTime(Date.now() + 9000);
    ledger.completeIteration(solo.id, [fail(testSelector)], { agent: 'scout' });
  }
  const run = vi.spyOn(pytest, 'runPytest');
  const check = async () => {
    const proof = initialEvidence(members);
    await trials(scout, tree, sha, members, proof);
    return proof;
  };
  return { ids, run, check, root, scout, members };
}

test('eight isolated victims get 200 repeats plus 20 fresh processes each, under a four-process ceiling', async () => {
  const { ids, run, check, root, scout, members } = setup();
  expect(scout.config).toMatchObject({ verifyRepeats: 200, verifyFreshRuns: 20, verifyShuffledSuites: 20 });
  // 6 suite waves, 40 fresh waves and 2 repeat waves. Each repeat beyond startup costs 10 ms.
  expect(estimateMs(scout, members)).toBe(6 * 240_000 + 40 * 9000 + 2 * (9000 + 199 * 10));
  let live = 0;
  let peak = 0;
  run.mockImplementation(async (_, mode) => {
    peak = Math.max(peak, ++live);
    await setImmediate();
    live--;
    if (!('count' in mode)) return { results: ids.map(pass) };
    const { testId, count } = mode;
    return { results: count === 1 ? [pass(testId)] : Array.from({ length: count }, (_, i) => pass(`${testId}[${i + 1}-${count}]`)) };
  });
  const proof = await check();
  expect(proof.reason).toBeUndefined();
  expect(peak).toBe(4);
  expect(live).toBe(0);
  expect(run).toHaveBeenCalledTimes(1 + 8 + 8 * 20 + 20);
  for (const testId of ids) {
    const counts = run.mock.calls.flatMap(([, mode]) => 'count' in mode && mode.testId === testId ? [mode.count] : []);
    expect(counts).toEqual([200, ...Array(20).fill(1)]);
  }
  expect(proof.counts).toMatchObject(ids.map(testId => ({ testId, passes: 241, failures: 0 })));
  expect(pullBody(members, brief, proof).match(/0\/241/g)).toHaveLength(8);
  expect(query(root, `SELECT phase, count(*) AS jobs FROM iterations WHERE commit_sha='${sha}' AND status='done'
    GROUP BY phase ORDER BY phase`)).toEqual([{ phase: 'isolate', jobs: 168 }, { phase: 'replay', jobs: 1 }, { phase: 'shuffled', jobs: 20 }]);
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(189);
  expect(query(root, 'SELECT * FROM verification_diagnostics')).toEqual([]);
}, 20_000);

test('first rejection stops admission; slower in-flight jobs still commit and no work restarts on recovery', async () => {
  const { ids, run, check, root, scout } = setup();
  scout.config.verifyRepeats = 1;
  run.mockImplementation(async (_, mode) => {
    if (!('count' in mode)) return { results: ids.map(pass) };
    if (mode.testId === ids[2]) return { results: [fail(mode.testId)] };
    await setImmediate();
    return { results: [pass(mode.testId)] };
  });
  const proof = await check();
  expect(proof.reason).toContain(`isolation failed: ${ids[2]}`);
  expect(proof.counts.map(row => [row.passes, row.failures])).toEqual([
    [2, 0], [2, 0], [1, 1], [2, 0], [1, 0], [1, 0], [1, 0], [1, 0],
  ]);
  expect(query(root, "SELECT status FROM iterations WHERE phase='isolate'")).toEqual(Array(4).fill({ status: 'done' }));
  expect(mirror(root, 'run.log')).toMatch(/isolate rejected \(4\) in \d+ ms/);
  expect(await check()).toEqual(proof);
  expect(run).toHaveBeenCalledTimes(5);
});
