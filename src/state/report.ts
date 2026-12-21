import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { LogEvent } from '../log/events.ts';
import { sha256 } from '../log/hash.ts';
import type { RunLog } from '../log/runlog.ts';
import { completedModel } from './budget.ts';
import { baseSample } from './scout.ts';
import { diagnosticText, type Diagnostic } from '../tools/diagnostics.ts';

const count = z.int().nonnegative();
const probability = z.number().min(0).max(1);
const details = z.object({
  brief: z.object({ rootCause: z.string(), hypothesis: z.string(), confidence: probability.optional() }).optional(),
  briefModel: z.string().nullish(), decisionReason: z.string().optional(), reason: z.string().optional(),
  lower95: probability.optional(), upper95: probability.optional(),
  verification: z.object({
    passes: count, failures: count, odds: probability,
    stages: z.array(z.object({ name: z.string(), passed: z.boolean(), runs: count })), baseline: z.array(z.string()),
  }).nullish(),
});
type Row = {
  testId: string; kind: string | null; runs: number; failures: number; status: string;
  pr: string | null; gate: string | null; notes: string | null;
};
type Accounting = { runs: number; tokens: number | null; usd: number | null; priced: number; metered: number };
type Delivery = 'pending' | 'done' | 'failed';
export type Snapshot = ReturnType<ReportStore['snapshot']>;
export type Finding = Snapshot['findings'][number];

function parse(notes: string | null): z.infer<typeof details> {
  if (!notes) return {};
  try { return details.parse(JSON.parse(notes)); }
  catch { return { decisionReason: 'unreadable finding notes' }; }
}

/** One DB per night. Reports never read working trees, remote services, or previous report files. */
export class ReportStore {
  readonly #db: Database.Database;
  readonly #log: RunLog;

  constructor(db: Database.Database, log: RunLog) {
    this.#db = db;
    this.#log = log;
    db.exec(`CREATE TABLE IF NOT EXISTS report_usage (
      work_key TEXT PRIMARY KEY, tokens INTEGER NOT NULL, usd REAL
    )`);
  }

  usage(key: string, tokens: number, costUsd?: number): void {
    if (!Number.isSafeInteger(tokens) || tokens < 0) return;
    const usd = costUsd !== undefined && Number.isFinite(costUsd) && costUsd >= 0 ? costUsd : null;
    this.#db.prepare('INSERT INTO report_usage VALUES (?, ?, ?) ON CONFLICT DO NOTHING').run(sha256(key), tokens, usd);
  }

