import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { emptyHead, headAfter, headSchema, verifyEvent, type Head } from './events.ts';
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

/** Read-only, including on a broken or missing mirror. Never open or repair a ledger here. */
export function verifyLog(dir: string, expected: Expected = {}): Verification {
  let head = emptyHead;
  try {
    const lines = readFileSync(join(dir, 'run.jsonl'), 'utf8').split('\n');
    const partial = lines.pop();
    for (const line of lines) {
      const event = verifyEvent(head, JSON.parse(line));
      if (canonicalJson(event) !== line) return { ok: false, seq: head.lastSeq + 1 };
      head = headAfter(event);
    }
    if (partial) return { ok: false, seq: head.lastSeq + 1 };
  } catch {
    return { ok: false, seq: head.lastSeq + 1 };
  }
  try {
    const stored = headSchema.parse(JSON.parse(readFileSync(join(dir, 'HEAD.json'), 'utf8')));
    const seq = mismatch(head, stored, expected);
    return seq === undefined ? { ok: true, head } : { ok: false, seq };
  } catch {
    return { ok: false, seq: Math.max(1, head.lastSeq) };
  }
}
