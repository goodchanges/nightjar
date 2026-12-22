import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LocalSandbox } from '@future-agi/omega-core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { main } from '../src/cli.ts';
import * as verifier from '../src/agents/verifier.ts';
import { steps } from '../src/state/shift.ts';
import * as pytest from '../src/tools/pytest.ts';
import { nightShift } from '../src/workflow/night-shift.ts';
import { mirror, nightId, query, workspace } from './helpers.ts';
import { fixture } from './pytest-helpers.ts';
import { brief, budgets, checkout, file, modelBrief } from './repair-helpers.ts';
import * as sonar from '../src/tools/sonar.ts';
import { GitHub } from '../src/tools/github.ts';

beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', 'synthetic-google');
  vi.stubEnv('SONAR_TOKEN', 'synthetic-web');
  vi.stubEnv('SONARQUBE_TOKEN', 'synthetic-mcp');
  vi.stubEnv('GH_TOKEN', 'synthetic-publish');
  vi.stubEnv('DISCORD_WEBHOOK_URL', '');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function setup() {
  const config = { ...fixture, targetSonarProjectKey: undefined, surveyIterations: 2, surveyConcurrency: 1, isolationRepeats: 1,
    budgets: { ...fixture.budgets, pools: { 'gemini-3.8-flash': 0, 'gemini-3.5-flash-lite': 0 } } };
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
  expect(query(root, "SELECT name FROM steps WHERE status!='done'")).toEqual([]);
  expect(mirror(root, 'morning-report.md')).toContain('picked up again from step 2 of 7');
  expect(mirror(root, 'morning-report.html')).toContain('detective-not-configured');
  expect(query(root, 'SELECT kind, status FROM flaky_tests')).toEqual([{ kind: 'intrinsic', status: 'needs-human' }]);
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

test.each([
  ['gemini-3.8-flash', 3], ['gemini-3.5-flash-lite', 0],
] as const)('Omega hands a %s brief to Fixer and reports its author without checkpointing model output', async (author, cap) => {
  const { root, git } = checkout({ ...budgets.pools, 'gemini-3.8-flash': cap });
  vi.spyOn(pytest, 'runPytest').mockResolvedValueOnce({ results: [pass] })
    .mockResolvedValueOnce({ results: [{ ...fail, traceback: 'failure trace' }] })
    .mockResolvedValueOnce({ results: [fail] }).mockImplementation(async (_, mode) => {
      if (!('count' in mode) || mode.count === 1) return { results: [pass] };
      return { results: Array.from({ length: mode.count }, (_, i) => ({ ...pass, testId: `${mode.testId}[${i + 1}-${mode.count}]` })) };
    });
  vi.spyOn(sonar.Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  const published = { number: 31, url: 'https://github.com/goodchanges/trinity/pull/31' };
  const publish = vi.spyOn(GitHub.prototype, 'publish').mockResolvedValue(published);
  const conclude = vi.spyOn(GitHub.prototype, 'conclude').mockResolvedValue();
  vi.spyOn(sonar, 'pollGate').mockResolvedValue({ passed: true, status: 'OK' });
  const greeting = 'Good morning, maintainers. Coffee has taken wing.';
  const response = (content: string) => Response.json({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] });
  const model = vi.fn().mockResolvedValueOnce(response(JSON.stringify(modelBrief))).mockResolvedValueOnce(response(greeting));
  vi.stubGlobal('fetch', model);
  const cli = vi.spyOn(LocalSandbox.prototype, 'run').mockImplementation(async cmd => {
    const path = join(cmd.cwd!, file);
    writeFileSync(path, readFileSync(path, 'utf8').replace('state.append(1)', 'state.clear()'));
    return { stdout: JSON.stringify({ outcome: { status: 'completed' }, session_id: 'fixture-session',
      configured_model: 'gemini-3.5-flash-lite', provider: 'google', exit_code: 0, exit_classification: 'success' }),
    exitCode: 0, stderr: '', timedOut: false };
  });
  const print = vi.fn();
  const start = () => main(['start', nightId], print, join(root, 'runs'));
  expect(await start()).toBe(0);
  expect(await start()).toBe(0);
  expect(model).toHaveBeenCalledTimes(2); // one brief, one greeting, no redispatch on restart
  expect(publish).toHaveBeenCalledOnce();
  expect(conclude).toHaveBeenCalledWith(published, expect.stringContaining('0/221'), true);
  for (const name of ['morning-report.md', 'morning-report.html']) {
    const page = mirror(root, name);
    for (const detail of [greeting, author, 'ready-for-human', published.url, '0/221']) expect(page).toContain(detail);
  }
  expect(JSON.parse(model.mock.calls[0]![1].body).model).toBe(author);
  expect(cli).toHaveBeenCalledOnce();
  expect(query(root, `SELECT status, json_extract(notes, '$.briefModel') AS author FROM flaky_tests`))
    .toEqual([{ status: 'ready-for-human', author }]);
  expect(mirror(root, 'run.log')).toContain(`briefed by ${author}: ${brief.testId}`);
  const reports = print.mock.calls.map(([message]) => message).filter(message => message.includes('## Detective briefs'));
  expect(reports).toHaveLength(2);
  for (const report of reports) {
    expect(report).toContain(`\`${brief.testId}\` — \`${author}\``);
    expect(report).not.toMatch(/failure trace|Restore state|synthetic-google|fixture-session/);
  }
  expect(readFileSync(join(root, 'state', `${nightId}.checkpoint.json`), 'utf8'))
    .not.toMatch(/failure trace|Restore state|synthetic-google|fixture-session/);
  expect(git('status', '--porcelain')).toBe('');
}, 15_000);

test('with patrol disabled the final gate check still precedes the report and is not repeated on finished resume', async () => {
  const { root, cli, config } = setup();
  writeFileSync(join(root, 'nightjar.config.json'), JSON.stringify({ ...config, shiftEnd: null }));
  vi.spyOn(pytest, 'runPytest').mockResolvedValue({ results: [pass] });
  const gates = vi.spyOn(verifier, 'recheckPending');
  expect(await cli('start', nightId)).toBe(0);
  expect(await cli('resume', nightId)).toBe(0);
  expect(gates.mock.calls.map(call => call[2])).toEqual([{ final: true, until: 0 }]);
  expect(mirror(root, 'morning-report.md')).toContain('Nightjar morning report');
});

test('verification crossing 07:00 finishes, launches no patrol seed and still writes both reports', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-22T01:29:00Z'));
  const { root, cli, config } = setup();
  writeFileSync(join(root, 'nightjar.config.json'), JSON.stringify({ ...config, shiftEnd: '07:00', timezone: 'Asia/Kolkata' }));
  const run = vi.spyOn(pytest, 'runPytest').mockResolvedValue({ results: [pass] });
  const verify = vi.spyOn(verifier, 'verify').mockImplementation(async ({ target }) => {
    vi.setSystemTime(new Date('2026-12-22T01:45:00Z'));
    target.signal.throwIfAborted();
  });
  expect(await cli('start', nightId)).toBe(0);
  expect(verify).toHaveBeenCalledOnce();
  expect(run).toHaveBeenCalledTimes(2);
  expect(query(root, `SELECT phase FROM iterations WHERE phase='patrol'`)).toEqual([]);
  expect(query(root, `SELECT name FROM steps WHERE status='done' ORDER BY step_index`)).toEqual(steps.map(name => ({ name })));
  for (const name of ['morning-report.md', 'morning-report.html']) expect(mirror(root, name)).toContain('Nightjar morning report');
});

