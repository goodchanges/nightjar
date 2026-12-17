import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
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

test('SIGKILL releases the lock; simultaneous contenders yield exactly one owner', async () => {
  const root = workspace();
  const first = await contender(root);
  first.start();
  expect(await first.result).toBe('holding');
  const [a, b] = await Promise.all([contender(root), contender(root)]);
  expect(first.kill()).toBe(true);
  expect(await first.closed).toEqual([null, 'SIGKILL']);
  a.start();
  b.start();
  expect((await Promise.all([a.result, b.result])).sort()).toEqual([refused, 'holding']);
}, 15000);
