import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, symlinkSync, truncateSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, onTestFinished, test, vi } from 'vitest';
import { main } from '../src/cli.ts';
import { emptyHead, verifyEvent, type LogEvent } from '../src/log/events.ts';
import { canonicalJson } from '../src/log/hash.ts';
import { RunLog } from '../src/log/runlog.ts';
import { verifyLog } from '../src/log/verify.ts';
import { openState } from '../src/state/database.ts';
import { Night } from '../src/night.ts';
import { mirror, nightId, workspace, writer } from './helpers.ts';

// Damage only a disposable, explicitly addressed mirror, never a repository run.
function sample() {
  const root = workspace();
  const dir = join(root, 'scratch-mirror');
  const { db, lock } = openState(root, nightId);
  onTestFinished(() => { db.close(); lock.close(); });
  const log = new RunLog(db, dir);
  const heads = ['first', 'second', 'third 🌙'].map(message => {
    log.transaction(emit => emit({ agent: 'scout', step: 'survey', event: 'note', data: { message } }));
    return log.head;
  });
  return {
    root, dir, db, heads, head: log.head, jsonl: join(dir, 'run.jsonl'),
    check: (...args: string[]) => check(root, 'scratch-mirror', ...args),
    text: join(dir, 'run.log'), headFile: join(dir, 'HEAD.json'),
  };
}

function check(runs: string, ...args: string[]) {
  let stdout = '';
  const status = main(['verify-log', ...args], line => { stdout += `${line}\n`; }, runs);
  return { status, stdout };
}

test('the CLI verifies both ID forms from cwd, not an absolute path to the same night', () => {
  const root = workspace();
  const ledger = writer(root);
  ledger.observe({ agent: 'scout', step: 'survey', event: 'note', data: { message: 'working' } });
  const head = ledger.head;
  const path = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
  const cli = (...args: string[]) => spawnSync(process.execPath, [path, 'verify-log', ...args], {
    cwd: root, encoding: 'utf8', timeout: 5000,
  });
  expect(cli(nightId, '--expect-count', '1', '--expect-hash', head.lastHash)).toMatchObject({ status: 0, stdout: 'OK\n' });
  expect(cli(`runs/${nightId}`)).toMatchObject({ status: 0, stdout: 'OK\n' });
  expect(cli(`runs/${nightId}/`)).toMatchObject({ status: 0, stdout: 'OK\n' });
  expect(cli(nightId, '--expect-count', '0')).toMatchObject({ status: 1, stdout: 'first bad seq: 1\n' });
  expect(cli(join(root, 'runs', nightId))).toMatchObject({ status: 2, stdout: expect.stringMatching(/invalid night ID/i) });
  expect(JSON.parse(mirror(root, 'HEAD.json'))).toEqual(head);
});

test('verify-log rejects invalid IDs, non-directories and unknown nights without creating anything', () => {
  const root = workspace();
  const runs = join(root, 'runs');
  for (const input of ['..', 'runs/..', '../escape', 'runs/../escape', 'runs//x', 'runs/x//', 'x/', 'runs/../', 'runs//x/', './x', 'x\\y',
    'runs/Nightjar.Lock', 'a'.repeat(129)]) {
    expect(check(runs, input), input).toMatchObject({ status: 2, stdout: expect.stringMatching(/invalid night ID/i) });
  }
  expect(check(runs, 'missing')).toMatchObject({ status: 2, stdout: expect.stringMatching(/unknown night/i) });
  expect(existsSync(runs)).toBe(false);
  expect(existsSync(join(root, 'state'))).toBe(false);
  writer(root);
  expect(check(runs, nightId.toUpperCase())).toMatchObject({ status: 2, stdout: expect.stringMatching(/unknown night/i) });
  expect(check(root, 'nightjar.config.json')).toMatchObject({ status: 2, stdout: expect.stringMatching(/unknown night/i) });
});

