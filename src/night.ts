import { join } from 'node:path';
import { loadConfig, type Config } from './config.ts';
import { startWitness } from './report/discord.ts';
import { morningReport } from './report/morning.ts';
import type { Grant, ModelStep } from './state/budget.ts';
import { Ledger } from './state/ledger.ts';

/** Lifetime boundary for the shift runner. Model callbacks receive only their reserved allowance. */
export class Night {
  readonly config: Config;
  readonly ledger: Ledger;
  readonly #endWitness: () => Promise<void> | undefined;
  #finished = false;

  constructor(root: string, nightId: string) {
    this.config = loadConfig(join(root, 'nightjar.config.json'));
    this.ledger = new Ledger(root, nightId);
    this.#endWitness = startWitness(this.ledger, this.config.discordWitness);
  }

  runStep<T>(index: number, name: 'survey' | 'patrol', work: () => T): T;
  runStep<T>(index: number, name: ModelStep, work: (grant: Grant) => T): T | undefined;
  runStep<T>(index: number, name: ModelStep | 'survey' | 'patrol', work: (grant: Grant) => T): T | undefined {
    if (this.#finished) throw new Error('Shift already finished');
    if (name === 'survey' || name === 'patrol') return work({ maxModelRequests: 0 });
    const grant = this.ledger.reserveModel(index, name, this.config.budgets);
    if (grant) return work(grant);
  }

  finish(print: (text: string) => void = console.log): void {
    if (this.#finished) return;
    this.#finished = true;
    const background = this.#endWitness();
    const head = this.ledger.head;
    print(morningReport(head));
    if (!background) {
      this.ledger.close();
      return;
    }
    // The report and the caller never wait for Discord. A late failure adds one audited event.
    void background.then(() => {
      if (this.ledger.head.lastSeq !== head.lastSeq) print(morningReport(this.ledger.head));
    }).finally(() => this.ledger.close());
  }
}
