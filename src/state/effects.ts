import type Database from 'better-sqlite3';
import { localIdentity, redact } from '../log/redact.ts';

/** A pending external operation must be reconciled with its destination before retrying. */
export class Effects {
  readonly #db: Database.Database;

  constructor(db: Database.Database) { this.#db = db; }

  start(key: string, kind: string): boolean {
    return Boolean(this.#db.prepare(`INSERT INTO side_effects VALUES (?, ?, 'pending', NULL, ?)
      ON CONFLICT(idempotency_key) DO NOTHING`).run(localIdentity(key), kind, new Date().toISOString()).changes);
  }

  pending(key: string): boolean {
    return Boolean(this.#db.prepare(`SELECT 1 FROM side_effects WHERE idempotency_key=? AND status='pending'`)
      .get(localIdentity(key)));
  }

  get<T>(key: string): T | undefined {
    const value = this.#db.prepare<[string], string>(`SELECT result_json FROM side_effects
      WHERE idempotency_key=? AND status='done'`).pluck().get(localIdentity(key));
    return value === undefined ? undefined : JSON.parse(value);
  }

  finish(key: string, value: unknown): void {
    const json = JSON.stringify(value, (_, v) => typeof v === 'string' ? redact(v) : v);
    const result = this.#db.prepare(`UPDATE side_effects SET status='done', result_json=?
      WHERE idempotency_key=? AND status='pending'`).run(json, localIdentity(key));
    if (!result.changes) throw new Error('No pending operation');
  }
}
