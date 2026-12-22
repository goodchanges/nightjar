import { LocalSandbox } from '@future-agi/omega-core';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fix } from '../src/agents/fixer.ts';
import { unrepeatableMarker } from '../src/state/scout.ts';
import { mirror, nightId, query } from './helpers.ts';
import { brief, file, project, testId } from './repair-helpers.ts';

const route = { provider: 'google', configured_model: 'gemini-3.5-flash-lite' };
const execution = (exitCode: number, extra = {}, stderr = '') => ({ exitCode, timedOut: false, cancelled: false, stderr,
  stdout: JSON.stringify({ ...route, session_id: `session-${exitCode}`, exit_code: exitCode,
    outcome: { status: 'completed' }, exit_classification: 'success', final_text: 'done token=private', ...extra }) });

function setup() {
  const { night, target, commitSha, root, repo, git } = project();
  const { ledger, config } = night;
  ledger.repairs.decide('detective', testId, { status: 'briefed', brief });
  const run = () => fix({ ledger, config, target, commitSha }, nightId);
  const invoke = vi.spyOn(LocalSandbox.prototype, 'run');
  const findings = () => query(root, 'SELECT status, fix_branch, notes FROM flaky_tests');
  const receipts = () => query(root, `SELECT status, json_extract(result_json, '$.sessionId') AS session,
    json_extract(result_json, '$.status') AS outcome, json_extract(result_json, '$.result.final_text') AS answer
    FROM side_effects WHERE kind='tirion' ORDER BY rowid`);
  return { root, repo, git, ledger, config, invoke, run, findings, receipts };
}

beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', 'synthetic-gemini-credential');
  vi.stubEnv('SONARQUBE_TOKEN', 'synthetic-mcp-credential');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test('exit 75 retries in the same isolated branch, preserves work and records both receipts once', async () => {
  const { invoke, root, repo, git, run, findings, receipts } = setup();
  const original = readFileSync(join(repo, file), 'utf8');
  invoke.mockImplementationOnce(async cmd => {
    writeFileSync(join(cmd.cwd!, file), original.replace('state.append(1)', 'state.clear()'));
    return execution(75);
  }).mockImplementationOnce(async cmd => {
    expect(readFileSync(join(cmd.cwd!, file), 'utf8')).toContain('state.clear()');
    return execution(0);
  });
  await run();
  await run();
  expect(invoke).toHaveBeenCalledTimes(2);
  for (const [cmd] of invoke.mock.calls) {
    expect(cmd.args![cmd.args!.indexOf('--max-model-requests') + 1]).toBe('40');
  }
  const first = invoke.mock.calls[0]![0];
  expect(first.cwd).not.toBe(repo);
  expect(invoke.mock.calls[1]![0].cwd).toBe(first.cwd);
  expect(invoke.mock.calls[1]![0].stdin).toContain('Preserve completed work');
  for (const fragment of ['Fix the root cause', 'Do not skip', 'xfail', 'retry', 'delete tests', 'loosen assertions',
    'Edit only the files in filesToTouch. A change to any other file is rejected automatically.', 'Before editing', 'sonarqube_ci', 'test_fork', 'Introduce no new issues',
    brief.hypothesis, brief.plannedFix, file]) expect(first.stdin).toContain(fragment);
  expect(findings()).toMatchObject([{ status: 'patched', fix_branch: expect.stringMatching(/^nightjar\/fix-test-order.*-night-1$/) }]);
  expect(git('worktree', 'list', '--porcelain')).toContain(`worktree ${first.cwd}`);
  expect(git('status', '--porcelain')).toBe('');
  expect(readFileSync(join(repo, file), 'utf8')).toBe(original);
  expect(receipts()).toEqual([
    { status: 'failed', session: 'session-75', outcome: 'retry', answer: 'done [REDACTED]' },
    { status: 'done', session: 'session-0', outcome: 'completed', answer: 'done [REDACTED]' },
  ]);
  expect(query(root, `SELECT status FROM side_effects WHERE kind='worktree'`)).toEqual([{ status: 'done' }]);
  expect(mirror(root, 'run.jsonl')).not.toContain('private');
});

