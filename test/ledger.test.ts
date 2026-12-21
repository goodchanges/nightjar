import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { canonicalJson, sha256 } from '../src/log/hash.ts';
import { verifyLog } from '../src/log/verify.ts';
import { openState } from '../src/state/database.ts';
import { seedFor, type TestResult } from '../src/state/iterations.ts';
import { Ledger } from '../src/state/ledger.ts';
import { config, key, mirror, nightId, query, workspace, writer } from './helpers.ts';

const results: TestResult[] = [
  { testId: 'a', outcome: 'passed', durationMs: 1.5 },
  { testId: 'b', outcome: 'failed', durationMs: 9, errorSignature: 'assertion' },
];
function crash(): never { throw new Error('simulated crash'); }

test('canonical JSON sorts nested keys and gives stable seeds for known inputs', () => {
  expect(canonicalJson({ z: [1, false, null], a: { '2': 2, '10': 10 } }))
    .toBe('{"a":{"10":10,"2":2},"z":[1,false,null]}');
  expect(() => canonicalJson({ n: Number.NaN })).toThrow('plain JSON');
  expect(seedFor(nightId, key)).toBe(585855030);
  expect(seedFor(nightId, { ...key, commitSha: 'def' })).toBe(2143881091);
  expect(seedFor(nightId, { ...key, iteration: 2 })).toBe(1122839512);
  expect(seedFor('another', key)).not.toBe(seedFor(nightId, key));
});

test('canonical keys use an explicit UTF-16 comparison without changing the digest', () => {
  const sort = vi.spyOn(Array.prototype, 'sort');
  try {
    const json = canonicalJson({ 'é': 1, a: 2, _: 3, B: 4, '\ue000': 5, '🌙': 6 });
    expect(json).toBe('{"B":4,"_":3,"a":2,"é":1,"🌙":6,"\ue000":5}');
    expect(sha256(json)).toBe('9c5c64947a7e7b6ec6e830406d542ead29bc08d5328482a7787c9a2e352a30bb');
    expect(sort).toHaveBeenCalledWith(expect.any(Function));
  } finally {
    sort.mockRestore();
  }
});