test('refuses a changed plan and wrong-night checkpoint, never reports a survey with no usable evidence as success', async () => {
  const { root, cli, config, path, checkpoint, print } = setup();
  vi.spyOn(pytest, 'runPytest').mockResolvedValue({ infra: 'no summary' });
  expect(await cli('start', nightId)).toBe(1);
  expect(await cli('status', nightId)).toBe(0);
  expect(print).toHaveBeenLastCalledWith(expect.stringContaining('0/2 done, 0 in flight, 2 infra'));
  writeFileSync(join(root, 'nightjar.config.json'), JSON.stringify({ ...config, verifyUnrepeatableFreshRuns: 61 }));
  expect(await cli('resume', nightId)).toBe(1);
  expect(print).toHaveBeenLastCalledWith('Night plan changed');
  writeFileSync(join(root, 'nightjar.config.json'), JSON.stringify({ ...config, targetTestPaths: ['other.py'] }));
  expect(await cli('resume', nightId)).toBe(1);
  expect(print).toHaveBeenLastCalledWith('Night plan changed');
  writeFileSync(path, JSON.stringify({ ...checkpoint(), state: { input: 'wrong' } }));
  await expect(nightShift(root, nightId, new AbortController().signal, print)).rejects.toThrow('Wrong night');
});
