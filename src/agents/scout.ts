import { setTimeout as sleep } from 'node:timers/promises';
import type { LoadedConfig } from '../config.ts';
import { pairRuns, soloRuns, type IterationKey } from '../state/iterations.ts';
import type { Ledger } from '../state/ledger.ts';
import { selfPollutionMarker, unrepeatableMarker, type Finding, type Sample } from '../state/scout.ts';
import { repeatedId } from '../tools/reportlog.ts';
import { commitOf } from '../tools/git.ts';
import { findPolluter, runPytest, type Mode, type Target } from '../tools/pytest.ts';

export type Scout = { ledger: Ledger; config: LoadedConfig; target: Target; commitSha: string };

type Suspect = {
  testId: string; passes: number; failingSeeds: number[]; signatures: Set<string>; orders: Map<number, number>;
};

export function wilson(failures: number, runs: number) {
  if (!Number.isInteger(runs) || runs <= 0 || !Number.isInteger(failures) || failures < 0 || failures > runs) {
    throw new Error('Invalid sample');
  }
  const z = 1.959963984540054;
  const rate = failures / runs;
  const denominator = 1 + z ** 2 / runs;
  const centre = (rate + z ** 2 / (2 * runs)) / denominator;
  const radius = z * Math.sqrt((rate * (1 - rate) + z ** 2 / (4 * runs)) / runs) / denominator;
  return { rate, lower95: Math.max(0, centre - radius), upper95: Math.min(1, centre + radius) };
}

function suspects(samples: Iterable<Sample>) {
  const tests = new Map<string, Suspect>();
  for (const { id, testId, outcome, seed, errorSignature } of samples) {
    const row: Suspect = tests.get(testId) ?? {
      testId, passes: 0, failingSeeds: [], signatures: new Set(), orders: new Map(),
    };
    if (outcome === 'passed') row.passes++;
    else {
      if (row.orders.size < 2 && !row.orders.has(seed)) row.orders.set(seed, id);
      row.failingSeeds.push(seed);
      if (errorSignature) row.signatures.add(errorSignature);
    }
    tests.set(testId, row);
  }
  return [...tests.values()].filter(row => row.passes && row.failingSeeds.length);
}

async function checkCommit({ target, commitSha }: Scout) {
  const current = await commitOf(target.repo, target.signal).catch(error => {
    if (!target.signal.aborted) target.log('Scout could not read target commit after three Git attempts');
    throw error;
  });
  if (current !== commitSha) {
    target.log('Scout stopped: target commit changed');
    throw new Error('Target commit changed');
  }
}

async function iteration(scout: Scout, key: IterationKey, mode?: Mode) {
  const { ledger, target } = scout;
  target.signal.throwIfAborted();
  const work = ledger.beginIteration(key, 'scout');
  if (!work) return;
  for (;;) {
    await checkCommit(scout);
    // Each launch goes through withProcess's disk and memory wait, including retries.
    const result = await runPytest(target, mode ?? { seed: work.seed });
    await checkCommit(scout);
    target.signal.throwIfAborted();
    if (!('infra' in result)) {
      ledger.completeIteration(work.id, result.results, { agent: 'scout' });
      return;
    }
    const retry = ledger.scout.infra(work.id, result.infra);
    if (!retry) return;
    await sleep(100 * 2 ** (retry - 1), undefined, { signal: target.signal });
  }
}

async function inParallel<T>(scout: Scout, jobs: Iterable<T>, run: (context: Scout, job: T) => Promise<void>) {
  const stop = new AbortController();
  const signal = AbortSignal.any([scout.target.signal, stop.signal]);
  const context = { ...scout, target: { ...scout.target, signal } };
  const queue = jobs[Symbol.iterator]();
  async function worker() {
    for (let job = queue.next(); !job.done; job = queue.next()) {
      signal.throwIfAborted();
      await run(context, job.value);
    }
  }
  const workers = Array.from({ length: scout.config.surveyConcurrency }, worker);
  try {
    await Promise.all(workers);
  } catch (error) {
    stop.abort();
    await Promise.allSettled(workers); // No worker may touch the ledger after the step returns.
    throw error;
  }
}

