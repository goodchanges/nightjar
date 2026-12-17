import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { Config } from '../config.ts';
import type { Head, Observation } from '../log/events.ts';
import { RunLog, type CommitHooks } from '../log/runlog.ts';
import { reserveModel, type Grant, type ModelStep } from './budget.ts';
import { openState } from './database.ts';
import { begin, complete, type Iteration, type IterationKey, type TestResult } from './iterations.ts';

export type WitnessSlot = number | 'end';

/** One writer per workspace. The database, not the files in runs/, owns all progress. */
export class Ledger {
  readonly #db: Database.Database;
  readonly #lock: Database.Database;
  readonly #log: RunLog;
  readonly #nightId: string;

  constructor(root: string, nightId: string) {
    this.#nightId = nightId;
    const { db, lock } = openState(root, nightId);
    this.#db = db;
    this.#lock = lock;
    try {
      this.#log = new RunLog(db, join(root, 'runs', nightId));
    } catch (error) {
      this.close();
      throw error;
    }
  }

  get head(): Head {
    return this.#log.head;
  }

  observe(input: Observation): void {
    if (input.event !== 'note' && input.event !== 'subprocess') throw new Error('Invalid observation');
    this.#log.transaction(emit => emit(input));
  }

  /** Undefined means already committed: do not start a subprocess in that case. */
  beginIteration(key: IterationKey): Iteration | undefined {
    return this.#log.transaction(emit => begin(this.#db, this.#nightId, key, emit));
  }

  completeIteration(
    id: number, results: readonly TestResult[], options: CommitHooks & { junitPath?: string } = {},
  ): boolean {
    return this.#log.transaction(emit => complete(this.#db, id, results, options.junitPath, emit), options);
  }

  reserveModel(stepIndex: number, role: ModelStep, budgets: Config['budgets']): Grant | undefined {
    return this.#log.transaction(emit => reserveModel(this.#db, this.#nightId, stepIndex, role, budgets, emit));
  }

  claimWitness(slot: WitnessSlot): Head | undefined {
    const head = this.head;
    const result = this.#db.prepare(`
      INSERT INTO side_effects (idempotency_key, kind, status, result_json, created_at)
      VALUES (?, 'discord', 'pending', ?, ?) ON CONFLICT(idempotency_key) DO NOTHING
    `).run(`discord:${slot}`, JSON.stringify(head), new Date().toISOString());
    return result.changes ? head : undefined;
  }

  settleWitness(slot: WitnessSlot, ok: boolean): void {
    this.#log.transaction(emit => {
      const result = this.#db.prepare(`UPDATE side_effects SET status = ?
        WHERE idempotency_key = ? AND status = 'pending'`)
        .run(ok ? 'done' : 'failed', `discord:${slot}`);
      if (result.changes && !ok) {
        emit({ agent: 'reporter', step: 'witness', event: 'discord.failed', data: { slot: String(slot) } });
      }
    });
  }

  close(): void {
    this.#db.close();
    this.#lock.close();
  }
}
