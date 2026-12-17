import type Database from 'better-sqlite3';
import type { Config } from '../config.ts';
import type { EventInput } from '../log/events.ts';

export type ModelStep = 'detective' | 'fixer' | 'reporter';
export type Grant = { maxModelRequests: number; timeoutSec?: number };

/** Charge before dispatch. A crash cannot reset the night or reissue an uncertain turn. */
export function reserveModel(
  db: Database.Database, nightId: string, stepIndex: number, role: ModelStep,
  budgets: Config['budgets'], emit: (event: EventInput) => void,
): Grant | undefined {
  const prior = db.prepare('SELECT status FROM steps WHERE night_id = ? AND step_index = ?');
  if (prior.get(nightId, stepIndex)) return;

  // Tirion's limit is per turn, not per night. Reserve its entire possible spend.
  const used = db.prepare<[], number>(`
    SELECT COALESCE(SUM(json_extract(result_json, '$.maxModelRequests')), 0)
    FROM side_effects WHERE kind = 'model'
  `).pluck().get() ?? 0;
  const remaining = budgets.maxGeminiRequestsPerNight - used;
  const requests = Math.max(0, Math.min(remaining, role === 'fixer' ? budgets.tirionMaxModelRequests : 1));
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO steps (night_id, step_index, name, status, started_at, finished_at)
              VALUES (?, ?, ?, ?, ?, ?)`)
    .run(nightId, stepIndex, role, requests ? 'reserved' : 'budget reached', now, requests ? null : now);
  if (!requests) {
    emit({ agent: role, step: role, event: 'budget.reached', data: { stepIndex } });
    return;
  }
  const grant: Grant = { maxModelRequests: requests };
  if (role === 'fixer') grant.timeoutSec = budgets.tirionTimeoutSec;
  db.prepare(`INSERT INTO side_effects (idempotency_key, kind, status, result_json, created_at)
              VALUES (?, 'model', 'reserved', ?, ?)`)
    .run(`model:${stepIndex}`, JSON.stringify(grant), now);
  emit({ agent: role, step: role, event: 'budget.reserved', data: { stepIndex, requests } });
  return grant;
}