test.each([
  [1, 'sonar-unavailable', 'required MCP server sonarqube_ci unavailable'], [1, 'tirion-failed', 'step limit'],
  [2, 'tirion-failed', 'bad flag'], [143, 'tirion-failed', 'timeout'], [0, 'route-mismatch', ''],
] as const)('exit %i (%s) is terminal and persists a needs-human reason', async (code, reason, stderr) => {
  const { invoke, run, findings, receipts } = setup();
  invoke.mockResolvedValue(execution(code, code ? {} : { provider: 'wrong' }, stderr));
  await run();
  expect(invoke).toHaveBeenCalledOnce();
  expect(receipts()).toMatchObject([{ status: 'failed', outcome: reason }]);
  expect(findings()).toMatchObject([{ status: 'needs-human', notes: expect.stringContaining(reason) }]);
});

test('keeps redacted stderr in the failed receipt but logs only the cause, never echoed stdin', async () => {
  const { invoke, run, root } = setup();
  invoke.mockImplementationOnce(async cmd => execution(1, {},
    `context only\n${cmd.stdin}\nsynthetic-gemini-credential\npermission denied token=private\n`));
  await run();
  const saved = query(root, `SELECT json_extract(result_json, '$.stderrTail') AS tail FROM side_effects WHERE kind='tirion'`);
  expect(saved).toEqual([{ tail: 'context only\n[PROMPT]\n[REDACTED]\npermission denied [REDACTED]' }]);
  const log = mirror(root, 'run.log');
  expect(log).toContain('tirion-failed, exit 1: permission denied [REDACTED]');
  expect(log + mirror(root, 'run.jsonl')).not.toMatch(/context only|Fix the root cause|Restore state|synthetic-gemini|private/);
});

test('replay between settlement and diff review never repeats a successful Tirion turn or creates a second tree', async () => {
  const { invoke, ledger, root, run, findings } = setup();
  invoke.mockImplementation(async cmd => {
    const path = join(cmd.cwd!, file);
    writeFileSync(path, readFileSync(path, 'utf8').replace('assert not state', 'pass'));
    return execution(0);
  });
  vi.spyOn(ledger.repairs, 'decide').mockImplementationOnce(() => { throw new Error('interrupted'); });
  await expect(run()).rejects.toThrow('interrupted');
  await run();
  expect(invoke).toHaveBeenCalledOnce();
  expect(query(root, `SELECT status FROM side_effects WHERE kind='worktree'`)).toEqual([{ status: 'done' }]);
  expect(findings()).toMatchObject([{ status: 'diff-rejected', notes: expect.stringContaining('assertions-reduced') }]);
  expect(ledger.repairs.patched()).toMatchObject([{ testId, branch: expect.stringMatching(/^nightjar\/fix-/) }]);
});

test('one Tirion prompt, budget reservation and worktree cover every group member', async () => {
  const { night, finding, root, target, commitSha } = project();
  const { ledger, config } = night;
  const sibling = 'test_order.py::test_other';
  ledger.scout.record({ ...finding, testId: sibling, evidence: [unrepeatableMarker] });
  ledger.repairs.group(target);
  ledger.repairs.decide('detective', testId, { status: 'briefed', brief });
  const invoke = vi.spyOn(LocalSandbox.prototype, 'run').mockImplementation(async cmd => {
    const path = join(cmd.cwd!, file);
    writeFileSync(path, readFileSync(path, 'utf8').replace('state.append(1)', 'state.clear()'));
    return execution(0);
  });
  await fix({ ledger, config, target, commitSha }, nightId);
  expect(invoke).toHaveBeenCalledOnce();
  expect(invoke.mock.calls[0]![0].stdin).toContain(JSON.stringify([testId, sibling]));
  expect(invoke.mock.calls[0]![0].stdin).toContain(`Not rerunnable in one process on the unpatched base: ["${sibling}"]`);
  expect(invoke.mock.calls[0]![0].stdin).toContain('Fix the cause of the failing suite orders');
  expect(query(root, `SELECT status, count(DISTINCT fix_branch) AS branches FROM flaky_tests GROUP BY status`))
    .toEqual([{ status: 'patched', branches: 1 }]);
  expect(query(root, `SELECT kind FROM side_effects WHERE kind='model'`)).toHaveLength(1);
});

