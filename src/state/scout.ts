import type Database from 'better-sqlite3';
import type { RunLog } from '../log/runlog.ts';
import { boundedText, localIdentity } from '../log/redact.ts';
import { iterationLabel, type TestResult } from './iterations.ts';

// A verification comparison is targeted evidence, not an extra random survey of every test.
// Only admit the actual newly reproduced victim, never a confirmation on a patched SHA.
export const baseSample = `(phase IN ('survey','patrol') OR (phase='base-check' AND EXISTS (
  SELECT 1 FROM verification_attribution a WHERE a.base_id=test_results.iteration_id
    AND a.test_id=test_results.test_id AND a.decision='pre-existing')))`;

export type Sample = {
  id: number; testId: string; seed: number; outcome: TestResult['outcome']; errorSignature: string | null;
};
export const selfPollutionMarker = 'self-polluting: leaks state into its own reruns';
export const unrepeatableMarker = 'not rerunnable in one process on base: every fresh solo and repeat 1 passed; every later repeat failed';

export type Finding = {
  testId: string; commitSha: string; runs: number; failures: number; failingSeeds: number[];
  kind: 'intrinsic' | 'order-dependent' | 'infra'; polluter?: string; reason?: string; evidence?: string[];
  signatures: string[]; rate: number; lower95: number; upper95: number;
};

export class ScoutStore {
  readonly #db: Database.Database;
  readonly #log: RunLog;
  readonly #nightId: string;

  constructor(db: Database.Database, log: RunLog, nightId: string) {
    this.#db = db;
    this.#log = log;
    this.#nightId = nightId;
  }

  infra(id: number, reason: string) {
    return this.#log.transaction(emit => {
      const row = this.#db.prepare<[string, number], {
        phase: string; selector: string; iteration: number; seed: number; attempt: number;
      }>(`UPDATE iterations SET infra_attempts = infra_attempts + 1,
        status = CASE WHEN infra_attempts >= 2 THEN 'infra' ELSE 'running' END,
        finished_at = CASE WHEN infra_attempts >= 2 THEN ? END
        WHERE iteration_id = ? AND status = 'running'
        RETURNING phase, test_selector AS selector, iteration, seed, infra_attempts AS attempt`)
        .get(new Date().toISOString(), id);
      if (!row) return;
      const { phase, selector, iteration, seed, attempt } = row;
      const data = { id, iteration, seed, ...iterationLabel(phase, selector, iteration) };
      emit({ agent: 'scout', step: phase, event: 'iteration.infra', data: { ...data, reason, attempt } });
      if (attempt >= 3) return;
      emit({ agent: 'scout', step: phase, event: 'iteration.started',
        data: { ...data, label: `${data.label ?? `iteration ${iteration}`} attempt ${attempt + 1}/3` } });
      return attempt;
    });
  }

  lastPatrol(commitSha: string, selector: string) {
    return this.#db.prepare<[string, string], number>(`SELECT iteration FROM iterations
      WHERE phase='patrol' AND commit_sha=? AND test_selector=? ORDER BY iteration DESC LIMIT 1`)
      .pluck().get(localIdentity(commitSha), localIdentity(selector));
  }

  samples(commitSha: string, selector: string) {
    return this.#db.prepare<[string, string], Sample>(`
      SELECT i.iteration_id AS id, seed, test_id AS testId, outcome, error_signature AS errorSignature
      FROM iterations i JOIN test_results USING(iteration_id)
      WHERE ${baseSample} AND commit_sha = ? AND test_selector = ? AND status = 'done' AND outcome != 'skipped'
      ORDER BY CASE phase WHEN 'survey' THEN 0 ELSE 1 END, iteration, position`).iterate(localIdentity(commitSha), localIdentity(selector));
  }

  order(id: number): string[] {
    return this.#db.prepare<[number], string>(`
      SELECT test_id FROM test_results WHERE iteration_id = ? AND test_id NOT LIKE 'collection:%' ORDER BY position`).pluck().all(id);
  }

  outcomes(phase: 'solo' | 'isolation' | 'pair', commitSha: string, selector: string) {
    return this.#db.prepare<[string, string, string], Pick<Sample, 'testId' | 'outcome' | 'errorSignature'> & { iteration: number }>(`
      SELECT test_id AS testId, outcome, error_signature AS errorSignature, iteration FROM iterations JOIN test_results USING(iteration_id)
      WHERE phase = ? AND commit_sha = ? AND test_selector = ? AND status = 'done' ORDER BY iteration, position`)
      .all(phase, localIdentity(commitSha), localIdentity(selector));
  }

  classifications(): Map<string, string | null> {
    const rows = this.#db.prepare<[string], { testId: string; polluter: string | null }>(`
      SELECT test_id AS testId, polluter FROM flaky_tests
      WHERE night_id = ? ORDER BY rowid`).all(this.#nightId);
    return new Map(rows.map(row => [row.testId, row.polluter]));
  }

  record(finding: Finding) {
    const { testId, kind, runs, failures, failingSeeds, polluter, ...evidence } = finding;
    this.#log.transaction(emit => {
      this.#db.prepare(`INSERT INTO flaky_tests
        (night_id, test_id, kind, runs, failures, failing_seeds, polluter, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'classified', ?)`).run(this.#nightId, localIdentity(testId), kind,
        runs, failures, JSON.stringify(failingSeeds), polluter ? localIdentity(polluter) : null,
        JSON.stringify({ ...evidence, reason: evidence.reason && boundedText(evidence.reason),
          evidence: evidence.evidence?.map(boundedText), commitSha: localIdentity(evidence.commitSha),
          signatures: evidence.signatures.map(boundedText) }));
      const why = [polluter && `polluter ${polluter}`, finding.reason, ...(finding.evidence ?? [])].filter(Boolean).join('; ');
      const message = `${testId}: ${kind}, ${failures}/${runs} failures, Wilson 95% `
        + `[${finding.lower95.toFixed(4)}, ${finding.upper95.toFixed(4)}]${why ? `; ${why}` : ''}`;
      emit({ agent: 'scout', step: 'classify', event: 'note', data: { message } });
    });
  }
}
