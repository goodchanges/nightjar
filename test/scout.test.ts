import { afterEach, expect, test, vi } from 'vitest';
import { classify, infraSignature, survey, wilson } from '../src/agents/scout.ts';
import { commitOf } from '../src/tools/git.ts';
import { findPolluter, runPytest, targetFor } from '../src/tools/pytest.ts';
import { mirror, query, workspace, writer } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';

vi.mock('../src/tools/git.ts', () => ({ commitOf: vi.fn() }));
vi.mock('../src/tools/pytest.ts', { spy: true });
afterEach(() => vi.resetAllMocks());

function setup() {
  const root = workspace();
  const config = { ...fixture, surveyIterations: 5, surveyConcurrency: 2, isolationRepeats: 2 };
  const target = targetFor(root, config, new AbortController().signal, vi.fn());
  const ledger = writer(root);
  vi.mocked(commitOf).mockResolvedValue('abc');
  return { root, ledger, config, target, commitSha: 'abc' };
}

const pass = (testId: string) => ({ testId, outcome: 'passed' as const, durationMs: 10 });
const fail = (testId: string, errorSignature = 'ValueError') => ({ ...pass(testId), outcome: 'failed' as const, errorSignature });

test('bounded survey skips committed work, keeps infra terminal and excludes it from all results', async () => {
  const scout = setup();
  let active = 0;
  let peak = 0;
  vi.mocked(runPytest).mockImplementation(async () => {
    active++;
    peak = Math.max(active, peak);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return { results: [pass('item')] };
  }).mockResolvedValueOnce({ infra: 'MemoryError' });
  await survey(scout);
  await survey(scout);
  expect(peak).toBe(2);
  expect(runPytest).toHaveBeenCalledTimes(5);
  expect(query(scout.root, 'SELECT * FROM test_results')).toHaveLength(4);
  expect(query(scout.root, "SELECT * FROM iterations WHERE status='infra'")).toHaveLength(1);
  expect(mirror(scout.root, 'run.log')).toMatch(/infra.*MemoryError/);
  const changed = targetFor(scout.root, { ...scout.config, targetTestPaths: ['other.py'] }, scout.target.signal, vi.fn());
  expect(changed.selector).not.toBe(scout.target.selector);
  expect([...scout.ledger.scout.samples('abc', changed.selector)]).toHaveLength(0);
});

test('a changed commit stops all workers and cannot be committed as the old commit', async () => {
  const scout = setup();
  vi.mocked(commitOf).mockResolvedValue('different');
  await expect(survey(scout)).rejects.toThrow('Target commit changed');
  expect(runPytest).not.toHaveBeenCalled();
  expect(query(scout.root, 'SELECT * FROM test_results')).toHaveLength(0);
});

