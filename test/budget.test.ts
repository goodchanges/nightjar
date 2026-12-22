import { expect, test, vi } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { turnKey } from '../src/agents/fixer.ts';
import { Night } from '../src/night.ts';
import { config, mirror, nightId, query, workspace, writer } from './helpers.ts';

const key = 'tests/x.py::test_a:round-1';
const budgets = { ...config.budgets, pools: { 'gemini-3.8-flash': 3, 'gemini-3.5-flash-lite': 4 } };

test('40-request Fixer turns and single Reporter calls share one 450-request pool across restarts', () => {
  const root = workspace();
  const limits = loadConfig().budgets;
  const ledger = writer(root);
  for (let i = 0; i < 11; i++) {
    const key = `fix-${i}`;
    expect(ledger.reserveModel('fixer', key, limits)).toMatchObject({ status: 'granted', maxModelRequests: 40 });
    if (i < 10) ledger.settleModel('fixer', key, 1, i ? { status: 'done', result: i } : { status: 'failed' });
  }
  ledger.close(); // 9 completed, one failed and one interrupted: 440 charged.
  const resumed = writer(root);
  expect(resumed.reserveModel('fixer', 'fix-1', limits)).toEqual({ status: 'done', result: 1 });
  expect(resumed.reserveModel('fixer', 'fix-11', limits)).toEqual({ status: 'budget-reached' });
  for (let i = 0; i < 10; i++) {
    expect(resumed.reserveModel('reporter', `summary-${i}`, limits)).toMatchObject({ status: 'granted', maxModelRequests: 1 });
  }
  expect(resumed.reserveModel('reporter', 'extra', limits)).toEqual({ status: 'budget-reached' });
  expect(query(root, `SELECT SUM(json_extract(result_json,'$.maxModelRequests')) AS charged FROM side_effects
    WHERE kind='model' AND json_extract(result_json,'$.model')='gemini-3.5-flash-lite'`)).toEqual([{ charged: 450 }]);
  expect(resumed.reserveModel('detective', key, limits)).toMatchObject({ status: 'granted', maxModelRequests: 1 });
});

test('three groups can each fund an initial turn and two local repairs; all gate work still shares the cap', () => {
  const { budgets: limits, maxVerifyRepairRounds } = loadConfig();
  expect(maxVerifyRepairRounds).toBe(2);
  const root = workspace();
  const ledger = writer(root);
  const branches = ['nightjar/fix-a', 'nightjar/fix-b', 'nightjar/fix-c'];
  for (let round = 0; round <= maxVerifyRepairRounds; round++) {
    for (const branch of branches) {
      const work = turnKey(branch, 'verify', round);
      expect(ledger.reserveModel('fixer', work, limits)).toMatchObject({ status: 'granted', maxModelRequests: 40 });
      ledger.settleModel('fixer', work, 1, { status: 'done', result: true });
    }
  }
  expect(query(root, `SELECT sum(json_extract(result_json,'$.maxModelRequests')) AS charged
    FROM side_effects WHERE kind='model'`)).toEqual([{ charged: 360 }]);
  ledger.close();
  const resumed = writer(root);
  for (const branch of branches.slice(0, 2)) {
    expect(resumed.reserveModel('fixer', turnKey(branch, 'gate', 1), limits)).toMatchObject({ status: 'granted', maxModelRequests: 40 });
  }
  expect(resumed.reserveModel('fixer', turnKey(branches[2]!, 'gate', 1), limits)).toEqual({ status: 'budget-reached' });
  expect(resumed.reserveModel('reporter', 'morning-intro', limits)).toMatchObject({ status: 'granted', maxModelRequests: 1 });
});

