import type Database from 'better-sqlite3';
import { boundedText, localIdentity } from '../log/redact.ts';
import type { Diagnostic } from '../tools/diagnostics.ts';
import type { RunLog } from '../log/runlog.ts';
import { complete, type IterationKey, type TestResult } from './iterations.ts';
import type { PolicyDetails, Reason } from '../guardrails/diff-policy.ts';
import { groupKey } from './groups.ts';
import { baseSample, type Finding } from './scout.ts';

export type Stage = { name: string; passed: boolean; runs: number; seeds: number[] };
export type Counts = { testId: string; passes: number; failures: number; odds: number; freshInstead?: number };
export type Rejection = PolicyDetails & { stage: string; failingTestIds: string[]; reason: string; seed?: number; output?: string; reasons?: Reason[] };
export type Attribution = { testId: string; seed: number; decision: 'pre-existing' | 'inconclusive' | 'regression' };
export type Evidence = {
  comparisons: Attribution[];
  stages: Stage[]; counts: Counts[]; baseline: string[]; reason?: string; sha?: string; session?: string;
  rejection?: Rejection;
};
export type Cursor = { gate: number; verify: number; parent: string; last: 'gate' | 'verify' };
export type Resolution = {
  status: 'rejected' | 'needs-human' | 'ready-for-human' | 'merged' | 'gate-pending' | 'github-pending'; reason: string;
  github?: 'unpublished' | 'unconfirmed' | 'update';
  url?: string; gate?: string;
};
// A transport error or unreadable response is not an analysis of this patch.
export function missingAnalysis(status: string) {
  return ['TIMEOUT', 'UNAVAILABLE', 'INVALID_RESPONSE', 'NOT_CONFIGURED'].includes(status) || status.startsWith('HTTP_');
}

type Selection = Pick<TestResult, 'testId' | 'outcome'>;
export type Trial = { id: number; seed: number; results: Selection[]; infra?: string; diagnostic?: Diagnostic };

export class VerificationStore {
  readonly #db: Database.Database;
  readonly #log: RunLog;

  constructor(db: Database.Database, log: RunLog) {
    this.#db = db;
    this.#log = log;
    db.exec(`CREATE TABLE IF NOT EXISTS verification_diagnostics (
      iteration_id INTEGER PRIMARY KEY REFERENCES iterations(iteration_id), output TEXT NOT NULL, infra TEXT
    )`);
  }

