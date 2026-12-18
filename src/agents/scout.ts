import type { LoadedConfig } from '../config.ts';
import { soloRuns, type IterationKey } from '../state/iterations.ts';
import type { Ledger } from '../state/ledger.ts';
import type { Finding, Sample } from '../state/scout.ts';
import { commitOf } from '../tools/git.ts';
import { findPolluter, runPytest, type Mode, type Target } from '../tools/pytest.ts';

export type Scout = { ledger: Ledger; config: LoadedConfig; target: Target; commitSha: string };

type Suspect = {
  testId: string; passes: number; failingSeeds: number[]; signatures: Set<string>; firstFailure?: number;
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
    const row: Suspect = tests.get(testId) ?? { testId, passes: 0, failingSeeds: [], signatures: new Set() };
    if (outcome === 'passed') row.passes++;
    else {
      row.firstFailure ??= id;
      row.failingSeeds.push(seed);
      if (errorSignature) row.signatures.add(errorSignature);
    }
    tests.set(testId, row);
  }
  return [...tests.values()].filter(row => row.passes && row.failingSeeds.length);
}

async function checkCommit({ target, commitSha }: Scout) {
  if (await commitOf(target.repo, target.signal) !== commitSha) throw new Error('Target commit changed');
}

async function iteration(scout: Scout, key: IterationKey, mode?: Mode) {
  const { ledger, target } = scout;
  target.signal.throwIfAborted();
  const work = ledger.beginIteration(key, 'scout');
  if (!work) return;
  await checkCommit(scout);
  const result = await runPytest(target, mode ?? { seed: work.seed });
  await checkCommit(scout);
  target.signal.throwIfAborted();
  if ('infra' in result) ledger.scout.infra(work.id, result.infra);
  else ledger.completeIteration(work.id, result.results, { agent: 'scout' });
}

export async function survey(scout: Scout) {
  const { config, target, commitSha } = scout;
  const stop = new AbortController();
  const signal = AbortSignal.any([target.signal, stop.signal]);
  const context = { ...scout, target: { ...target, signal } };
  let next = 1;
  async function worker() {
    while (next <= config.surveyIterations) {
      await iteration(context, { phase: 'survey', commitSha, testSelector: target.selector, iteration: next++ });
    }
  }
  const workers = Array.from({ length: config.surveyConcurrency }, worker);
  try {
    await Promise.all(workers);
  } catch (error) {
    stop.abort();
    await Promise.allSettled(workers); // No worker may touch the ledger after the step returns.
    throw error;
  }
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
  const leaks = repeats[0]?.outcome === 'passed' && repeats.slice(1).some(failed);
  return { victim, evidence: leaks ? ['self-polluting: leaks state into its own reruns'] : [] };
}

async function search(scout: Scout, { victim, evidence }: Pending): Promise<Diagnosis> {
  const order = scout.ledger.scout.order(victim.firstFailure!);
  scout.target.log(`polluter search for ${victim.testId}`);
  const result = await findPolluter(scout.target, victim.testId, order);
  await checkCommit(scout);
  return 'polluter' in result ? { kind: 'order-dependent', polluter: result.polluter, evidence }
    : { kind: 'order-dependent', reason: `no polluter found: ${result.reason}`, evidence };
}

export async function classify(scout: Scout) {
  const { ledger, commitSha, target } = scout;
  for (const row of suspects(ledger.scout.samples(commitSha, target.selector))) {
    if (ledger.scout.classified(row.testId)) continue;
    const result = await screen(scout, row);
    const diagnosis = 'victim' in result ? await search(scout, result) : result;
    const failures = row.failingSeeds.length;
    const runs = failures + row.passes;
    ledger.scout.record({
      testId: row.testId, commitSha, ...diagnosis, runs, failures, failingSeeds: row.failingSeeds,
      signatures: [...row.signatures], ...wilson(failures, runs),
    });
  }
}
