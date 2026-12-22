import { redact } from '../log/redact.ts';
import type { Snapshot } from '../state/report.ts';
import { forecast } from './summary.ts';
import type { Ledger, WitnessSlot } from '../state/ledger.ts';

const hour = 60 * 60 * 1000;

async function deliver(webhook: string, body: string | FormData, signal: AbortSignal, reportRetry?: (delay: number) => void): Promise<boolean> {
  try {
    const url = new URL(webhook);
    if (url.protocol !== 'https:' || !/^(?:(?:canary|ptb)\.)?discord\.com$/.test(url.host)
      || !/^\/api\/(?:v\d+\/)?webhooks\//.test(url.pathname)) return false;
    url.searchParams.set('wait', 'true');
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 250 * 2 ** (attempt - 1));
        if (!reportRetry) timer.unref();
      });
      if (signal.aborted) return false;
      const response = await fetch(url, {
        method: 'POST', redirect: 'error',
        ...(typeof body === 'string' && { headers: { 'content-type': 'application/json' } }),
        body,
        signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
      });
      await response.body?.cancel();
      if (response.ok) return true;
      // Unlike witness snapshots, never repeat a report POST after an ambiguous server failure.
      if (response.status !== 429 && (reportRetry || response.status < 500)) return false;
      if (attempt < 2) reportRetry?.(250 * 2 ** attempt);
    }
  } catch {
    // An ambiguous transport failure could already have posted. Never echo the URL or blindly resend.
    return false;
  }
  return false;
}

/** One webhook message. The full redacted Markdown goes in a file, not a truncated chat message. */
export function postReport(webhook: string, snapshot: Snapshot, markdown: string, signal: AbortSignal, retry: (delay: number) => void) {
  const ready = new Set(snapshot.findings.filter(test => test.status === 'ready-for-human' && test.pr).map(test => test.pr));
  const content = ['Nightjar morning report', `Flake forecast: ${forecast(snapshot.findings)}`,
    `Needs you: ${ready.size} PRs to review · Tirion runs: ${snapshot.tirion.runs}`,
    'See morning-report.md for evidence and recovery. Tracebacks are in the local verification-failures.md.'].join('\n');
  const body = new FormData();
  body.set('payload_json', JSON.stringify({ content: redact(content), allowed_mentions: { parse: [] } }));
  body.set('files[0]', new Blob([redact(markdown)], { type: 'text/markdown' }), 'morning-report.md');
  return deliver(webhook, body, signal, retry);
}

/** Reserve each slot before the request. Only a definitive success or failure changes its status. */
export function startWitness(ledger: Ledger, enabled: boolean): (ended?: boolean) => Promise<void> | undefined {
  const webhook = enabled && process.env.DISCORD_WEBHOOK_URL;
  if (!webhook) return () => undefined;
  let pending: { slot: WitnessSlot; controller: AbortController } | undefined;

  function post(slot: WitnessSlot, url: string) {
    const head = ledger.claimWitness(slot);
    if (!head) return;
    const controller = new AbortController();
    pending = { slot, controller };
    const body = JSON.stringify({ content: JSON.stringify(head) });
    return deliver(url, body, controller.signal).then(ok => {
      if (controller.signal.aborted) return;
      pending = undefined;
      ledger.settleWitness(slot, ok);
    });
  }

  const timer = setInterval(() => {
    post(Math.floor(Date.now() / hour), webhook)?.catch(() => {
      console.error('Nightjar could not settle the hourly witness.');
    });
  }, hour);
  timer.unref();

  return (ended = true) => {
    clearInterval(timer);
    // Seal any outstanding hourly result before selecting the final head.
    if (pending) {
      pending.controller.abort();
      ledger.settleWitness(pending.slot, false);
    }
    if (ended) return post('end', webhook);
  };
}
