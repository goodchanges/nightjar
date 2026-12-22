import { LocalSandbox } from '@future-agi/omega-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { fix } from '../src/agents/fixer.ts';
import * as delays from '../src/agents/jitter.ts';
import { Night } from '../src/night.ts';
import { tirionResult } from '../src/tools/tirion.ts';
import { mirror, nightId, query } from './helpers.ts';
import { brief, file, project, testId } from './repair-helpers.ts';

vi.mock('node:timers/promises', { spy: true });
const message = 'Google rejected request (RESOURCE_EXHAUSTED) ... Quota exceeded for metric: '
  + 'generativelanguage.googleapis.com/generate_content_free_tier_input_token_count, '
  + 'limit: 250000, model: gemini-3.5-flash-lite ... Generate content input tokens per minute '
  + 'limit exceeded on Free Tier ... Please retry in 59.7s';
const session = 'sess_0123456789abcdef';
const route = { session_id: session, provider: 'google', configured_model: 'gemini-3.5-flash-lite' };
const failed = (error = message, extra = {}) => ({ exitCode: 1, timedOut: false, cancelled: false, stderr: '',
  stdout: JSON.stringify({ ...route, error, model_steps: 8, exit_code: 1, ...extra }) });
const success = { exitCode: 0, timedOut: false, cancelled: false, stderr: '', stdout: JSON.stringify({ ...route,
  model_steps: 5, exit_classification: 'success', outcome: { status: 'completed' }, exit_code: 0 }) };

function setup() {
  const { root, night, target, commitSha, finding } = project();
  const { ledger, config } = night;
  ledger.repairs.decide('detective', testId, { status: 'briefed', brief });
  const run = (active = night) => fix({ target, commitSha, ledger: active.ledger, config: active.config }, nightId);
  const reopen = async () => {
    await night.stop();
    const next = new Night(root, nightId);
    onTestFinished(() => next.stop());
    return next;
  };
  const charges = () => query(root, `SELECT status, json_extract(result_json,'$.maxModelRequests') AS requests,
    json_extract(result_json,'$.pause.count') AS pauses FROM side_effects WHERE kind='model'`);
  return { run, reopen, config, ledger, finding, root, charges };
}

beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', 'fake-for-test');
  vi.stubEnv('SONARQUBE_TOKEN', 'test-credential');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.mocked(sleep).mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.mocked(sleep).mockReset();
});

test('the live token limit resumes a real fake CLI in-place, headless, with only the unused requests', async () => {
  const { run, config, root, charges } = setup();
  const launch = vi.spyOn(LocalSandbox.prototype, 'run');
  config.tirionPath = join(root, 'fake-tirion');
  writeFileSync(config.tirionPath, `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const file = ${JSON.stringify(file)};
const prompt = fs.readFileSync(0, 'utf8');
if (!args.includes('--resume')) {
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('state.append(1)', 'state.clear()'));
  console.log(${JSON.stringify(failed().stdout)});
  process.exitCode = 1;
} else {
  if (!prompt.includes('Continue') || !fs.readFileSync(file, 'utf8').includes('state.clear()')) process.exit(2);
  console.log(${JSON.stringify(success.stdout)});
}
`, { mode: 0o700 });
  await run();
  await run();
  expect(launch).toHaveBeenCalledTimes(2);
  const [first, next] = launch.mock.calls.map(([cmd]) => cmd);
  expect(first!.args).not.toContain('--resume');
  expect(next!.cwd).toBe(first!.cwd);
  expect(next!.args).toEqual(['--resume', session, '--no-resume-picker', ...first!.args!.map(arg => arg === '40' ? '32' : arg)]);
  expect(next!.args).toContain('fail-on-ask');
  expect(next!.args).toContain('result-json');
  expect(next!.args).toContain('gemini-3.5-flash-lite');
  expect(sleep).toHaveBeenCalledOnce();
  const wait = vi.mocked(sleep).mock.calls[0]![0]!;
  expect(wait).toBeGreaterThan(59_700);
  expect(wait).toBeLessThanOrEqual(65_670);
  expect(charges()).toEqual([{ status: 'done', requests: 40, pauses: 1 }]);
  expect(query(root, 'SELECT status FROM flaky_tests')).toEqual([{ status: 'patched' }]);
  const log = mirror(root, 'run.log');
  expect(log).toContain(`wait ${wait} ms`);
  expect(log).toContain(`after ${wait} ms`);
  expect(log).not.toMatch(/RESOURCE_EXHAUSTED|budget.failed|tirion-failed/);
});

