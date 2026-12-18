import { join } from 'node:path';
import { loadConfig, type LoadedConfig } from './config.ts';
import { startWitness } from './report/discord.ts';
import { morningReport } from './report/morning.ts';
import type { Grant, ModelOutcome, ModelResult, ModelStep } from './state/budget.ts';
import { Ledger } from './state/ledger.ts';

type ModelWork = (grant: Grant) => ModelResult | Promise<ModelResult>;
type Step = [number, 'survey', () => unknown] | [number, 'patrol', () => unknown] | [string, ModelStep, ModelWork];

/** Lifetime boundary for the shift runner. Model callbacks receive only their reserved allowance. */
export class Night {
  readonly config: LoadedConfig;
  readonly ledger: Ledger;
  readonly #endWitness: ReturnType<typeof startWitness>;
  #finished = false;

  constructor(root: string, nightId: string) {
    this.config = loadConfig(join(root, 'nightjar.config.json'));
    this.ledger = new Ledger(root, nightId, this.config.timezone);
    this.#endWitness = startWitness(this.ledger, this.config.discordWitness);
  }

  runStep<T>(index: number, name: 'survey' | 'patrol', work: () => T): T;
  runStep(key: string, name: ModelStep, work: (grant: Grant) => ModelResult): ModelOutcome;
  runStep(key: string, name: ModelStep, work: ModelWork): ModelOutcome | Promise<ModelOutcome>;
  runStep(...[key, name, work]: Step) {
    if (this.#finished) throw new Error('Shift already finished');
    if (name === 'survey' || name === 'patrol') return work();
    const grant = this.ledger.reserveModel(name, key, this.config.budgets);
    if (grant.status !== 'granted') return grant;

    const { attempt } = grant;
    const done = (result: ModelResult): ModelOutcome => {
      if (this.#finished) return { status: 'interrupted' };
      const outcome = this.ledger.settleModel(name, key, attempt, { status: 'done', result });
      if (outcome.status !== 'done') throw new Error('Model grant no longer active');
      return outcome;
    };
    const failed = (error: unknown): ModelOutcome => {
      if (this.#finished) return { status: 'interrupted' };
      this.ledger.settleModel(name, key, attempt, { status: 'failed' });
      throw error;
    };
    let result: ReturnType<ModelWork>;
    try {
      result = work(grant);
    } catch (error) {
      return failed(error);
    }
    return result instanceof Promise ? result.then(done, failed) : done(result);
  }

  /** Release an interrupted shift without posting its end witness or a final report. */
  stop(): void {
    if (this.#finished) return;
    this.#finished = true;
    try { this.#endWitness(false); } finally { this.ledger.close(); }
  }

  finish(print: (text: string) => void = console.log): void {
    if (this.#finished) return;
    this.#finished = true;
    this.ledger.interruptModels();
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
