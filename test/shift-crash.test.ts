import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, onTestFinished, test } from 'vitest';
import { main } from '../src/cli.ts';
import { recoverRuns } from '../src/tools/process.ts';
import { mirror, nightId, query, workspace } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';

type Attempt = { seed: number; pid: number; pgid: number; home: string; tmp: string };
type Row = { id: number; iteration: number; seed: number; status: string };
const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));

function project(concurrency: number) {
  const root = workspace({ ...fixture, targetRepoPath: 'target', surveyIterations: concurrency + 1,
    surveyConcurrency: concurrency, isolationRepeats: 2 });
  const repo = join(root, 'target');
  cpSync(fixture.targetRepoPath, repo, { recursive: true });
  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, timeout: 5000, env: { PATH: '/usr/bin:/bin' } });
  git('init', '-q');
  git('add', '--', 'tests');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Test fixture');
  const dir = join(repo, 'tests', 'barrier');
  mkdirSync(dir);
  const attempts = (): Attempt[] => {
    const file = join(dir, 'attempts');
    if (!existsSync(file)) return [];
    return readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  };
  const rows = () => query(root, `SELECT iteration_id AS id, iteration, seed, status FROM iterations
    WHERE phase='survey' ORDER BY iteration`) as Row[];
  return { root, rows, attempts, release: (key: string | number) => writeFileSync(join(dir, String(key)), '') };
}

function launch(root: string, ...args: string[]) {
  const child = spawn(process.execPath, [cli, ...args], {
    cwd: root, timeout: 55_000, env: { GEMINI_API_KEY: 'synthetic-must-not-leak' },
  });
  const closed = once(child, 'close');
  let output = '';
  child.stderr.on('data', chunk => { output += String(chunk); });
  child.stdout.on('data', chunk => { output += String(chunk); });
  onTestFinished(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await closed;
    recoverRuns(root);
  });
  return { child, closed, output: () => output };
}

function stopped(pid: number) {
  try { return /\) Z /.test(readFileSync(`/proc/${pid}/stat`, 'utf8')); }
  catch (error) { return (error as NodeJS.ErrnoException).code === 'ENOENT'; }
}

function verify(root: string) {
  const commands = ['verify-log', `runs/${nightId}/`];
  const result: string[] = [];
  expect(main(commands, line => result.push(line), join(root, 'runs'))).toBe(0);
  expect(result).toEqual(['OK']);
}

test('SIGKILL: real Omega and pytest redo all four in-flight seeds once, never the committed one', async () => {
  const { root, rows, attempts, release } = project(4);
  const first = launch(root, 'start', nightId);
  await expect.poll(attempts, { timeout: 20_000 }).toHaveLength(4);
  const allowed = attempts()[0]!.seed;
  release(allowed);
  await expect.poll(attempts, { timeout: 15_000 }).toHaveLength(5);
  const before = rows();
  const inflight = before.filter(row => row.status === 'running');
  expect(inflight).toHaveLength(4);
  expect(before.filter(row => row.status === 'done')).toMatchObject([{ seed: allowed }]);
  const status = execFileSync(process.execPath, [cli, 'status'], { cwd: root, timeout: 5000, encoding: 'utf8' });
  expect(status).toContain('1/5 done, 4 in flight');
  expect(first.child.kill('SIGKILL')).toBe(true);
  expect(await first.closed).toEqual([null, 'SIGKILL']);
  expect(rows()).toEqual(before);
  const original = attempts();
  expect(new Set(original.map(a => a.pgid)).size).toBe(5);
  await expect.poll(() => original.every(a => stopped(a.pid) && stopped(a.pgid)), { timeout: 5000 }).toBe(true);
  release('release');
  const second = launch(root, 'resume');
  const exit = await second.closed;
  expect(exit, second.output()).toEqual([0, null]);
  expect(rows()).toEqual(before.map(row => ({ ...row, status: 'done' })));
  const all = attempts();
  expect(all).toHaveLength(9);
  expect(new Set(all.map(a => a.home)).size).toBe(9);
  expect(new Set(all.map(a => a.tmp)).size).toBe(9);
  for (const run of all) expect(existsSync(run.tmp) || existsSync(run.home)).toBe(false);
  for (const row of before) {
    expect(all.filter(a => a.seed === row.seed)).toHaveLength(row.status === 'done' ? 1 : 2);
  }
  const events = (event: string) => query(root, `SELECT json_extract(data_json, '$.id') AS id,
    json_extract(data_json, '$.seed') AS seed FROM events WHERE event='${event}' AND step='survey' ORDER BY id`);
  expect(events('iteration.retried')).toEqual(inflight.map(({ id, seed }) => ({ id, seed })));
  expect(events('iteration.done')).toEqual(before.map(({ id, seed }) => ({ id, seed })));
  expect(query(root, `SELECT * FROM iterations JOIN test_results USING(iteration_id) WHERE phase='survey'`)).toHaveLength(15);
  expect(mirror(root, 'run.log')).toMatch(/process stopped[\s\S]*picked up again from step 1 of 7/);
  expect(mirror(root, 'run.log')).toContain('shift ended');
  expect(mirror(root, 'run.jsonl')).not.toContain('synthetic-must-not-leak');
  verify(root);
}, 85_000);

test('SIGTERM: closes the process group, records a clean stop and resumes without a false crash', async () => {
  const { root, release, attempts } = project(1);
  const first = launch(root, 'start', nightId);
  await expect.poll(attempts, { timeout: 20_000 }).toHaveLength(1);
  first.child.kill('SIGTERM');
  expect(await first.closed).toEqual([130, null]);
  expect(mirror(root, 'run.log')).toContain('clean shutdown');
  expect(existsSync(attempts()[0]!.tmp)).toBe(false);
  release('release');
  const second = launch(root, 'start', nightId);
  expect(await second.closed, second.output()).toEqual([0, null]);
  expect(mirror(root, 'run.log')).not.toContain('process stopped');
  expect(attempts()).toHaveLength(3);
  verify(root);
}, 65_000);
