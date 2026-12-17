import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { expect, onTestFinished, test } from 'vitest';
import { workspace } from './helpers.ts';

async function contender(root: string) {
  const script = fileURLToPath(new URL('./fixtures/writer.ts', import.meta.url));
  const child = spawn(process.execPath, [script], { cwd: root, stdio: 'pipe' });
  const closed = once(child, 'close');
  onTestFinished(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await closed;
  });
  const [ready] = await Promise.race([once(child.stdout, 'data'), closed]);
  expect(String(ready)).toBe('ready\n');
  let error = '';
  child.stderr.on('data', chunk => { error += String(chunk); });
  const result = Promise.race([
    once(child.stdout, 'data').then(([chunk]) => String(chunk).trim()),
    closed.then(([code]) => `${code}: ${error.trim()}`),
  ]);
  return {
    start: () => child.stdin.write('start\n'),
    result,
    kill: () => child.kill('SIGKILL'),
    closed,
  };
}

const refused = '1: another Nightjar is running';

test('a live process excludes the second writer without a busy wait', async () => {
  const root = workspace();
  const first = await contender(root);
  first.start();
  expect(await first.result).toBe('holding');
  const second = await contender(root);
  second.start();
  expect(await second.result).toBe(refused);
}, 10000);

test('every synchronized race after SIGKILL has exactly one owner, even with a reader', async () => {
  const root = workspace();
  let owner = await contender(root);
  owner.start();
  expect(await owner.result).toBe('holding');
  const reader = new Database(join(root, 'state', 'nightjar.lock.db'), { readonly: true, timeout: 0 });
  onTestFinished(() => { reader.close(); });
  for (let round = 1; round <= 26; round++) {
    const count = round === 26 ? 4 : 2;
    const racers = await Promise.all(Array.from({ length: count }, () => contender(root)));
    expect(owner.kill()).toBe(true);
    expect(await owner.closed).toEqual([null, 'SIGKILL']);
    // Pin a SHARED lock in the first race so the EXCLUSIVE failure is deterministic.
    if (round === 1) reader.exec('BEGIN; SELECT * FROM sqlite_schema');
    for (const racer of racers) racer.start();
    const results = await Promise.all(racers.map(racer => racer.result));
    if (round === 1) reader.exec('ROLLBACK');
    expect(results.filter(result => result === 'holding'), `round ${round}: ${results}`).toHaveLength(1);
    expect(results.filter(result => result === refused)).toHaveLength(count - 1);
    owner = racers[results.indexOf('holding')]!;
  }
}, 30000);
