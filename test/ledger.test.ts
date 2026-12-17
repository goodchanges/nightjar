import { join } from 'node:path';
import { expect, test } from 'vitest';
import { canonicalJson } from '../src/log/hash.ts';
import { verifyLog } from '../src/log/verify.ts';
import { openState } from '../src/state/database.ts';
import { seedFor, type TestResult } from '../src/state/iterations.ts';
import { Ledger } from '../src/state/ledger.ts';
import { key, mirror, nightId, query, workspace, writer } from './helpers.ts';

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

test('database settings, constraints and dedicated writer journal', () => {
  const root = workspace();
  const { db, lock } = openState(root, nightId);
  try {
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(lock.pragma('journal_mode', { simple: true })).toBe('delete');
    expect(lock.pragma('busy_timeout', { simple: true })).toBe(0);
    expect(lock.inTransaction).toBe(true);
    expect(() => db.prepare('INSERT INTO test_results VALUES (1, ?, ?, 0, NULL)')
      .run('orphan', 'passed')).toThrow(/FOREIGN KEY/);
    expect(db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").pluck().all())
      .toEqual(['events', 'flaky_tests', 'iterations', 'side_effects', 'steps', 'test_results']);
    expect(() => new Ledger(root, 'another')).toThrow('another Nightjar is running');
  } finally {
    db.close();
    lock.close();
  }
});

test.each(['', '../escape', 'nightjar.lock', 'a/b'])('refuses unsafe night ID %s', id => {
  expect(() => new Ledger(workspace(), id)).toThrow('Invalid night ID');
});

test('preserves unsigned 32-bit seeds and reuses the stored value across reopen', () => {
  const root = workspace();
  const input = { ...key, iteration: 4 };
  const ledger = writer(root);
  const started = ledger.beginIteration(input)!;
  expect(started.seed).toBe(3427676895);
  expect(query(root, 'SELECT seed FROM iterations')).toEqual([{ seed: 3427676895 }]);
  ledger.close();
  expect(writer(root).beginIteration(input)).toEqual(started);
});

test('a corrupt ledger aborts startup and releases the writer lock without changing events', () => {
  const root = workspace();
  const ledger = writer(root);
  ledger.beginIteration(key);
  ledger.close();
  const { db, lock } = openState(root, nightId);
  db.prepare('UPDATE events SET data_json = ? WHERE seq = 1').run('{');
  db.close();
  lock.close();
  expect(() => new Ledger(root, nightId)).toThrow('SQLite log corrupt at seq 1');
  expect(query(root, 'SELECT data_json FROM events')).toEqual([{ data_json: '{' }]);
  const next = new Ledger(root, 'next-night');
  next.close();
});

test('a second write cannot change completed rows, timestamps, events or files', () => {
  const root = workspace();
  const ledger = writer(root);
  const { id } = ledger.beginIteration(key)!;
  expect(ledger.completeIteration(id, results, { junitPath: 'junit.xml' })).toBe(true);
  const snapshot = () => [
    ...query(root, 'SELECT * FROM iterations'), ...query(root, 'SELECT * FROM test_results'),
    ...query(root, 'SELECT * FROM events'), ...['run.jsonl', 'run.log', 'HEAD.json'].map(name => mirror(root, name)),
  ];
  const before = snapshot();
  expect(ledger.completeIteration(id, [], { junitPath: 'different.xml' })).toBe(false);
  expect(ledger.beginIteration(key)).toBeUndefined();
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
  first.completeIteration(first.beginIteration(key)!.id, results);
  const current = first.beginIteration(next)!;
  const before = first.head;
  expect(() => first.completeIteration(current.id, results, { beforeCommit: crash })).toThrow('simulated crash');
  first.close();
  const resumed = writer(root);
  expect(resumed.head).toEqual(before);
  expect(resumed.beginIteration(key)).toBeUndefined();
  expect(resumed.beginIteration(next)).toEqual(current);
  expect(query(root, 'SELECT status FROM iterations ORDER BY iteration_id')).toEqual([{ status: 'done' }, { status: 'running' }]);
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(2);
  expect(resumed.completeIteration(current.id, results)).toBe(true);
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(4);
  expect(query(root, "SELECT * FROM events WHERE event='iteration.done'")).toHaveLength(2);
});

test('a kill immediately after COMMIT only re-exports; the work is not repeated', () => {
  const root = workspace();
  const first = writer(root);
  const current = first.beginIteration(key)!;
  expect(() => first.completeIteration(current.id, results, { afterCommit: crash })).toThrow('simulated crash');
  expect(JSON.parse(mirror(root, 'HEAD.json')).count).toBe(1);
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(2);
  expect(query(root, 'SELECT * FROM events')).toHaveLength(2);
  expect(() => first.beginIteration(key)).toThrow('reopen');
  first.close();
  const resumed = writer(root);
  expect(resumed.beginIteration(key)).toBeUndefined();
  expect(resumed.completeIteration(current.id, results)).toBe(false);
  expect(mirror(root, 'run.log')).toContain('mirror recovered: 2 events re-exported');
  expect(query(root, 'SELECT event FROM events ORDER BY seq')).toEqual([
    { event: 'iteration.started' }, { event: 'iteration.done' }, { event: 'mirror.recovered' },
  ]);
  expect(verifyLog(join(root, 'runs', nightId))).toEqual({ ok: true, head: resumed.head });
});

test('invalid or duplicate results never leave half an iteration', () => {
  const root = workspace();
  const ledger = writer(root);
  expect(() => ledger.completeIteration(10, [])).toThrow('Unknown iteration');
  const { id } = ledger.beginIteration(key)!;
  expect(() => ledger.completeIteration(id, [...results, ...results])).toThrow(/UNIQUE/);
  expect(() => ledger.completeIteration(id, [...results, { ...results[0]!, durationMs: -1 }])).toThrow();
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(0);
  expect(ledger.head.count).toBe(1);
});

test('iteration number alone cannot collide across commits, selectors or phases', () => {
  const root = workspace();
  const ledger = writer(root);
  const keys = [key, { ...key, commitSha: 'def' }, { ...key, phase: 'patrol' }, { ...key, testSelector: 'other' }];
  for (const input of keys) {
    const { id, seed } = ledger.beginIteration(input)!;
    expect(seed).toEqual(seedFor(nightId, input));
    expect(ledger.completeIteration(id, results)).toBe(true);
  }
  expect(query(root, 'SELECT seed FROM iterations ORDER BY iteration_id')).toEqual(
    keys.map(input => ({ seed: seedFor(nightId, input) })),
  );
  expect(query(root, 'SELECT * FROM test_results')).toHaveLength(8);
});
