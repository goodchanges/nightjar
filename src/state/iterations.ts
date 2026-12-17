import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { EventInput } from '../log/events.ts';
import { canonicalJson, sha256 } from '../log/hash.ts';
import { boundedText } from '../log/redact.ts';

const keySchema = z.object({
  phase: z.string().min(1), commitSha: z.string().min(1), testSelector: z.string(),
  iteration: z.int().nonnegative(),
});
export type IterationKey = z.infer<typeof keySchema>;
export type Iteration = { id: number; seed: number };
const resultSchema = z.object({
  testId: z.string().min(1), outcome: z.enum(['passed', 'failed', 'error', 'skipped']),
  durationMs: z.number().nonnegative(), errorSignature: z.string().optional(),
});
export type TestResult = z.infer<typeof resultSchema>;

type Emit = (input: EventInput) => void;

export function seedFor(nightId: string, key: IterationKey): number {
  const input = [nightId, key.phase, key.commitSha, key.testSelector, key.iteration];
  return Number.parseInt(sha256(canonicalJson(input)).slice(0, 8), 16);
}

// Different secrets or long node IDs must not collapse into the same redaction marker.
function identity(raw: string): string {
  const safe = boundedText(raw);
  return safe === raw ? safe : `sha256:${sha256(raw)}`;
}

export function begin(
  db: Database.Database, nightId: string, key: IterationKey, emit: Emit,
): Iteration | undefined {
  const { phase, commitSha, testSelector, iteration } = keySchema.parse(key);
  const params = [nightId, identity(phase), identity(commitSha), identity(testSelector), iteration];
  const prior = db.prepare<unknown[], Iteration & { status: string }>(`
    SELECT iteration_id AS id, seed, status FROM iterations
    WHERE night_id = ? AND phase = ? AND commit_sha = ? AND test_selector = ? AND iteration = ?
  `).get(...params);
  if (prior) return prior.status === 'done' ? undefined : { id: prior.id, seed: prior.seed };

  const seed = seedFor(nightId, key);
  const inserted = db.prepare(`
    INSERT INTO iterations (night_id, phase, commit_sha, test_selector, iteration, seed, status, started_at)
    VALUES (?, ?, ?, ?, ?, ?, 'running', ?)
  `).run(...params, seed, new Date().toISOString());
  const id = Number(inserted.lastInsertRowid);
  emit({ agent: 'scout', step: phase, event: 'iteration.started', data: { id, iteration, seed } });
  return { id, seed };
}

export function complete(
  db: Database.Database, id: number, results: readonly TestResult[], junitPath: string | undefined, emit: Emit,
): boolean {
  const row = db.prepare<[number], { phase: string; status: string; seed: number; iteration: number }>(
    'SELECT phase, status, seed, iteration FROM iterations WHERE iteration_id = ?',
  ).get(id);
  if (!row) throw new Error('Unknown iteration');
  if (row.status === 'done') return false;

  const insert = db.prepare(`INSERT INTO test_results
    (iteration_id, test_id, outcome, duration_ms, error_signature) VALUES (?, ?, ?, ?, ?)`);
  for (const input of results) {
    const result = resultSchema.parse(input);
    insert.run(id, identity(result.testId), result.outcome, result.durationMs,
      result.errorSignature === undefined ? null : boundedText(result.errorSignature));
  }
  db.prepare(`UPDATE iterations SET status = 'done', finished_at = ?, junit_path = ?
              WHERE iteration_id = ?`)
    .run(new Date().toISOString(), junitPath === undefined ? null : boundedText(junitPath), id);
  emit({
    agent: 'scout', step: row.phase, event: 'iteration.done',
    data: { id, iteration: row.iteration, seed: row.seed, tests: results.length },
  });
  return true;
}
