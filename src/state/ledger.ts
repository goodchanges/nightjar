import { join } from 'node:path';
import type Database from 'better-sqlite3';
import type { Config } from '../config.ts';
import type { Head, Observation } from '../log/events.ts';
import { RunLog, type CommitHooks } from '../log/runlog.ts';
import {
  interruptModels, reserveModel, settleModel, type ModelStep, type Reservation, type Settlement, type SettlementResult,
} from './budget.ts';
import { openState } from './database.ts';
import { Repairs } from './repairs.ts';
import { Effects } from './effects.ts';
import { ScoutStore } from './scout.ts';
import { ShiftStore } from './shift.ts';
import { VerificationStore } from './verification.ts';
import { ReportStore } from './report.ts';
import { begin, complete, type Iteration, type IterationAgent, type IterationKey, type TestResult } from './iterations.ts';

export type WitnessSlot = number | 'end';

/** One writer per workspace. The database, not the files in runs/, owns all progress. */
export class Ledger {
  readonly scout: ScoutStore;
  readonly repairs: Repairs;
  readonly effects: Effects;
  readonly shift: ShiftStore;
  readonly verification: VerificationStore;
  readonly report: ReportStore;
  readonly #db: Database.Database;
  readonly #lock: Database.Database;
  readonly #log: RunLog;
  readonly #nightId: string;

  constructor(root: string, nightId: string, timezone: string) {
    this.#nightId = nightId;
    const { db, lock } = openState(root, nightId);
    this.#db = db;
    this.#lock = lock;
    try {
      this.#log = new RunLog(db, join(root, 'runs', nightId), timezone);
      this.scout = new ScoutStore(db, this.#log, nightId);
      this.repairs = new Repairs(db, this.#log);
      this.effects = new Effects(db);
      this.shift = new ShiftStore(db, this.#log, nightId);
      this.verification = new VerificationStore(db, this.#log);
      this.report = new ReportStore(db, this.#log);
      this.interruptModels();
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
  beginIteration(key: IterationKey, agent: IterationAgent): Iteration | undefined {
    return this.#log.transaction(emit => begin(this.#db, this.#nightId, key, agent, emit));
  }

  completeIteration(
    id: number, results: readonly TestResult[], options: CommitHooks & { agent: IterationAgent; junitPath?: string },
  ): boolean {
    return this.#log.transaction(emit => complete(this.#db, id, results, options, emit), options);
  }

  interruptModels(): void {
    this.#log.transaction(emit => interruptModels(this.#db, emit));
  }

  reserveModel(role: ModelStep, workKey: string, budgets: Config['budgets']): Reservation {
    return this.#log.transaction(emit => reserveModel(this.#db, role, workKey, budgets, emit));
  }

  settleModel(role: ModelStep, workKey: string, attempt: number, outcome: Settlement): SettlementResult {
    const settled = this.#log.transaction(emit => settleModel(this.#db, role, workKey, attempt, outcome, emit));
    // Propagate encoding errors only after the failure and its event have committed.
    if ('error' in settled) throw settled.error;
    return settled;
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
