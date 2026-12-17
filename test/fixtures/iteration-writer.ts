import { writeSync } from 'node:fs';
import { join } from 'node:path';
import { verifyLog } from '../../src/log/verify.ts';
import { Ledger } from '../../src/state/ledger.ts';

const [nightId, target, phase] = process.argv.slice(2);
if (!nightId) throw new Error('Missing night ID');
const ledger = new Ledger(process.cwd(), nightId, 'UTC');
if (!verifyLog(join(process.cwd(), 'runs', nightId)).ok) throw new Error('Invalid log on restart');

// Hold the writer at the chosen boundary until the parent delivers a real SIGKILL.
function stop(iteration: number, point: string) {
  if (iteration !== Number(target) || point !== phase) return;
  writeSync(1, point);
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
  throw new Error('Parent did not kill writer');
}

for (let iteration = 1; iteration <= 12; iteration++) {
  const key = { phase: 'survey', commitSha: 'abc', testSelector: 'tests/unit', iteration };
  const current = ledger.beginIteration(key, 'scout');
  if (!current) continue;
  stop(iteration, 'started');
  ledger.completeIteration(current.id, [
    { testId: 'a', outcome: 'passed', durationMs: 1 },
    {
      get testId() {
        stop(iteration, 'between-results');
        return 'b';
      },
      outcome: 'failed', durationMs: 2,
    },
  ], {
    agent: 'scout',
    beforeCommit: () => stop(iteration, 'before-commit'),
    afterCommit: () => stop(iteration, 'after-commit'),
  });
  stop(iteration, 'exported');
}
ledger.close();
