import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { EventInput } from '../log/events.ts';
import { canonicalJson, sha256 } from '../log/hash.ts';
import { boundedText, localIdentity } from '../log/redact.ts';

const keySchema = z.object({
  phase: z.string().min(1), commitSha: z.string().min(1), testSelector: z.string(),
  iteration: z.int().nonnegative(),
});
export type IterationKey = z.infer<typeof keySchema> & { replaySeed?: number };
export type Iteration = { id: number; seed: number };
export type IterationAgent = 'scout' | 'verifier';
const resultSchema = z.object({
  testId: z.string().min(1), outcome: z.enum(['passed', 'failed', 'error', 'skipped']),
  durationMs: z.number().nonnegative(), errorSignature: z.string().optional(), traceback: z.string().optional(),
});
export type TestResult = z.infer<typeof resultSchema>;

type Emit = (input: EventInput) => void;

export const soloRuns = 5;
export const pairRuns = 2;

// Store the redacted label on the event so replay of older logs keeps its original bytes.
export function iterationLabel(phase: string, selector: string, iteration: number): { label?: string } {
  if (phase === 'solo') return { label: `solo run ${iteration}/${soloRuns} of ${selector}` };
  if (phase === 'isolation') return { label: `isolation repeat of ${selector}` };
  if (phase === 'pair') return { label: `direct pair run ${iteration}/${pairRuns} of ${selector}` };
  return {};
}

export function seedFor(nightId: string, key: IterationKey): number {
  const input = [nightId, key.phase, key.commitSha, key.testSelector, key.iteration];
  return Number.parseInt(sha256(canonicalJson(input)).slice(0, 8), 16);
}

// Phase labels are not rerun selectors. Keep distinct keys even if a label needs redaction.
function phaseKey(raw: string): string {
  const safe = boundedText(raw);
  return safe === raw ? safe : `sha256:${sha256(raw)}`;
}

export function begin(
  db: Database.Database, nightId: string, key: IterationKey, agent: IterationAgent, emit: Emit,
): Iteration | undefined {
  const { phase, commitSha, testSelector, iteration } = keySchema.parse(key);
  const params = [nightId, phaseKey(phase), localIdentity(commitSha), localIdentity(testSelector), iteration];
  const label = iterationLabel(phase, testSelector, iteration);
  const prior = db.prepare<unknown[], Iteration & { status: string }>(`
    SELECT iteration_id AS id, seed, status FROM iterations
    WHERE night_id = ? AND phase = ? AND commit_sha = ? AND test_selector = ? AND iteration = ?
  `).get(...params);
  if (prior && prior.status !== 'running') return;
  if (prior) {
    const { id, seed } = prior;
    emit({ agent, step: phase, event: 'iteration.retried', data: { id, iteration, seed, ...label } });
    return { id, seed };
  }

  let seed = seedFor(nightId, key);
  if (agent === 'verifier' && ['replay', 'base-check', 'patch-confirm'].includes(phase) && key.replaySeed !== undefined) {
    seed = z.int().min(0).max(0xffffffff).parse(key.replaySeed);
  }
  if (phase === 'shuffled' || phase === 'patrol') {
    const taken = db.prepare('SELECT 1 FROM iterations WHERE seed=?');
    while (taken.get(seed)) seed = (seed + 1) >>> 0;
  }
  const inserted = db.prepare(`
    INSERT INTO iterations (night_id, phase, commit_sha, test_selector, iteration, seed, status, started_at)
    VALUES (?, ?, ?, ?, ?, ?, 'running', ?)
  `).run(...params, seed, new Date().toISOString());
  const id = Number(inserted.lastInsertRowid);
  emit({ agent, step: phase, event: 'iteration.started', data: { id, iteration, seed, ...label } });
  return { id, seed };
}

export function complete(
  db: Database.Database, id: number, results: readonly TestResult[],
  { agent, junitPath }: { agent: IterationAgent; junitPath?: string }, emit: Emit,
): boolean {
  const row = db.prepare<[number], { phase: string; selector: string; status: string; seed: number; iteration: number }>(
    'SELECT phase, test_selector AS selector, status, seed, iteration FROM iterations WHERE iteration_id = ?',
  ).get(id);
  if (!row) throw new Error('Unknown iteration');
  if (row.status !== 'running') return false;

  const insert = db.prepare(`INSERT INTO test_results
    (iteration_id, test_id, outcome, duration_ms, error_signature, position, traceback) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const counts = { passed: 0, failed: 0, error: 0, skipped: 0 };
  for (const [position, input] of results.entries()) {
    const result = resultSchema.parse(input);
    counts[result.outcome]++;
    insert.run(id, localIdentity(result.testId), result.outcome, result.durationMs,
      result.errorSignature === undefined ? null : boundedText(result.errorSignature), position,
      result.traceback ? boundedText(result.traceback) : null);
  }
  db.prepare(`UPDATE iterations SET status = 'done', finished_at = ?, junit_path = ?
              WHERE iteration_id = ?`)
    .run(new Date().toISOString(), junitPath === undefined ? null : boundedText(junitPath), id);
  emit({
    agent, step: row.phase, event: 'iteration.done',
    data: { id, iteration: row.iteration, seed: row.seed, tests: results.length, ...counts,
      ...iterationLabel(row.phase, row.selector, row.iteration) },
  });
  return true;
}
