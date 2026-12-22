import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { configSchema, loadConfig } from '../src/config.ts';
import { Night } from '../src/night.ts';
import { attemptLimit } from '../src/state/budget.ts';
import { config, mirror, nightId, query, workspace } from './helpers.ts';

test('loads shift defaults and keeps explicitly lowered pool caps', () => {
  const root = workspace();
  expect(loadConfig(join(root, 'nightjar.config.json'))).toEqual({
    ...config, surveyIterations: 150, surveyConcurrency: 4, isolationRepeats: 50, verifyRepeats: 200,
    verifyFreshRuns: 20, verifyUnrepeatableFreshRuns: 60, verifyShuffledSuites: 20, shiftEnd: '07:00', maxGateRounds: 2, maxVerifyRepairRounds: 1,
    autoMerge: false, allowProductEdits: false, discordWitness: false,
  });
  expect(configSchema.parse({ ...config, autoMerge: true, shiftEnd: '23:59' }).autoMerge).toBe(true);
  expect(configSchema.parse({ ...config, shiftEnd: null }).shiftEnd).toBeNull();
  expect(configSchema.parse({ ...config, allowProductEdits: true }).allowProductEdits).toBe(true);
  expect(loadConfig().allowProductEdits).toBe(false);
});

test('expands the default Tirion location and resolves explicit paths relative to the config', () => {
  const root = workspace();
  const path = join(root, 'nightjar.config.json');
  vi.stubEnv('HOME', root);
  try {
    writeFileSync(path, JSON.stringify({ ...config, tirionPath: undefined }));
    expect(loadConfig(path).tirionPath).toBe(join(root, '.local/bin/tirion'));
    writeFileSync(path, JSON.stringify({ ...config, tirionPath: 'bin/tirion' }));
    expect(loadConfig(path).tirionPath).toBe(join(root, 'bin/tirion'));
  } finally { vi.unstubAllEnvs(); }
});

test('the official survey budgets 25 batches of four and stops admitting patrol seeds at 07:00 IST', () => {
  expect(loadConfig()).toMatchObject({ surveyIterations: 100, surveyConcurrency: 4, timezone: 'Asia/Kolkata', shiftEnd: '07:00' });
});

test('both the checked-in config and a missing per-turn value supply 40 Fixer requests', () => {
  expect(loadConfig().budgets.tirionMaxModelRequests).toBe(40);
  const parsed = configSchema.parse({ ...config, budgets: { tirionTimeoutSec: 1800 } });
  expect(parsed.budgets.tirionMaxModelRequests).toBe(40);
  expect(parsed.budgets.pools['gemini-3.5-flash-lite']).toBe(450);
});

test('allows two attempts per Detective model without raising the default Fixer or Reporter cap', () => {
  const budgets = { tirionMaxModelRequests: 2, tirionTimeoutSec: 1800 };
  const limits = configSchema.parse({ ...config, budgets }).budgets;
  expect(attemptLimit('detective', limits)).toBe(4);
  expect(attemptLimit('fixer', limits)).toBe(3);
  expect(attemptLimit('reporter', limits)).toBe(3);
  expect(limits).toEqual({
    ...budgets,
    models: {
      detective: 'gemini-3.8-flash', detectiveFallback: 'gemini-3.5-flash-lite',
      fixer: 'gemini-3.5-flash-lite', reporter: 'gemini-3.5-flash-lite',
    },
    pools: { 'gemini-3.8-flash': 15, 'gemini-3.5-flash-lite': 450 },
  });
});

test.each([
  { timezone: 'not/a/zone' }, { shiftEnd: '24:00' }, { shiftEnd: '07:60' },
  { baseBranch: '  ' }, { forkRemote: '' }, { targetRepoPath: 'invalid\0path' },
  { allowProductEdits: 'false' }, { targetTestPath: 'old' }, { autoMerge: 'false' }, { surveyIterations: 0 },
  { targetTestPaths: [] }, { targetTestPaths: ['-x'] }, { targetTestPaths: ['a', 'a'] },
  { targetWorkdir: '../other' }, { targetPython: '' }, { targetPytestArgs: '--flag' },
  { surveyConcurrency: 0 }, { surveyConcurrency: 5 }, { surveyConcurrency: 1.5 },
  { isolationRepeats: -1 }, { verifyRepeats: 1.5 }, { verifyFreshRuns: 0 }, { verifyFreshRuns: 1.5 }, { maxGateRounds: -1 },
  { verifyUnrepeatableFreshRuns: 0 }, { verifyUnrepeatableFreshRuns: 2.5 },
  { maxVerifyRepairRounds: -1 }, { maxVerifyRepairRounds: 1.5 },
  { budgets: { ...config.budgets, tirionTimeoutSec: 0 } },
  { budgets: { ...config.budgets, maxGeminiRequestsPerNight: 3 } },
  { budgets: { ...config.budgets, maxAttemptsPerWorkKey: 0 } },
  { budgets: { ...config.budgets, maxAttemptsPerWorkKey: 1.5 } },
  { budgets: { ...config.budgets, tirionMaxModelRequests: 0 } },
  { budgets: { ...config.budgets, tirionMaxModelRequests: 1 } },
  { budgets: { ...config.budgets, pools: { 'gemini-3.8-flash': 16 } } },
  { budgets: { ...config.budgets, pools: { 'gemini-3.5-flash-lite': 451 } } },
  { budgets: { ...config.budgets, pools: { 'gemini-3.8-flash': -1 } } },
  { budgets: { ...config.budgets, models: { ...config.budgets.models, reporter: 'gemini-3.8-flash' } } },
  { budgets: { ...config.budgets, models: { ...config.budgets.models, detective: 'fallback' } } },
  { budgets: { ...config.budgets, models: { detectiveFallback: 'gemini-3.8-flash' } } },
  { budgets: { ...config.budgets, models: { detectiveFallback: false } } },
  { budgets: { ...config.budgets, maxUsd: 1 } }, { budgets: undefined },
])('rejects invalid config %j', override => {
  expect(configSchema.safeParse({ ...config, ...override }).success).toBe(false);
});

