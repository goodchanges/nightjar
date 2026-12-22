import { execFile } from 'node:child_process';
import { EventEmitter } from 'node:events';
import * as Fs from 'node:fs';
import { existsSync, rmSync } from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { recoverRuns, withProcess } from '../src/tools/process.ts';
import { targetFor } from '../src/tools/pytest.ts';
import { workspace } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';

const group = 8_000_000; // outside the Linux PID range; no real child or signal
const child = new EventEmitter();
const files = new Map<string, string>();
let dir: string;

vi.mock('node:child_process', () => ({
  execFile: vi.fn((_python: string, _args: string[], options: { cwd: string }, done: (error: null, out: string, err: string) => void) => {
    dir = options.cwd;
    child.once('close', () => done(null, 'output', ''));
    return Object.assign(child, { pid: group, kill: vi.fn(), unref: vi.fn() });
  }),
}));

vi.mock('node:fs', async importOriginal => {
  const fs = await importOriginal<typeof Fs>();
  return {
    ...fs,
    readdirSync(path: string, options: { withFileTypes: true }) {
      if (path === '/proc') return ['self', String(group), '101', '102'];
      return fs.readdirSync(path, options);
    },
    readFileSync(path: string, encoding: 'utf8') {
      if (!/^\/proc\/\d+\//.test(path)) return fs.readFileSync(path, encoding);
      const value = files.get(path);
      if (value === undefined) throw Object.assign(new Error('exited'), { code: 'ENOENT' });
      return value;
    },
  };
});

beforeEach(() => {
  vi.useFakeTimers({ fakeNodeBuiltins: true });
  vi.spyOn(process, 'kill').mockReturnValue(true);
  files.set('/proc/101/stat', `101 (a ) tricky name) R 1 ${group} ${group} 0`);
  files.set('/proc/102/stat', `102 (unrelated) S ${group} 42 42 0`);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  child.removeAllListeners();
  files.clear();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

async function start() {
  const log = vi.fn();
  const target = targetFor(workspace(), fixture, new AbortController().signal, log);
  const read = vi.fn(() => 'read');
  const run = withProcess(target, 1000, { seed: 1 }, read);
  await vi.advanceTimersByTimeAsync(0);
  return { run, read, log, target };
}

test('permanent resource pressure becomes recorded infrastructure without launching pytest', async () => {
  const info = Fs.statfsSync('/var/tmp');
  vi.spyOn(Fs, 'statfsSync').mockReturnValue({ ...info, bavail: 0 });
  vi.mocked(execFile).mockClear();
  const { run, log, read } = await start();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(await run).toEqual({ infra: expect.stringMatching(/resource wait expired: free disk/) });
  expect(log).toHaveBeenLastCalledWith(expect.stringContaining('resource wait expired'));
  expect(execFile).not.toHaveBeenCalled();
  expect(read).not.toHaveBeenCalled();
});

test('a transient spawn failure without a PID retries once, never consumes an observation', async () => {
  vi.mocked(execFile).mockClear();
  const unavailable = (...[,,, done]: Parameters<typeof execFile>) => {
    queueMicrotask(() => done?.(Object.assign(new Error(), { code: 'EAGAIN' }), '', ''));
    return { once: vi.fn() };
  };
  const launch = vi.mocked(execFile, { partial: true });
  launch.mockImplementationOnce(unavailable).mockImplementationOnce(unavailable);
  const { run, read, log } = await start();
  expect(log).toHaveBeenCalledWith(expect.stringContaining('retry in 250 ms'));
  await vi.advanceTimersByTimeAsync(249);
  expect(execFile).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(1);
  expect(await run).toEqual({ infra: 'pytest supervisor launch failed twice' });
  expect(execFile).toHaveBeenCalledTimes(2);
  expect(read).not.toHaveBeenCalled();
  expect(existsSync(dir)).toBe(false);
});

test('recovery refuses a publicly writable volume without sticky-bit protection before scanning jobs', async () => {
  const root = workspace();
  const unsafe = Fs.lstatSync('/var/tmp');
  unsafe.mode = (unsafe.mode | 0o002) & ~0o1000;
  vi.spyOn(Fs, 'lstatSync').mockReturnValueOnce(unsafe);
  await expect(recoverRuns(root)).rejects.toThrow('Unsafe pytest scratch volume');
  expect(process.kill).not.toHaveBeenCalled();
});

test('supervisor exit and closed pipes do not release a run with a live reparented group member', async () => {
  const { run, read, log } = await start();
  child.emit('exit');
  child.emit('close');
  await vi.advanceTimersByTimeAsync(100);
  expect(read).not.toHaveBeenCalled();
  expect(existsSync(dir)).toBe(true);
  expect(vi.mocked(process.kill).mock.calls.length).toBeGreaterThan(1);
  for (const call of vi.mocked(process.kill).mock.calls) expect(call).toEqual([-group, 'SIGKILL']);
  files.set('/proc/101/stat', `101 (python) Z 1 ${group} ${group} 0`);
  await vi.advanceTimersByTimeAsync(100);
  expect(await run).toBe('read');
  expect(log).not.toHaveBeenCalled();
  expect(existsSync(dir)).toBe(false);
});

test('a live member at the ten-second deadline is logged as infra even when inherited pipes never close', async () => {
  const { run, read, log } = await start();
  await vi.advanceTimersByTimeAsync(1000); // job timeout, no exit or close event
  expect(process.kill).toHaveBeenCalledWith(-group, 'SIGKILL');
  await vi.advanceTimersByTimeAsync(9999);
  expect(log).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await run).toEqual({ infra: 'process group did not exit' });
  expect(log).toHaveBeenCalledWith('process group did not exit');
  expect(read).not.toHaveBeenCalled();
  expect(existsSync(dir)).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

test('recovery retains a workspace on deadline, then removes it only after the orphan exits', async () => {
  const { run, target } = await start();
  child.emit('exit');
  child.emit('close');
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await run).toEqual({ infra: 'process group did not exit' });

  // Only the grandchild remains. Another session has the same HOME but not the private TMPDIR.
  files.set('/proc/101/environ', `HOME=${dir}/home\0TMPDIR=${dir}/tmp\0`);
  files.set('/proc/102/environ', `HOME=${dir}/home\0TMPDIR=/tmp\0`);
  vi.mocked(process.kill).mockClear();
  const log = vi.fn();
  const blocked = expect(recoverRuns(target.root, log)).rejects.toThrow('process group did not exit');
  await vi.advanceTimersByTimeAsync(10_000);
  await blocked;
  expect(log).toHaveBeenCalledWith('process group did not exit');
  expect(existsSync(dir)).toBe(true);
  expect(process.kill).toHaveBeenCalledWith(-group, 'SIGKILL');
  expect(process.kill).not.toHaveBeenCalledWith(-42, 'SIGKILL');

  const recovered = recoverRuns(target.root, log);
  await vi.advanceTimersByTimeAsync(100);
  expect(existsSync(dir)).toBe(true);
  files.delete('/proc/101/stat');
  await vi.advanceTimersByTimeAsync(100);
  expect(await recovered).toBe(1);
  expect(existsSync(dir)).toBe(false);
});
