import { join } from 'node:path';
import type { IterationKey } from '../state/iterations.ts';
import type { Finding } from '../state/scout.ts';
import type { Evidence, Stage, Trial } from '../state/verification.ts';
import { runPytest, type Mode } from '../tools/pytest.ts';
import type { Scout } from './scout.ts';

export function initialEvidence(members: Finding[]): Evidence {
  return { counts: members.map(({ testId }) => ({ testId, passes: 0, failures: 0, odds: 1 })),
    stages: [], baseline: [] };
}

type Job = { iteration: number; mode?: Mode; order?: string[] };

async function execute(scout: Scout, key: IterationKey, mode?: Mode): Promise<Trial> {
  const { ledger, target } = scout;
  target.signal.throwIfAborted();
  const work = ledger.beginIteration(key, 'verifier');
  if (!work) return ledger.verification.previous(key);
  const result = await runPytest(target, mode ?? { seed: work.seed });
  target.signal.throwIfAborted();
  if ('infra' in result) {
    ledger.verification.infra(work.id, result.infra);
    return { seed: work.seed, results: [], infra: result.infra };
  }
  ledger.completeIteration(work.id, result.results, { agent: 'verifier' });
  return { seed: work.seed, results: result.results };
}

function repeatedId(id: string, index: number, count: number) {
  if (count === 1) return id;
  const prefix = id.endsWith(']') ? `${id.slice(0, -1)}-` : `${id}[`;
  return `${prefix}${index + 1}-${count}]`;
}

function isolationResult({ results }: Trial, mode: Extract<Mode, { count: number }>, evidence: Evidence) {
  const tally = evidence.counts.find(row => row.testId === mode.testId)!;
  if (results.length !== mode.count) return 'incomplete isolation';
  for (const [i, result] of results.entries()) {
    if (result.testId !== repeatedId(mode.testId, i, mode.count)) return 'wrong isolated test';
    if (result.outcome !== 'passed') {
      tally.failures++;
      return `isolation ${result.outcome}: ${mode.testId}`;
    }
    tally.passes++;
  }
}

type Outcomes = Map<string, Trial['results'][number]['outcome']>;

function groupResult(rows: Outcomes, evidence: Evidence, pair?: readonly [string, string]) {
  if (pair && rows.get(pair[0]) === 'skipped') return 'polluter skipped in direct pair';
  for (const tally of evidence.counts) {
    if (pair && !pair.includes(tally.testId)) continue;
    const outcome = rows.get(tally.testId);
    if (outcome !== 'passed') {
      if (outcome === 'failed' || outcome === 'error') tally.failures++;
      return `${outcome ?? 'not run'}: ${tally.testId}`;
    }
    tally.passes++;
  }
}

function assess(trial: Trial, job: Job, baseline: Set<string>, evidence: Evidence) {
  if (trial.infra) return trial.infra;
  const { mode, order } = job;
  if (mode && 'count' in mode) return isolationResult(trial, mode, evidence);
  const ran = trial.results.filter(row => !row.testId.startsWith('collection:'));
  if (order && (order.length !== ran.length || order.some((id, i) => ran[i]?.testId !== id))) {
    return 'replay selection or order changed';
  }
  const rows = new Map(trial.results.map(row => [row.testId, row.outcome]));
  const failure = groupResult(rows, evidence, mode && 'pair' in mode ? mode.pair : undefined);
  if (failure) return failure;
  for (const [id, outcome] of rows) {
    if (outcome !== 'failed' && outcome !== 'error') continue;
    if (!baseline.has(id)) return `new failure: ${id}`;
    if (!evidence.baseline.includes(id)) evidence.baseline.push(id);
  }
}

function* isolation(members: Finding[], count: number): Generator<Job> {
  for (const { testId, reason } of members) {
    const fresh = reason?.startsWith('fails when run alone');
    for (let i = 1; i <= (fresh ? count : 1); i++) {
      yield { iteration: i, mode: { testId, count: fresh ? 1 : count } };
    }
  }
}

function* replays(scout: Scout, members: Finding[], orders: Map<number, number>): Generator<Job> {
  let iteration = 0;
  for (const [id, seed] of orders) {
    yield { iteration: ++iteration, mode: { seed }, order: scout.ledger.scout.order(id) };
  }
  for (const member of members) {
    if (member.kind !== 'order-dependent' || !member.polluter) continue;
    const pair = [member.polluter, member.testId] as const;
    yield { iteration: ++iteration, mode: { pair }, order: [...pair] };
  }
}

function* freshSuites(count: number): Generator<Job> {
  for (let i = 1; i <= count; i++) yield { iteration: i };
}

async function stage(scout: Scout, name: string, jobs: Iterable<Job>, baseline: Set<string>, evidence: Evidence) {
  const entry: Stage = { name, passed: false, runs: 0, seeds: [] };
  evidence.stages.push(entry);
  for (const job of jobs) {
    const { iteration, mode } = job;
    const key: IterationKey = { phase: name, iteration, commitSha: scout.commitSha,
      testSelector: JSON.stringify([scout.target.selector, mode ?? null]) };
    if (mode && 'seed' in mode) key.replaySeed = mode.seed;
    const trial = await execute(scout, key, mode);
    if (!mode || 'seed' in mode) entry.seeds.push(trial.seed);
    entry.runs += mode && 'count' in mode ? mode.count : 1;
    const failure = assess(trial, job, baseline, evidence);
    if (failure) {
      evidence.reason = `${name}: ${failure}`;
      return;
    }
  }
  entry.passed = true;
}

/** The survey selection, base failure set and recorded order are immutable verification inputs. */
export async function trials(base: Scout, cwd: string, sha: string, members: Finding[], evidence: Evidence) {
  const { ledger, target, config } = base;
  const failures = ledger.verification.baseline(base.commitSha, target.selector);
  const baseline = new Set(failures.map(row => row.testId));
  const wanted = new Map(members.map(member => [member.testId, new Set(member.failingSeeds)]));
  const orders = new Map<number, number>();
  for (const { id, seed, testId } of failures) {
    const seeds = wanted.get(testId);
    if (seeds) {
      seeds.delete(seed);
      orders.set(id, seed); // Includes any later base-branch observations of an existing group member.
    }
  }
  if (members.some(row => !row.failingSeeds.length || row.commitSha !== base.commitSha || wanted.get(row.testId)!.size)) {
    evidence.reason = 'replay: missing original failing scenario';
    return;
  }
  const scout = { ...base, commitSha: sha, target: { ...target, repo: cwd, cwd: join(cwd, config.targetWorkdir),
    maxCount: config.verifyRepeats } };
  await stage(scout, 'replay', replays(base, members, orders), baseline, evidence);
  if (!evidence.reason) await stage(scout, 'isolate', isolation(members, config.verifyRepeats), baseline, evidence);
  if (!evidence.reason) await stage(scout, 'shuffled', freshSuites(config.verifyShuffledSuites), baseline, evidence);
  for (const [i, count] of evidence.counts.entries()) {
    const member = members[i]!;
    count.odds = (1 - member.failures / member.runs) ** (count.passes + count.failures);
  }
}
