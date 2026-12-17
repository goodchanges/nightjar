import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, truncateSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, onTestFinished, test, vi } from 'vitest';
import { main } from '../src/cli.ts';
import type { LogEvent } from '../src/log/events.ts';
import { canonicalJson } from '../src/log/hash.ts';
import { RunLog } from '../src/log/runlog.ts';
import { verifyLog } from '../src/log/verify.ts';
import { openState } from '../src/state/database.ts';
import { nightId, workspace } from './helpers.ts';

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
    dir, db, heads, head: log.head, jsonl: join(dir, 'run.jsonl'),
    text: join(dir, 'run.log'), headFile: join(dir, 'HEAD.json'),
  };
}

function cli(dir: string, ...args: string[]) {
  const path = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
  return spawnSync(process.execPath, [path, 'verify-log', dir, ...args], { cwd: dir, encoding: 'utf8', timeout: 5000 });
}

test('independently recomputes the chain, including prev_hash in the canonical body', () => {
  const { dir, db, head, jsonl } = sample();
  let previous = '0'.repeat(64);
  for (const line of readFileSync(jsonl, 'utf8').trimEnd().split('\n')) {
    const { hash, ...body } = JSON.parse(line) as LogEvent;
    expect(body.prev_hash).toBe(previous);
    expect(hash).toBe(createHash('sha256').update(previous + canonicalJson(body)).digest('hex'));
    previous = hash;
  }
  expect(previous).toBe(head.lastHash);
  expect(new RunLog(db, dir).head).toEqual(head);
  const print = vi.fn();
  expect(main(['verify-log', dir, '--expect-count', '3', '--expect-hash', previous], print)).toBe(0);
  expect(print).toHaveBeenCalledWith('OK');
  expect(cli(dir)).toMatchObject({ status: 0, stdout: 'OK\n' });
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
  const { dir, jsonl } = sample();
  const tampered = readFileSync(jsonl, 'utf8').replace('second', 'edited');
  writeFileSync(jsonl, tampered);
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 2 });
  expect(cli(dir)).toMatchObject({ status: 1, stdout: 'first bad seq: 2\n' });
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
  const { dir, jsonl, headFile, heads, head } = sample();
  const prefix = readFileSync(jsonl, 'utf8').split('\n').slice(0, 2).join('\n') + '\n';
  writeFileSync(jsonl, prefix);
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 3 });
  writeFileSync(headFile, JSON.stringify(heads[1]));
  expect(verifyLog(dir).ok).toBe(true);
  expect(cli(dir, '--expect-count', '3', '--expect-hash', head.lastHash))
    .toMatchObject({ status: 1, stdout: 'first bad seq: 3\n' });
  expect(verifyLog(dir, { hash: head.lastHash }).ok).toBe(false);
  expect(main(['verify-log', dir, '--expect-count', '3'], vi.fn())).toBe(1);
});

test('a missing readable file or corrupt head triggers a full audited rebuild', () => {
  const { dir, db, text, headFile } = sample();
  unlinkSync(text);
  writeFileSync(headFile, '{');
  expect(verifyLog(dir)).toEqual({ ok: false, seq: 3 });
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
    expect(print).toHaveBeenCalledWith(expect.stringContaining('Usage:'));
  },
);