  baseline(commit: string, selector: string) {
    return this.#db.prepare<[string, string], { id: number; seed: number; testId: string; phase: string }>(`
      SELECT iteration_id AS id, seed, test_id AS testId, phase FROM iterations JOIN test_results USING(iteration_id)
      WHERE ${baseSample} AND status='done' AND commit_sha=? AND test_selector=?
        AND outcome IN ('failed','error') ORDER BY iteration_id, position`).all(commit, selector);
  }

  // Two concurrent seeds can see the same newcomer before either comparison settles.
  // Freeze each comparison's subjects so later baseline growth cannot hide a pending or proven regression.
  subjects(source: number, candidates: string[]) {
    const key = `comparison:${source}`;
    const saved = this.#db.prepare<[string], string>('SELECT result_json FROM side_effects WHERE idempotency_key=?').pluck().get(key);
    if (saved) return JSON.parse(saved) as string[];
    // An empty list can mean a faster parallel job already proved these bystanders on base.
    // On recovery we visit jobs in index order, not necessarily the order they finished.
    this.#db.prepare(`INSERT INTO side_effects VALUES (?, 'comparison', 'done', ?, ?)`)
      .run(key, JSON.stringify(candidates.map(localIdentity)), new Date().toISOString());
    return candidates;
  }

  attribute(source: Trial, base: Trial, confirmation: Trial | undefined, finding: Attribution) {
    const { testId, seed, decision } = finding;
    this.#log.transaction(emit => {
      const inserted = this.#db.prepare(`INSERT INTO verification_attribution VALUES (?,?,?,?,?)
        ON CONFLICT(source_id, test_id) DO NOTHING`).run(source.id, localIdentity(testId), base.id, confirmation?.id ?? null, decision);
      if (!inserted.changes) return;
      const label = decision === 'pre-existing' ? 'pre-existing on base' : decision;
      const message = `${label}: ${testId} with seed ${seed}`;
      emit({ agent: 'verifier', step: 'verify', event: 'note', data: { message } });
    });
  }

  timings(commit: string, selector: string, members: Finding[]) {
    const ids = JSON.stringify(members.map(row => localIdentity(row.testId)));
    const duration = `(julianday(finished_at) - julianday(started_at)) * 86400000`;
    const times = this.#db.prepare<[string, string, string], { suite: number | null; solo: number | null }>(`
      SELECT avg(${duration}) FILTER (WHERE phase IN ('survey','patrol') AND test_selector=?) AS suite,
        avg(${duration}) FILTER (WHERE phase='solo' AND test_selector IN (SELECT value FROM json_each(?))) AS solo
      FROM iterations WHERE commit_sha=? AND status='done'`).get(selector, ids, commit)!;
    const test = this.#db.prepare<[string, string, string], number | null>(`SELECT avg(duration_ms)
      FROM test_results JOIN iterations USING(iteration_id) WHERE phase IN ('survey','patrol')
      AND status='done' AND commit_sha=? AND test_selector=? AND test_id IN (SELECT value FROM json_each(?))`)
      .pluck().get(commit, selector, ids);
    return { suite: times.suite ?? 0, solo: times.solo ?? test ?? 0, test: test ?? 0 };
  }

  timing(branch: string, stage: Stage, start: number, reason?: string) {
    const ms = Math.max(0, Date.now() - start);
    const message = `${branch}: ${stage.name} ${stage.passed ? 'passed' : 'rejected'} (${stage.runs}) in ${ms} ms`
      + (reason ? ` — ${reason}` : '');
    this.#log.transaction(emit => emit({ agent: 'verifier', step: 'verify', event: 'note', data: { message } }));
  }

  previous(key: IterationKey): Trial | undefined {
    const row = this.#db.prepare<[string, string, string, number], { id: number; seed: number; status: string }>(`
      SELECT iteration_id AS id, seed, status FROM iterations
      WHERE phase=? AND commit_sha=? AND test_selector=? AND iteration=?`)
      .get(key.phase, key.commitSha, localIdentity(key.testSelector), key.iteration);
    if (!row || row.status === 'running') return;
    const results = this.#db.prepare<[number], Selection>(`SELECT test_id AS testId, outcome FROM test_results
      WHERE iteration_id=? ORDER BY position`).all(row.id);
    const diagnostic = this.#db.prepare<[number], { output: string; infra: string | null }>(
      'SELECT output, infra FROM verification_diagnostics WHERE iteration_id=?').get(row.id);
    return { id: row.id, results, seed: row.seed,
      ...(diagnostic?.output.startsWith('{') && { diagnostic: JSON.parse(diagnostic.output) }),
      ...(row.status !== 'done' && { infra: diagnostic?.infra ?? 'incomplete verification run' }) };
  }

  // Commit diagnostics with their job, never after it: even a kill before stage assessment must preserve feedback.
  record(id: number, result: { results: TestResult[] } | { infra: string }, diagnostic?: Diagnostic) {
    this.#log.transaction(emit => {
      const reason = 'infra' in result ? boundedText(result.infra) : null;
      if (diagnostic) this.#db.prepare('INSERT INTO verification_diagnostics VALUES (?, ?, ?)').run(id, JSON.stringify(diagnostic), reason);
      if ('results' in result) {
        // Keep every outcome for replay but never duplicate 199 copies of the same traceback.
        const rows = result.results.map(({ testId, outcome, durationMs, errorSignature }) => ({ testId, outcome, durationMs, errorSignature }));
        if (!complete(this.#db, id, rows, { agent: 'verifier' }, emit)) throw new Error('Duplicate verification result');
        return;
      }
      const row = this.#db.prepare<[string, number], { phase: string; iteration: number; seed: number }>(`
        UPDATE iterations SET status='infra', finished_at=? WHERE iteration_id=? AND status='running'
        RETURNING phase, iteration, seed`).get(new Date().toISOString(), id)!;
      emit({ agent: 'verifier', step: row.phase, event: 'iteration.infra',
        data: { id, iteration: row.iteration, seed: row.seed, reason: reason! } });
    });
  }

  // Claim before contacting Cloud: even a crash during the read cannot defeat the patrol throttle.
  claimGateCheck(pr: number, now: number) {
    return Boolean(this.#db.prepare(`INSERT INTO side_effects VALUES (?, 'gate-check', 'done', ?, ?)
      ON CONFLICT(idempotency_key) DO UPDATE SET result_json=excluded.result_json
      WHERE CAST(result_json AS INTEGER)<=?`).run(`gate-check:${pr}`, String(now + 600_000), new Date(now).toISOString(), now).changes);
  }

  // Claim before contacting GitHub, so a restart during a retry cannot bypass the interval.
  claimPublication(leader: string, now: number) {
    return Boolean(this.#db.prepare(`UPDATE flaky_tests SET notes=json_set(notes,'$.githubRetryAt',?)
      WHERE test_id=? AND status='github-pending' AND json_extract(notes,'$.githubRetryAt')<=?`)
      .run(now + 600_000, leader, now).changes);
  }

  cursor(leader: string, base: string): Cursor {
    const saved = this.#db.prepare<[string], string | null>(`SELECT json_extract(notes, '$.cursor') FROM flaky_tests
      WHERE test_id=?`).pluck().get(leader);
    return saved ? JSON.parse(saved) : { gate: 0, verify: 0, parent: base, last: 'gate' };
  }

  // Persist the intent and its log event together. The budget and Tirion receipts use the same turn key.
  schedule(key: string, branch: string, next: Cursor) {
    this.#log.transaction(emit => {
      const inserted = this.#db.prepare(`INSERT INTO side_effects VALUES (?, 'repair-plan', 'done', ?, ?)
        ON CONFLICT DO NOTHING`).run(`repair:${key}`, JSON.stringify(next), new Date().toISOString());
      if (inserted.changes) emit({ agent: 'verifier', step: 'verify', event: 'note', data: {
        message: `${branch}: ${next.last} repair round ${next[next.last]}`,
      } });
    });
  }

  // A rejected diff has no commit, so persist the actual parent instead of inferring it from a round number.
  advance(leader: string, next: Cursor, url?: string, gate?: string) {
    const row = this.#db.prepare(`UPDATE flaky_tests SET status=CASE WHEN status IN ('gate-pending','github-pending') THEN 'gate-pending' ELSE 'patched' END,
      pr_url=coalesce(?,pr_url),
      gate_status=coalesce(?,gate_status), notes=json_set(notes, '$.cursor', json(?))
      WHERE ${groupKey}=? AND status IN ('patched','diff-rejected','gate-pending','github-pending')`).run(url ?? null, gate ?? null, JSON.stringify(next), leader);
    if (!row.changes) throw new Error('Stale verification group');
  }

  finish(members: Finding[], evidence: Evidence, result: Resolution) {
    const leader = members[0]!.testId;
    this.#log.transaction(emit => {
      const update = this.#db.prepare(`UPDATE flaky_tests SET status=?, pr_url=coalesce(?,pr_url),
        gate_status=CASE WHEN ? THEN NULL ELSE coalesce(?,gate_status) END,
        notes=json_patch(notes, ?) WHERE test_id=? AND ${groupKey}=? AND status IN ('patched','diff-rejected','gate-pending','github-pending')`);
      for (const { testId } of members) {
        const count = evidence.counts.find(row => row.testId === testId)!;
        const { stages, baseline, sha, session } = evidence;
        const data = { decisionReason: boundedText(result.reason), github: result.github ?? null,
          githubRetryAt: result.status === 'github-pending' ? Date.now() + 600_000 : null,
          verification: { ...count, stages, baseline, sha, session } };
        const row = update.run(result.status, result.url ?? null, Number(result.github !== undefined && !result.gate), result.gate ?? null,
          JSON.stringify(data, (_, value) => typeof value === 'string' ? boundedText(value) : value), testId, leader);
        if (!row.changes) throw new Error('Stale verification group');
      }
      const message = `${leader}: ${result.status}: ${result.reason}`;
      emit({ agent: 'verifier', step: 'verify', event: 'note', data: { message } });
    });
  }
}