test('same-commit mixed outcomes alone qualify; isolation, infra, signatures and Wilson evidence survive replay', async () => {
  const scout = setup();
  const { ledger, root, target } = scout;
  const key = { phase: 'survey', commitSha: 'abc', testSelector: target.selector, iteration: 1 };
  const first = ledger.beginIteration(key, 'scout')!;
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const failures = [pass('before'), fail('a'), fail('b'), fail('c', 'socket.gaierror'), fail('d'), fail('e'), fail('always')];
  ledger.completeIteration(first.id, failures, { agent: 'scout' });
  const second = ledger.beginIteration({ ...key, iteration: 2 }, 'scout')!;
  ledger.completeIteration(second.id, [...ids.map(pass), fail('always')], { agent: 'scout' });
  for (const override of [{ commitSha: 'other' }, { testSelector: 'other' }]) {
    const id = ledger.beginIteration({ ...key, ...override }, 'scout')!.id;
    ledger.completeIteration(id, [pass('always')], { agent: 'scout' });
  }
  const solo = ledger.beginIteration({ ...key, phase: 'solo', testSelector: 'a' }, 'scout')!;
  ledger.completeIteration(solo.id, [fail('a')], { agent: 'scout' });
  const isolated = ledger.beginIteration({ ...key, phase: 'isolation', testSelector: 'b' }, 'scout')!;
  ledger.completeIteration(isolated.id, [pass('b[1-2]'), fail('b[2-2]')], { agent: 'scout' });
  vi.mocked(runPytest).mockImplementation(async (_, mode) => {
    if (!('testId' in mode)) throw new Error('unexpected survey');
    if (mode.testId === 'e') return { infra: 'missing report' };
    return { results: mode.count === 1 ? [pass(mode.testId)] : [pass('first'), pass('second')] };
  });
  vi.mocked(findPolluter).mockImplementation(async (_, id) => id === 'b' ? { polluter: 'before' } : { reason: 'timeout' });
  await classify(scout);
  await classify(scout);
  expect(runPytest).toHaveBeenCalledTimes(25); // 24 unfinished solos, one new repeat
  expect(vi.mocked(runPytest).mock.calls.filter(([, mode]) => 'count' in mode && mode.count === 2)
    .map(([, mode]) => mode)).toEqual([{ testId: 'd', count: 2 }]);
  expect(findPolluter).toHaveBeenCalledTimes(2);
  expect(findPolluter).toHaveBeenCalledWith({ ...target, signal: expect.any(AbortSignal) }, 'b', failures.map(row => row.testId));
  const findings = query(root, 'SELECT * FROM flaky_tests ORDER BY test_id') as { notes: string }[];
  expect(findings).toMatchObject([
    { test_id: 'a', kind: 'intrinsic' },
    { test_id: 'b', kind: 'order-dependent', polluter: 'before', runs: 2, failures: 1, failing_seeds: `[${first.seed}]` },
    { test_id: 'c', kind: 'infra' }, { test_id: 'd', kind: 'order-dependent', polluter: null },
    { test_id: 'e', kind: 'infra' },
  ]);
  expect(JSON.parse(findings[1]!.notes)).toMatchObject({ signatures: ['ValueError'], commitSha: 'abc', ...wilson(1, 2),
    evidence: ['self-polluting: leaks state into its own reruns'] });
  expect(mirror(root, 'run.log')).toContain('no polluter found: timeout');
});

test.each(['solo', 'repeat', 'skipped', 'missing repeat'])('infrastructure wins over %s results', async scenario => {
  const scout = setup();
  const { ledger, root, target } = scout;
  const key = { phase: 'survey', commitSha: 'abc', testSelector: target.selector };
  const victim = 'sample.py::test_victim';
  for (const [index, result] of [fail(victim), pass(victim)].entries()) {
    const work = ledger.beginIteration({ ...key, iteration: index + 1 }, 'scout')!;
    ledger.completeIteration(work.id, [result], { agent: 'scout' });
  }
  vi.mocked(runPytest).mockImplementation(async (_, mode) => {
    if ('count' in mode && mode.count > 1) {
      return scenario === 'repeat' ? { results: [pass('first'), fail('second', 'TimeoutError')] } : { infra: 'missing report' };
    }
    if (scenario === 'skipped') return { results: [{ ...pass(victim), outcome: 'skipped' }] };
    return { results: [scenario === 'solo' ? fail(victim, 'OSError') : pass(victim)] };
  });
  await classify(scout);
  expect(query(root, 'SELECT kind FROM flaky_tests')).toEqual([{ kind: 'infra' }]);
  expect(findPolluter).not.toHaveBeenCalled();
});

const polluter = 'other.py::test_prepare';
const first = 'file.py::A::test_first';
const sibling = 'file.py::B::test_next[a.b::c]';

function surveyed(ids: string[]) {
  const scout = setup();
  const { ledger, commitSha, target } = scout;
  const key = { phase: 'survey', commitSha, testSelector: target.selector };
  for (const iteration of [1, 2]) {
    const work = ledger.beginIteration({ ...key, iteration }, 'scout')!;
    const rows = ids.map(id => iteration === 1 ? fail(id) : pass(id));
    ledger.completeIteration(work.id, [pass(polluter), ...rows], { agent: 'scout' });
  }
  return scout;
}

test('a polluter process group that failed to exit is infra, not evidence of order dependence', async () => {
  const scout = surveyed([first]);
  vi.mocked(runPytest).mockImplementation(async (_, mode) => {
    if (!('count' in mode)) throw new Error('unexpected survey');
    return { results: mode.count === 1 ? [pass(first)] : [pass('first'), pass('second')] };
  });
  vi.mocked(findPolluter).mockResolvedValue({ infra: 'process group did not exit' });
  await classify(scout);
  expect(query(scout.root, 'SELECT kind FROM flaky_tests')).toEqual([{ kind: 'infra' }]);
  expect(mirror(scout.root, 'run.log')).toContain('process group did not exit');
});

