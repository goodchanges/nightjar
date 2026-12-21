import type Database from 'better-sqlite3';
import { boundedText, localIdentity } from '../log/redact.ts';
import type { RunLog } from '../log/runlog.ts';
import type { IterationKey, TestResult } from './iterations.ts';
import { groupKey } from './groups.ts';
import type { Finding } from './scout.ts';

export type Stage = { name: string; passed: boolean; runs: number; seeds: number[] };
export type Counts = { testId: string; passes: number; failures: number; odds: number };
export type Evidence = {
  stages: Stage[]; counts: Counts[]; baseline: string[]; reason?: string; sha?: string; session?: string;
};
export type Resolution = {
  status: 'rejected' | 'needs-human' | 'ready-for-human' | 'merged'; reason: string;
  url?: string; gate?: string; round?: number;
};
type Selection = Pick<TestResult, 'testId' | 'outcome'>;
export type Trial = { seed: number; results: Selection[]; infra?: string };

export class VerificationStore {
  readonly #db: Database.Database;
  readonly #log: RunLog;

  constructor(db: Database.Database, log: RunLog) {
    this.#db = db;
    this.#log = log;
  }

  baseline(commit: string, selector: string) {
    return this.#db.prepare<[string, string], { id: number; seed: number; testId: string }>(`
      SELECT iteration_id AS id, seed, test_id AS testId FROM iterations JOIN test_results USING(iteration_id)
      WHERE phase IN ('survey','patrol') AND status='done' AND commit_sha=? AND test_selector=?
        AND outcome IN ('failed','error') ORDER BY iteration_id, position`).all(commit, selector);
  }

  previous(key: IterationKey): Trial {
    const row = this.#db.prepare<[string, string, string, number], { id: number; seed: number; status: string }>(`
      SELECT iteration_id AS id, seed, status FROM iterations
      WHERE phase=? AND commit_sha=? AND test_selector=? AND iteration=?`)
      .get(key.phase, key.commitSha, localIdentity(key.testSelector), key.iteration);
    if (!row || row.status === 'running') throw new Error('Missing verification receipt');
    const results = this.#db.prepare<[number], Selection>(`SELECT test_id AS testId, outcome FROM test_results
      WHERE iteration_id=? ORDER BY position`).all(row.id);
    return { results, seed: row.seed, ...(row.status !== 'done' && { infra: 'incomplete verification run' }) };
  }

  // Unlike survey infrastructure, a broken verification report is a terminal rejection, not a retry.
  infra(id: number, reason: string) {
    this.#log.transaction(emit => {
      const row = this.#db.prepare<[string, number], { phase: string; iteration: number; seed: number }>(`
        UPDATE iterations SET status='infra', finished_at=? WHERE iteration_id=? AND status='running'
        RETURNING phase, iteration, seed`).get(new Date().toISOString(), id)!;
      emit({ agent: 'verifier', step: row.phase, event: 'iteration.infra',
        data: { id, iteration: row.iteration, seed: row.seed, reason } });
    });
  }

  // Move the cursor only after the previous PR was labelled and its repair turn settled.
  // Replaying an older round after a later push would compare the PR against the wrong SHA.
  advance(leader: string, round: number, url: string, gate: string) {
    const row = this.#db.prepare(`UPDATE flaky_tests SET pr_url=?, gate_status=?, notes=json_set(notes, '$.gateRound', ?)
      WHERE ${groupKey}=? AND status='patched'`).run(url, gate, round, leader);
    if (!row.changes) throw new Error('Stale verification group');
  }

  finish(members: Finding[], evidence: Evidence, result: Resolution) {
    const leader = members[0]!.testId;
    this.#log.transaction(emit => {
      const update = this.#db.prepare(`UPDATE flaky_tests SET status=?, pr_url=coalesce(?,pr_url), gate_status=coalesce(?,gate_status),
        notes=json_patch(notes, ?) WHERE test_id=? AND ${groupKey}=? AND status='patched'`);
      for (const { testId } of members) {
        const count = evidence.counts.find(row => row.testId === testId)!;
        const { stages, baseline, sha, session } = evidence;
        const data = { decisionReason: boundedText(result.reason), gateRound: result.round,
          verification: { ...count, stages, baseline, sha, session } };
        const row = update.run(result.status, result.url ?? null, result.gate ?? null,
          JSON.stringify(data, (_, value) => typeof value === 'string' ? boundedText(value) : value), testId, leader);
        if (!row.changes) throw new Error('Stale verification group');
      }
      const message = `${leader}: ${result.status}: ${result.reason}`;
      emit({ agent: 'verifier', step: 'verify', event: 'note', data: { message } });
    });
  }
}
