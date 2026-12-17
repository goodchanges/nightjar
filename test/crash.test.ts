import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { main } from '../src/cli.ts';
import { canonicalJson } from '../src/log/hash.ts';
import { seedFor } from '../src/state/iterations.ts';
import { key, nightId, query, workspace } from './helpers.ts';

async function runWriter(root: string, target = 0, phase = '') {
  const script = fileURLToPath(new URL('./fixtures/iteration-writer.ts', import.meta.url));
  const child = spawn(process.execPath, [script, nightId, String(target), phase], {
    cwd: root, env: {}, timeout: 10000,
  });
  let checkpoint = '';
  let errors = '';
  child.stderr.on('data', chunk => { errors += String(chunk); });
  child.stdout.on('data', chunk => {
    checkpoint += String(chunk);
    if (phase && checkpoint === phase) child.kill('SIGKILL');
  });
  const exit = await once(child, 'close');
  expect(exit, errors).toEqual(phase ? [null, 'SIGKILL'] : [0, null]);
  expect(checkpoint).toBe(phase);
}

function progress(iteration: number) {
  return { id: iteration, iteration, seed: seedFor(nightId, { ...key, iteration }) };
}

function checkAtomicity(root: string, started: number, done: number) {
  const rows = Array.from({ length: started }, (_, index) => progress(index + 1));
  const finished = rows.slice(0, done);
  expect(query(root, `SELECT iteration_id AS id, iteration, seed, status FROM iterations ORDER BY iteration`))
    .toEqual(rows.map(row => ({ ...row, status: row.iteration <= done ? 'done' : 'running' })));
  expect(query(root, "SELECT data_json FROM events WHERE event = 'iteration.done' ORDER BY seq"))
    .toEqual(finished.map(row => ({
      data_json: canonicalJson({ ...row, tests: 2, passed: 1, failed: 1, error: 0, skipped: 0 }),
    })));
  expect(query(root, 'SELECT iteration_id AS id, test_id, outcome FROM test_results ORDER BY iteration_id, test_id'))
    .toEqual(finished.flatMap(({ id }) => [
      { id, test_id: 'a', outcome: 'passed' }, { id, test_id: 'b', outcome: 'failed' },
    ]));
}

test('five SIGKILLs and restarts never leave partial results, lose a completion or repeat committed work', async () => {
  const root = workspace({ timezone: 'UTC' });
  for (const [iteration, point, done] of [
    [2, 'started', 1], [4, 'between-results', 3], [6, 'before-commit', 5],
    [8, 'after-commit', 8], [10, 'exported', 10],
  ] as const) {
    await runWriter(root, iteration, point);
    checkAtomicity(root, iteration, done);
  }
  await runWriter(root);
  checkAtomicity(root, 12, 12);
  const output: string[] = [];
  expect(main(['verify-log', nightId], line => output.push(line), join(root, 'runs'))).toBe(0);
  expect(output).toEqual(['OK']);
  expect(query(root, "SELECT seq FROM events WHERE event = 'iteration.started'")).toHaveLength(12);
  expect(query(root, "SELECT seq FROM events WHERE event = 'mirror.recovered'")).toHaveLength(1);
  expect(query(root, "SELECT data_json FROM events WHERE event = 'iteration.retried' ORDER BY seq"))
    .toEqual([2, 4, 6].map(iteration => ({ data_json: canonicalJson(progress(iteration)) })));
}, 30000);
