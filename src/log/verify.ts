import { closeSync, constants, lstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isNightId } from '../state/database.ts';
import { emptyHead, headAfter, headSchema, readable, verifyEvent, type Head } from './events.ts';
import { canonicalJson } from './hash.ts';

export type Expected = { count?: number; hash?: string };
export type Verification = { ok: true; head: Head } | { ok: false; seq: number };

function mismatch(head: Head, stored: Head, expected: Expected): number | undefined {
  const counts = [stored.count, stored.lastSeq, expected.count ?? head.count];
  if (counts.some(n => n !== head.count)) return Math.min(head.count, ...counts) + 1;
  if (stored.lastHash !== head.lastHash || (expected.hash && expected.hash !== head.lastHash)) {
    return Math.max(1, head.lastSeq);
  }
}

/** The argument selects an existing directory entry; it is never part of a filesystem path. */
export function verifyNight(runs: string, input: string, expected: Expected): Verification | { error: string } {
  const id = input.startsWith('runs/') ? input.slice(5).replace(/\/$/, '') : input;
  if (!isNightId(id)) return { error: 'Invalid night ID. Use <nightId> or runs/<nightId>.' };
  const unknown = { error: 'Unknown night ID. Expected a directory under runs; symbolic links are not allowed.' };
  if (!lstatSync(runs, { throwIfNoEntry: false })?.isDirectory()) return unknown;
  const entry = readdirSync(runs, { withFileTypes: true }).find(item => item.isDirectory() && item.name === id);
  if (!entry) return unknown;
  const dir = join(runs, entry.name);
  for (const name of ['run.jsonl', 'run.log', 'HEAD.json']) {
    const file = lstatSync(join(dir, name), { throwIfNoEntry: false });
    if (file && !file.isFile()) return { error: 'Expected regular log files, not symbolic links.' };
  }
  return verifyLog(dir, expected);
}

function readEvidence(dir: string, name: string): Buffer {
  // A file replaced with a link after the directory check must not be followed either.
  const fd = openSync(join(dir, name), constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

/** Read-only, including on a broken or missing mirror. Never open or repair a ledger here. */
export function verifyLog(dir: string, expected: Expected = {}): Verification {
  let head = emptyHead;
  try {
    const lines = readEvidence(dir, 'run.jsonl').toString('utf8').split('\n');
    const partial = lines.pop();
    const log = readEvidence(dir, 'run.log');
    let offset = 0;
    for (const line of lines) {
      const event = verifyEvent(head, JSON.parse(line));
      const bytes = Buffer.from(readable(event));
      if (canonicalJson(event) !== line || !log.subarray(offset, offset + bytes.length).equals(bytes)) {
        return { ok: false, seq: event.seq };
      }
      offset += bytes.length;
      head = headAfter(event);
    }
    if (partial || offset !== log.length) return { ok: false, seq: head.lastSeq + 1 };
  } catch {
    return { ok: false, seq: head.lastSeq + 1 };
  }
  try {
    const stored = headSchema.parse(JSON.parse(readEvidence(dir, 'HEAD.json').toString('utf8')));
    const seq = mismatch(head, stored, expected);
    return seq === undefined ? { ok: true, head } : { ok: false, seq };
  } catch {
    return { ok: false, seq: Math.max(1, head.lastSeq) };
  }
}
