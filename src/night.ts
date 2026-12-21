import { join } from 'node:path';
import { checkTirion, loadConfig, type LoadedConfig } from './config.ts';
import { startWitness } from './report/discord.ts';
import { morningReport } from './report/morning.ts';
import { ProviderOverload, type Grant, type ModelOutcome, type ModelResult, type ModelStep } from './state/budget.ts';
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
    checkTirion(this.config.tirionPath);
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
      const overload = error instanceof ProviderOverload;
      this.ledger.settleModel(name, key, attempt, {
        status: 'failed', overloaded: overload, hinted: overload && error.retryAfterMs !== undefined,
      });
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
  async stop(): Promise<void> {
    if (this.#finished) return;
    this.#finished = true;
    try {
      const pending = this.#endWitness(false);
      if (pending) await pending;
    } finally {
      this.ledger.close();
    }
  }

  finish(print: (text: string) => void = console.log): void {
    if (this.#finished) return;
    this.#finished = true;
    let ready = false;
    try {
      this.ledger.interruptModels();
      ready = true;
    } finally {
      // Even a failed interruption must cancel the hourly timer before releasing the writer.
      this.#finishWitness(ready ? print : undefined);
    }
  }

  #finishWitness(print?: (text: string) => void): void {
    let background: Promise<void> | undefined;
    try {
      background = this.#endWitness(Boolean(print));
      const head = this.ledger.head;
      const report = () => morningReport(this.ledger.head, this.ledger.repairs.briefAuthors());
      // Attach cleanup before printing: even a throwing printer must not strand a live writer.
      if (background) {
        background.then(() => {
          if (this.ledger.head.lastSeq !== head.lastSeq) print?.(report());
        }).finally(() => this.ledger.close()).catch(() => {
          console.error('Nightjar could not finalize the background witness report.');
        });
      }
      print?.(report());
    } finally {
      if (!background) this.ledger.close();
    }
  }
}
