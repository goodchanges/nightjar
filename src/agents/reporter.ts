import { setTimeout as sleep } from 'node:timers/promises';
import {
  agent, createProviderFromModel, ModelProviderHttpError, ModelProviderOperationDeadlineError, OmegaRuntime, ProviderRegistry,
} from '@future-agi/omega-core';
import { redact } from '../log/redact.ts';
import type { Night } from '../night.ts';
import { postReport } from '../report/discord.ts';
import { pages } from '../report/pages.ts';
import { attemptLimit, type Grant } from '../state/budget.ts';

const salutation = 'Good morning, maintainers.';
const fallback = `${salutation} The nightjar is handing over the watch.`;
const instructions = `You are Nightjar, writing to the maintainers. Start exactly with "${salutation}" `
  + 'Add just one short, playful sentence about feathers, wings or coffee. No other greeting. '
  + 'Use plain words, commas and periods. No numbers, counts, links, markup or claims about work or results.';
const numberWords = new Set(`zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
  sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion
  first second third fourth fifth sixth seventh eighth ninth tenth half dozen pair`.split(/\s+/));

function greeting(content: unknown): string | undefined {
  if (typeof content !== 'string' || content.length > 420 || redact(content) !== content) return;
  const text = content.trim();
  if (!text.startsWith(`${salutation} `)) return;
  const aside = text.slice(salutation.length + 1);
  if (!/^[A-Za-z][A-Za-z ,'’-]{1,78}[.!?]$/.test(aside) || !/\b(?:feathers?|wings?|coffee)\b/i.test(aside)) return;
  if (text.toLowerCase().split(/[^a-z]+/).some(word => numberWords.has(word))) return;
  if (/\b(?:morning|nightjar|pass(?:ed)?|fail(?:ed)?|merged?|fix\w*|verified|rejected|approved|gate|PRs?|crash\w*|tests?)\b/i.test(aside)) return;
  return text;
}

class InvalidGreeting extends Error {}

function reason(error: unknown) {
  if (error instanceof InvalidGreeting) return 'invalid greeting';
  if (error instanceof ModelProviderHttpError) return `HTTP ${error.status}`;
  if (error instanceof ModelProviderOperationDeadlineError || (error instanceof Error && error.name === 'TimeoutError')) {
    return 'timeout';
  }
  return 'model unavailable';
}

async function generate(night: Night, grant: Grant, signal: AbortSignal) {
  const spec = agent({ name: 'Reporter', instructions, model: `google:${grant.model}` }).spec;
  const provider = createProviderFromModel(spec.model, {
    env: { GEMINI_API_KEY: process.env.GEMINI_API_KEY }, retry: false, totalTimeoutMs: 30_000,
    fetch: (url, options) => fetch(url, { ...options, redirect: 'error' }),
  });
  const runtime = new OmegaRuntime({ providers: new ProviderRegistry().register(provider),
    streaming: 'off', modelRetry: false, maxModelCalls: 1 });
  // Gemini sees no test data, source code, ledger fields or log text.
  const response = await runtime.run(spec, { input: 'Greet the maintainers.', signal });
  const usage = response.usage;
  if (usage?.totalTokens !== undefined) night.ledger.report.usage(`reporter:${grant.attempt}`, usage.totalTokens, usage.costUsd);
  const intro = greeting(response.content);
  if (!intro || response.truncated || response.outputTruncation) throw new InvalidGreeting();
  return intro;
}

function note(night: Night, message: string) {
  night.ledger.observe({ agent: 'reporter', step: 'report', event: 'note', data: { message } });
}

async function introduction(night: Night, signal: AbortSignal): Promise<string> {
  if (!process.env.GEMINI_API_KEY?.trim()) return fallback;
  const limit = Math.min(3, attemptLimit('reporter', night.config.budgets));
  for (;;) {
    signal.throwIfAborted();
    let attempt = 0;
    try {
      const outcome = await night.runStep('morning-intro', 'reporter', grant => {
        attempt = grant.attempt;
        return generate(night, grant, signal);
      });
      return outcome.status === 'done' ? greeting(outcome.result) ?? fallback : fallback;
    } catch (error) {
      signal.throwIfAborted();
      if (!attempt) throw error;
      const http = error instanceof ModelProviderHttpError ? error : undefined;
      note(night, `Greeting attempt ${attempt} failed: ${reason(error)}`);
      if (attempt >= limit) return fallback;
      const delay = Math.min(10_000, http?.retryAfterMs ?? 500 * 2 ** (attempt - 1));
      note(night, `Greeting retry: backing off ${delay} ms`);
      await sleep(delay, undefined, { signal });
    }
  }
}

/** Also used after shutdown or a late witness failure. No second model call or delivery. */
export function renderReport(night: Night, nightId: string) {
  const store = night.ledger.report;
  const snapshot = store.snapshot(nightId);
  const { markdown, html, failures } = pages(snapshot, greeting(store.greeting()) ?? fallback);
  store.write(markdown, html, failures);
  return { snapshot, markdown };
}

export async function report(night: Night, nightId: string, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  const intro = await introduction(night, signal);
  signal.throwIfAborted();
  if (intro === fallback) note(night, 'Using deterministic greeting fallback');
  const store = night.ledger.report;
  const { snapshot, markdown } = renderReport(night, nightId);
  const url = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!url || !store.claimDiscord()) return;
  let delivered = false;
  try {
    delivered = await postReport(url, snapshot, markdown, signal, delay => note(night, `Discord rate limit: retry after ${delay} ms`));
  } catch { /* File delivery already succeeded. Never emit a transport exception or webhook URL. */ }
  store.settleDiscord(delivered);
  renderReport(night, nightId);
}