test('a crash charges the entire interrupted turn and only a settled result can be reused', () => {
  const root = workspace();
  const first = writer(root);
  const grant = {
    status: 'granted', attempt: 1, model: 'gemini-3.5-flash-lite', maxModelRequests: 2, timeoutSec: 1800,
  };
  expect(first.reserveModel('fixer', key, budgets)).toEqual(grant);
  first.close();
  const next = writer(root);
  expect(query(root, "SELECT status FROM side_effects WHERE kind = 'model'")).toEqual([{ status: 'interrupted' }]);
  expect(next.reserveModel('fixer', key, budgets)).toEqual({ ...grant, attempt: 2 });
  const done = { status: 'done', result: { patch: ['a', 'b'], confidence: 0.75 } } as const;
  expect(next.settleModel('fixer', key, 1, done)).toEqual({ status: 'stale' });
  expect(next.settleModel('fixer', key, 2, done)).toEqual(done);
  expect(next.settleModel('fixer', key, 2, { status: 'failed' })).toEqual({ status: 'stale' });
  next.close();
  const resumed = writer(root);
  expect(resumed.reserveModel('fixer', key, budgets)).toEqual(done);
  expect(resumed.reserveModel('reporter', 'summary', budgets)).toEqual({ status: 'budget-reached' });
  expect(query(root, `SELECT status, json_extract(result_json, '$.maxModelRequests') AS requests
    FROM side_effects ORDER BY rowid`)).toEqual([
    { status: 'interrupted', requests: 2 }, { status: 'done', requests: 2 },
  ]);
  expect(query(root, 'SELECT * FROM steps')).toEqual([]);
  expect(query(root, 'SELECT event FROM events ORDER BY seq')).toEqual([
    'budget.reserved', 'budget.interrupted', 'budget.reserved', 'budget.stale', 'budget.done',
    'budget.stale', 'budget.reused', 'budget.reached',
  ].map(event => ({ event })));
  expect(mirror(root, 'run.jsonl')).not.toContain('confidence');
});

test('an explicit three-turn Detective cap includes interrupted Flash and Lite grants across restarts', () => {
  const root = workspace();
  const first = writer(root);
  expect(first.reserveModel('detective', key, budgets)).toEqual({
    status: 'granted', attempt: 1, model: 'gemini-3.8-flash', maxModelRequests: 1,
  });
  first.close();
  const second = writer(root);
  expect(second.reserveModel('detective', key, budgets)).toMatchObject({ status: 'granted', attempt: 2 });
  expect(second.settleModel('detective', key, 2, { status: 'failed' })).toEqual({ status: 'failed' });
  second.close();
  const third = writer(root);
  expect(third.reserveModel('detective', key, budgets)).toEqual({
    status: 'granted', attempt: 3, model: 'gemini-3.5-flash-lite', maxModelRequests: 1,
  });
  third.close();
  const resumed = writer(root);
  expect(resumed.reserveModel('detective', key, budgets)).toEqual({ status: 'attempts-exhausted' });
  expect(resumed.reserveModel('detective', `${key}:different`, budgets))
    .toMatchObject({ status: 'granted', attempt: 1, model: 'gemini-3.8-flash' });
  expect(resumed.reserveModel('detective', `${key}:next`, budgets))
    .toMatchObject({ status: 'granted', attempt: 1, model: 'gemini-3.5-flash-lite' });
  expect(resumed.reserveModel('fixer', key, budgets)).toMatchObject({ status: 'granted', attempt: 1 });
  expect(resumed.reserveModel('reporter', key, budgets)).toEqual({ status: 'budget-reached' });
  expect(resumed.reserveModel('detective', `${key}:both`, budgets)).toEqual({ status: 'budget-reached' });
  expect(mirror(root, 'run.log')).toContain('attempts exhausted');
  expect(query(root, "SELECT status FROM side_effects WHERE status != 'reserved' ORDER BY rowid"))
    .toEqual([{ status: 'interrupted' }, { status: 'failed' }, { status: 'interrupted' }]);
});

