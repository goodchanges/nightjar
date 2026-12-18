import type { Head } from '../log/events.ts';
import type { Ledger, WitnessSlot } from '../state/ledger.ts';

const hour = 60 * 60 * 1000;

async function deliver(webhook: string, head: Head, signal: AbortSignal): Promise<boolean> {
  try {
    const url = new URL(webhook);
    if (url.protocol !== 'https:' || !/^(?:(?:canary|ptb)\.)?discord\.com$/.test(url.host)
      || !/^\/api\/(?:v\d+\/)?webhooks\//.test(url.pathname)) return false;
    url.searchParams.set('wait', 'true');
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise<void>(resolve => setTimeout(resolve, 250 * 2 ** (attempt - 1)).unref());
      if (signal.aborted) return false;
      const response = await fetch(url, {
        method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content: JSON.stringify(head) }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
      });
      await response.body?.cancel();
      if (response.ok) return true;
      if (response.status !== 429 && response.status < 500) return false;
    }
  } catch {
    // An ambiguous transport failure could already have posted. Never echo the URL or blindly resend.
    return false;
  }
  return false;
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
    return deliver(url, head, controller.signal).then(ok => {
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
