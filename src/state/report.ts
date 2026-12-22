import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { LogEvent } from '../log/events.ts';
import { sha256 } from '../log/hash.ts';
import type { RunLog } from '../log/runlog.ts';
import { completedModel } from './budget.ts';
import { baseSample } from './scout.ts';
import { diagnosticText, type Diagnostic } from '../tools/diagnostics.ts';
import { boundedText } from '../log/redact.ts';
import { repeatedId } from '../tools/reportlog.ts';

const branchCommits = `SELECT json_extract(result_json, '$') FROM side_effects WHERE kind='commit' AND status='done'
  AND substr(idempotency_key,1,length(?))=?`;

const count = z.int().nonnegative();
const probability = z.number().min(0).max(1);
const details = z.object({
  groupId: z.string().optional(), github: z.enum(['unpublished', 'unconfirmed', 'update']).optional(),
  brief: z.object({ rootCause: z.string(), hypothesis: z.string(), confidence: probability.optional() }).optional(),
  briefModel: z.string().nullish(), decisionReason: z.string().optional(), reason: z.string().optional(),
  lower95: probability.optional(), upper95: probability.optional(),
  verification: z.object({
    passes: count, failures: count, odds: probability, freshInstead: count.optional(),
    stages: z.array(z.object({ name: z.string(), passed: z.boolean(), runs: count })), baseline: z.array(z.string()),
  }).nullish(),
});
type Row = {
  testId: string; kind: string | null; runs: number; failures: number; status: string;
  pr: string | null; gate: string | null; notes: string | null; branch: string | null;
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
      status, pr_url AS pr, gate_status AS gate, notes, fix_branch AS branch FROM flaky_tests WHERE night_id=?
      UNION ALL
      SELECT test_id, 'pre-existing on base', count(*), sum(outcome IN ('failed','error')),
        'awaiting patrol', NULL, NULL, NULL, NULL FROM iterations JOIN test_results USING(iteration_id)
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

  // Scope regressions to the exact source or confirmation, not just a name seen somewhere
  // on this branch. A failed repeat has a different node ID for each position.
  #attributable(id: number, members: Set<string>, isolation?: string) {
    const regressions = this.#db.prepare<[number, number], string>(`SELECT test_id FROM verification_attribution
      WHERE decision='regression' AND (source_id=? OR confirmation_id=?)`).pluck().all(id, id);
    const allowed = new Set([...members, ...regressions.map(boundedText)]);
    if (!isolation?.startsWith('[')) return allowed;
    const [, mode] = JSON.parse(isolation);
    if (!members.has(boundedText(mode.testId))) return allowed;
    const positions = this.#db.prepare<[number], number>(`SELECT position FROM test_results
      WHERE iteration_id=? AND outcome IN ('failed','error')`).pluck().all(id);
    for (const pos of positions) allowed.add(boundedText(repeatedId(mode.testId, pos, mode.count)));
    return allowed;
  }

  // Full diagnostics stay in the morning report. Only a candidate's own attributable
  // failures belong in a PR, even when a bystander failed in the very same iteration.
  #diagnostics(prefix = '', members?: Set<string>) {
    const rows = this.#db.prepare<[string, string, string], {
      id: number; phase: string; seed: number; sha: string; selector: string; output: string; infra: string | null;
    }>(`SELECT i.iteration_id AS id, i.phase, i.seed, i.commit_sha AS sha, i.test_selector AS selector, d.output, d.infra
      FROM verification_diagnostics d JOIN iterations i USING(iteration_id)
      WHERE json_valid(d.output) AND (?='' OR (i.phase!='base-check' AND i.commit_sha IN (${branchCommits})))
      ORDER BY i.iteration_id`).all(prefix, prefix, prefix);
    return rows.flatMap(({ id, phase, seed, sha, selector, output, infra }) => {
      const detail: Diagnostic = JSON.parse(output);
      if (members) {
        const allowed = this.#attributable(id, members, phase === 'isolate' ? selector : undefined);
        detail.failures = detail.failures.filter(row => allowed.has(row.testId));
        if (!detail.failures.length) return [];
      }
      const title = `${phase} · ${sha.slice(0, 12)} · seed ${seed}`;
      return [`${title}${infra ? ` · infrastructure: ${infra}` : ''}\n${diagnosticText(detail)}`];
    });
  }

  pullHistory(branch: string) {
    const prefix = `commit:${branch}:`;
    const members = this.#db.prepare<[string], string>('SELECT test_id FROM flaky_tests WHERE fix_branch=?').pluck().all(branch);
    const baseline = this.#db.prepare<[string, string], string>(`SELECT DISTINCT item.value FROM side_effects s,
      json_each(s.result_json,'$.baseline') item WHERE s.kind='verification' AND s.status='done'
      AND json_extract(s.result_json,'$.sha') IN (${branchCommits})`).pluck().all(prefix, prefix);
    return { baseline, failures: this.#diagnostics(prefix, new Set(members.map(boundedText))) };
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
      diagnostics: this.#diagnostics() };
  }

  write(markdown: string, html: string, failures: string): void {
    this.#log.writeReport(markdown, html, failures);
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
