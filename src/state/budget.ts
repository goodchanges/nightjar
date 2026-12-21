import type Database from 'better-sqlite3';
import { configSchema, flash, lite, type Config } from '../config.ts';
import type { EventInput } from '../log/events.ts';
import { canonicalJson, sha256 } from '../log/hash.ts';
import { localIdentity, redact } from '../log/redact.ts';

type Budgets = Config['budgets'];
type Emit = (event: EventInput) => void;
// A fallback is another attempt on the same work key, never an independent role.
export type ModelStep = Exclude<keyof Budgets['models'], 'detectiveFallback'>;
export class ProviderOverload extends Error {
  readonly retryAfterMs: number | undefined;
  constructor(message: string, retryAfterMs?: number) {
    super(message);
    this.retryAfterMs = retryAfterMs;
  }
}
const flashAttempts = 2;

// Enforce at reservation time, including failed and interrupted turns from earlier processes.
export function attemptLimit(role: ModelStep, budgets: Budgets) {
  const limit = budgets.maxAttemptsPerWorkKey;
  return role === 'detective' ? Math.min(flashAttempts + 2, limit ?? 4) : limit ?? 3;
}
export type ModelResult = string | number | boolean | null | readonly ModelResult[] | { [key: string]: ModelResult };
export type Grant = {
  status: 'granted'; attempt: number; model: keyof Budgets['pools']; maxModelRequests: number; timeoutSec?: number;
  lastLite?: true; overloadPass?: true;
};
export type Done = { status: 'done'; result: ModelResult };
export type Settlement = Done | { status: 'failed'; overloaded?: boolean; hinted?: boolean };
export type SettlementResult = Settlement | { status: 'stale' };
type Denied = { status: 'budget-reached' | 'attempts-exhausted' | 'provider-overloaded' };
type NoDispatch = Done | Denied;
export type Reservation = Grant | NoDispatch;
export type ModelOutcome = NoDispatch | { status: 'interrupted' };

type Stored = Omit<Grant, 'status'> & { role: ModelStep; workKey: string; result?: ModelResult };
type Row = { status: string; result_json: string };
type TurnFlags = Pick<Grant, 'lastLite' | 'overloadPass'>;

// Hash the unbounded key, not its display text. Delimiters and glob characters are data.
function prefix(role: ModelStep, workKey: string): string {
  return `model:${role}:${sha256(workKey)}:`;
}