test('verify-log rejects symlinks at the runs directory, night and individual evidence files', () => {
  const { root, dir, check: checkMirror } = sample();
  const link = join(workspace(), 'linked-runs');
  symlinkSync(root, link);
  symlinkSync(dir, join(root, 'alias'));
  const refused = { status: 2, stdout: expect.stringMatching(/symbolic link/i) };
  expect(check(link, 'scratch-mirror')).toMatchObject(refused);
  expect(check(root, 'runs/alias')).toMatchObject(refused);
  expect(check(root, 'runs/alias/')).toMatchObject(refused);
  for (const file of ['run.jsonl', 'run.log', 'HEAD.json']) {
    const path = join(dir, file);
    const bytes = readFileSync(path);
    const target = join(root, file);
    writeFileSync(target, bytes);
    unlinkSync(path);
    symlinkSync(target, path);
    expect(checkMirror(), file).toMatchObject(refused);
    unlinkSync(path);
    writeFileSync(path, bytes);
  }
});

test.each([
  ['Asia/Kolkata', '2026-12-21T17:35:01.123Z', '2026-12-21T23:05:01.123+05:30'],
  ['UTC', '2026-12-21T00:00:00.007Z', '2026-12-21T00:00:00.007+00:00'],
  ['America/New_York', '2026-07-01T03:00:00.000Z', '2026-06-30T23:00:00.000-04:00'],
  ['America/New_York', '2026-12-21T03:00:00.000Z', '2026-12-20T22:00:00.000-05:00'],
])('records the configured local clock and offset for %s at %s', (timezone, utc, ts) => {
  vi.useFakeTimers();
  onTestFinished(() => { vi.useRealTimers(); });
  vi.setSystemTime(new Date(utc));
  const root = workspace({ timezone });
  const night = new Night(root, nightId);
  night.ledger.observe({ agent: 'scout', step: 'survey', event: 'note', data: { message: 'working' } });
  night.finish(vi.fn());
  expect(JSON.parse(mirror(root, 'run.jsonl')).ts).toBe(ts);
  expect(mirror(root, 'run.log')).toBe(`${ts.slice(11, 19)} scout: working\n`);
  expect(verifyLog(join(root, 'runs', nightId)).ok).toBe(true);
});

test('even a correctly rehashed event must have a numeric ISO offset', () => {
  const { jsonl } = sample();
  const original = JSON.parse(readFileSync(jsonl, 'utf8').split('\n')[0]!) as LogEvent;
  for (const suffix of ['Z', '', '+0530', '+24:00', '-05:60']) {
    const { hash, ...body } = { ...original, ts: `2026-12-21T23:05:01.123${suffix}` };
    const changed = { ...body, hash: createHash('sha256').update(body.prev_hash + canonicalJson(body)).digest('hex') };
    expect(changed.hash).not.toBe(hash);
    expect(() => verifyEvent(emptyHead, changed)).toThrow('Bad event at seq 1');
  }
});

test('independently recomputes the chain, including prev_hash in the canonical body', () => {
  const { dir, db, head, jsonl, check } = sample();
  let previous = '0'.repeat(64);
  for (const line of readFileSync(jsonl, 'utf8').trimEnd().split('\n')) {
    const { hash, ...body } = JSON.parse(line) as LogEvent;
    expect(body.prev_hash).toBe(previous);
    expect(hash).toBe(createHash('sha256').update(previous + canonicalJson(body)).digest('hex'));
    previous = hash;
  }
  expect(previous).toBe(head.lastHash);
  expect(new RunLog(db, dir).head).toEqual(head);
  expect(check('--expect-count', '3', '--expect-hash', previous)).toEqual({ status: 0, stdout: 'OK\n' });
  expect(check()).toEqual({ status: 0, stdout: 'OK\n' });
});

test('preserves torn byte evidence even in the middle of a UTF-8 character', () => {
  const { dir, db, jsonl, text } = sample();
  const original = readFileSync(jsonl);
  const offset = original.indexOf('🌙') + 1;
  const prefix = original.subarray(0, offset);
  truncateSync(jsonl, offset);
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 3 });
  const restored = new RunLog(db, dir);
  const bytes = readFileSync(jsonl);
  expect(bytes.subarray(0, original.length).equals(original)).toBe(true);
  const event = JSON.parse(bytes.subarray(original.length).toString()) as LogEvent;
  expect(event.data).toMatchObject({
    reExported: 3, byteOffset: offset, bytesCutOff: original.length - offset,
    partialBytes: offset - prefix.lastIndexOf(0x0a) - 1, jsonlChanged: true,
  });
  expect(readFileSync(text, 'utf8')).toContain('mirror recovered: 3 events re-exported');
  expect(restored.head.count).toBe(4);
  expect(verifyLog(dir)).toEqual({ ok: true, head: restored.head });
});

