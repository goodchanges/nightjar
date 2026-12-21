import { join } from 'node:path';
import type { IterationKey } from '../state/iterations.ts';
import type { Finding } from '../state/scout.ts';
import type { Evidence, Stage, Trial } from '../state/verification.ts';
import { runPytest, type Mode } from '../tools/pytest.ts';
import { diagnose, diagnosticText } from '../tools/diagnostics.ts';
import { boundedText } from '../log/redact.ts';
import type { Scout } from './scout.ts';

export function initialEvidence(members: Finding[]): Evidence {
  return { counts: members.map(({ testId }) => ({ testId, passes: 0, failures: 0, odds: 1 })),
    stages: [], baseline: [] };
}

type Job = { iteration: number; mode?: Mode; order?: string[] };

async function execute(scout: Scout, key: IterationKey, priority: (id: string) => number, mode?: Mode): Promise<Trial> {
  const { ledger, target } = scout;
  target.signal.throwIfAborted();
  const work = ledger.beginIteration(key, 'verifier');
  if (!work) throw new Error('Duplicate verification job');
  const result = await runPytest(target, mode ?? { seed: work.seed }).catch(() => ({ infra: 'pytest process failed' }));
  target.signal.throwIfAborted();
  const diagnostic = diagnose(result, mode, priority);
  ledger.verification.record(work.id, result, diagnostic);
  const trial = { ...work, ...(diagnostic && { diagnostic }) };
  return 'infra' in result ? { ...trial, results: [], infra: result.infra } : { ...trial, results: result.results };
}

function repeatedId(id: string, index: number, count: number) {
  if (count === 1) return id;
  const prefix = id.endsWith(']') ? `${id.slice(0, -1)}-` : `${id}[`;
  return `${prefix}${index + 1}-${count}]`;
}

function isolationResult({ results }: Trial, mode: Extract<Mode, { count: number }>, evidence: Evidence) {
  const tally = evidence.counts.find(row => row.testId === mode.testId)!;
  if (results.length !== mode.count) return 'incomplete isolation';
  let failure: string | undefined;
  for (const [i, result] of results.entries()) {
    if (result.testId !== repeatedId(mode.testId, i, mode.count)) return 'wrong isolated test';
    if (result.outcome === 'passed') tally.passes++;
    else {
      if (result.outcome !== 'skipped') tally.failures++;
      failure ??= `isolation ${result.outcome}: ${mode.testId}`;
    }
  }
  return failure;
}

type Outcomes = Map<string, Trial['results'][number]['outcome']>;

