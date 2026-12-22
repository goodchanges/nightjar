import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import type { RunLog } from '../log/runlog.ts';
import { localIdentity } from '../log/redact.ts';
import { isPrivateDirectory } from '../tools/private-directory.ts';
import { isNightId } from './database.ts';

export const steps = ['survey', 'classify', 'investigate', 'fix', 'verify', 'patrol', 'report'] as const;
export type Step = typeof steps[number];
type Plan = { commitSha: string; selector: string; planned: number; fingerprint: string };
type Progress = {
  nightId: string; planned: number; created: string; step: string; lifecycle: string;
  done: number; pending: number; infra: number; findings: number;
};

function lifecycle(db: Database.Database) {
  return db.prepare<[], string>(`SELECT event FROM events
    WHERE event IN ('shift.started','shift.ended','shift.shutdown') ORDER BY seq DESC LIMIT 1`).pluck().get();
}

function progress(db: Database.Database): Progress | undefined {
  if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE name = 'shift_plan'").get()) return;
  const plan = db.prepare<[], Pick<Progress, 'nightId' | 'planned' | 'created'>>(
    'SELECT night_id AS nightId, planned, created_at AS created FROM shift_plan').get();
  if (!plan) return;
  const counts = db.prepare<[], Pick<Progress, 'done' | 'pending' | 'infra' | 'findings'>>(`
    SELECT count(*) FILTER (WHERE status='done') AS done, count(*) FILTER (WHERE status='running') AS pending,
      count(*) FILTER (WHERE status='infra') AS infra, (SELECT count(*) FROM flaky_tests) AS findings
    FROM iterations JOIN shift_plan USING(night_id, commit_sha, test_selector) WHERE phase = 'survey'`).get()!;
  const step = db.prepare<[], string>('SELECT name FROM steps ORDER BY step_index DESC LIMIT 1').pluck().get();
  return { ...plan, ...counts, step: step ?? 'survey', lifecycle: lifecycle(db) ?? 'unknown' };
}

export function readProgress(root: string, nightId?: string): Progress | undefined {
  const dir = join(root, 'state');
  if (!isPrivateDirectory(dir)) return;
  let latest: Progress | undefined;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.db')) continue;
    const id = entry.name.slice(0, -3);
    if (!isNightId(id) || (nightId !== undefined && id !== nightId)) continue;
    const db = new Database(join(dir, entry.name), { readonly: true });
    try {
      const data = db.transaction(() => progress(db))();
      if (data?.nightId === id && (!latest || data.created > latest.created)) latest = data;
    } finally { db.close(); }
  }
  return latest;
}

export function describe(data: Progress): string {
  const phase = data.lifecycle === 'shift.ended' ? 'shift ended' : data.lifecycle === 'shift.shutdown' ? 'clean shutdown' : 'open';
  return `${data.nightId}: ${phase}; step ${data.step}; survey ${data.done}/${data.planned} done, `
    + `${data.pending} in flight, ${data.infra} infra; ${data.findings} classified`;
}

export class ShiftStore {
  readonly #db: Database.Database;
  readonly #log: RunLog;
  readonly #nightId: string;

  constructor(db: Database.Database, log: RunLog, nightId: string) {
    this.#db = db;
    this.#log = log;
    this.#nightId = nightId;
  }

  start(plan: Plan, index: number): boolean {
    const prior = lifecycle(this.#db);
    const saved = this.#db.prepare<[], string>('SELECT fingerprint FROM shift_plan').pluck().get();
    if (saved && saved !== plan.fingerprint) throw new Error('Night plan changed');
    if (prior === 'shift.ended') return false;
    this.#log.transaction(emit => {
      if (!saved) this.#db.prepare('INSERT INTO shift_plan VALUES (?, ?, ?, ?, ?, ?)')
        .run(this.#nightId, localIdentity(plan.commitSha), plan.selector, plan.planned, plan.fingerprint, new Date().toISOString());
      const agent = 'nightjar';
      const step = 'startup';
      if (prior === 'shift.started') emit({ agent, step, event: 'note', data: { message: 'process stopped' } });
      emit({ agent, step, event: 'shift.started', data: {} });
      if (prior) emit({ agent, step, event: 'note', data: { message: `picked up again from step ${index} of ${steps.length}` } });
    });
    return true;
  }

  step(name: Step, status: 'running' | 'done') {
    const now = new Date().toISOString();
    this.#log.transaction(emit => {
      this.#db.prepare(`INSERT INTO steps VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(night_id, step_index) DO UPDATE SET status=excluded.status, finished_at=excluded.finished_at`)
        .run(this.#nightId, steps.indexOf(name) + 1, name, status, now, status === 'running' ? null : now);
      const message = `${name} ${status}`;
      emit({ agent: 'nightjar', step: name, event: 'note', data: { message } });
    });
  }

  progress() { return progress(this.#db)!; }

  finish(ended: boolean) {
    this.#log.transaction(emit => {
      emit({ agent: 'nightjar', step: 'shutdown', event: ended ? 'shift.ended' : 'shift.shutdown', data: {} });
      // Read the just-written lifecycle and commit the final line with it, even across a crash.
      if (ended) emit({ agent: 'nightjar', step: 'report', event: 'note', data: { message: describe(this.progress()) } });
    });
  }
}
