import type Database from 'better-sqlite3';
import { configSchema, type Config } from '../config.ts';
import type { EventInput } from '../log/events.ts';
import { canonicalJson, sha256 } from '../log/hash.ts';
import { localIdentity, redact } from '../log/redact.ts';

type Budgets = Config['budgets'];
type Emit = (event: EventInput) => void;
// A fallback is another attempt on the same work key, never an independent role.
export type ModelStep = Exclude<keyof Budgets['models'], 'detectiveFallback'>;
// Enforce at reservation time, including failed and interrupted turns from earlier processes.
export function attemptLimit(role: ModelStep, budgets: Budgets) {
  return role === 'detective' ? Math.min(2, budgets.maxAttemptsPerWorkKey) : budgets.maxAttemptsPerWorkKey;
}
export type ModelResult = string | number | boolean | null | readonly ModelResult[] | { [key: string]: ModelResult };
export type Grant = {
  status: 'granted'; attempt: number; model: keyof Budgets['pools']; maxModelRequests: number; timeoutSec?: number;
};
export type Done = { status: 'done'; result: ModelResult };
export type Settlement = Done | { status: 'failed' };
export type SettlementResult = Settlement | { status: 'stale' };
type NoDispatch = Done | { status: 'budget-reached' } | { status: 'attempts-exhausted' };
export type Reservation = Grant | NoDispatch;
export type ModelOutcome = NoDispatch | { status: 'interrupted' };

type Stored = Omit<Grant, 'status'> & { role: ModelStep; workKey: string; result?: ModelResult };
type Row = { status: string; result_json: string };

// Hash the unbounded key, not its display text. Delimiters and glob characters are data.
function prefix(role: ModelStep, workKey: string): string {
  return `model:${role}:${sha256(workKey)}:`;
}

function safeResult(value: ModelResult): ModelResult {
  if (typeof value === 'string') return redact(value);
  if (Array.isArray(value)) return value.map(safeResult);
  if (value === null || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [redact(key), safeResult(item)]));
}

/** On writer takeover or shift end, unfinished dispatches remain charged. */
export function interruptModels(db: Database.Database, emit: Emit): void {
  const interrupted = db.prepare<[], string>(`UPDATE side_effects SET status = 'interrupted'
    WHERE kind = 'model' AND status = 'reserved' RETURNING result_json`).pluck().all();
  for (const json of interrupted) {
    const { role, workKey, attempt, model } = JSON.parse(json) as Stored;
    emit({ agent: role, step: role, event: 'budget.interrupted', data: { workKey, attempt, model } });
  }
}

function spent(db: Database.Database, model: Grant['model']): number {
  // Every status counts: neither a failure nor a crash proves that requests were unused.
  return db.prepare<[string], number>(`
    SELECT COALESCE(SUM(json_extract(result_json, '$.maxModelRequests')), 0)
    FROM side_effects WHERE kind = 'model' AND json_extract(result_json, '$.model') = ?
  `).pluck().get(model) ?? 0;
}

export function reserveModel(
  db: Database.Database, role: ModelStep, workKey: string, limits: Budgets, emit: Emit,
): Reservation {
  const budgets = configSchema.shape.budgets.parse(limits);
  const key = prefix(role, workKey);
  const row = db.prepare<[string], Row>(`SELECT status, result_json FROM side_effects
    WHERE kind = 'model' AND idempotency_key GLOB ? ORDER BY json_extract(result_json, '$.attempt') DESC LIMIT 1`)
    .get(`${key}*`);
  if (row?.status === 'reserved') throw new Error('Model work already in progress');
  const previous: Stored | undefined = row && JSON.parse(row.result_json);
  const model = budgets.models[role];
  const context = { agent: role, step: role };
  if (row?.status === 'done' && previous?.result !== undefined) {
    emit({ ...context, event: 'budget.reused', data: { workKey, model, attempt: previous.attempt } });
    return { status: 'done', result: previous.result };
  }
  const attempt = (previous?.attempt ?? 0) + 1;
  if (attempt > attemptLimit(role, budgets)) {
    emit({ ...context, event: 'budget.attempts-exhausted', data: { workKey, model, attempt: attempt - 1 } });
    return { status: 'attempts-exhausted' };
  }
  const requests = role === 'fixer' ? budgets.tirionMaxModelRequests : 1;
  const data = { workKey, model, attempt };
  if (spent(db, model) + requests > budgets.pools[model]) {
    emit({ ...context, event: 'budget.reached', data });
    return { status: 'budget-reached' };
  }
  const caps: Omit<Grant, 'status'> = { model, attempt, maxModelRequests: requests };
  if (role === 'fixer') caps.timeoutSec = budgets.tirionTimeoutSec;
  db.prepare(`INSERT INTO side_effects (idempotency_key, kind, status, result_json, created_at)
              VALUES (?, 'model', 'reserved', ?, ?)`)
    .run(key + attempt, canonicalJson({ ...caps, role, workKey: localIdentity(workKey) }), new Date().toISOString());
  emit({ ...context, event: 'budget.reserved', data: { ...data, requests } });
  return { status: 'granted', ...caps };
}

type InvalidResult = { status: 'failed'; error: unknown };

function encodeSettlement(input: Settlement): { outcome: Settlement | InvalidResult; json: string } {
  if (input.status === 'failed') return { outcome: input, json: 'null' };
  try {
    const result = safeResult(input.result);
    return { outcome: { status: 'done', result }, json: canonicalJson(result) };
  } catch (error) {
    return { outcome: { status: 'failed', error }, json: 'null' };
  }
}

export function settleModel(
  db: Database.Database, role: ModelStep, workKey: string, attempt: number, input: Settlement, emit: Emit,
): SettlementResult | InvalidResult {
  const { outcome, json } = encodeSettlement(input);
  const model = db.prepare<[string, string, string], Grant['model']>(`UPDATE side_effects
    SET status = ?, result_json = json_set(result_json, '$.result', json(?))
    WHERE idempotency_key = ? AND kind = 'model' AND status = 'reserved'
    RETURNING json_extract(result_json, '$.model')`)
    .pluck().get(outcome.status, json, prefix(role, workKey) + attempt);
  if (!model) {
    emit({ agent: role, step: role, event: 'budget.stale', data: { workKey, attempt } });
    return { status: 'stale' };
  }
  emit({
    agent: role, step: role, event: outcome.status === 'done' ? 'budget.done' : 'budget.failed',
    data: { workKey, attempt, model },
  });
  return outcome;
}
