import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, test, vi } from 'vitest';
import { main } from '../src/cli.ts';
import * as github from '../src/tools/github.ts';
import * as workflow from '../src/workflow/night-shift.ts';
import { redact } from '../src/log/redact.ts';
import { nightId, workspace } from './helpers.ts';

const required = ['GEMINI_API_KEY', 'SONAR_TOKEN', 'SONARQUBE_TOKEN'];
const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const dotenv = required.map(key => `${key}="file-only-${key}"`).join('\n');

function start(root: string, env: NodeJS.ProcessEnv) {
  const run = spawnSync(process.execPath, [cli, 'start', nightId], { cwd: root, env, encoding: 'utf8', timeout: 10_000 });
  expect(run.status).toBe(1);
  expect(run.stdout + run.stderr).not.toMatch(/file-only-|exported-|sensitive/);
  return run.stdout.trim();
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test.each(required)('missing %s stops the actual CLI before creating any shift state', key => {
  const root = workspace();
  const env = Object.fromEntries(required.filter(name => name !== key).map(name => [name, `exported-${name}`]));
  expect(start(root, env)).toBe(`Cannot run shift; missing required environment variables: ${key}`);
  expect(existsSync(join(root, 'state'))).toBe(false);
  expect(existsSync(join(root, 'runs'))).toBe(false);
});

test('loads the workspace .env before the first shift operation and does not replace pre-set empty variables', () => {
  const root = workspace({ targetRepoPath: 'missing' });
  writeFileSync(join(root, '.env'), dotenv);
  expect(start(root, { GEMINI_API_KEY: '', SONAR_TOKEN: '  ' }))
    .toBe('Cannot run shift; missing required environment variables: GEMINI_API_KEY, SONAR_TOKEN');
  expect(existsSync(join(root, 'state'))).toBe(false);
  // All three values now come from .env; an exported publication credential avoids a real gh login.
  expect(start(root, { GITHUB_TOKEN: 'exported-publish' })).toBe('Cannot read target commit');
}, 15_000);

test.each(['missing', 'not-executable', 'directory'])('rejects a %s tirionPath before opening any shift state', async mode => {
  const root = workspace({ tirionPath: 'sensitive-bin' });
  const bin = join(root, 'sensitive-bin');
  if (mode === 'directory') mkdirSync(bin);
  if (mode === 'not-executable') writeFileSync(bin, '#!/bin/sh\nexit 0\n', { mode: 0o600 });
  for (const key of [...required, 'GH_TOKEN']) vi.stubEnv(key, 'synthetic-value');
  const print = vi.fn();
  expect(await main(['start', nightId], print, join(root, 'runs'))).toBe(1);
  expect(print).toHaveBeenCalledWith(expect.stringMatching(/tirionPath.*executable/));
  expect(print.mock.calls.flat().join(' ')).not.toContain('sensitive-bin');
  expect(existsSync(join(root, 'state'))).toBe(false);
  expect(existsSync(join(root, 'runs'))).toBe(false);
});

test.each([true, false])('looks up a publication credential once before opening state (found=%s)', async found => {
  const root = workspace();
  for (const key of required) vi.stubEnv(key, 'synthetic-value');
  vi.stubEnv('GH_TOKEN', undefined);
  vi.stubEnv('GITHUB_TOKEN', '');
  const secret = 'synthetic-retrieved-token';
  const auth = vi.spyOn(github, 'publishingToken').mockResolvedValue(found ? secret : undefined);
  const shift = vi.spyOn(workflow, 'nightShift').mockImplementation(async () => {
    expect(process.env.GH_TOKEN).toBe(secret);
    expect(redact(secret)).toBe('[REDACTED]');
    return 0;
  });
  const print = vi.fn();
  expect(await main(['start', nightId], print, join(root, 'runs'))).toBe(found ? 0 : 1);
  expect(auth).toHaveBeenCalledOnce();
  expect(shift).toHaveBeenCalledTimes(found ? 1 : 0);
  expect(process.env.GH_TOKEN).toBeUndefined();
  expect(print.mock.calls).toEqual(found ? [] : [['Cannot run shift; missing required environment variable: GH_TOKEN or GITHUB_TOKEN']]);
  for (const path of ['.env', 'state', 'runs']) expect(existsSync(join(root, path))).toBe(false);
});

test('a partial file and existing exports combine without disclosing or replacing either value', () => {
  const root = workspace();
  writeFileSync(join(root, '.env'), 'GEMINI_API_KEY=\nSONAR_TOKEN=file-only-web\n');
  expect(start(root, { GEMINI_API_KEY: 'exported-google' }))
    .toBe('Cannot run shift; missing required environment variables: SONARQUBE_TOKEN');
});

test('absent file lists all missing names only; status needs no credentials', async () => {
  const root = workspace();
  for (const name of required) vi.stubEnv(name, undefined);
  const load = vi.spyOn(process, 'loadEnvFile');
  const print = vi.fn();
  expect(await main(['start'], print, join(root, 'runs'))).toBe(1);
  expect(print).toHaveBeenCalledWith(`Cannot run shift; missing required environment variables: ${required.join(', ')}`);
  expect(main(['status'], print, join(root, 'runs'))).toBe(2);
  expect(print).toHaveBeenLastCalledWith('No matching shift in the ledger.');
  expect(load).not.toHaveBeenCalled();
});

test('a loader error fails closed without echoing its message', async () => {
  const root = workspace();
  const path = join(root, '.env');
  writeFileSync(path, dotenv);
  vi.spyOn(process, 'loadEnvFile').mockImplementation(() => { throw new Error('sensitive'); });
  const print = vi.fn();
  expect(await main(['start'], print, join(root, 'runs'))).toBe(1);
  expect(process.loadEnvFile).toHaveBeenCalledWith(path);
  expect(print.mock.calls).toEqual([['Cannot load .env; check the file and its permissions.']]);
  expect(existsSync(join(root, 'state'))).toBe(false);
});
