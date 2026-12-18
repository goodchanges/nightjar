import { cpSync, existsSync, readFileSync } from 'node:fs';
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
  expect(await findPolluter(context, victim, order)).toEqual({ polluter });
  expect(await findPolluter(context, victim, [victim])).toHaveProperty('reason');
  expect(await findPolluter(context, victim, order, 1)).toEqual({ reason: 'timeout' });
  expect(await runPytest({ ...context, files: ['missing.py'] }, { seed: 17 })).toHaveProperty('infra');
  expect(await runPytest({ ...context, python: '/missing/python' }, { seed: 17 })).toHaveProperty('infra');
  expect(await recoverRuns(context.root)).toBe(0);
}, 45000);

test('direct pairs run just the requested IDs in order with fresh state, including parametrized IDs', async () => {
  const context = target();
  expect(await runPytest(context, { pair: [polluter, victim] })).toMatchObject({ results: [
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

test('restart recovery targets only the stale workspace, even if the supervisor has not noticed EOF yet', async () => {
  const context = probeTarget();
  const ready = resolve(context.cwd, 'ready.json');
  const running = withProcess(context, 10000, { seed: 1 }, result => result);
  await expect.poll(() => existsSync(ready), { timeout: 8000 }).toBe(true);
  expect(await recoverRuns(workspace())).toBe(0);
  expect(await recoverRuns(context.root)).toBe(1);
  expect(await running).toMatchObject({ timedOut: false, code: null });
  expect(await recoverRuns(context.root)).toBe(0);
}, 12000);

test('timeout reaps the full group, including its grandchild, with only disposable HOME and TMPDIR', async () => {
  const context = probeTarget();
  const run = await withProcess(context, 6000, { seed: 1 }, result => result);
  expect(run).toMatchObject({ timedOut: true });
  const [pid, child, pgid, env] = JSON.parse(readFileSync(resolve(context.cwd, 'ready.json'), 'utf8'));
  expect(pgid).not.toBe(process.pid);
  for (const id of [pid, child]) {
    const stat = `/proc/${id}/stat`;
    if (existsSync(stat)) expect(readFileSync(stat, 'utf8')).toMatch(/\) Z /);
  }
  expect(env).toEqual({ PATH: `${dirname(context.python)}:/usr/bin:/bin`, PYTHONDONTWRITEBYTECODE: '1',
    LANG: 'C.UTF-8', HOME: expect.stringMatching(/^\/var\/tmp\/.+\/home$/), TMPDIR: expect.stringMatching(/^\/var\/tmp\/.+\/tmp$/) });
  expect(existsSync(env.HOME)).toBe(false);
  expect(existsSync(env.TMPDIR)).toBe(false);
}, 12000);
