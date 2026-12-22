import { setTimeout as sleep } from 'node:timers/promises';
import {
  agent, createProviderFromModel, ModelProviderHttpError, ModelProviderOperationDeadlineError, OmegaRuntime, ProviderRegistry,
} from '@future-agi/omega-core';
import { redact } from '../log/redact.ts';
import type { Night } from '../night.ts';
import { postReport } from '../report/discord.ts';
import { pages } from '../report/pages.ts';
import { attemptLimit, type Grant } from '../state/budget.ts';

const fallback = 'Good morning. The nightjar is handing over the watch. Even the coffee could use a fixture.';
const instructions = 'You write only a whimsical morning greeting for Nightjar, a nocturnal pytest bird. '
  + 'Write exactly three short English sentences with a bird or coffee joke. Use plain words, commas and periods. '
  + 'No numbers, counts, measurements, links, markup, facts or claims about tests, changes, or results.';
const numberWords = new Set(`zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
  sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion
  first second third fourth fifth sixth seventh eighth ninth tenth half dozen pair`.split(/\s+/));

function greeting(content: unknown): string | undefined {
  if (typeof content !== 'string' || content.length > 420 || redact(content) !== content) return;
  const text = content.trim();
  const sentences = text.split(/(?<=[.!?]) +/);
  if (sentences.length !== 3 || !sentences.every(sentence => /^[A-Za-z][A-Za-z ,'’-]*[.!?]$/.test(sentence))) return;
  if (text.toLowerCase().split(/[^a-z]+/).some(word => numberWords.has(word))) return;
  if (/\b(?:pass(?:ed)?|fail(?:ed)?|merged?|fixed|verified|rejected|approved|gate|PRs?)\b/i.test(text)) return;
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
  const response = await runtime.run(spec, { input: 'Greet the morning shift.', signal });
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
