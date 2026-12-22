import type Database from 'better-sqlite3';
import type { RunLog } from '../log/runlog.ts';
import type { Config } from '../config.ts';
import { completedModel, detectiveFunded, overloadOnly, pauseFixer, resumeFixer, settleModel, type Grant, type Pause } from './budget.ts';
import type { TirionResult } from '../tools/tirion.ts';
import type { Target } from '../tools/pytest.ts';
import { boundedText, localIdentity } from '../log/redact.ts';
import type { Finding } from './scout.ts';
import { assignGroups, groupKey } from './groups.ts';
import type { FixBrief } from '../agents/detective.ts';

type Stored = Pick<Finding, 'testId' | 'kind' | 'runs' | 'failures'> & {
  failingSeeds: string; notes: string; polluter: string | null;
};
type Decision = { status: 'briefed'; brief: FixBrief } | { status: 'needs-human'; reason: string; hypothesis?: string }
  | { status: 'patched'; branch: string } | { status: 'diff-rejected'; reason: string };

/** The workflow checkpoint contains step names only. Persist handoffs per test, not in Omega snapshots. */
export class Repairs {
  readonly #db: Database.Database;
  readonly #log: RunLog;

  constructor(db: Database.Database, log: RunLog) {
    this.#db = db;
    this.#log = log;
  }