function groupResult(rows: Outcomes, evidence: Evidence, pair?: readonly [string, string]) {
  let failure = pair && rows.get(pair[0]) === 'skipped' ? 'polluter skipped in direct pair' : undefined;
  for (const tally of evidence.counts) {
    if (pair && !pair.includes(tally.testId)) continue;
    const outcome = rows.get(tally.testId);
    if (outcome !== 'passed') {
      if (outcome === 'failed' || outcome === 'error') tally.failures++;
      failure ??= `${outcome ?? 'not run'}: ${tally.testId}`;
    } else tally.passes++;
  }
  return failure;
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

function needsFresh(member: Finding) {
  return member.reason?.startsWith('fails when run alone');
}

function* isolation(members: Finding[], { verifyRepeats, verifyFreshRuns }: Scout['config']): Generator<Job> {
  for (const { testId } of members) yield { iteration: 1, mode: { testId, count: verifyRepeats } };
  const fresh = members.filter(needsFresh);
  for (let i = 1; i <= verifyFreshRuns; i++) {
    for (const { testId } of fresh) yield { iteration: i + 1, mode: { testId, count: 1 } };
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

function jobKey(scout: Scout, phase: string, { iteration, mode }: Job): IterationKey {
  return { phase, iteration, commitSha: scout.commitSha,
    testSelector: JSON.stringify([scout.target.selector, mode ?? null]),
    ...(mode && 'seed' in mode && { replaySeed: mode.seed }) };
}

type Pending = { job: Job; key: IterationKey };

/** Workers share one cursor. Stop taking work on rejection, but settle every started process. */
async function drain(scout: Scout, pending: Pending[], proof: Evidence, priority: (id: string) => number,
  record: (job: Job, trial: Trial) => void) {
  const queue = pending.values();
  let stopped = false;
  async function worker() {
    try {
      while (!stopped && !proof.reason) {
        const next = queue.next();
        if (next.done) break;
        const { job, key } = next.value;
        record(job, await execute(scout, key, priority, job.mode));
      }
    } finally { stopped = true; }
  }
  const workers = Array.from({ length: Math.min(scout.config.surveyConcurrency, pending.length) }, worker);
  const settled = await Promise.allSettled(workers);
  const error = settled.find(result => result.status === 'rejected');
  if (error) throw error.reason;
}

function failingIds({ results }: Trial, { mode }: Job, baseline: Set<string>, evidence: Evidence) {
  if (mode && 'count' in mode) return [mode.testId];
  const expected = mode && 'pair' in mode ? [...mode.pair] : evidence.counts.map(row => row.testId);
  const outcomes = new Map(results.map(row => [row.testId, row.outcome]));
  const failed = new Set(expected.filter(id => outcomes.get(id) !== 'passed'));
  for (const { testId, outcome } of results) {
    if ((outcome === 'failed' || outcome === 'error') && !baseline.has(testId)) failed.add(testId);
  }
  return failed.size ? [...failed] : expected;
}

function stageRunner(scout: Scout, branch: string, baseline: Set<string>, evidence: Evidence) {
  return async (name: string, jobs: Iterable<Job>) => {
    const start = Date.now();
    const entry: Stage = { name, passed: false, runs: 0, seeds: [] };
    evidence.stages.push(entry);
    const pending: Pending[] = [];
    const seeds = new Map<number, number>();
    function record(job: Job, trial: Trial) {
      const { mode } = job;
      if (!mode || 'seed' in mode) seeds.set(job.iteration, trial.seed);
      entry.runs += mode && 'count' in mode ? mode.count : 1;
      const failure = assess(trial, job, baseline, evidence);
      if (failure && !evidence.reason) {
        evidence.reason = `${name}: ${failure}`;
        const failingTestIds = failingIds(trial, job, baseline, evidence);
        const allowed = mode && 'count' in mode ? undefined : new Set(failingTestIds.map(boundedText));
        const output = trial.diagnostic ? diagnosticText(trial.diagnostic, allowed) : '';
        evidence.rejection = { stage: name, reason: failure, seed: trial.seed, output, failingTestIds };
      }
    }
    // An earlier worker may have committed a rejection while a lower-numbered job was in flight.
    // Rebuild the entire committed tally before deciding whether to launch anything.
    for (const job of jobs) {
      const key = jobKey(scout, name, job);
      const saved = scout.ledger.verification.previous(key);
      if (saved) record(job, saved);
      else pending.push({ job, key });
    }
    const ids = new Set(evidence.counts.map(row => row.testId));
    const priority = (id: string) => ids.has(id) ? 0 : baseline.has(id) ? 2 : 1;
    await drain(scout, pending, evidence, priority, record);
    entry.seeds = [...seeds.keys()].sort((a, b) => a - b).map(index => seeds.get(index)!);
    entry.passed = !evidence.reason;
    scout.ledger.verification.timing(branch, entry, start);
  };
}

export function estimateMs({ config, ledger, commitSha, target }: Scout, members: Finding[]) {
  const { suite, solo, test } = ledger.verification.timings(commitSha, target.selector, members);
  const ids = new Set(members.map(row => row.testId));
  const failures = ledger.verification.baseline(commitSha, target.selector).filter(row => ids.has(row.testId));
  const replays = new Set(failures.map(row => row.id)).size;
  const pairs = members.filter(row => row.kind === 'order-dependent' && row.polluter).length;
  const batches = (jobs: number) => Math.ceil(jobs / config.surveyConcurrency);
  const suites = batches(replays) + batches(config.verifyShuffledSuites);
  const singles = batches(pairs) + batches(config.verifyFreshRuns * members.filter(needsFresh).length);
  return Math.round(suites * suite + singles * solo + batches(members.length) * (solo + test * (config.verifyRepeats - 1)));
}

/** The survey selection, base failure set and recorded order are immutable verification inputs. */
export async function trials(base: Scout, tree: { cwd: string; branch: string }, sha: string, members: Finding[], evidence: Evidence) {
  const { cwd, branch } = tree;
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
    maxCount: config.verifyRepeats, verification: true } };
  const stage = stageRunner(scout, branch, baseline, evidence);
  await stage('replay', replays(base, members, orders));
  if (!evidence.reason) await stage('isolate', isolation(members, config));
  if (!evidence.reason) await stage('shuffled', freshSuites(config.verifyShuffledSuites));
  for (const [i, count] of evidence.counts.entries()) {
    const member = members[i]!;
    count.odds = (1 - member.failures / member.runs) ** (count.passes + count.failures);
  }
}