export function patrolSeed(scout: Scout, index: number) {
  return iteration(scout, { phase: 'patrol', commitSha: scout.commitSha, testSelector: scout.target.selector, iteration: index });
}

export async function survey(scout: Scout) {
  function* planned() {
    for (let i = 1; i <= scout.config.surveyIterations; i++) yield i;
  }
  await inParallel(scout, planned(), (context, index) => iteration(context, {
    phase: 'survey', commitSha: scout.commitSha, testSelector: scout.target.selector, iteration: index,
  }));
}

const infraTypes = new Set([
  'OSError', 'IOError', 'PermissionError', 'FileNotFoundError', 'FileExistsError', 'BrokenPipeError',
  'BlockingIOError', 'IsADirectoryError', 'NotADirectoryError', 'ProcessLookupError', 'InterruptedError',
  'ChildProcessError', 'MemoryError', 'SSLError', 'URLError', 'RemoteDisconnected', 'gaierror', 'herror',
]);

export function infraSignature(signature: string): boolean {
  const type = signature.split(' @ ', 1)[0]!;
  return infraTypes.has(type.split('.').at(-1)!)
    || /timeout|timedout|network|connection|socket|dns|http(?:error|exception)/i.test(type);
}

type Diagnosis = Pick<Finding, 'kind' | 'polluter' | 'reason' | 'evidence'>;
type Pending = { victim: Suspect; evidence: string[] };
type Outcome = Pick<Sample, 'outcome' | 'errorSignature'>;
const infrastructure = { kind: 'infra', reason: 'infrastructure signature' } as const;

function failed(item: Outcome) {
  return item.outcome === 'failed' || item.outcome === 'error';
}

function hasInfra(cases: Outcome[]) {
  return cases.some(item => item.errorSignature && infraSignature(item.errorSignature));
}

async function screen(scout: Scout, victim: Suspect): Promise<Diagnosis | Pending> {
  const { commitSha, ledger } = scout;
  const testId = victim.testId;
  const key = { commitSha, testSelector: testId };
  for (let i = 1; i <= soloRuns; i++) {
    await iteration(scout, { ...key, phase: 'solo', iteration: i }, { testId, count: 1 });
  }
  const solo = ledger.scout.outcomes('solo', commitSha, testId);
  if ([...victim.signatures].some(infraSignature) || hasInfra(solo)) return infrastructure;
  if (solo.length !== soloRuns || solo.some(item => item.outcome === 'skipped')) {
    return { kind: 'infra', reason: 'inconclusive solo runs' };
  }
  if (solo.every(failed)) {
    return { kind: 'order-dependent', reason: 'fails when run alone: needs state that an earlier test sets up' };
  }
  if (solo.some(failed)) return { kind: 'intrinsic' };
  return repeat(scout, victim);
}

/** Only completed Scout observations on the pinned base can change verification mode. */
export function notRerunnable({ ledger, commitSha, config }: Scout, id: string) {
  const n = config.isolationRepeats;
  const solos = ledger.scout.outcomes('solo', commitSha, id);
  if (n < 2 || solos.length !== soloRuns || !solos.every((row, i) =>
    row.iteration === i + 1 && row.testId === id && row.outcome === 'passed')) return false;
  const repeats = ledger.scout.outcomes('isolation', commitSha, id);
  return repeats.length === n && !hasInfra(repeats) && repeats.every((row, i) =>
    row.iteration === 1 && row.testId === repeatedId(id, i, n) && (i === 0 ? row.outcome === 'passed' : failed(row)));
}

async function repeat(scout: Scout, victim: Suspect): Promise<Diagnosis | Pending> {
  const { commitSha, ledger, config } = scout;
  const testId = victim.testId;
  await iteration(scout, { commitSha, testSelector: testId, phase: 'isolation', iteration: 1 },
    { testId, count: config.isolationRepeats });
  const repeats = ledger.scout.outcomes('isolation', commitSha, testId);
  if (hasInfra(repeats)) return infrastructure;
  if (repeats.length !== config.isolationRepeats || repeats.some(item => item.outcome === 'skipped')) {
    return { kind: 'infra', reason: 'inconclusive isolation' };
  }
  if (notRerunnable(scout, testId)) return { victim, evidence: [unrepeatableMarker] };
  const leaks = repeats[0]?.outcome === 'passed' && repeats.slice(1).some(failed);
  return { victim, evidence: leaks ? [selfPollutionMarker] : [] };
}

