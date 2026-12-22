import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type Database from 'better-sqlite3';
import {
  emptyHead, eventClock, headAfter, makeEvent, readable, verifyEvent,
  type EventInput, type Head, type LogEvent,
} from './events.ts';
import { canonicalJson } from './hash.ts';
import { ignoredSecretNames } from './redact.ts';

export type CommitHooks = { beforeCommit?: () => void; afterCommit?: () => void };
type StoredEvent = Omit<LogEvent, 'data'> & { data_json: string };
type Emit = (input: EventInput) => void;

function history(db: Database.Database): LogEvent[] {
  const events: LogEvent[] = [];
  let head = emptyHead;
  for (const { data_json, ...row } of db.prepare<[], StoredEvent>('SELECT * FROM events ORDER BY seq').iterate()) {
    try {
      const event = verifyEvent(head, { ...row, data: JSON.parse(data_json) });
      if (canonicalJson(event.data) !== data_json) throw new Error('Noncanonical event data');
      events.push(event);
      head = headAfter(event);
    } catch {
      throw new Error(`SQLite log corrupt at seq ${head.lastSeq + 1}`);
    }
  }
  return events;
}

function insert(db: Database.Database, event: LogEvent): void {
  if (!db.inTransaction) throw new Error('Event outside transaction');
  db.prepare(`INSERT INTO events (seq, ts, agent, step, event, data_json, prev_hash, hash)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(event.seq, event.ts, event.agent, event.step, event.event,
      canonicalJson(event.data), event.prev_hash, event.hash);
}

function atomicWrite(path: string, content: string): void {
  writeFileSync(`${path}.tmp`, content, { flush: true });
  renameSync(`${path}.tmp`, path);
}

function read(path: string): Buffer | undefined {
  return existsSync(path) ? readFileSync(path) : undefined;
}

function line(event: LogEvent): string {
  return canonicalJson(event) + '\n';
}

function headLine(head: Head): string {
  return canonicalJson(head) + '\n';
}

function damage(actual: Buffer, expected: Buffer) {
  // The first divergent byte (EOF for a truncation), not a JS character index.
  let byteOffset = 0;
  const end = Math.min(actual.length, expected.length);
  while (byteOffset < end && actual[byteOffset] === expected[byteOffset]) byteOffset++;
  const partialBytes = actual.length - actual.lastIndexOf(0x0a) - 1;
  return { byteOffset, partialBytes, bytesCutOff: Math.max(0, expected.length - actual.length) };
}

export class RunLog {
  readonly #db: Database.Database;
  readonly #jsonl: string;
  readonly #log: string;
  readonly #headFile: string;
  readonly #timestamp: () => string;
  #head: Head = emptyHead;
  #dirty = false;

  constructor(db: Database.Database, dir: string, timezone = 'UTC') {
    this.#db = db;
    this.#timestamp = eventClock(timezone);
    this.#jsonl = join(dir, 'run.jsonl');
    this.#log = join(dir, 'run.log');
    this.#headFile = join(dir, 'HEAD.json');
    const events = history(db);
    const last = events.at(-1);
    if (last) this.#head = headAfter(last);
    mkdirSync(dir, { recursive: true });
    this.#reconcile(events);
    this.#warnShortSecrets(events);
  }

  #warnShortSecrets(events: LogEvent[]): void {
    const warned = new Set(events.filter(e => e.event === 'redaction.ignored').map(e => e.data.name));
    const names = ignoredSecretNames().filter(name => !warned.has(name));
    if (!names.length) return;
    this.transaction(emit => {
      for (const name of names) {
        emit({ agent: 'nightjar', step: 'startup', event: 'redaction.ignored', data: { name } });
      }
    });
  }

  get head(): Head {
    return { ...this.#head };
  }

  /** Derived views are replaceable on resume; they are never inputs to the evidence chain. */
  writeReport(markdown: string, html: string, failures: string): void {
    const dir = dirname(this.#jsonl);
    atomicWrite(join(dir, 'verification-failures.md'), failures);
    atomicWrite(join(dir, 'morning-report.md'), markdown);
    atomicWrite(join(dir, 'morning-report.html'), html);
  }

  transaction<T>(work: (emit: Emit) => T, hooks: CommitHooks = {}): T {
    if (this.#dirty || this.#db.inTransaction) throw new Error('Log not ready; reopen the ledger');
    const pending: LogEvent[] = [];
    let next = this.#head;
    const result = this.#db.transaction(() => {
      const value = work(input => {
        const event = makeEvent(next, input, this.#timestamp());
        insert(this.#db, event);
        pending.push(event);
        next = headAfter(event);
      });
      hooks.beforeCommit?.();
      return value;
    })();
    // SQLite has committed. Never retry the work if exporting (or this hook) fails.
    this.#head = next;
    this.#dirty = true;
    hooks.afterCommit?.();
    for (const event of pending) {
      appendFileSync(this.#jsonl, line(event));
      appendFileSync(this.#log, readable(event));
    }
    if (pending.length) atomicWrite(this.#headFile, headLine(next));
    this.#dirty = false;
    return result;
  }

  #reconcile(events: LogEvent[]): void {
    const jsonl = read(this.#jsonl);
    const log = read(this.#log);
    const head = read(this.#headFile);
    const expected = Buffer.from(events.map(line).join(''));
    const jsonlChanged = !jsonl?.equals(expected);
    const logChanged = !log?.equals(Buffer.from(events.map(readable).join('')));
    const headChanged = !head?.equals(Buffer.from(headLine(this.#head)));
    if (!jsonlChanged && !logChanged && !headChanged) return;
    if (events.length || jsonl || log || head) {
      if (!events.length && (jsonl?.length || log?.length)) {
        throw new Error('Refusing to overwrite a nonempty mirror without SQLite history');
      }
      const recovery = makeEvent(this.#head, {
        agent: 'nightjar', step: 'startup', event: 'mirror.recovered',
        data: {
          reExported: events.length, ...damage(jsonl ?? Buffer.alloc(0), expected),
          jsonlChanged, logChanged, headChanged,
        },
      }, this.#timestamp());
      // Preserve evidence even if killed partway through replacing the files.
      this.#db.transaction(() => insert(this.#db, recovery))();
      events.push(recovery);
      this.#head = headAfter(recovery);
    }
    atomicWrite(this.#jsonl, events.map(line).join(''));
    atomicWrite(this.#log, events.map(readable).join(''));
    atomicWrite(this.#headFile, headLine(this.#head));
  }
}
