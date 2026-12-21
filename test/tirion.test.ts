import { LocalSandbox } from '@future-agi/omega-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import { runTirion, tirionResult } from '../src/tools/tirion.ts';
import { workspace } from './helpers.ts';

const route = { provider: 'google', configured_model: 'gemini-3.5-flash-lite' };
const result = { ...route, session_id: 'session', exit_classification: 'success', outcome: { status: 'completed' }, exit_code: 0 };
const run = { exitCode: 0, stdout: JSON.stringify(result), stderr: '', timedOut: false, cancelled: false };
const grant = { model: 'gemini-3.5-flash-lite', status: 'granted', timeoutSec: 1800, maxModelRequests: 4 } as const;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test('every Omega Tirion launch pins both flags AND env, forwards only intended secrets and never grants network or mutating MCP tools', async () => {
  const dir = workspace();
  const invoke = vi.spyOn(LocalSandbox.prototype, 'run').mockResolvedValue(run);
  vi.stubEnv('GEMINI_API_KEY', 'synthetic-google');
  vi.stubEnv('SONARQUBE_TOKEN', 'synthetic-mcp');
  vi.stubEnv('SONAR_TOKEN', 'not-for-tirion');
  vi.stubEnv('TIRION_BUILD_PROVIDER_PROFILE', 'unwanted');
  vi.stubEnv('TIRION_BUILD_BASE_MODEL', 'unwanted');
  vi.stubEnv('TIRION_VORTEX_ENABLED', 'unwanted');
  for (const attempt of [1, 2, 3]) {
    const response = await runTirion(dir, 'brief', { ...grant, attempt }, new AbortController().signal, '/opt/bin/tirion');
    expect(response).toMatchObject({ sessionId: 'session', status: 'completed' });
  }
  expect(invoke).toHaveBeenCalledTimes(3);
  for (const [cmd] of invoke.mock.calls) {
    expect(cmd).toMatchObject({ command: '/opt/bin/tirion', cwd: dir, stdin: 'brief', timeoutMs: 1815000,
      env: { GEMINI_API_KEY: 'synthetic-google', SONARQUBE_TOKEN: 'synthetic-mcp',
        TIRION_BUILD_PROVIDER_PROFILE: route.provider, TIRION_BUILD_BASE_MODEL: route.configured_model } });
    expect(cmd.env?.PATH).toBe('/opt/bin:/usr/local/bin:/usr/bin:/bin');
    expect(cmd.env).not.toHaveProperty('SONAR_TOKEN');
    expect(Object.keys(cmd.env!)).not.toContainEqual(expect.stringMatching(/^TIRION_VORTEX_/));
    const args = cmd.args!;
    for (const [flag, value] of Object.entries({ '--prompt': '-', '--format': 'result-json', '--mode': 'build', '-C': dir,
      '--build-provider-profile': route.provider, '--build-base-model': route.configured_model,
      '--prompt-permission-mode': 'fail-on-ask', '--timeout': '1800', '--max-model-requests': '4' })) {
      expect(args.filter(token => token === flag)).toHaveLength(1);
      expect(args[args.indexOf(flag) + 1]).toBe(value);
    }
    expect(args).toContain('mcp__sonarqube_ci__search_sonar_issues_in_projects');
    expect(args.join(' ')).not.toMatch(/--mcp-config|--allow-network|change_sonar_issue_status|change_security_hotspot_status/);
  }
});

test('a real Omega subprocess finds the configured fake binary and inherits no Windows or login PATH', async () => {
  const cwd = workspace();
  const executable = join(cwd, 'fake tirion');
  vi.stubEnv('GEMINI_API_KEY', 'synthetic-google');
  vi.stubEnv('SONARQUBE_TOKEN', 'synthetic-mcp');
  vi.stubEnv('PATH', '/mnt/c/Windows:/bin');
  writeFileSync(executable, `#!/bin/sh
set -eu
[ "$PATH" = "$(dirname "$0"):/usr/local/bin:/usr/bin:/bin" ] || exit 2
[ "$(cat)" = 'brief on stdin' ] || exit 3
printf '%s\\n' '${JSON.stringify({ ...result, effective_model: route.configured_model })}'
`, { mode: 0o700 });
  const response = await runTirion(cwd, 'brief on stdin', { ...grant, attempt: 1 }, new AbortController().signal, executable);
  expect(response).toMatchObject({ status: 'completed', sessionId: 'session' });
});