async function confirmPair(scout: Scout, polluter: string, victim: string): Promise<Diagnosis | undefined> {
  const pair = [polluter, victim] as const;
  const testSelector = JSON.stringify(pair);
  const { commitSha, ledger } = scout;
  for (let i = 1; i <= pairRuns; i++) {
    await iteration(scout, { phase: 'pair', commitSha, testSelector, iteration: i }, { pair });
  }
  const cases = ledger.scout.outcomes('pair', commitSha, testSelector);
  const outcomes = cases.filter(item => item.testId === victim);
  if (hasInfra(outcomes)) return infrastructure;
  if (outcomes.length === pairRuns && outcomes.every(failed)) {
    return { kind: 'order-dependent', polluter, reason: 'confirmed by direct pair run' };
  }
}

async function search(scout: Scout, { victim, evidence }: Pending, candidate?: string): Promise<Diagnosis> {
  if (candidate && candidate !== victim.testId) {
    const confirmed = await confirmPair(scout, candidate, victim.testId);
    if (confirmed) return { ...confirmed, evidence };
  }
  let reason = 'no failing order';
  let retried = false;
  for (const [seed, id] of victim.orders) {
    if (retried) await sleep(250, undefined, { signal: scout.target.signal });
    retried = true;
    scout.target.log(`polluter search for ${victim.testId}, seed ${seed}`);
    const result = await findPolluter(scout.target, victim.testId, scout.ledger.scout.order(id));
    await checkCommit(scout);
    if ('infra' in result) return { kind: 'infra', reason: result.infra, evidence };
    const exit = result.exitCode === undefined ? '' : `, exit ${result.exitCode ?? 'unknown'}`;
    evidence.push(`search seed ${seed}${exit}: ${'reason' in result ? result.reason : 'confirmed'}`);
    if (result.output) evidence.push(result.output);
    if ('polluter' in result) return { kind: 'order-dependent', polluter: result.polluter, evidence };
    reason = result.reason;
  }
  return { kind: 'order-dependent', reason: `no polluter found: ${reason}`, evidence };
}

function record({ ledger, commitSha }: Scout, row: Suspect, diagnosis: Diagnosis) {
  const failures = row.failingSeeds.length;
  const runs = failures + row.passes;
  ledger.scout.record({
    testId: row.testId, commitSha, ...diagnosis, runs, failures, failingSeeds: row.failingSeeds,
    signatures: [...row.signatures], ...wilson(failures, runs),
  });
}

function fileOf(id: string) { return id.split('::', 1)[0]!; }

export async function classify(scout: Scout) {
  const { ledger, commitSha, target } = scout;
  const prior = ledger.scout.classifications();
  const rows = suspects(ledger.scout.samples(commitSha, target.selector)).filter(row => !prior.has(row.testId));
  const pending = new Map<string, Pending>();
  await inParallel(scout, rows, async (context, row) => {
    const result = await screen(context, row);
    if ('victim' in result) pending.set(row.testId, result);
    else record(context, row, result);
  });

  // Preserve survey order, not worker finish order. Only searches in the same file
  // depend on one another; a recorded finding restores the candidate after a crash.
  const candidates = new Map<string, string>();
  for (const [id, polluter] of prior) if (polluter) candidates.set(fileOf(id), polluter);
  const ordered = rows.flatMap(row => pending.get(row.testId) ?? []);
  const files = Map.groupBy(ordered, item => fileOf(item.victim.testId));
  await inParallel(scout, files, async (context, [file, victims]) => {
    let candidate = candidates.get(file);
    for (const item of victims) {
      context.target.signal.throwIfAborted();
      const diagnosis = await search(context, item, candidate);
      record(context, item.victim, diagnosis);
      candidate = diagnosis.polluter ?? candidate;
    }
  });
}
