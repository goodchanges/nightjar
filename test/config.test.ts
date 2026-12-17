import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { configSchema, loadConfig } from '../src/config.ts';
import { Night } from '../src/night.ts';
import { config, mirror, nightId, query, workspace } from './helpers.ts';

test('loads shift defaults without guessing a timezone or free-tier caps', () => {
  const root = workspace();
  expect(loadConfig(join(root, 'nightjar.config.json'))).toEqual({
    ...config, surveyIterations: 150, isolationRepeats: 50, verifyRepeats: 200,
    verifyShuffledSuites: 20, shiftEnd: '07:00', maxGateRounds: 2, autoMerge: false, discordWitness: false,
  });
  expect(configSchema.parse({ ...config, autoMerge: true, shiftEnd: '23:59' }).autoMerge).toBe(true);
});

test.each([
  { timezone: 'not/a/zone' }, { shiftEnd: '24:00' }, { shiftEnd: '07:60' },
  { baseBranch: '  ' }, { forkRemote: '' }, { targetRepoPath: 'invalid\0path' },
  { targetTestPath: null }, { autoMerge: 'false' }, { surveyIterations: 0 },
  { isolationRepeats: -1 }, { verifyRepeats: 1.5 }, { maxGateRounds: -1 },
  { budgets: { ...config.budgets, tirionTimeoutSec: 0 } },
  { budgets: { ...config.budgets, maxGeminiRequestsPerNight: -1 } },
  { budgets: { ...config.budgets, maxUsd: 1 } }, { budgets: undefined },
])('rejects invalid config %j', override => {
  expect(configSchema.safeParse({ ...config, ...override }).success).toBe(false);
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
  expect(first.runStep(1, 'fixer', grant => grant)).toEqual({ maxModelRequests: 2, timeoutSec: 1800 });
  const print = vi.fn();
  first.finish(print);
  const resumed = new Night(root, nightId);
  const forbidden = vi.fn();
  resumed.runStep(1, 'fixer', forbidden);
  expect(resumed.runStep(2, 'fixer', grant => grant.maxModelRequests)).toBe(1);
  for (const [index, role] of (['detective', 'reporter', 'fixer'] as const).entries()) {
    resumed.runStep(3 + index, role, forbidden);
  }
  expect(forbidden).not.toHaveBeenCalled();
  expect(resumed.runStep(20, 'survey', () => 'survey')).toBe('survey');
  expect(resumed.runStep(21, 'patrol', () => 'patrol')).toBe('patrol');
  expect(query(root, "SELECT name FROM steps WHERE status = 'budget reached' ORDER BY name"))
    .toEqual([{ name: 'detective' }, { name: 'fixer' }, { name: 'reporter' }]);
  expect(mirror(root, 'run.log')).toContain('budget reached');
  const head = resumed.ledger.head;
  resumed.finish(print);
  resumed.finish(print);
  expect(print).toHaveBeenCalledTimes(2);
  expect(print).toHaveBeenLastCalledWith(expect.stringContaining(head.lastHash));
  expect(() => resumed.runStep(22, 'survey', forbidden)).toThrow('Shift already finished');
});

test('a zero nightly cap never dispatches even the first model call', () => {
  const root = workspace({ budgets: { ...config.budgets, maxGeminiRequestsPerNight: 0 } });
  const night = new Night(root, nightId);
  const work = vi.fn();
  night.runStep(1, 'detective', work);
  night.runStep(2, 'fixer', work);
  expect(work).not.toHaveBeenCalled();
  expect(query(root, 'SELECT * FROM side_effects')).toEqual([]);
  expect(mirror(root, 'run.log')).toMatch(/detective: budget reached\n.*fixer: budget reached/);
  night.finish(vi.fn());
});

test('zero Tirion allowance does not consume independent Gemini requests', () => {
  const root = workspace({ budgets: { ...config.budgets, tirionMaxModelRequests: 0 } });
  const night = new Night(root, nightId);
  expect(night.runStep(0, 'fixer', () => 'ran')).toBeUndefined();
  expect(night.runStep(1, 'detective', grant => grant)).toEqual({ maxModelRequests: 1 });
  night.finish(vi.fn());
});