/** Read the winning grant, not the current route: a crash may separate settlement from handoff. */
export function completedModel(db: Database.Database, role: ModelStep, workKey: string) {
  return db.prepare<[string], Grant['model']>(`SELECT json_extract(result_json, '$.model') FROM side_effects
    WHERE kind='model' AND status='done' AND idempotency_key GLOB ?`).pluck().get(`${prefix(role, workKey)}*`);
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

export function detectiveFunded(db: Database.Database, budgets: Budgets) {
  return spent(db, flash) < budgets.pools[flash] || spent(db, lite) < budgets.pools[lite];
}

// An interruption, a malformed answer or a different provider error rules out the delayed pass.
export function overloadOnly(db: Database.Database, workKey: string, budgets: Budgets) {
  const charges = db.prepare<[string], number>(`SELECT status='failed' AND
      (json_extract(result_json, '$.overloadedAt') IS NOT NULL OR json_extract(result_json, '$.hintedAt') IS NOT NULL)
    FROM side_effects WHERE kind='model' AND idempotency_key GLOB ?`).pluck().all(`${prefix('detective', workKey)}*`);
  return charges.length > 0 && charges.every(Boolean) && charges.length < (budgets.maxAttemptsPerWorkKey ?? Infinity);
}

// The last two Flash charges are the breaker state. Lite, replays and other agents never reset it.
function flashOpenUntil(db: Database.Database): number {
  const [latest, prior] = db.prepare<[string], number | null>(`
    SELECT json_extract(result_json, '$.overloadedAt') FROM side_effects
    WHERE kind='model' AND json_extract(result_json, '$.model')=? ORDER BY rowid DESC LIMIT 2
  `).pluck().all(flash);
  return latest != null && prior != null ? latest + 15 * 60_000 : 0;
}

function switchNote(emit: Emit, message: string) {
  emit({ agent: 'detective', step: 'investigate', event: 'note', data: { message } });
}

function detectiveRoute(
  db: Database.Database, budgets: Budgets, workKey: string, attempt: number, emit: Emit, flags: TurnFlags,
): Grant['model'] | Denied {
  const { detective: primary, detectiveFallback: fallback } = budgets.models;
  const empty = (model: Grant['model']) => {
    if (spent(db, model) < budgets.pools[model]) return false;
    emit({ agent: 'detective', step: 'detective', event: 'budget.reached', data: { workKey, model, attempt } });
    return true;
  };
  const flashEmpty = empty(primary);
  const until = flashOpenUntil(db);
  const open = until > Date.now();
  const primaryAllowed = flags.overloadPass || (!flags.lastLite && attempt <= flashAttempts);
  if (primaryAllowed && !flashEmpty && !open) {
    if (until) switchNote(emit, `circuit closed: trying ${primary} again`);
    return primary;
  }
  if (empty(fallback)) {
    if (flashEmpty) return { status: 'budget-reached' };
    return { status: open ? 'provider-overloaded' : 'attempts-exhausted' };
  }
  if (flags.lastLite) return fallback;
  const why = flashEmpty ? 'Flash pool exhausted' : open ? 'circuit open' : 'two Flash attempts';
  switchNote(emit, `switching to ${fallback} (${why}): ${workKey}`);
  return fallback;
}

// Only a queued finding can receive the one extra probe. Keep its original key so successful
// handoffs replay normally and a crash during the probe cannot buy another one.
function turnFlags(
  db: Database.Database, role: ModelStep, workKey: string, budgets: Budgets, previous: Stored,
): TurnFlags | undefined {
  if (previous.overloadPass || previous.attempt >= (budgets.maxAttemptsPerWorkKey ?? Infinity)) return;
  if (role === 'detective' && db.prepare(`SELECT 1 FROM flaky_tests WHERE test_id=? AND status='rechecking'`)
    .get(localIdentity(workKey))) return { overloadPass: true } as const;
  if (previous.attempt >= attemptLimit(role, budgets) || previous.lastLite) return;
  if (role === 'detective' && previous.model === lite) return { lastLite: true } as const;
  return {};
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
  const context = { agent: role, step: role };
  if (row?.status === 'done' && previous?.result !== undefined) {
    emit({ ...context, event: 'budget.reused', data: { workKey, model: previous.model, attempt: previous.attempt } });
    return { status: 'done', result: previous.result };
  }
  const attempt = (previous?.attempt ?? 0) + 1;
  const flags = previous ? turnFlags(db, role, workKey, budgets, previous) : {};
  if (!flags) {
    const model = previous?.model ?? budgets.models[role];
    emit({ ...context, event: 'budget.attempts-exhausted', data: { workKey, model, attempt: attempt - 1 } });
    return { status: 'attempts-exhausted' };
  }
  const model = role === 'detective' ? detectiveRoute(db, budgets, workKey, attempt, emit, flags) : budgets.models[role];
  if (typeof model !== 'string') return model;
  const requests = role === 'fixer' ? budgets.tirionMaxModelRequests : 1;
  const data = { workKey, model, attempt };
  if (role !== 'detective' && spent(db, model) + requests > budgets.pools[model]) {
    emit({ ...context, event: 'budget.reached', data });
    return { status: 'budget-reached' };
  }
  const caps: Omit<Grant, 'status'> = { model, attempt, maxModelRequests: requests, ...flags };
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
  if (input.status === 'failed' && input.overloaded) {
    // A hinted 429 is eligible for the later pass, but must not open the Flash circuit.
    db.prepare(`UPDATE side_effects SET result_json=json_set(result_json, ?, ?) WHERE idempotency_key=?`)
      .run(input.hinted ? '$.hintedAt' : '$.overloadedAt', Date.now(), prefix(role, workKey) + attempt);
    if (model === flash && flashOpenUntil(db)) switchNote(emit, `circuit opened: switching from ${flash} to ${lite} for 15 minutes`);
  }
  return outcome;
}
