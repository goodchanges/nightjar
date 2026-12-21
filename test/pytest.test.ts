import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { watch } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { recoverRuns, waitForCapacity, withProcess } from '../src/tools/process.ts';
import { findPolluter, polluterResult, runPytest, targetFor } from '../src/tools/pytest.ts';
import { workspace } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';

const victim = 'test_order.py::test_victim';
const polluter = 'test_order.py::test_polluter';
const parameter = 'test_order.py::test_environment[a.b::c]';
const target = () => targetFor(workspace(), fixture, new AbortController().signal, vi.fn());

test('serial seeded survey overrides xdist, isolates exact cases and bisects only the failing prefix', async () => {
  const context = target();
  const order = [polluter, victim, parameter];
  for (let n = 0; n < 2; n++) {
    expect(await runPytest(context, { seed: 17 })).toMatchObject({ results: [
      { testId: polluter, outcome: 'passed' }, { testId: victim, outcome: 'failed' },
      { testId: parameter, outcome: 'passed' },
    ] });
  }
  expect(await runPytest(context, { seed: 1 })).toMatchObject({
    results: expect.arrayContaining([expect.objectContaining({ testId: victim, outcome: 'passed' })]),
  });
  for (const testId of [victim, parameter]) {
    expect(await runPytest(context, { count: 2, testId })).toMatchObject({
      results: [{ outcome: 'passed' }, { outcome: 'passed' }],
    });
  }
  expect(await findPolluter(context, victim, order)).toEqual({ polluter, output: expect.stringContaining(polluter), exitCode: 0 });
  expect(await findPolluter(context, victim, [victim])).toHaveProperty('reason');
  expect(await findPolluter(context, victim, order, 1)).toMatchObject({ reason: 'timeout' });
  expect(await runPytest({ ...context, files: ['missing.py'] }, { seed: 17 })).toHaveProperty('infra');
  expect(await runPytest({ ...context, python: '/missing/python' }, { seed: 17 })).toHaveProperty('infra');
  expect(await recoverRuns(context.root)).toBe(0);
}, 45000);

test('a failed collector remains identifiable only alongside a complete suite and matching reports', async () => {
  const context = target();
  const repo = resolve(context.root, 'target');
  cpSync(context.repo, repo, { recursive: true });
  const cwd = resolve(repo, 'tests');
  writeFileSync(resolve(cwd, 'unit/test_unavailable.py'), 'raise ImportError("missing service")\n');
  const files = [...context.files, 'unit/test_unavailable.py'];
  const result = await runPytest({ ...context, repo, cwd, files }, { seed: 1 });
  expect(result).toMatchObject({ results: [{ testId: expect.stringContaining('collection:test_unavailable.py: ImportError'),
    outcome: 'error' }, expect.anything(), expect.anything(), expect.anything()] });
  expect(await runPytest({ ...context, repo, cwd, files: [files[1]!] }, { seed: 1 })).toHaveProperty('infra');
}, 25_000);

test('direct pairs run just the requested IDs in order with fresh state, including parametrized IDs', async () => {
  const context = target();
  const pair = await runPytest({ ...context, verification: true }, { pair: [polluter, victim] });
  expect(pair.summary).toContain('failed');
  expect(pair.reports).toMatchObject([{ testId: victim, outcome: 'failed', traceback: expect.stringContaining('assert not state') }]);
  expect(pair).toMatchObject({ results: [
    { testId: polluter, outcome: 'passed' }, { testId: victim, outcome: 'failed' },
  ] });
  expect(await runPytest(context, { pair: [victim, polluter] })).toMatchObject({ results: [
    { testId: victim, outcome: 'passed' }, { testId: polluter, outcome: 'passed' },
  ] });
  expect(await runPytest(context, { pair: [parameter, victim] })).toMatchObject({ results: [
    { testId: parameter, outcome: 'passed' }, { testId: victim, outcome: 'passed' },
  ] });
  expect(await runPytest(context, { pair: [polluter, 'test_order.py::test_deselected'] }))
    .toEqual({ infra: 'wrong direct pair selection or order' });
}, 30_000);

test('polluter evidence keeps the redacted tail even for a failed or verbose search', () => {
  const run = { code: 1, timedOut: false, stderr: 'Authorization: Bearer private\nlast\n',
    stdout: Array.from({ length: 60 }, (_, i) => `line ${i}`).join('\r\n') };
  const result = polluterResult(run, [polluter, victim]);
  expect(result).toMatchObject({ reason: 'no confirmed candidate' });
  expect(result.output?.split('\n')).toHaveLength(40);
  expect(result.output).toMatch(/^line 22\n[\s\S]*line 59\n\[REDACTED\]\nlast$/);
  const long = polluterResult({ ...run, stdout: 'a'.repeat(8000) }, []);
  expect(long.output).toHaveLength(4096);
  expect(long.output?.endsWith('[REDACTED]\nlast')).toBe(true);
});