test('loads an ordered file relative to the config; rejects unreadable, empty or unsafe selections', () => {
  const root = workspace({ targetTestPaths: 'files.txt' });
  const load = () => loadConfig(join(root, 'nightjar.config.json'));
  expect(load).toThrow('targetTestPaths');
  for (const invalid of ['\n', '../secret', '/absolute', '@more']) {
    writeFileSync(join(root, 'files.txt'), invalid);
    expect(load).toThrow('targetTestPaths');
  }
  writeFileSync(join(root, 'files.txt'), ' b.py\r\n\r\na.py\r\n');
  expect(load().targetTestPaths).toEqual(['b.py', 'a.py']);
  expect(loadConfig().targetTestPaths).toHaveLength(47);
});

test('config errors name fields but never include input text', () => {
  const file = join(workspace(), 'nightjar.config.json');
  writeFileSync(file, '{invalid');
  expect(() => loadConfig(file)).toThrow('Cannot read nightjar.config.json as JSON');
  writeFileSync(file, JSON.stringify({ ...config, autoMerge: 'do not echo' }));
  expect(() => loadConfig(file)).toThrow(/^Invalid nightjar.config.json: autoMerge$/);
});

test('applies per-turn and nightly limits durably while survey and patrol continue', () => {
  const root = workspace();
  const first = new Night(root, nightId);
  const result = { status: 'done', result: 'patched' };
  expect(first.runStep('test_a:round-1', 'fixer', grant => {
    expect(grant).toMatchObject({ maxModelRequests: 2, timeoutSec: 1800, attempt: 1 });
    return 'patched';
  })).toEqual(result);
  const print = vi.fn();
  first.finish(print);
  const resumed = new Night(root, nightId);
  const forbidden = vi.fn();
  expect(resumed.runStep('test_a:round-1', 'fixer', forbidden)).toEqual(result);
  expect(resumed.runStep('test_a:round-2', 'fixer', forbidden)).toEqual({ status: 'budget-reached' });
  expect(resumed.runStep('summary', 'reporter', grant => grant.model))
    .toEqual({ status: 'done', result: 'gemini-3.5-flash-lite' });
  expect(resumed.runStep('test_b', 'detective', grant => grant.model))
    .toEqual({ status: 'done', result: 'gemini-3.8-flash' });
  for (const role of ['detective', 'reporter', 'fixer'] as const) {
    expect(resumed.runStep('other', role, forbidden)).toEqual({ status: 'budget-reached' });
  }
  expect(forbidden).not.toHaveBeenCalled();
  expect(resumed.runStep(20, 'survey', () => 'survey')).toBe('survey');
  expect(resumed.runStep(21, 'patrol', () => 'patrol')).toBe('patrol');
  expect(query(root, 'SELECT * FROM steps')).toEqual([]);
  expect(query(root, "SELECT agent FROM events WHERE event = 'budget.reached' ORDER BY seq"))
    .toEqual(['fixer', 'detective', 'detective', 'reporter', 'fixer'].map(agent => ({ agent })));
  expect(mirror(root, 'run.log')).toContain('budget reached');
  const head = resumed.ledger.head;
  resumed.finish(print);
  resumed.finish(print);
  expect(print).toHaveBeenCalledTimes(2);
  expect(print).toHaveBeenLastCalledWith(expect.stringContaining(head.lastHash));
  expect(() => resumed.runStep(22, 'survey', forbidden)).toThrow('Shift already finished');
});

test('a zero nightly cap never dispatches even the first model call', () => {
  const pools = { 'gemini-3.8-flash': 0, 'gemini-3.5-flash-lite': 0 };
  const root = workspace({ budgets: { ...config.budgets, pools } });
  const night = new Night(root, nightId);
  const work = vi.fn();
  night.runStep('one', 'detective', work);
  night.runStep('two', 'fixer', work);
  expect(work).not.toHaveBeenCalled();
  expect(query(root, 'SELECT * FROM side_effects')).toEqual([]);
  expect(mirror(root, 'run.log')).toMatch(/detective: budget reached.*\n.*fixer: budget reached/);
  night.finish(vi.fn());
});

test('an exhausted Flash pool routes Detective to Lite, leaving the remaining two requests for Fixer', () => {
  const night = new Night(workspace(), nightId);
  expect(night.runStep('one', 'detective', grant => grant.maxModelRequests)).toEqual({ status: 'done', result: 1 });
  expect(night.runStep('two', 'detective', grant => grant.model)).toEqual({ status: 'done', result: 'gemini-3.5-flash-lite' });
  expect(night.runStep('one', 'fixer', grant => grant.maxModelRequests)).toEqual({ status: 'done', result: 2 });
  night.finish(vi.fn());
});