test('database settings, constraints and dedicated writer journal', () => {
  const root = workspace();
  const { db, lock } = openState(root, nightId);
  try {
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(lock.pragma('journal_mode', { simple: true })).toBe('delete');
    expect(lock.pragma('busy_timeout', { simple: true })).toBe(0);
    expect(lock.inTransaction).toBe(true);
    expect(() => db.prepare('INSERT INTO test_results VALUES (1, ?, ?, 0, NULL, 0, NULL)')
      .run('orphan', 'passed')).toThrow(/FOREIGN KEY/);
    expect(db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").pluck().all())
      .toEqual(['events', 'flaky_tests', 'iterations', 'shift_plan', 'side_effects', 'steps', 'test_results', 'verification_attribution']);
    expect(() => db.prepare('INSERT INTO verification_attribution VALUES (1, ?, 2, NULL, ?)')
      .run('orphan', 'pre-existing')).toThrow(/FOREIGN KEY/);
    expect(() => new Ledger(root, 'another', config.timezone)).toThrow('another Nightjar is running');
  } finally {
    db.close();
    lock.close();
  }
});

test.each(['', '../escape', 'nightjar.lock', 'a/b'])('refuses unsafe night ID %s', id => {
  expect(() => new Ledger(workspace(), id, config.timezone)).toThrow('Invalid night ID');
});

test('resumes pending operations, redacts their results and never overwrites completed evidence', () => {
  const root = workspace();
  const first = writer(root);
  expect(first.effects.start('pr:nightjar/fix', 'pr')).toBe(true);
  first.close();
  const { effects } = writer(root);
  expect(effects.start('pr:nightjar/fix', 'pr')).toBe(false);
  expect(effects.get('pr:nightjar/fix')).toBeUndefined();
  effects.finish('pr:nightjar/fix', { number: 1, detail: 'token=private' });
  expect(effects.get('pr:nightjar/fix')).toEqual({ number: 1, detail: '[REDACTED]' });
  expect(() => effects.finish('pr:nightjar/fix', null)).toThrow('No pending');
});

test('preserves unsigned 32-bit seeds and reuses the stored value across reopen', () => {
  const root = workspace();
  const input = { ...key, iteration: 4 };
  const ledger = writer(root);
  const started = ledger.beginIteration(input, 'scout')!;
  expect(started.seed).toBe(3427676895);
  expect(query(root, 'SELECT seed FROM iterations')).toEqual([{ seed: 3427676895 }]);
  ledger.close();
  expect(writer(root).beginIteration(input, 'scout')).toEqual(started);
});

test('redoing iteration 38 records its original id and seed but never retries completed work', () => {
  const root = workspace();
  const first = writer(root);
  const input = { ...key, iteration: 38 };
  const current = first.beginIteration(input, 'scout')!;
  first.close();
  const resumed = writer(root);
  expect(resumed.beginIteration(input, 'scout')).toEqual(current);
  expect(query(root, "SELECT data_json FROM events WHERE event = 'iteration.retried'"))
    .toEqual([{ data_json: canonicalJson({ ...current, iteration: 38 }) }]);
  expect(mirror(root, 'run.log')).toContain(`iteration 38 restarted after an interruption, same seed ${current.seed}`);
  resumed.completeIteration(current.id, [], { agent: 'scout' });
  const head = resumed.head;
  expect(resumed.beginIteration(input, 'scout')).toBeUndefined();
  expect(resumed.head).toEqual(head);
});

test('classification events identify the test through retry, completion and infra, with redaction', () => {
  const root = workspace();
  const ledger = writer(root);
  const solo = { ...key, phase: 'solo', testSelector: 'unit/a.py::test_one[token=private]', iteration: 3 };
  const attempt = ledger.beginIteration(solo, 'scout')!;
  ledger.beginIteration(solo, 'scout');
  ledger.completeIteration(attempt.id, [results[1]!], { agent: 'scout' });
  const repeat = ledger.beginIteration({ ...solo, phase: 'isolation', iteration: 1 }, 'scout')!;
  ledger.scout.infra(repeat.id, 'timeout');
  const lines = mirror(root, 'run.log').trim().split('\n');
  expect(lines).toHaveLength(6);
  expect(lines[5]).toContain('attempt 2/3 started');
  for (const line of lines) expect(line).toContain('of unit/a.py::test_one[[REDACTED]');
  expect(lines[1]).toContain('restarted');
  expect(lines[2]).toContain('solo run 3/5 of unit/a.py::test_one[[REDACTED]: failed');
  expect(lines[4]).toContain('infra');
  expect(mirror(root, 'run.jsonl')).not.toContain('private');
  expect(verifyLog(join(root, 'runs', nightId)).ok).toBe(true);
});

test('verification starts, retries and completes as verifier with every outcome counted', () => {
  const root = workspace();
  const ledger = writer(root);
  const input = { ...key, phase: 'replay' };
  const current = ledger.beginIteration(input, 'verifier')!;
  ledger.beginIteration(input, 'verifier');
  ledger.completeIteration(current.id, [
    ...results, { testId: 'c', durationMs: 0, outcome: 'error' },
    { testId: 'd', durationMs: 0, outcome: 'skipped' }, { testId: 'e', durationMs: 0, outcome: 'passed' },
  ], { agent: 'verifier' });
  expect(query(root, 'SELECT agent, event FROM events ORDER BY seq')).toEqual(
    ['iteration.started', 'iteration.retried', 'iteration.done'].map(event => ({ agent: 'verifier', event })),
  );
  expect(query(root, "SELECT data_json FROM events WHERE event = 'iteration.done'")).toEqual([{
    data_json: canonicalJson({ ...current, iteration: 1, tests: 5, passed: 2, failed: 1, error: 1, skipped: 1 }),
  }]);
  expect(mirror(root, 'run.log')).toMatch(/verifier: iteration 1 done, 5 tests.*2 passed, 1 failed, 1 error, 1 skipped/);
});

test('a corrupt ledger aborts startup and releases the writer lock without changing events', () => {
  const root = workspace();
  const ledger = writer(root);
  ledger.beginIteration(key, 'scout');
  ledger.close();
  const { db, lock } = openState(root, nightId);
  db.prepare('UPDATE events SET data_json = ? WHERE seq = 1').run('{');
  db.close();
  lock.close();
  expect(() => new Ledger(root, nightId, config.timezone)).toThrow('SQLite log corrupt at seq 1');
  expect(query(root, 'SELECT data_json FROM events')).toEqual([{ data_json: '{' }]);
  const next = new Ledger(root, 'next-night', config.timezone);
  next.close();
});

test('a second write cannot change completed rows, timestamps, events or files', () => {
  const root = workspace();
  const ledger = writer(root);
  const { id } = ledger.beginIteration(key, 'scout')!;
  expect(ledger.completeIteration(id, results, { agent: 'scout', junitPath: 'junit.xml' })).toBe(true);
  const snapshot = () => [
    ...query(root, 'SELECT * FROM iterations'), ...query(root, 'SELECT * FROM test_results'),
    ...query(root, 'SELECT * FROM events'), ...['run.jsonl', 'run.log', 'HEAD.json'].map(name => mirror(root, name)),
  ];
  const before = snapshot();
  expect(ledger.completeIteration(id, [], { agent: 'scout', junitPath: 'different.xml' })).toBe(false);
  expect(ledger.beginIteration(key, 'scout')).toBeUndefined();
  expect(snapshot()).toEqual(before);
  expect(ledger.head.count).toBe(2);
  expect(JSON.parse(mirror(root, 'HEAD.json'))).toEqual(ledger.head);
  expect(mirror(root, 'run.log')).toMatch(/^\d\d:\d\d:\d\d scout: iteration 1 started/);
  expect(query(root, 'SELECT test_id, error_signature FROM test_results ORDER BY test_id')).toEqual([
    { test_id: 'a', error_signature: null }, { test_id: 'b', error_signature: 'assertion' },
  ]);
});

test('a kill immediately before COMMIT rolls back just the in-flight unit, with the original seed', () => {
  const root = workspace();
  const first = writer(root);
  const next = { ...key, iteration: 2 };
  first.completeIteration(first.beginIteration(key, 'scout')!.id, results, { agent: 'scout' });
  const current = first.beginIteration(next, 'scout')!;
  const before = first.head;
  expect(() => first.completeIteration(current.id, results, { agent: 'scout', beforeCommit: crash })).toThrow('simulated crash');
  first.close();
  const resumed = writer(root);
  expect(resumed.head).toEqual(before);
  expect(resumed.beginIteration(key, 'scout')).toBeUndefined();
  expect(resumed.beginIteration(next, 'scout')).toEqual(current);
  expect(query(root, 'SELECT status FROM iterations ORDER BY iteration_id')).toEqual([{ status: 'done' }, { status: 'running' }]);
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(2);
  expect(resumed.completeIteration(current.id, results, { agent: 'scout' })).toBe(true);
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(4);
  expect(query(root, "SELECT * FROM events WHERE event='iteration.done'")).toHaveLength(2);
});

test('a kill immediately after COMMIT only re-exports; the work is not repeated', () => {
  const root = workspace();
  const first = writer(root);
  const current = first.beginIteration(key, 'scout')!;
  expect(() => first.completeIteration(current.id, results, { agent: 'scout', afterCommit: crash })).toThrow('simulated crash');
  expect(JSON.parse(mirror(root, 'HEAD.json')).count).toBe(1);
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(2);
  expect(query(root, 'SELECT * FROM events')).toHaveLength(2);
  expect(() => first.beginIteration(key, 'scout')).toThrow('reopen');
  first.close();
  const resumed = writer(root);
  expect(resumed.beginIteration(key, 'scout')).toBeUndefined();
  expect(resumed.completeIteration(current.id, results, { agent: 'scout' })).toBe(false);
  expect(mirror(root, 'run.log')).toContain('mirror recovered: 2 events re-exported');
  expect(query(root, 'SELECT event FROM events ORDER BY seq')).toEqual([
    { event: 'iteration.started' }, { event: 'iteration.done' }, { event: 'mirror.recovered' },
  ]);
  expect(verifyLog(join(root, 'runs', nightId))).toEqual({ ok: true, head: resumed.head });
});

test('invalid or duplicate results never leave half an iteration', () => {
  const root = workspace();
  const ledger = writer(root);
  expect(() => ledger.completeIteration(10, [], { agent: 'scout' })).toThrow('Unknown iteration');
  const { id } = ledger.beginIteration(key, 'scout')!;
  expect(() => ledger.completeIteration(id, [...results, ...results], { agent: 'scout' })).toThrow(/UNIQUE/);
  expect(() => ledger.completeIteration(id, [...results, { ...results[0]!, durationMs: -1 }], { agent: 'scout' })).toThrow();
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(0);
  expect(ledger.head.count).toBe(1);
});

test('iteration number alone cannot collide across commits, selectors or phases', () => {
  const root = workspace();
  const ledger = writer(root);
  const keys = [key, { ...key, commitSha: 'def' }, { ...key, phase: 'patrol' }, { ...key, testSelector: 'other' }];
  for (const input of keys) {
    const { id, seed } = ledger.beginIteration(input, 'scout')!;
    expect(seed).toEqual(seedFor(nightId, input));
    expect(ledger.completeIteration(id, results, { agent: 'scout' })).toBe(true);
  }
  expect(query(root, 'SELECT seed FROM iterations ORDER BY iteration_id')).toEqual(
    keys.map(input => ({ seed: seedFor(nightId, input) })),
  );
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(8);
});
