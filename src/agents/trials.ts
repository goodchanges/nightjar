import { join } from 'node:path';
import type { IterationKey } from '../state/iterations.ts';
import type { Finding } from '../state/scout.ts';
import type { Attribution, Evidence, Rejection, Stage, Trial } from '../state/verification.ts';
import type { Mode } from '../tools/pytest.ts';
import { repeatedId } from '../tools/reportlog.ts';
import { diagnosticText, failed } from '../tools/diagnostics.ts';
import { compare, execute, sameOrder, type Context } from './attribution.ts';
import { boundedText } from '../log/redact.ts';
import { notRerunnable, type Scout } from './scout.ts';

export function initialEvidence(members: Finding[]): Evidence {
  return { counts: members.map(({ testId }) => ({ testId, passes: 0, failures: 0, odds: 1 })),
    stages: [], baseline: [], comparisons: [] };
}

type Job = { iteration: number; mode?: Mode; order?: string[] };

function isolationResult({ results }: Trial, mode: Extract<Mode, { count: number }>, evidence: Evidence) {
  const tally = evidence.counts.find(row => row.testId === mode.testId)!;
  if (results.length !== mode.count) return 'incomplete isolation';
  let failure: string | undefined;
  for (const [i, result] of results.entries()) {
    if (result.testId !== repeatedId(mode.testId, i, mode.count)) return 'wrong isolated test';
    if (tally.freshInstead !== undefined && result.outcome !== 'skipped') tally.freshInstead++;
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

function reject(evidence: Evidence, stage: Stage, trial: Trial, reason: string, ids: string[] = [], repeat = false) {
  if (evidence.reason) return;
  evidence.reason = `${stage.name}: ${reason}`;
  // Incomplete reports, execution problems and order mismatches fail closed without buying edits.
  if (!ids.length) return;
  const allowed = repeat ? undefined : new Set(ids.map(boundedText));
  const output = trial.diagnostic ? diagnosticText(trial.diagnostic, allowed) : '';
  evidence.rejection = { stage: stage.name, reason, seed: trial.seed, output, failingTestIds: ids };
  return evidence.rejection;
}

function checkMembers(trial: Trial, mode: Mode | undefined, evidence: Evidence, stage: Stage) {
  const rows = new Map(trial.results.map(row => [row.testId, row.outcome]));
  const reason = groupResult(rows, evidence, mode && 'pair' in mode ? mode.pair : undefined);
  if (!reason) return;
  const ids = new Set(evidence.counts.map(row => row.testId));
  const victims = trial.results.filter(row => ids.has(row.testId) && failed(row)).map(row => row.testId);
  return reject(evidence, stage, trial, reason, victims);
}

function bystanders(ctx: Context, trial: Trial, evidence: Evidence) {
  const others = trial.results.filter(row => failed(row) && ctx.priority(row.testId) !== 0);
  if (!others.length) return [];
  const unknown: string[] = [];
  for (const { testId } of others) {
    if (!ctx.baseline.has(testId)) unknown.push(testId);
    else if (!evidence.baseline.includes(testId)) evidence.baseline.push(testId);
  }
  return ctx.base.ledger.verification.subjects(trial.id, unknown);
}

async function assess(ctx: Context, trial: Trial, job: Job, evidence: Evidence, stage: Stage) {
  if (trial.infra) return reject(evidence, stage, trial, trial.infra);
  const { mode, order } = job;
  if (mode && 'count' in mode) {
    const reason = isolationResult(trial, mode, evidence);
    if (reason) reject(evidence, stage, trial, reason, reason.startsWith('isolation ') && trial.results.some(failed) ? [mode.testId] : [], true);
    return;
  }
  if (order && !sameOrder(trial, order)) return reject(evidence, stage, trial, 'replay selection or order changed');
  await assessSuite(ctx, trial, mode, evidence, stage);
}

function noteComparisons(ctx: Context, evidence: Evidence, decisions: Attribution[]) {
  evidence.comparisons.push(...decisions);
  for (const { testId, decision } of decisions) {
    if (decision !== 'pre-existing') continue;
    ctx.baseline.add(testId);
    if (!evidence.baseline.includes(testId)) evidence.baseline.push(testId);
  }
}

function includeRegressions(rejection: Rejection, trial: Trial, confirmed: string[]) {
  rejection.failingTestIds.push(...confirmed);
  if (trial.diagnostic) rejection.output = diagnosticText(trial.diagnostic, new Set(rejection.failingTestIds.map(boundedText)));
}

async function assessSuite(ctx: Context, trial: Trial, mode: Mode | undefined, evidence: Evidence, stage: Stage) {
  // A member failure stops admission immediately, but it doesn't explain unrelated failures in this run.
  const initial = checkMembers(trial, mode, evidence, stage);
  const unknown = bystanders(ctx, trial, evidence);
  if (!unknown.length) return;
  const collector = unknown.find(id => id.startsWith('collection:'));
  if (collector) return reject(evidence, stage, trial, `new failure: ${collector}`);
  const { decisions, problem, confirmation } = await compare(ctx, trial, mode, unknown);
  noteComparisons(ctx, evidence, decisions);
  if (problem) return reject(evidence, stage, trial, problem);
  if (!confirmation) return;
  stage.runs++;
  const later = checkMembers(confirmation, mode, evidence, stage);
  const confirmed = decisions.filter(row => row.decision === 'regression').map(row => row.testId);
  if (!confirmed.length) return;
  if (initial) return includeRegressions(initial, trial, confirmed);
  if (later) return includeRegressions(later, confirmation, confirmed);
  const captured = trial.diagnostic?.failures.some(row => confirmed.some(id => boundedText(id) === row.testId));
  reject(evidence, stage, captured ? trial : confirmation, `new failure: ${confirmed[0]}`, confirmed);
}

function isolationPlan(base: Scout, members: Finding[]) {
  const { verifyFreshRuns, verifyUnrepeatableFreshRuns } = base.config;
  return members.map(({ testId, reason }) => {
    const instead = notRerunnable(base, testId);
    const fresh = instead ? verifyUnrepeatableFreshRuns : reason?.startsWith('fails when run alone') ? verifyFreshRuns : 0;
    return { testId, instead, fresh };
  });
}

function* isolation(plan: ReturnType<typeof isolationPlan>, repeats: number): Generator<Job> {
  for (const { testId, instead } of plan) {
    if (!instead) yield { iteration: 1, mode: { testId, count: repeats } };
  }
  const total = Math.max(0, ...plan.map(row => row.fresh));
  for (let i = 1; i <= total; i++) {
    for (const { testId, fresh, instead } of plan) {
      if (i <= fresh) yield { iteration: instead ? i : i + 1, mode: { testId, count: 1 } };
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

function* freshSuites(count: number, offset = 0): Generator<Job> {
  for (let i = offset + 1; i <= count; i++) yield { iteration: i };
}

function jobKey(scout: Scout, phase: string, { iteration, mode }: Job): IterationKey {
  return { phase, iteration, commitSha: scout.commitSha,
    testSelector: JSON.stringify([scout.target.selector, mode ?? null]),
    ...(mode && 'seed' in mode && { replaySeed: mode.seed }) };
}

type Pending = { job: Job; key: IterationKey };

/** Workers share one cursor. Stop taking work on rejection, but settle every started process. */
async function drain({ patch: scout, priority }: Context, pending: Pending[], proof: Evidence,
  record: (job: Job, trial: Trial) => Promise<void>) {
  const queue = pending.values();
  let stopped = false;
  async function worker() {
    try {
      while (!stopped && !proof.reason) {
        const next = queue.next();
        if (next.done) break;
        const { job, key } = next.value;
        await record(job, await execute(scout, key, priority, job.mode));
      }
    } finally { stopped = true; }
  }
  const workers = Array.from({ length: Math.min(scout.config.surveyConcurrency, pending.length) }, worker);
  const settled = await Promise.allSettled(workers);
  const error = settled.find(result => result.status === 'rejected');
  if (error) throw error.reason;
}

function extraSuites(evidence: Evidence) {
  const rare = evidence.comparisons.filter(row => row.decision === 'inconclusive');
  return new Set(rare.map(row => row.testId)).size;
}

async function batch(ctx: Context, name: string, jobs: Iterable<Job>, evidence: Evidence,
  record: (job: Job, trial: Trial) => Promise<void>) {
  const pending: Pending[] = [];
  // Rebuild every completed tally and any unfinished comparison before scheduling fresh work.
  for (const job of jobs) {
    const key = jobKey(ctx.patch, name, job);
    const saved = ctx.patch.ledger.verification.previous(key);
    if (saved) await record(job, saved);
    else pending.push({ job, key });
  }
  await drain(ctx, pending, evidence, record);
}

function stageRunner(ctx: Context, branch: string, evidence: Evidence) {
  const scout = ctx.patch;
  return async (name: string, jobs: Iterable<Job>) => {
    const start = Date.now();
    const entry: Stage = { name, passed: false, runs: 0, seeds: [] };
    evidence.stages.push(entry);
    const seeds = new Map<number, number>();
    async function record(job: Job, trial: Trial) {
      const { mode } = job;
      if (!mode || 'seed' in mode) seeds.set(job.iteration, trial.seed);
      entry.runs += mode && 'count' in mode ? mode.count : 1;
      await assess(ctx, trial, job, evidence, entry);
    }
    await batch(ctx, name, jobs, evidence, record);
    // Stable indices also recover an interrupted extension. One additional seed per distinct
    // inconclusive test prevents one rare victim from extending a shift indefinitely.
    const required = () => scout.config.verifyShuffledSuites + extraSuites(evidence);
    while (name === 'shuffled' && !evidence.reason && seeds.size < required()) {
      await batch(ctx, name, freshSuites(required(), seeds.size), evidence, record);
    }
    entry.seeds = [...seeds.keys()].sort((a, b) => a - b).map(index => seeds.get(index)!);
    entry.passed = !evidence.reason;
    scout.ledger.verification.timing(branch, entry, start, evidence.reason);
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
  const plan = isolationPlan({ config, ledger, commitSha, target }, members);
  const singles = batches(pairs) + batches(plan.reduce((sum, row) => sum + row.fresh, 0));
  const repeated = batches(plan.filter(row => !row.instead).length);
  return Math.round(suites * suite + singles * solo + repeated * (solo + test * (config.verifyRepeats - 1)));
}

/** The survey selection, base failure set and recorded order are immutable verification inputs. */
export async function trials(base: Scout, tree: { cwd: string; branch: string }, sha: string, members: Finding[], evidence: Evidence) {
  const { cwd, branch } = tree;
  const { ledger, target, config } = base;
  const failures = ledger.verification.baseline(base.commitSha, target.selector);
  const baseline = new Set(failures.filter(row => row.phase !== 'base-check').map(row => row.testId));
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
  const priority = (id: string) => wanted.has(id) ? 0 : baseline.has(id) ? 2 : 1;
  const stage = stageRunner({ base, patch: scout, baseline, priority }, branch, evidence);
  const plan = isolationPlan(base, members);
  for (const [i, row] of plan.entries()) {
    if (row.instead) evidence.counts[i]!.freshInstead = 0;
  }
  await stage('replay', replays(base, members, orders));
  if (!evidence.reason) await stage('isolate', isolation(plan, config.verifyRepeats));
  if (!evidence.reason) await stage('shuffled', freshSuites(config.verifyShuffledSuites));
  for (const [i, count] of evidence.counts.entries()) {
    const member = members[i]!;
    count.odds = (1 - member.lower95) ** (count.passes + count.failures);
  }
}