test.each([{ provider: 'other' }, { configured_model: 'other' }, { configured_model: undefined }, { effective_model: 'other' }])(
  'a mismatched or missing route is a failure even at exit zero: %j', override => {
    expect(tirionResult({ ...run, stdout: JSON.stringify({ ...result, ...override }) }).status).toBe('route-mismatch');
  },
);

test('retains only reported final session counters, never partial usage, diagnostic fields or turn duplicates', () => {
  const session = { input_tokens: 34, output_tokens: 11, estimated_usd_micros: 830 };
  const read = (usage: unknown) => tirionResult({ ...run, stdout: JSON.stringify({ ...result, usage }) }).result.usage;
  expect(read({ session: { ...session, diagnostic: 'private' }, turn: session })).toEqual({ session });
  expect(read({ session: { input_tokens: null, output_tokens: -2 } })?.session.input_tokens).toBeUndefined();
  expect(read({ session, session_incomplete: { reason: 'last_turn_settlement_incomplete' } })).toBeUndefined();
  expect(read({ turn: session })).toBeUndefined();
});

test('only failures retain the last 40 lines, redacted before truncation, including retry and timeout', () => {
  const prompt = 'instructions not for receipts\nprivate brief';
  const lines = Array.from({ length: 51 }, (_, index) => `diagnostic ${index}`);
  const stderr = [...lines, ...prompt.split('\n'), 'token=private', 'end'].join('\r\n') + '\r\n';
  expect(tirionResult({ ...run, stderr }, prompt)).not.toHaveProperty('stderrTail');
  for (const failure of [{ exitCode: 75 }, { exitCode: 1 }, { timedOut: true }, { cancelled: true }, { stdout: '{}' }]) {
    const receipt = tirionResult({ ...run, ...failure, stderr }, prompt);
    expect(receipt).toMatchObject({ stderrTail: [...lines.slice(-36), '[PROMPT]', '[PROMPT]', '[REDACTED]', 'end'].join('\n') });
    expect(JSON.stringify(receipt)).not.toMatch(/private|instructions not/);
  }
  vi.stubEnv('GEMINI_API_KEY', 'credential-must-not-be-split');
  const long = tirionResult({ ...run, exitCode: 1, stderr: 'a'.repeat(6000) + 'credential-must-not-be-split' + 'b'.repeat(4088) });
  expect(long).toHaveProperty('stderrTail', 'EDACTED]' + 'b'.repeat(4088));
});

test('checks final outcome and distinguishes required Sonar startup failure from incomplete work and provider loss', () => {
  const read = (exitCode: number, data: unknown, stderr = '') => tirionResult({ ...run, exitCode, stdout: JSON.stringify(data), stderr });
  expect(read(0, { ...result, outcome: { status: 'incomplete' } }).status).toBe('invalid-result');
  expect(read(1, { error: 'required MCP server sonarqube_ci not ready', model_steps: 0 }).status).toBe('sonar-unavailable');
  expect(read(1, { ...route, model_steps: 1 }, 'sonarqube_ci: success; step limit').status).toBe('tirion-failed');
  expect(read(1, { error: 'permission denied\ntoken=private' }))
    .toMatchObject({ status: 'tirion-failed', cause: 'permission denied [REDACTED]', stderrTail: '' });
  expect(read(1, {})).toMatchObject({ cause: 'no diagnostics from Tirion', stderrTail: '' });
  expect(read(75, { ...route, exit_classification: 'cancelled' }).status).toBe('retry');
  expect(tirionResult({ ...run, stdout: 'not JSON', exitCode: 2 }).status).toBe('tirion-failed');
  expect(tirionResult({ ...run, timedOut: true }).status).toBe('tirion-interrupted');
  expect(read(0, { ...result, final_text: 'token=sensitive' }).result.final_text).toBe('[REDACTED]');
});