test('only a confirmed predecessor can be a polluter', () => {
  const stdout = `-> the polluting test is: ${polluter}\n`;
  const run = { code: 0, stdout, stderr: '', timedOut: false };
  for (const bad of [{ code: 1 }, { timedOut: true }, { stderr: 'expected failure -- but it passed?' },
    { stdout: '' }, { stderr: 'Cannot allocate memory' }]) {
    expect(polluterResult({ ...run, ...bad }, [polluter, victim])).toHaveProperty('reason');
  }
  expect(polluterResult(run, [victim, polluter])).toHaveProperty('reason');
});

test('waits with reasons until BOTH resources are available; shutdown wakes the wait', async () => {
  vi.useFakeTimers();
  try {
    const controller = new AbortController();
    const log = vi.fn();
    const gib = 1024 ** 3;
    const measure = vi.fn().mockReturnValueOnce({ diskBytes: 9 * gib, memoryBytes: gib })
      .mockReturnValueOnce({ diskBytes: 10 * gib, memoryBytes: 0 }).mockReturnValue({ diskBytes: 10 * gib, memoryBytes: 1.5 * gib });
    const waiting = waitForCapacity({ signal: controller.signal, log }, measure);
    await vi.advanceTimersByTimeAsync(3000);
    await waiting;
    expect(log).toHaveBeenCalledTimes(2);
    expect(log.mock.calls[0]![0]).toMatch(/disk.*memory/);
    const blocked = waitForCapacity({ signal: controller.signal, log }, () => ({ diskBytes: 0, memoryBytes: 0 }));
    controller.abort();
    await expect(blocked).rejects.toThrow(/abort/i);
  } finally { vi.useRealTimers(); }
});

function probeTarget() {
  const root = workspace();
  const repo = resolve(root, 'pytest');
  cpSync(fixture.targetRepoPath, repo, { recursive: true });
  const config = { ...fixture, targetRepoPath: repo, targetTestPaths: ['unit/test_group_probe.py'] };
  return targetFor(root, config, new AbortController().signal, vi.fn());
}

async function probeReady(cwd: string) {
  // The probe publishes ready.json by atomic rename. Watch only for startup, never for cleanup.
  for await (const event of watch(cwd, { signal: AbortSignal.timeout(8000) })) {
    if (event.filename === 'ready.json') return;
  }
}

function expectStopped(pid: number) {
  expect(Number.isSafeInteger(pid) && pid > 1).toBe(true);
  let stat: string;
  try {
    stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code === 'ENOENT' || code === 'ESRCH') return;
    throw error;
  }
  expect(stat.slice(stat.lastIndexOf(')')), `PID ${pid}`).toMatch(/^\) Z /);
}

function expectProbeStopped(context: ReturnType<typeof probeTarget>) {
  const [pid, child, pgid, env] = JSON.parse(readFileSync(resolve(context.cwd, 'ready.json'), 'utf8')) as
    [number, number, number, { HOME: string; TMPDIR: string }];
  expect(pgid).not.toBe(process.pid);
  expect(new Set([pgid, pid, child]).size).toBe(3);
  for (const id of [pgid, pid, child]) expectStopped(id);
  expect(env).toEqual({ PATH: `${dirname(context.python)}:/usr/bin:/bin`, PYTHONDONTWRITEBYTECODE: '1',
    LANG: 'C.UTF-8', HOME: expect.stringMatching(/^\/var\/tmp\/.+\/home$/), TMPDIR: expect.stringMatching(/^\/var\/tmp\/.+\/tmp$/) });
  expect(existsSync(env.HOME)).toBe(false);
  expect(existsSync(env.TMPDIR)).toBe(false);
}

test('restart recovery targets only the stale workspace, even if the supervisor has not noticed EOF yet', async () => {
  const context = probeTarget();
  const ready = probeReady(context.cwd);
  const running = withProcess(context, 10000, { seed: 1 }, result => result);
  await ready;
  expect(await recoverRuns(workspace())).toBe(0);
  expect(await recoverRuns(context.root)).toBe(1);
  expectProbeStopped(context);
  expect(await running).toMatchObject({ timedOut: false, code: null });
  expect(await recoverRuns(context.root)).toBe(0);
}, 12000);

test('timeout reaps the full group, including its grandchild, with only disposable HOME and TMPDIR', async () => {
  const context = probeTarget();
  const run = await withProcess(context, 6000, { seed: 1 }, result => result);
  expect(run).toMatchObject({ timedOut: true });
  expectProbeStopped(context);
}, 12000);