test('detects a changed middle event before a valid tail; verification never repairs', () => {
  const { dir, jsonl, check } = sample();
  const tampered = readFileSync(jsonl, 'utf8').replace('second', 'edited');
  writeFileSync(jsonl, tampered);
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 2 });
  expect(check()).toEqual({ status: 1, stdout: 'first bad seq: 2\n' });
  expect(readFileSync(jsonl, 'utf8')).toBe(tampered);
});

test('a gap in the middle is found by sequence and repaired from the authoritative rows', () => {
  const { db, dir, jsonl } = sample();
  const original = readFileSync(jsonl, 'utf8');
  const lines = original.split('\n');
  lines.splice(1, 1);
  writeFileSync(jsonl, lines.join('\n'));
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 2 });
  const recovered = new RunLog(db, dir);
  expect(readFileSync(jsonl, 'utf8').startsWith(original)).toBe(true);
  expect(verifyLog(dir)).toEqual({ ok: true, head: recovered.head });
});

test('a deleted tail fails HEAD and a rolled back HEAD still fails independent CLI expectations', () => {
  const { dir, jsonl, text, headFile, heads, head, check } = sample();
  const prefix = readFileSync(jsonl, 'utf8').split('\n').slice(0, 2).join('\n') + '\n';
  writeFileSync(jsonl, prefix);
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 3 });
  writeFileSync(headFile, JSON.stringify(heads[1]));
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 3 });
  writeFileSync(text, readFileSync(text, 'utf8').split('\n').slice(0, 2).join('\n') + '\n');
  expect(verifyLog(dir).ok).toBe(true);
  expect(check('--expect-count', '3', '--expect-hash', head.lastHash))
    .toMatchObject({ status: 1, stdout: 'first bad seq: 3\n' });
  expect(verifyLog(dir, { hash: head.lastHash }).ok).toBe(false);
  expect(check('--expect-count', '3').status).toBe(1);
});

test.each([
  ['edited', 2], ['truncated', 3], ['missing', 1], ['extra', 4],
] as const)('verify-log names the first bad seq for %s run.log without repairing it', (damage, seq) => {
  const { dir, text, check } = sample();
  const original = readFileSync(text, 'utf8');
  if (damage === 'edited') writeFileSync(text, original.replace('second', 'edited'));
  if (damage === 'truncated') truncateSync(text, Buffer.byteLength(original) - 1);
  if (damage === 'missing') unlinkSync(text);
  if (damage === 'extra') writeFileSync(text, original + 'extra\n');
  expect(verifyLog(dir)).toEqual({ ok: false, seq });
  expect(check()).toEqual({ status: 1, stdout: `first bad seq: ${seq}\n` });
  expect(verifyLog(dir)).toEqual({ ok: false, seq });
});

test('a missing readable file or corrupt head triggers a full audited rebuild', () => {
  const { dir, db, text, headFile } = sample();
  writeFileSync(headFile, '{');
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 3 });
  unlinkSync(text);
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 1 });
  const restored = new RunLog(db, dir);
  expect(verifyLog(dir)).toEqual({ ok: true, head: restored.head });
  expect(readFileSync(text, 'utf8').trim().split('\n')).toHaveLength(4);
});

test('refuses to export corrupt database events or erase orphaned evidence', () => {
  const { db, dir, jsonl } = sample();
  const original = readFileSync(jsonl, 'utf8');
  db.prepare('UPDATE events SET hash = ? WHERE seq = 2').run('0'.repeat(64));
  expect(() => new RunLog(db, dir)).toThrow('SQLite log corrupt at seq 2');
  db.exec('DELETE FROM events');
  expect(() => new RunLog(db, dir)).toThrow('without SQLite history');
  expect(readFileSync(jsonl, 'utf8')).toEqual(original);
});

test.each([[], ['--unknown'], ['verify-log', '.', '--expect-count', '-1'], ['verify-log', '.', '--expect-hash', 'bad']])(
  'CLI rejects malformed arguments %j', (...args) => {
    const print = vi.fn();
    expect(main(args, print)).toBe(2);
    expect(print).toHaveBeenCalledWith(expect.stringMatching(/Usage: nightjar verify-log .*<nightId>.*runs\/<nightId>/));
  },
);