test('a fallback interruption consumes one of two Lite slots even when the Flash pool ran out early', () => {
  const root = workspace();
  const limits = { ...budgets, maxAttemptsPerWorkKey: 8, pools: { ...budgets.pools, 'gemini-3.8-flash': 1 } };
  const first = writer(root);
  first.reserveModel('detective', key, limits);
  first.settleModel('detective', key, 1, { status: 'failed' });
  expect(first.reserveModel('detective', key, limits)).toMatchObject({ model: 'gemini-3.5-flash-lite', attempt: 2 });
  first.close();
  const second = writer(root);
  expect(second.reserveModel('detective', key, limits)).toMatchObject({ model: 'gemini-3.5-flash-lite', attempt: 3 });
  second.close();
  const last = writer(root);
  expect(last.reserveModel('detective', key, limits)).toEqual({ status: 'attempts-exhausted' });
  expect(last.reserveModel('fixer', key, limits)).toMatchObject({ status: 'granted', maxModelRequests: 2 });
  expect(last.reserveModel('reporter', key, limits)).toEqual({ status: 'budget-reached' });
});

test('the ledger cannot issue undersized turns or exceed a model ceiling with unvalidated limits', () => {
  const root = workspace();
  const ledger = writer(root);
  expect(() => ledger.reserveModel('fixer', key, { ...budgets, tirionMaxModelRequests: 1 })).toThrow();
  const pools = { ...budgets.pools, 'gemini-3.8-flash': 16 };
  expect(() => ledger.reserveModel('detective', key, { ...budgets, pools })).toThrow();
  expect(query(root, 'SELECT * FROM side_effects')).toEqual([]);
});

test('a denied full turn consumes neither requests nor an attempt', () => {
  const root = workspace();
  const ledger = writer(root);
  const turn = { ...budgets, tirionMaxModelRequests: 3 };
  expect(ledger.reserveModel('reporter', key, turn)).toMatchObject({ maxModelRequests: 1 });
  expect(ledger.reserveModel('reporter', 'another', turn)).toMatchObject({ maxModelRequests: 1 });
  expect(ledger.reserveModel('fixer', key, turn)).toEqual({ status: 'budget-reached' });
  expect(ledger.reserveModel('fixer', key, budgets)).toMatchObject({ status: 'granted', attempt: 1, maxModelRequests: 2 });
  expect(query(root, 'SELECT * FROM side_effects')).toHaveLength(3);
});

test('finish interrupts all active reservations once before printing and leaves their charges in place', () => {
  const root = workspace({ budgets });
  const night = new Night(root, nightId);
  night.ledger.reserveModel('fixer', key, budgets);
  night.ledger.reserveModel('reporter', 'summary', budgets);
  const print = vi.fn();
  night.finish(print);
  night.finish(print);
  expect(query(root, 'SELECT status FROM side_effects')).toEqual([{ status: 'interrupted' }, { status: 'interrupted' }]);
  expect(query(root, "SELECT agent FROM events WHERE event = 'budget.interrupted' ORDER BY agent"))
    .toEqual([{ agent: 'fixer' }, { agent: 'reporter' }]);
  const head = JSON.parse(mirror(root, 'HEAD.json'));
  expect(head.count).toBe(4);
  expect(print).toHaveBeenCalledOnce();
  expect(print).toHaveBeenCalledWith(expect.stringContaining('Final event count: 4'));
  expect(print).toHaveBeenCalledWith(expect.stringContaining(head.lastHash));
  const resumed = writer(root);
  expect(resumed.head).toEqual(head);
  expect(resumed.reserveModel('fixer', key, budgets)).toEqual({ status: 'budget-reached' });
  expect(resumed.reserveModel('reporter', 'summary', budgets)).toMatchObject({ status: 'granted', attempt: 2 });
});