test('a stored product-only brief cannot buy a Tirion turn under the default policy', async () => {
  const { night, root, target, commitSha } = project();
  const { ledger, config } = night;
  ledger.repairs.decide('detective', testId, { status: 'briefed', brief: { ...brief, filesToTouch: ['src/service.py'] } });
  const invoke = vi.spyOn(LocalSandbox.prototype, 'run');
  await fix({ ledger, config, target, commitSha }, nightId);
  expect(invoke).not.toHaveBeenCalled();
  expect(query(root, 'SELECT kind FROM side_effects')).toEqual([]);
  expect(ledger.report.snapshot(nightId).findings[0]).toMatchObject({ status: 'needs-human',
    decisionReason: 'the fix seems to need a product code change' });
});

test('a linked worktree root fails closed, before spending a model request', async () => {
  const { root, repo, invoke, run, findings } = setup();
  symlinkSync(repo, join(root, 'worktrees'));
  await run();
  expect(invoke).not.toHaveBeenCalled();
  expect(query(root, 'SELECT kind, status FROM side_effects')).toEqual([]);
  expect(findings()).toMatchObject([{ status: 'needs-human', notes: expect.stringContaining('worktree-unavailable') }]);
});

test('a short Lite pool creates no worktree, branch, or reservation for a brief', async () => {
  const { root, git, config, invoke, run, findings } = setup();
  config.budgets.pools['gemini-3.5-flash-lite'] = config.budgets.tirionMaxModelRequests - 1;
  await run();
  expect(invoke).not.toHaveBeenCalled();
  expect(existsSync(join(root, 'worktrees'))).toBe(false);
  expect(git('branch', '--list', 'nightjar/*')).toBe('');
  expect(query(root, 'SELECT kind FROM side_effects')).toEqual([]);
  expect(findings()).toMatchObject([{ status: 'needs-human', fix_branch: null, notes: expect.stringContaining('budget-reached') }]);
});

test('a setup failure after reservation closes the grant without dispatching Tirion', async () => {
  const { root, invoke, run, findings } = setup();
  writeFileSync(join(root, 'worktrees'), 'not a directory');
  await run();
  expect(invoke).not.toHaveBeenCalled();
  expect(query(root, 'SELECT kind, status FROM side_effects ORDER BY rowid'))
    .toEqual([{ kind: 'model', status: 'failed' }, { kind: 'worktree', status: 'failed' }]);
  expect(findings()).toMatchObject([{ status: 'needs-human', notes: expect.stringContaining('worktree-unavailable') }]);
});

test('an unsuccessful launch does not block other findings or leave a reservation active', async () => {
  const { run, invoke, ledger, findings, root } = setup();
  const other = 'test_order.py::test_environment';
  ledger.scout.record({ testId: other, commitSha: 'abc', runs: 2, failures: 1, failingSeeds: [1],
    kind: 'intrinsic', rate: 0.5, lower95: 0.09, upper95: 0.91, signatures: ['AssertionError'] });
  ledger.repairs.decide('detective', other, { status: 'briefed', brief: { ...brief, testId: other } });
  invoke.mockRejectedValueOnce(new Error('private launch text')).mockResolvedValueOnce(execution(2));
  await run();
  expect(invoke).toHaveBeenCalledTimes(2);
  expect(findings()).toMatchObject([{ status: 'needs-human' }, { status: 'needs-human' }]);
  expect(query(root, `SELECT status FROM side_effects WHERE kind='model'`)).toEqual([{ status: 'failed' }, { status: 'failed' }]);
  expect(JSON.stringify(query(root, `SELECT * FROM side_effects`))).not.toContain('private launch text');
});

test('a repeated disconnect cannot bypass the per-work-key attempt ceiling', async () => {
  const { run, invoke, findings, receipts } = setup();
  invoke.mockResolvedValue(execution(75));
  await run();
  expect(receipts()).toHaveLength(3);
  expect(invoke).toHaveBeenCalledTimes(3);
  expect(findings()).toMatchObject([{ status: 'needs-human', notes: expect.stringContaining('attempts-exhausted') }]);
}, 10_000);

test('no MCP credential: no worktree, no requests, no fallback', async () => {
  const { invoke, run, root, findings } = setup();
  vi.stubEnv('SONARQUBE_TOKEN', '');
  await run();
  expect(invoke).not.toHaveBeenCalled();
  expect(query(root, 'SELECT * FROM side_effects')).toHaveLength(0);
  expect(findings()).toMatchObject([{ status: 'needs-human', notes: expect.stringContaining('fixer-not-configured') }]);
});
