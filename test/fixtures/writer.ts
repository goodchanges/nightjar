import { Ledger } from '../../src/state/ledger.ts';

// All contenders rendezvous on their stdin pipes after imports; only the parent releases them.
let ledger: Ledger;
process.stdin.once('data', () => {
  try {
    ledger = new Ledger(process.cwd(), 'writer-test', 'UTC');
    process.stdout.write('holding\n');
  } catch (error) {
    const busy = error instanceof Error && error.message === 'another Nightjar is running';
    process.stderr.write(busy ? 'another Nightjar is running\n' : 'unexpected lock failure\n');
    process.exitCode = 1;
    process.stdin.destroy();
  }
});
process.stdin.once('end', () => ledger?.close());
process.stdout.write('ready\n');
