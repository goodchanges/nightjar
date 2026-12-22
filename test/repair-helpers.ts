import { execFileSync } from 'node:child_process';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';
import type { FixBrief } from '../src/agents/detective.ts';
import { wilson } from '../src/agents/scout.ts';
import { Night } from '../src/night.ts';
import { targetFor } from '../src/tools/pytest.ts';
import { config, nightId, workspace } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';

export const testId = 'test_order.py::test_victim';
export const file = 'tests/unit/test_order.py';
export const modelBrief: Omit<FixBrief, 'testId'> = {
  rootCause: 'shared-state', hypothesis: 'State leaks across tests', evidence: ['failed after polluter'],
  plannedFix: 'Restore state after mutation', filesToTouch: [file], confidence: 0.5,
};
export const brief: FixBrief = { ...modelBrief, testId };
export const budgets = { ...config.budgets, maxAttemptsPerWorkKey: undefined, tirionMaxModelRequests: 40,
  pools: { 'gemini-3.8-flash': 3, 'gemini-3.5-flash-lite': 120 } };

export function checkout(pools = budgets.pools) {
  const root = workspace({ ...fixture, targetRepoPath: 'target', budgets: { ...budgets, pools }, surveyIterations: 2, surveyConcurrency: 1,
    targetSonarProjectKey: 'test_fork', targetTestPaths: ['unit/test_order.py', 'unit/test_classification.py'] });
  const repo = join(root, 'target');
  cpSync(fixture.targetRepoPath, repo, { recursive: true });
  const git = (...args: string[]) => execFileSync('/usr/bin/git', args, {
    cwd: repo, timeout: 5000, env: { PATH: '/usr/bin:/bin' }, encoding: 'utf8',
  }).trim();
  git('init', '-q', '-b', 'main');
  git('add', '--', 'tests');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Introduce fixture');
  const commitSha = git('rev-parse', 'HEAD');
  return { root, repo, git, commitSha, python: fixture.targetPython };
}

export function project(pools = budgets.pools) {
  const { root, repo, git, commitSha } = checkout(pools);
  const night = new Night(root, nightId);
  onTestFinished(() => night.stop());
  const target = targetFor(root, night.config, new AbortController().signal, () => {});
  const finding = { testId, commitSha, runs: 6, failures: 5, failingSeeds: [1, 2, 3, 4, 5],
    polluter: 'test_classification.py::test_prepare', kind: 'order-dependent' as const,
    signatures: ['AssertionError'], ...wilson(5, 6) };
  night.ledger.scout.record(finding);
  return { root, repo, git, night, target, finding, commitSha };
}