test('bounded screens and searches group by file, not class; a single victim failure falls back to full search', async () => {
  const ids = [first, sibling, 'two.py::test_x', 'three.py::test_y'];
  const scout = surveyed(ids);
  const active = { screening: 0, search: 0 };
  const peak = { ...active };
  async function busy(step: keyof typeof active) {
    peak[step] = Math.max(peak[step], ++active[step]);
    await new Promise(resolve => setImmediate(resolve));
    active[step]--;
  }
  let pairs = 0;
  vi.mocked(runPytest).mockImplementation(async (_, mode) => {
    if ('pair' in mode) {
      expect(mode.pair).toEqual([polluter, sibling]);
      return { results: ++pairs === 1 ? [pass(polluter), fail(sibling)] : [fail(polluter), pass(sibling)] };
    }
    if (!('count' in mode)) throw new Error('unexpected survey');
    await busy('screening');
    return { results: mode.count === 1 ? [pass(mode.testId)] : [pass('first'), pass('second')] };
  });
  vi.mocked(findPolluter).mockImplementation(async (_, id) => {
    await busy('search');
    return id === sibling ? { reason: 'timeout' } : { polluter };
  });
  await classify(scout);
  expect(pairs).toBe(2);
  expect(peak).toEqual({ screening: 2, search: 2 });
  expect(vi.mocked(findPolluter).mock.calls.map(([, id]) => id)).toEqual(expect.arrayContaining(ids));
  expect(findPolluter).toHaveBeenCalledTimes(4);
  expect(scout.ledger.scout.classifications().get(sibling)).toBeNull();
  expect(mirror(scout.root, 'run.log')).toContain('no polluter found: timeout');
});

test('reopen after the second pair was interrupted reuses the first finding, solos, repeats and pair', async () => {
  const scout = surveyed([first, sibling]);
  let attempts = 0;
  vi.mocked(runPytest).mockImplementation(async (_, mode) => {
    if ('pair' in mode) {
      if (++attempts === 2) throw new Error('interrupted');
      return { results: [pass(polluter), fail(sibling)] };
    }
    if (!('count' in mode)) throw new Error('unexpected survey');
    return { results: mode.count === 1 ? [pass(mode.testId)] : [pass('first'), pass('second')] };
  });
  vi.mocked(findPolluter).mockResolvedValue({ polluter });
  await expect(classify(scout)).rejects.toThrow('interrupted');
  expect(scout.ledger.scout.classifications()).toEqual(new Map([[first, polluter]]));
  scout.ledger.close();
  const ledger = writer(scout.root);
  await classify({ ...scout, ledger });
  expect(ledger.scout.classifications()).toEqual(new Map([[first, polluter], [sibling, polluter]]));
  expect(findPolluter).toHaveBeenCalledTimes(1);
  expect(attempts).toBe(3);
  expect(runPytest).toHaveBeenCalledTimes(15);
  expect(mirror(scout.root, 'run.log')).toContain(`direct pair run 2/2 of ${JSON.stringify([polluter, sibling])} restarted`);
  expect(query(scout.root, `SELECT iteration FROM iterations WHERE phase='pair' AND status='done' ORDER BY iteration`))
    .toEqual([{ iteration: 1 }, { iteration: 2 }]);
});

test('Wilson 95% bounds and timeout, OS and network signatures', () => {
  expect(wilson(1, 2).lower95).toBeCloseTo(0.09453, 5);
  expect(wilson(1, 2).upper95).toBeCloseTo(0.90547, 5);
  expect(wilson(0, 10).lower95).toBeCloseTo(0);
  expect(wilson(10, 10).upper95).toBeCloseTo(1);
  expect(() => wilson(0, 0)).toThrow('Invalid sample');
  for (const type of ['TimeoutError', 'requests.ConnectionError', 'OSError', 'PermissionError', 'NetworkError']) {
    expect(infraSignature(type)).toBe(true);
  }
  expect(infraSignature('AssertionError @ tests/test_timeout.py')).toBe(false);
});