test('late model success and rejection are ignored after finish closes the database', async () => {
  const root = workspace();
  const night = new Night(root, nightId);
  const success = Promise.withResolvers<string>();
  const failure = Promise.withResolvers<string>();
  const first = night.runStep(key, 'detective', () => success.promise);
  const second = night.runStep('summary', 'reporter', () => failure.promise);
  night.finish(vi.fn());
  const head = mirror(root, 'HEAD.json');
  success.resolve('late result');
  failure.reject(new Error('late failure'));
  await expect(Promise.all([first, second])).resolves.toEqual([{ status: 'interrupted' }, { status: 'interrupted' }]);
  expect(mirror(root, 'HEAD.json')).toBe(head);
  expect(query(root, 'SELECT event FROM events ORDER BY seq')).toEqual([
    'budget.reserved', 'budget.reserved', 'budget.interrupted', 'budget.interrupted',
  ].map(event => ({ event })));
  expect(query(root, 'SELECT status FROM side_effects')).toEqual([{ status: 'interrupted' }, { status: 'interrupted' }]);
});

test('a fresh and a replayed completion return the same safe stored result', () => {
  const night = new Night(workspace(), nightId);
  const first = night.runStep(key, 'reporter', () => ({ summary: 'token=synthetic', flags: [false, null] }));
  const replay = night.runStep(key, 'reporter', vi.fn());
  night.finish(vi.fn());
  expect(first).toEqual(replay);
  expect(first).toEqual({ status: 'done', result: { summary: '[REDACTED]', flags: [false, null] } });
});

test.each([
  ['undefined', undefined], ['NaN', Number.NaN], ['nested infinity', { values: [Infinity] }], ['non-plain object', new Date(0)],
] as const)('an unstoreable %s result fails and stays charged without blocking the next attempt', async (_, value) => {
  const root = workspace({ budgets: { ...budgets, pools: { ...budgets.pools, 'gemini-3.5-flash-lite': 3 } } });
  const night = new Night(root, nightId);
  const work = vi.fn().mockReturnValueOnce(value).mockResolvedValueOnce(value);
  expect(() => night.runStep(key, 'reporter', work)).toThrow('Expected plain JSON data');
  expect(query(root, 'SELECT status FROM side_effects')).toEqual([{ status: 'failed' }]);
  await expect(night.runStep(key, 'reporter', work)).rejects.toThrow('Expected plain JSON data');
  expect(night.runStep(key, 'reporter', grant => grant.attempt)).toEqual({ status: 'done', result: 3 });
  expect(night.runStep('another', 'reporter', vi.fn())).toEqual({ status: 'budget-reached' });
  expect(query(root, `SELECT status, json_extract(result_json, '$.maxModelRequests') AS requests
    FROM side_effects ORDER BY rowid`)).toEqual([
    { status: 'failed', requests: 1 }, { status: 'failed', requests: 1 }, { status: 'done', requests: 1 },
  ]);
  expect(query(root, 'SELECT event FROM events ORDER BY seq')).toEqual([
    'budget.reserved', 'budget.failed', 'budget.reserved', 'budget.failed', 'budget.reserved', 'budget.done', 'budget.reached',
  ].map(event => ({ event })));
  night.finish(vi.fn());
});

test('Night waits for model completion, remembers successes, and counts sync and async failures', async () => {
  const root = workspace({ budgets: { ...budgets, maxAttemptsPerWorkKey: 2 } });
  const night = new Night(root, nightId);
  const pending = Promise.withResolvers<string>();
  const result = night.runStep(key, 'reporter', () => pending.promise);
  expect(query(root, 'SELECT status FROM side_effects')).toEqual([{ status: 'reserved' }]);
  pending.resolve('summary');
  expect(await result).toEqual({ status: 'done', result: 'summary' });
  expect(await night.runStep(key, 'reporter', vi.fn())).toEqual({ status: 'done', result: 'summary' });
  expect(() => night.runStep(key, 'detective', () => { throw new Error('sync'); })).toThrow('sync');
  await expect(night.runStep(key, 'detective', async () => { throw new Error('async'); })).rejects.toThrow('async');
  expect(night.runStep(key, 'detective', vi.fn())).toEqual({ status: 'attempts-exhausted' });
  expect(query(root, 'SELECT status FROM side_effects ORDER BY rowid'))
    .toEqual([{ status: 'done' }, { status: 'failed' }, { status: 'failed' }]);
  night.finish(vi.fn());
});
