#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { verifyLog, type Expected } from './log/verify.ts';

const usage = 'Usage: nightjar verify-log <dir> [--expect-count N --expect-hash H]';

export function main(args: string[], print: (message: string) => void = console.log): number {
  try {
    const { positionals, values } = parseArgs({
      args, allowPositionals: true,
      options: { 'expect-count': { type: 'string' }, 'expect-hash': { type: 'string' } },
    });
    const [command, dir] = positionals;
    if (command !== 'verify-log' || !dir || positionals.length !== 2) throw new Error(usage);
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
    const result = verifyLog(dir, expected);
    print(result.ok ? 'OK' : `first bad seq: ${result.seq}`);
    return result.ok ? 0 : 1;
  } catch {
    print(usage);
    return 2;
  }
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
