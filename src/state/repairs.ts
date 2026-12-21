import type Database from 'better-sqlite3';
import type { RunLog } from '../log/runlog.ts';
import { completedModel, settleModel } from './budget.ts';
import type { TirionResult } from '../tools/tirion.ts';
import { boundedText, localIdentity } from '../log/redact.ts';
import type { Finding } from './scout.ts';
import type { FixBrief } from '../agents/detective.ts';

type Stored = Pick<Finding, 'testId' | 'kind' | 'runs' | 'failures'> & {
  failingSeeds: string; notes: string; polluter: string | null;
};
type Decision = { status: 'briefed'; brief: FixBrief } | { status: 'needs-human'; reason: string }
  | { status: 'patched'; branch: string };

/** The workflow checkpoint contains step names only. Persist handoffs per test, not in Omega snapshots. */
export class Repairs {
  readonly #db: Database.Database;
  readonly #log: RunLog;

  constructor(db: Database.Database, log: RunLog) {
    this.#db = db;
    this.#log = log;
  }

  classified(): Finding[] {
    const rows = this.#db.prepare<[], Stored>(`SELECT test_id AS testId, kind, runs, failures,
      failing_seeds AS failingSeeds, polluter, notes FROM flaky_tests
      WHERE status='classified' AND kind != 'infra' ORDER BY rowid`).all();
    return rows.map(({ notes, failingSeeds, polluter, ...row }) => ({
      ...JSON.parse(notes), ...row, failingSeeds: JSON.parse(failingSeeds), ...(polluter && { polluter }),
    }));
  }

  traces(testId: string, sha: string, selector: string): string[] {
    return this.#db.prepare<[string, string, string], string>(`SELECT traceback FROM test_results JOIN iterations USING(iteration_id)
      WHERE test_id=? AND commit_sha=? AND test_selector=? AND phase='survey' AND status='done'
      AND outcome IN ('failed', 'error') AND traceback IS NOT NULL
      GROUP BY traceback ORDER BY min(iteration) LIMIT 3`).pluck().all(localIdentity(testId), localIdentity(sha), selector);
  }

  briefs() {
    return this.#db.prepare<[], { testId: string; brief: string }>(`SELECT test_id AS testId,
      json_extract(notes, '$.brief') AS brief FROM flaky_tests WHERE status='briefed' ORDER BY rowid`).all();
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
      this.#db.prepare(`UPDATE flaky_tests SET fix_branch=? WHERE test_id=?`).run(branch, localIdentity(id));
      emit({ agent: 'fixer', step: 'fix', event: 'note', data: { message: `worktree ready: ${branch}` } });
    });
  }

  lastRun(branch: string): TirionResult | undefined {
    const saved = this.#db.prepare<[string], string>(`SELECT result_json FROM side_effects
      WHERE kind='tirion' AND idempotency_key GLOB ? ORDER BY rowid DESC LIMIT 1`).pluck().get(`tirion:${branch}:*`);
    return saved ? JSON.parse(saved) : undefined;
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
      emit({ agent: 'fixer', step: 'fix', event: 'note', data: {
        message: `Tirion ${branch} attempt ${attempt}: ${run.status}, exit ${run.exitCode}`
          + ('cause' in run ? `: ${run.cause}` : ''),
      } });
    });
  }

  decide(agent: 'detective' | 'fixer', testId: string, decision: Decision) {
    const step = agent === 'detective' ? 'investigate' : 'fix';
    const prior = agent === 'detective' ? 'classified' : 'briefed';
    const branch = decision.status === 'patched' ? decision.branch : null;
    const reason = decision.status === 'needs-human' ? boundedText(decision.reason) : null;
    this.#log.transaction(emit => {
      // Keep provenance outside the strict, redacted brief consumed by Fixer.
      const author = decision.status === 'briefed' ? completedModel(this.#db, 'detective', testId) : undefined;
      const details = decision.status === 'briefed' ? { brief: decision.brief, briefModel: author } : { decisionReason: reason };
      const row = this.#db.prepare(`UPDATE flaky_tests SET status=?, fix_branch=coalesce(?, fix_branch),
        notes=json_patch(notes, ?) WHERE test_id=? AND status=?`)
        .run(decision.status, branch, JSON.stringify(details), localIdentity(testId), prior);
      if (!row.changes) throw new Error('Invalid finding transition');
      const message = author ? `briefed by ${author}: ${testId}` : [testId, decision.status, reason ?? branch].filter(Boolean).join(': ');
      emit({ agent, step, event: 'note', data: { message } });
    });
  }
}