  group(target: Target, allowProductEdits = false) { assignGroups(this.#db, this.#log, target, allowProductEdits); }

  members(id: string) { return this.#findings(`${groupKey}=?`, localIdentity(id)); }

  classified(stage: 'classified' | 'rechecking' = 'classified') {
    return this.#findings(`status=? AND test_id=${groupKey}`, stage);
  }

  #findings(filter: string, value: string): Finding[] {
    const rows = this.#db.prepare<[string], Stored>(`SELECT test_id AS testId, kind, runs, failures,
      failing_seeds AS failingSeeds, polluter, notes FROM flaky_tests
      WHERE ${filter} AND kind != 'infra' ORDER BY rowid`).all(value);
    return rows.map(({ notes, failingSeeds, polluter, ...row }) => ({
      ...JSON.parse(notes), ...row, failingSeeds: JSON.parse(failingSeeds), ...(polluter && { polluter }),
    }));
  }

  deferOverload(id: string, reason: string, budgets: Config['budgets']): boolean {
    // attempts-exhausted may be a restart between settling the final failure and recording the decision.
    if (!['HTTP 503', 'rate-limited: HTTP 429', 'timeout', 'provider-overloaded', 'attempts-exhausted'].includes(reason)
        || !overloadOnly(this.#db, id, budgets)) return false;
    return this.#log.transaction(emit => {
      const row = this.#db.prepare(`UPDATE flaky_tests SET status='overloaded' WHERE ${groupKey}=? AND status='classified'`)
        .run(localIdentity(id));
      if (!row.changes) throw new Error('Invalid overload transition');
      emit({ agent: 'detective', step: 'investigate', event: 'note', data: { message: `queued for overload pass (${reason}): ${id}` } });
      return true;
    });
  }

  // A restart during the single shared pause waits only for its remaining duration.
  overloadDelay(budgets: Config['budgets']) {
    const pending = this.#db.prepare<[], { count: number; due: number | null }>(`SELECT count(DISTINCT ${groupKey}) AS count,
      min(json_extract(notes, '$.retryAt')) AS due FROM flaky_tests WHERE status='overloaded'`).get()!;
    if (!pending.count) return;
    if (pending.due !== null) return Math.max(0, pending.due - Date.now());
    return this.#log.transaction(emit => {
      const note = (message: string) => emit({ agent: 'detective', step: 'investigate', event: 'note', data: { message } });
      if (!detectiveFunded(this.#db, budgets)) {
        this.#db.prepare(`UPDATE flaky_tests SET status='needs-human', notes=json_set(notes, '$.decisionReason', 'budget-reached')
          WHERE status='overloaded'`).run();
        note('overload pass skipped: Flash and Flash Lite pools exhausted');
        return;
      }
      const delay = 10 * 60_000;
      this.#db.prepare(`UPDATE flaky_tests SET notes=json_set(notes, '$.retryAt', ?) WHERE status='overloaded'`)
        .run(Date.now() + delay);
      note(`waiting 10 minutes before overload pass for ${pending.count} tests`);
      return delay;
    });
  }

  startOverloadPass() {
    this.#log.transaction(emit => {
      const { changes } = this.#db.prepare(`UPDATE flaky_tests SET status='rechecking', notes=json_remove(notes, '$.retryAt')
        WHERE status='overloaded'`).run();
      emit({ agent: 'detective', step: 'investigate', event: 'note', data: { message: `starting overload pass for ${changes} tests` } });
    });
  }

  traces(testId: string, sha: string, selector: string): string[] {
    const traces = this.#db.prepare<[string, string, string], string>(`SELECT traceback FROM test_results JOIN iterations USING(iteration_id)
      WHERE test_id=? AND commit_sha=? AND test_selector=? AND phase IN ('survey','patrol') AND status='done'
      AND outcome IN ('failed', 'error') AND traceback IS NOT NULL
      GROUP BY traceback ORDER BY min(iteration) LIMIT 3`).pluck().all(localIdentity(testId), localIdentity(sha), selector);
    if (traces.length === 3) return traces;
    const confirmed = this.#db.prepare<[string, string, string, string], string>(`
      SELECT DISTINCT json_extract(item.value,'$.traceback') FROM verification_attribution a
      JOIN iterations i ON i.iteration_id=a.base_id JOIN verification_diagnostics d USING(iteration_id),
      json_each(d.output, '$.failures') item WHERE a.test_id=? AND a.decision='pre-existing' AND i.commit_sha=?
      AND i.test_selector=? AND json_extract(item.value,'$.testId')=? LIMIT 3`).pluck()
      .all(localIdentity(testId), localIdentity(sha), selector, boundedText(testId));
    return [...new Set([...traces, ...confirmed])].slice(0, 3);
  }

  patched(pending = false) {
    const statuses = pending ? "'gate-pending','github-pending'" : "'patched','diff-rejected'";
    return this.#db.prepare<[], { testId: string; branch: string; brief: string; status: string }>(`SELECT test_id AS testId, status,
      fix_branch AS branch, json_extract(notes, '$.brief') AS brief FROM flaky_tests
      WHERE status IN (${statuses}) AND test_id=${groupKey} ORDER BY rowid`).all();
  }

  briefs() {
    return this.#db.prepare<[], { testId: string; brief: string }>(`SELECT test_id AS testId,
      json_extract(notes, '$.brief') AS brief FROM flaky_tests WHERE status='briefed' AND test_id=${groupKey} ORDER BY rowid`).all();
  }

  // Fixer changes status but retains the brief. Older nights have only the original model receipt.
  briefAuthors() {
    const rows = this.#db.prepare<[], { testId: string; model: string | null }>(`SELECT test_id AS testId,
      json_extract(notes, '$.briefModel') AS model FROM flaky_tests WHERE json_type(notes, '$.brief')='object' ORDER BY rowid`).all();
    return rows.map(({ testId, model }) => ({ testId, model: model ?? completedModel(this.#db, 'detective', testId) ?? 'unknown' }));
  }

  claimTree(branch: string): 'new' | 'pending' | 'done' | 'failed' {
    const key = `worktree:${branch}`;
    const inserted = this.#db.prepare(`INSERT INTO side_effects VALUES (?, 'worktree', 'pending', ?, ?)
      ON CONFLICT(idempotency_key) DO NOTHING`).run(key, JSON.stringify({ branch }), new Date().toISOString());
    if (inserted.changes) return 'new';
    return this.#db.prepare<[string], 'pending' | 'done' | 'failed'>(
      'SELECT status FROM side_effects WHERE idempotency_key=?').pluck().get(key)!;
  }

  treeFailed(branch: string, attempt: number) {
    this.#log.transaction(emit => {
      this.#db.prepare(`UPDATE side_effects SET status='failed' WHERE idempotency_key=? AND status='pending'`)
        .run(`worktree:${branch}`);
      const settled = settleModel(this.#db, 'fixer', branch, attempt, { status: 'failed' }, emit);
      if (settled.status === 'stale') throw new Error('Stale worktree reservation');
    });
  }

  treeReady(branch: string, id: string) {
    this.#log.transaction(emit => {
      this.#db.prepare(`UPDATE side_effects SET status='done' WHERE idempotency_key=?`).run(`worktree:${branch}`);
      this.#db.prepare(`UPDATE flaky_tests SET fix_branch=? WHERE ${groupKey}=?`).run(branch, localIdentity(id));
      emit({ agent: 'fixer', step: 'fix', event: 'note', data: { message: `worktree ready: ${branch}` } });
    });
  }

  lastRun(branch: string): TirionResult | undefined {
    const saved = this.#db.prepare<[string], string>(`SELECT result_json FROM side_effects
      WHERE kind='tirion' AND idempotency_key GLOB ? ORDER BY rowid DESC LIMIT 1`).pluck().get(`tirion:${branch}:[0-9]*`);
    return saved ? JSON.parse(saved) : undefined;
  }

  pause(key: string, attempt: number, pause: Pause) {
    this.#log.transaction(emit => pauseFixer(this.#db, key, attempt, pause, emit));
  }

  resume(key: string, grant: Grant) {
    this.#log.transaction(emit => resumeFixer(this.#db, key, grant, emit));
  }

  // Settle the charge and the CLI receipt together, including failures and retryable disconnects.
  recordRun(branch: string, attempt: number, run: TirionResult) {
    const success = run.status === 'completed';
    this.#log.transaction(emit => {
      const settled = settleModel(this.#db, 'fixer', branch, attempt,
        success ? { status: 'done', result: run.sessionId } : { status: 'failed' }, emit);
      if (settled.status === 'stale') throw new Error('Stale Tirion result');
      this.#db.prepare(`INSERT INTO side_effects VALUES (?, 'tirion', ?, ?, ?)`)
        .run(`tirion:${branch}:${attempt}`, success ? 'done' : 'failed', JSON.stringify(run), new Date().toISOString());
      if (run.quota?.kind === 'day') {
        const stop = this.#db.prepare(`INSERT INTO side_effects VALUES ('quota:fixer:daily','quota','done','true',?)
          ON CONFLICT DO NOTHING`).run(new Date().toISOString());
        if (stop.changes) emit({ agent: 'fixer', step: 'fix', event: 'note', data: {
          message: `Tirion ${branch} attempt ${attempt}: Gemini daily quota exhausted; no more Fixer turns this night`,
        } });
        return;
      }
      emit({ agent: 'fixer', step: 'fix', event: 'note', data: {
        message: `Tirion ${branch} attempt ${attempt}: ${run.status}, exit ${run.exitCode}`
          + ('cause' in run ? `: ${run.cause}` : ''),
      } });
    });
  }

  decide(agent: 'detective' | 'fixer', testId: string, decision: Decision, stage: 'classified' | 'rechecking' = 'classified') {
    const step = agent === 'detective' ? 'investigate' : 'fix';
    const prior = agent === 'detective' ? stage : 'briefed';
    const branch = decision.status === 'patched' ? decision.branch : null;
    const reason = 'reason' in decision ? boundedText(decision.reason) : null;
    this.#log.transaction(emit => {
      // Keep provenance outside the strict, redacted brief consumed by Fixer.
      const author = decision.status === 'briefed' ? completedModel(this.#db, 'detective', testId) : undefined;
      const testIds = this.members(testId).map(member => member.testId);
      const details = decision.status === 'briefed'
        ? { brief: { ...decision.brief, ...(testIds.length > 1 && { testIds }) }, briefModel: author }
        : { decisionReason: reason, ...('hypothesis' in decision && decision.hypothesis && { reason: boundedText(decision.hypothesis) }) };
      const row = this.#db.prepare(`UPDATE flaky_tests SET status=?, fix_branch=coalesce(?, fix_branch),
        notes=json_patch(notes, ?) WHERE ${groupKey}=? AND status=?`)
        .run(decision.status, branch, JSON.stringify(details), localIdentity(testId), prior);
      if (!row.changes || row.changes !== testIds.length) throw new Error('Invalid finding transition');
      const message = author ? `briefed by ${author}: ${testId}` : [testId, decision.status, reason ?? branch].filter(Boolean).join(': ');
      emit({ agent, step, event: 'note', data: { message } });
    });
  }
}