test('a restart waits only the unexpired delay and preserves the session, pause count and original charge', async () => {
  const { run, root, reopen, charges } = setup();
  const invoke = vi.spyOn(LocalSandbox.prototype, 'run').mockResolvedValueOnce(failed())
    .mockResolvedValueOnce(failed('Quota exceeded: RequestsPerMinutePerProject. Please retry in 240s', { model_steps: 3 }))
    .mockImplementationOnce(async cmd => {
      const path = join(cmd.cwd!, file);
      writeFileSync(path, readFileSync(path, 'utf8').replace('state.append(1)', 'state.clear()'));
      return success;
    });
  vi.mocked(sleep).mockRejectedValueOnce(new Error('restart'));
  await expect(run()).rejects.toThrow('restart');
  expect(charges()).toEqual([{ status: 'paused', requests: 40, pauses: 1 }]);
  vi.setSystemTime(Date.now() + 20_000);
  const next = await reopen();
  await run(next);
  const waits = vi.mocked(sleep).mock.calls.map(call => call[0]!);
  expect(waits).toEqual([waits[0], waits[0]! - 20_000, 120_000]);
  expect(invoke).toHaveBeenCalledTimes(3);
  for (const [i, [cmd]] of invoke.mock.calls.entries()) {
    expect(cmd.cwd).toBe(invoke.mock.calls[0]![0].cwd);
    expect(cmd.args![cmd.args!.indexOf('--max-model-requests') + 1]).toBe(['40', '32', '29'][i]);
    if (i) expect(cmd.args!.slice(0, 2)).toEqual(['--resume', session]);
  }
  expect(charges()).toEqual([{ status: 'done', requests: 40, pauses: 2 }]);
  expect(mirror(root, 'run.log').match(/quota (?:pause|resume)/g)).toHaveLength(4);
  expect(mirror(root, 'run.log')).not.toContain('remains charged');
});

test('quota waits add at least 1 ms, include the 10% upper edge and cap the combined delay at 120 seconds', async () => {
  const { run } = setup();
  const jitter = vi.spyOn(delays, 'jitter').mockReturnValueOnce(0).mockImplementation(window => window - 1);
  vi.spyOn(LocalSandbox.prototype, 'run').mockResolvedValueOnce(failed()).mockResolvedValueOnce(failed())
    .mockResolvedValueOnce(failed(message.replace('59.7s', '119s'))).mockResolvedValueOnce(failed('unrelated failure'));
  await run();
  expect(jitter.mock.calls).toEqual([[5970], [5970], [11_900]]);
  expect(vi.mocked(sleep).mock.calls.map(call => call[0])).toEqual([59_701, 65_670, 120_000]);
});

test('the seventh per-minute error ends the turn instead of buying a fresh allowance', async () => {
  const { run, root, charges } = setup();
  const invoke = vi.spyOn(LocalSandbox.prototype, 'run').mockResolvedValue(failed(message, { model_steps: 2 }));
  await run();
  expect(invoke).toHaveBeenCalledTimes(7);
  expect(sleep).toHaveBeenCalledTimes(6);
  expect(charges()).toEqual([{ status: 'failed', requests: 40, pauses: 6 }]);
  expect(mirror(root, 'run.log')).toContain('six pauses exhausted');
  expect(query(root, 'SELECT status FROM flaky_tests')).toEqual([{ status: 'needs-human' }]);
});

test('a daily metric wins over a short hint and durably stops only new Fixer work', async () => {
  const { run, root, ledger, config, finding, reopen } = setup();
  const other = 'test_other.py::test_other';
  ledger.scout.record({ ...finding, testId: other });
  ledger.repairs.decide('detective', other, { status: 'briefed', brief: { ...brief, testId: other } });
  const invoke = vi.spyOn(LocalSandbox.prototype, 'run').mockResolvedValue(failed(`${message} GenerateRequestsPerDayPerProjectPerModel`));
  await run();
  const next = await reopen();
  expect(next.ledger.reserveModel('fixer', 'another:verify-1', config.budgets)).toEqual({ status: 'budget-reached' });
  expect(next.ledger.reserveModel('reporter', 'report', config.budgets).status).toBe('granted');
  expect(invoke).toHaveBeenCalledOnce();
  expect(sleep).not.toHaveBeenCalled();
  expect(query(root, `SELECT status, json_extract(notes,'$.decisionReason') AS reason FROM flaky_tests`))
    .toEqual(Array(2).fill({ status: 'needs-human', reason: 'budget-reached' }));
  expect(query(root, `SELECT status FROM side_effects WHERE kind='worktree'`)).toEqual([{ status: 'done' }]);
  expect(mirror(root, 'run.log').match(/daily quota exhausted/g)).toHaveLength(1);
});

test.each([{ session_id: '' }, { session_id: '--continue' }, { model_steps: undefined }, { model_steps: 40 }])(
  'never guesses the session or refills an unknown or exhausted allowance: %j', async extra => {
    const { run, charges } = setup();
    const invoke = vi.spyOn(LocalSandbox.prototype, 'run').mockResolvedValue(failed(message, extra));
    await run();
    expect(invoke).toHaveBeenCalledOnce();
    expect(sleep).not.toHaveBeenCalled();
    expect(charges()).toEqual([{ status: 'failed', requests: 40, pauses: null }]);
  },
);

test('classifies only explicit per-minute and daily quotas, never a generic throttle or an unrelated route', () => {
  expect(tirionResult({ ...failed(''), stderr: message }).quota).toEqual({ kind: 'minute', delayMs: 59_700 });
  expect(tirionResult(failed('429 requests per minute')).quota).toEqual({ kind: 'minute', delayMs: 60_000 });
  expect(tirionResult(failed('RESOURCE_EXHAUSTED: daily limit reached')).quota?.kind).toBe('day');
  expect(tirionResult(failed('RESOURCE_EXHAUSTED: 429 retry in 8s')).quota).toBeUndefined();
  expect(tirionResult(failed(message, { provider: 'other' })).quota).toBeUndefined();
  expect(tirionResult(success, '', 'different').status).toBe('invalid-result');
});
