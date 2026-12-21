#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tirionPathError } from './config.ts';
import { publishingToken } from './tools/github.ts';
import { isNightId } from './state/database.ts';
import { describe, readProgress } from './state/shift.ts';
import { parseArgs } from 'node:util';
import { verifyNight, type Expected } from './log/verify.ts';

const usage = 'Usage: nightjar verify-log (<nightId> | runs/<nightId>[/]) [--expect-count N --expect-hash H]'
  + '\n       nightjar (start | resume | status) [nightId]';

function checkEnvironment(root: string): string | undefined {
  const path = join(root, '.env');
  try {
    // Node fills only absent names. Even a deliberately empty exported variable takes precedence.
    if (existsSync(path)) process.loadEnvFile(path);
  } catch {
    return 'Cannot load .env; check the file and its permissions.';
  }
  const required = ['GEMINI_API_KEY', 'SONAR_TOKEN', 'SONARQUBE_TOKEN'];
  const missing = required.filter(name => !process.env[name]?.trim());
  if (missing.length) return `Cannot run shift; missing required environment variables: ${missing.join(', ')}`;
}

async function launch(root: string, id: string, print: (message: string) => void): Promise<number> {
  const problem = checkEnvironment(root);
  if (problem) {
    print(problem);
    return 1;
  }
  const controller = new AbortController();
  const stop = () => controller.abort();
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;
  for (const signal of signals) process.on(signal, stop);
  const original = process.env.GH_TOKEN;
  try {
    const token = await publishingToken(controller.signal);
    if (!token) {
      print('Cannot run shift; missing required environment variable: GH_TOKEN or GITHUB_TOKEN');
      return 1;
    }
    // Keep it in memory for the isolated GitHub transport and the literal secret redactor only.
    process.env.GH_TOKEN = token;
    const { nightShift } = await import('./workflow/night-shift.ts');
    return await nightShift(root, id, controller.signal, print);
  } catch (error) {
    if (controller.signal.aborted) {
      print('Shift stopped; use nightjar resume.');
      return 130;
    }
    const known = [tirionPathError, 'another Nightjar is running', 'Night plan changed', 'Cannot read target commit',
      'Shift interrupted', 'Wrong night in checkpoint', 'Missing completed checkpoint'];
    print(error instanceof Error && known.includes(error.message) ? error.message : 'Cannot run shift; check config and state.');
    return 1;
  } finally {
    if (original === undefined) delete process.env.GH_TOKEN;
    else process.env.GH_TOKEN = original;
    for (const signal of signals) process.off(signal, stop);
  }
}

function shiftCommand(root: string, command: string, id: string | undefined, print: (message: string) => void) {
  if (id !== undefined && !isNightId(id)) throw new Error(usage);
  const last = readProgress(root, id);
  if (command === 'start') {
    const open = last?.lifecycle === 'shift.ended' ? undefined : last?.nightId;
    return launch(root, id ?? open ?? new Date().toISOString().replaceAll(':', '-'), print);
  }
  if (!last) {
    print('No matching shift in the ledger.');
    return 2;
  }
  if (command === 'resume') return launch(root, last.nightId, print);
  print(describe(last));
  return 0;
}

export function main(
  args: string[], print: (message: string) => void = console.log, runs = join(process.cwd(), 'runs'),
): number | Promise<number> {
  try {
    const { positionals, values } = parseArgs({
      args, allowPositionals: true,
      options: { 'expect-count': { type: 'string' }, 'expect-hash': { type: 'string' } },
    });
    const [command, night] = positionals;
    if (command && ['start', 'resume', 'status'].includes(command)) {
      if (positionals.length > 2 || Object.keys(values).length) throw new Error(usage);
      return shiftCommand(dirname(runs), command, night, print);
    }
    if (command !== 'verify-log' || !night || positionals.length !== 2) throw new Error(usage);
    const expected: Expected = {};
    const count = values['expect-count'];
    const hash = values['expect-hash'];
    if (count !== undefined) {
      if (!/^\d+$/.test(count) || !Number.isSafeInteger(Number(count))) throw new Error(usage);
      expected.count = Number(count);
    }
    if (hash !== undefined) {
      if (!/^[a-f\d]{64}$/i.test(hash)) throw new Error(usage);
      expected.hash = hash.toLowerCase();
    }
    const result = verifyNight(runs, night, expected);
    if ('error' in result) {
      print(result.error);
      return 2;
    }
    print(result.ok ? 'OK' : `first bad seq: ${result.seq}`);
    return result.ok ? 0 : 1;
  } catch {
    print(usage);
    return 2;
  }
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2));
