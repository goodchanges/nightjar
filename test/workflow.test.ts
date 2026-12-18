import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import { main } from '../src/cli.ts';
import { steps } from '../src/state/shift.ts';
import * as pytest from '../src/tools/pytest.ts';
import { nightShift } from '../src/workflow/night-shift.ts';
import { mirror, nightId, query, workspace } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';

afterEach(() => vi.restoreAllMocks());

function setup() {
  const config = { ...fixture, surveyIterations: 2, surveyConcurrency: 1, isolationRepeats: 1 };
  const root = workspace(config);
  const print = vi.fn();
  const cli = (...args: string[]) => main(args, print, join(root, 'runs'));
  const path = join(root, 'state', `${nightId}.checkpoint.json`);
  const checkpoint = () => JSON.parse(readFileSync(path, 'utf8'));
  return { root, cli, config, print, path, checkpoint };
}

const pass = { testId: 'test_order.py::test_victim', outcome: 'passed' as const, durationMs: 1 };
const fail = { ...pass, outcome: 'failed' as const, errorSignature: 'AssertionError' };

test('status and resume without a shift are read-only; CLI rejects malformed commands', async () => {
  const { root, cli } = setup();
  for (const command of ['resume', 'status']) expect(await cli(command)).toBe(2);
  for (const args of [['start', '../escape'], ['start', 'n', 'n'], ['status', '--expect-count', '1']]) {
    expect(await cli(...args)).toBe(2);
  }
  expect(existsSync(join(root, 'state'))).toBe(false);
});

test('an unavailable checkout exhausts bounded Git attempts and logs a safe diagnosis', async () => {
  const root = workspace({ targetRepoPath: 'missing' });
  const print = vi.fn();
  expect(await main(['start', nightId], print, join(root, 'runs'))).toBe(1);
  expect(print).toHaveBeenCalledWith('Cannot read target commit');
  expect(mirror(root, 'run.log')).toContain('cannot read target commit after three attempts');
});

test('Omega snapshots resume a failed classify step without running survey again, including after a finished snapshot', async () => {
  const { root, cli, print, path, checkpoint } = setup();
  const run = vi.spyOn(pytest, 'runPytest').mockResolvedValueOnce({ results: [pass] })
    .mockResolvedValueOnce({ results: [fail] }).mockRejectedValueOnce(new Error('private error text'))
    .mockResolvedValueOnce({ results: [pass] }).mockResolvedValue({ results: [fail] });
  expect(await cli('start', nightId)).toBe(1);
  expect(checkpoint()).toMatchObject({ phase: 'failed', state: { input: nightId } });
  expect(readFileSync(path, 'utf8')).not.toContain('private error text');
  expect(existsSync(`${path}.tmp`)).toBe(false);
  expect(await cli('start')).toBe(0);
  expect(checkpoint().phase).toBe('finished');
  expect(query(root, 'SELECT name FROM steps ORDER BY step_index')).toEqual(steps.map(name => ({ name })));
  expect(query(root, "SELECT name FROM steps WHERE status='deferred' ORDER BY step_index"))
    .toEqual(steps.slice(2, 6).map(name => ({ name })));
  expect(query(root, 'SELECT kind FROM flaky_tests')).toEqual([{ kind: 'intrinsic' }]);
  expect(mirror(root, 'run.log')).toContain('picked up again from step 2 of 7');
  expect(mirror(root, 'run.log')).not.toContain('process stopped');
  expect(await cli('status')).toBe(0);
  expect(print).toHaveBeenLastCalledWith(expect.stringMatching(/shift ended.*2\/2 done.*1 classified/));
  const summary = `${nightId}: shift ended; step report; survey 2/2 done, 0 in flight, 0 infra; 1 classified`;
  expect(mirror(root, 'run.log')).not.toContain(`${nightId}: open;`);
  expect(mirror(root, 'run.log')).toMatch(/shift ended\n[^\n]*night-1: shift ended; step report/);
  expect(mirror(root, 'run.log')).toContain(summary);
  expect(print.mock.calls.filter(([line]) => line === summary)).toHaveLength(2); // shift and status
  const head = mirror(root, 'HEAD.json');
  expect(await cli('resume')).toBe(0);
  expect(mirror(root, 'HEAD.json')).toBe(head);
  expect(run).toHaveBeenCalledTimes(8); // two survey, one interrupted solo, five finished solos
  expect(query(root, "SELECT iteration FROM iterations WHERE phase='solo' AND status='done' ORDER BY iteration"))
    .toEqual([1, 2, 3, 4, 5].map(iteration => ({ iteration })));
  expect(await cli('verify-log', `runs/${nightId}/`)).toBe(0);
}, 15000);

test('refuses a changed plan and wrong-night checkpoint, never reports a survey with no usable evidence as success', async () => {
  const { root, cli, config, path, checkpoint, print } = setup();
  vi.spyOn(pytest, 'runPytest').mockResolvedValue({ infra: 'no summary' });
  expect(await cli('start', nightId)).toBe(1);
  expect(await cli('status', nightId)).toBe(0);
  expect(print).toHaveBeenLastCalledWith(expect.stringContaining('0/2 done, 0 in flight, 2 infra'));
  writeFileSync(join(root, 'nightjar.config.json'), JSON.stringify({ ...config, targetTestPaths: ['other.py'] }));
  expect(await cli('resume', nightId)).toBe(1);
  expect(print).toHaveBeenLastCalledWith('Night plan changed');
  writeFileSync(path, JSON.stringify({ ...checkpoint(), state: { input: 'wrong' } }));
  await expect(nightShift(root, nightId, new AbortController().signal, print)).rejects.toThrow('Wrong night');
});