  #findings(nightId: string) {
    // Patrol may be disabled or finish before the next classification. Report discoveries now
    // without inserting a fake classification that would prevent Scout from investigating them.
    return this.#db.prepare<[string], Row>(`SELECT test_id AS testId, kind, runs, failures,
      status, pr_url AS pr, gate_status AS gate, notes FROM flaky_tests WHERE night_id=?
      UNION ALL
      SELECT test_id, 'pre-existing on base', count(*), sum(outcome IN ('failed','error')),
        'awaiting patrol', NULL, NULL, NULL FROM iterations JOIN test_results USING(iteration_id)
      WHERE ${baseSample} AND status='done' AND outcome!='skipped'
        AND test_id IN (SELECT test_id FROM verification_attribution WHERE decision='pre-existing')
        AND test_id NOT IN (SELECT test_id FROM flaky_tests)
      GROUP BY test_id ORDER BY testId`)
      .all(nightId).map(({ notes, ...row }) => {
        const info = parse(notes);
        if (info.brief) info.briefModel ??= completedModel(this.#db, 'detective', row.testId) ?? 'unknown';
        return { ...row, ...info };
      });
  }

  // Keep a rejected attempt visible even after a successful repair has replaced its per-test totals.
  // A PR sees only that branch's candidate commits and their matched base checks, never other groups.
  diagnostics(branch?: string) {
    const prefix = branch ? `commit:${branch}:` : '';
    const rows = this.#db.prepare<[string, string, string], {
      phase: string; seed: number; sha: string; output: string; infra: string | null;
    }>(`SELECT i.phase, i.seed, i.commit_sha AS sha, d.output, d.infra
      FROM verification_diagnostics d JOIN iterations i USING(iteration_id)
      LEFT JOIN iterations source ON i.phase='base-check' AND i.iteration=source.iteration_id
      WHERE json_valid(d.output) AND (?='' OR coalesce(source.commit_sha, i.commit_sha) IN (
        SELECT json_extract(result_json, '$') FROM side_effects WHERE kind='commit' AND status='done'
        AND substr(idempotency_key,1,length(?))=?))
      ORDER BY i.iteration_id`).all(prefix, prefix, prefix);
    return rows.map(({ phase, seed, sha, output, infra }) => {
      const detail: Diagnostic = JSON.parse(output);
      const title = `${phase} · ${sha.slice(0, 12)} · seed ${seed}`;
      return `${title}${infra ? ` · infrastructure: ${infra}` : ''}\n${diagnosticText(detail)}`;
    });
  }

  #events() {
    const rows = this.#db.prepare<[], Omit<LogEvent, 'data'> & { data_json: string }>(
      'SELECT * FROM events ORDER BY seq').all();
    return rows.map(({ data_json, ...event }): LogEvent => ({ ...event, data: JSON.parse(data_json) }));
  }

  greeting() {
    return this.#db.prepare<[], string>(`SELECT json_extract(result_json, '$.result') FROM side_effects
      WHERE kind='model' AND status='done' AND json_extract(result_json, '$.role')='reporter'
      AND json_extract(result_json, '$.workKey')='morning-intro'`).pluck().get();
  }

  snapshot(nightId: string) {
    const omega = this.#db.prepare<[], Accounting>(`SELECT sum(tokens) AS tokens, sum(usd) AS usd,
      count(usd) AS priced, count(*) AS metered, (SELECT count(*) FROM side_effects WHERE kind='model'
        AND json_extract(result_json,'$.role') IN ('detective','reporter')) AS runs FROM report_usage`).get()!;
    // A Tirion receipt is a CLI run, not the number of model requests reserved for that run.
    const tirion = this.#db.prepare<[], Accounting>(`WITH receipts AS (
      SELECT json_extract(result_json,'$.result.usage.session') AS cost FROM side_effects WHERE kind='tirion'
    ), usage AS (
      SELECT json_extract(cost,'$.input_tokens') + json_extract(cost,'$.output_tokens') AS tokens,
        json_extract(cost,'$.estimated_usd_micros') AS micros FROM receipts
    ) SELECT count(*) AS runs, sum(tokens) AS tokens, count(tokens) AS metered,
        sum(micros)/1000000.0 AS usd, count(micros) AS priced FROM usage`).get()!;
    const discord = this.#db.prepare<[], Delivery>(`SELECT status FROM side_effects
      WHERE idempotency_key='discord:report'`).pluck().get();
    return { nightId, findings: this.#findings(nightId), events: this.#events(), omega, tirion, discord,
      diagnostics: this.diagnostics() };
  }

  write(markdown: string, html: string): void {
    this.#log.writeReport(markdown, html);
  }

  // A kill after claiming may have delivered the message. Never repeat a pending POST on resume.
  claimDiscord(): boolean {
    return this.#db.prepare(`INSERT INTO side_effects VALUES ('discord:report','discord-report','pending',NULL,?)
      ON CONFLICT DO NOTHING`).run(new Date().toISOString()).changes > 0;
  }

  settleDiscord(ok: boolean): void {
    this.#log.transaction(emit => {
      const result = this.#db.prepare(`UPDATE side_effects SET status=?
        WHERE idempotency_key='discord:report' AND status='pending'`).run(ok ? 'done' : 'failed');
      if (result.changes) emit({ agent: 'reporter', step: 'report', event: 'note', data: {
        message: ok ? 'Discord report delivered' : 'Discord report failed or delivery unconfirmed; not resending',
      } });
    });
  }
}
