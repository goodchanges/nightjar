#!/usr/bin/env node
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { verifyNight, type Expected } from './log/verify.ts';

const usage = 'Usage: nightjar verify-log (<nightId> | runs/<nightId>) [--expect-count N --expect-hash H]';

export function main(
  args: string[], print: (message: string) => void = console.log, runs = join(process.cwd(), 'runs'),
): number {
  try {
    const { positionals, values } = parseArgs({
      args, allowPositionals: true,
      options: { 'expect-count': { type: 'string' }, 'expect-hash': { type: 'string' } },
    });
    const [command, night] = positionals;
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

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
