import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import { classify, survey } from '../src/agents/scout.ts';
import * as pytest from '../src/tools/pytest.ts';
import { mirror, query, workspace, writer } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';

// Pin the fixture commit so the same deterministic survey seeds exercise both orders.
vi.mock('../src/tools/git.ts', () => ({ commitOf: async () => 'test' }));
afterEach(() => vi.restoreAllMocks());

function project(file: string, surveyIterations: number) {
  const root = workspace();
  const repo = join(root, 'fixture');
  cpSync(fixture.targetRepoPath, repo, { recursive: true });
  const config = { ...fixture, targetRepoPath: repo, targetTestPaths: [`unit/${file}`],
    isolationRepeats: 3, surveyConcurrency: 1, surveyIterations };
  const target = pytest.targetFor(root, config, new AbortController().signal, vi.fn());
  const ledger = writer(root);
  return { root, ledger, config, target, commitSha: 'test' };
}

test('a setup error in all five fresh processes needs earlier state; repeats distinguish self and external pollution', async () => {
  const scout = project('test_classification.py', 4);
  const { root, ledger, commitSha } = scout;
  const id = (test: string) => `test_classification.py::test_${test}`;
  const search = vi.spyOn(pytest, 'findPolluter');
  await survey(scout);
  await classify(scout);
  const findings = query(root, 'SELECT test_id, kind, polluter, notes FROM flaky_tests') as {
    test_id: string; kind: string; polluter: string | null; notes: string;
  }[];
  expect(findings).toHaveLength(4);
  const finding = (name: string) => findings.find(item => item.test_id === id(name))!;
  expect(finding('needs_setup')).toMatchObject({ kind: 'order-dependent', polluter: null });
  expect(JSON.parse(finding('needs_setup').notes).reason).toBe('fails when run alone: needs state that an earlier test sets up');
  expect(finding('network')).toMatchObject({ kind: 'infra', polluter: null });
  for (const name of ['needs_setup', 'network']) {
    expect(ledger.scout.outcomes('isolation', commitSha, id(name))).toEqual([]);
    expect(search.mock.calls.some(([, victim]) => victim === id(name))).toBe(false);
  }
  const outcomes = (phase: 'solo' | 'isolation', name: string) => ledger.scout.outcomes(phase, commitSha, id(name))
    .map(item => item.outcome);
  expect(outcomes('solo', 'needs_setup')).toEqual(Array(5).fill('error'));
  expect(outcomes('solo', 'self_polluting')).toEqual(Array(5).fill('passed'));
  expect(outcomes('isolation', 'self_polluting')).toEqual(['passed', 'failed', 'failed']);
  expect(outcomes('isolation', 'second_victim')).toEqual(['passed', 'passed', 'passed']);
  for (const name of ['self_polluting', 'second_victim']) {
    expect(finding(name)).toMatchObject({ kind: 'order-dependent', polluter: id('prepare') });
  }
  expect(JSON.parse(finding('self_polluting').notes).evidence).toContain('not rerunnable in one process on base: every fresh solo and repeat 1 passed; every later repeat failed');
  expect(finding('self_polluting').notes).not.toContain('leaks state');
  expect(finding('second_victim').notes).not.toContain('self-polluting');
  expect(search).toHaveBeenCalledTimes(1);
  expect(search.mock.calls[0]![1]).toBe(id('second_victim'));
  expect(JSON.parse(finding('self_polluting').notes).reason).toBe('confirmed by direct pair run');
  expect(query(root, `SELECT iteration, test_id, outcome FROM iterations JOIN test_results USING(iteration_id)
    WHERE phase = 'pair' ORDER BY iteration, position`)).toEqual([1, 2].flatMap(iteration => [
    { iteration, test_id: id('prepare'), outcome: 'passed' },
    { iteration, test_id: id('self_polluting'), outcome: 'failed' },
  ]));
  expect(mirror(root, 'run.log')).toContain('confirmed by direct pair run; not rerunnable in one process on base');
  expect(mirror(root, 'run.log')).toContain(`solo run 3/5 of ${id('needs_setup')}: error`);
  const head = ledger.head;
  await classify(scout);
  expect(ledger.head).toEqual(head);
}, 90_000);

test('mixed outcomes across five fresh processes are intrinsic, with no repeat or bisection', async () => {
  const scout = project('test_intermittent.py', 2);
  const barrier = join(scout.target.cwd, 'barrier');
  mkdirSync(barrier);
  writeFileSync(join(barrier, 'release'), '');
  const search = vi.spyOn(pytest, 'findPolluter');
  await survey(scout);
  await classify(scout);
  expect(query(scout.root, 'SELECT kind FROM flaky_tests')).toEqual([{ kind: 'intrinsic' }]);
  const id = 'test_intermittent.py::test_mixed_alone';
  expect(scout.ledger.scout.outcomes('solo', scout.commitSha, id).map(row => row.outcome))
    .toEqual(['passed', 'failed', 'passed', 'failed', 'passed']);
  expect(scout.ledger.scout.outcomes('isolation', scout.commitSha, id)).toEqual([]);
  expect(search).not.toHaveBeenCalled();
}, 30_000);
