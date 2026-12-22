import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { withProcess } from '../src/tools/process.ts';
import { findPolluter, runPytest, targetFor } from '../src/tools/pytest.ts';
import { workspace } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';

const victim = 'test_order.py::test_victim';
const polluter = 'test_order.py::test_polluter';
const outside = 'test_classification.py::test_prepare';
const target = () => targetFor(workspace(), fixture, new AbortController().signal, vi.fn());

test('refuses unselected files, option-like node IDs and invalid counts before starting pytest', async () => {
  const context = target();
  for (const testId of [outside, `../${victim}`, `/other/${victim}`, `other/${victim}`, `@${victim}`,
    `-${victim}`, 'test_order.py', 'test_order.py::--help', `${victim}\n--help`, `${victim}[a\u2028b]`]) {
    const result = await runPytest(context, { testId, count: 1 });
    expect(result).toEqual({ infra: 'supervisor refused an invalid pytest request' });
  }
  for (const count of [0, 1.5, context.maxCount + 1]) {
    const result = await withProcess(context, 5000, { testId: victim, count }, run => run);
    expect(result).toMatchObject({ code: 64, stderr: expect.stringContaining('invalid seed or repeat count') });
  }
  expect(await runPytest(context, { pair: [outside, victim] })).toHaveProperty('infra');
  expect(await findPolluter(context, victim, [outside, victim])).toEqual({
    reason: 'supervisor refused an invalid polluter request', exitCode: 64,
    output: 'Nightjar refused request: node ID must match one configured file',
  });
}, 20_000);

test('only the configured pytest flags and values are allowed, including mandatory empty addopts', async () => {
  const context = target();
  for (const args of [[], ['-o', 'addopts=-n 4'], ['-p', 'other', '-o', 'addopts='], ['--timeout=0', '-o', 'addopts='],
    ['-m', 'slow', '-o', 'addopts='], ['--junitxml=../outside.xml', '-o', 'addopts='], [...context.args, '-x']]) {
    const result = await withProcess({ ...context, args }, 5000, { seed: 1 }, run => run);
    expect(result).toMatchObject({ code: 64, stderr: expect.stringContaining('unsupported pytest flag or value') });
  }
  for (const path of ['../test_order.py', '/absolute.py', '-p.py', '@args.py', 'unit/not_python.txt']) {
    const result = await withProcess({ ...context, files: [path] }, 5000, { seed: 1 }, run => run);
    expect(result).toMatchObject({ code: 64, stderr: expect.stringContaining('invalid relative Python test filename') });
  }
}, 20_000);

function request(job: unknown = { seed: 1 }) {
  const { root, cwd, files, maxCount, args, python } = target();
  const dir = mkdtempSync(join(root, `nightjar-${process.getuid!()}-${'a'.repeat(64)}-`));
  mkdirSync(join(dir, 'home'), { mode: 0o700 });
  mkdirSync(join(dir, 'tmp'), { mode: 0o700 });
  writeFileSync(join(dir, 'target.json'), JSON.stringify({ cwd, files, maxCount, args }), { mode: 0o600 });
  writeFileSync(join(dir, 'request.json'), JSON.stringify({ workspace: dir, job }), { mode: 0o600 });
  const run = (script = 'group.py', ...argv: string[]) => spawnSync(python, ['-B', resolve('src/tools', script), ...argv], {
    cwd: dir, env: { PATH: `${dirname(python)}:/usr/bin:/bin`, HOME: join(dir, 'home'), TMPDIR: root,
      LANG: 'C.UTF-8', PYTHONDONTWRITEBYTECODE: '1' }, encoding: 'utf8', timeout: 5000,
  });
  return { root, dir, run };
}

test('the Python boundary refuses raw argv, unknown fields, malformed jobs and mismatched polluter prefixes', () => {
  for (const args of [['-c', 'pass'], ['-m', 'pytest', '--help'], ['another.py'], ['pollution.py', '--fuzz']]) {
    expect(request().run('group.py', ...args)).toMatchObject({ status: 64, stderr: expect.stringContaining('command-line arguments') });
  }
  for (const job of [null, [], { seed: true }, { seed: -1 }, { seed: 2 ** 32 }, { seed: 1, flags: [] },
    { seed: 1, files: [outside] }, { seed: 1, report: '../output' }, { pair: [victim] }, { pair: [victim, victim] },
    { order: [victim, polluter], victim }, { order: [polluter, victim], victim, fuzz: true }]) {
    expect(request(job).run()).toMatchObject({ status: 64, stderr: expect.stringContaining('Nightjar refused request') });
  }
}, 20_000);

test('both entry points require a matching private workspace and reject symlinks and preexisting outputs', () => {
  const job = { victim, order: [polluter, victim] };
  const { dir, root, run } = request(job);
  chmodSync(dir, 0o755);
  for (const script of ['group.py', 'pollution.py']) {
    expect(run(script)).toMatchObject({ status: 64, stderr: expect.stringContaining('mode 0700') });
  }
  chmodSync(dir, 0o700);
  writeFileSync(join(dir, 'request.json'), JSON.stringify({ workspace: root, job }));
  expect(run('pollution.py')).toMatchObject({ status: 64, stderr: expect.stringContaining('workspace does not match') });
  for (const name of ['junit.xml', 'report.jsonl', 'order.txt', 'home/redirect']) {
    const privateRun = request(job);
    const link = join(privateRun.dir, name);
    symlinkSync(join(root, 'outside'), link);
    if (name === 'home/redirect') chmodSync(dirname(link), 0o750);
    expect(privateRun.run()).toMatchObject({ status: 64, stderr: expect.stringContaining('Nightjar refused') });
    expect(existsSync(join(root, 'outside'))).toBe(false);
  }
}, 20_000);

test('real bisection probes get separate HOME and TMPDIR under the validated private workspace', async () => {
  const root = workspace();
  const repo = join(root, 'fixture');
  cpSync(fixture.targetRepoPath, repo, { recursive: true });
  const context = targetFor(root, { ...fixture, targetRepoPath: repo }, new AbortController().signal, vi.fn());
  const probes = join(context.cwd, 'probes');
  mkdirSync(probes);
  const dir = await withProcess(context, 30_000, { victim, order: [polluter, victim] }, (result, workspace) => {
    expect(result).toMatchObject({ code: 0, stdout: expect.stringContaining(`the polluting test is: ${polluter}`) });
    const parent = dirname(workspace);
    expect(parent).toBe(`/var/tmp/nightjar-pytest-${process.getuid!()}`);
    const infoParent = lstatSync(parent);
    expect(infoParent.isDirectory()).toBe(true);
    expect(infoParent.uid).toBe(process.getuid!());
    expect(infoParent.mode & 0o7777).toBe(0o700);
    const info = statSync(workspace);
    expect(info.uid).toBe(process.getuid!());
    expect(info.mode & 0o777).toBe(0o700);
    for (const name of ['request.json', 'target.json']) expect(statSync(join(workspace, name)).mode & 0o777).toBe(0o600);
    const paths = readFileSync(join(probes, 'paths'), 'utf8').trim().split('\n').flatMap(line => JSON.parse(line) as string[]);
    expect(paths.length).toBeGreaterThanOrEqual(6);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      expect(dirname(path)).toBe(workspace);
      expect(existsSync(path)).toBe(false);
    }
    return workspace;
  });
  if (typeof dir !== 'string') throw new Error(dir.infra);
  expect(existsSync(dir)).toBe(false);
}, 35_000);
