import { readable, type LogEvent } from '../log/events.ts';
import type { Snapshot } from '../state/report.ts';
import { groupName, repairGroups } from './summary.ts';

type Detail = { text: string; critical?: boolean; group?: string };
type Incident = Detail & { count: number; time: string; repeated?: number };
const limit = 25;

// Only include known incident notes. In particular, a Scout note can contain arbitrary
// pytest output, and a failed test in a completed survey/solo run is expected evidence.
function note(agent: string, text: string): Detail | undefined {
  if (agent === 'scout') return;
  if (agent === 'fixer') {
    if (text.startsWith('Gemini quota pause ')) return { text, group: 'Gemini quota pauses' };
    if (/^Tirion .+ attempt \d+: (?!completed, exit 0)/.test(text)) return { text, critical: true };
    return;
  }
  if (agent === 'verifier') {
    if (/ rejected \(\d+\) in \d+ ms — |: rejected: |^diff rejected:/.test(text)) return { text, critical: true };
    if (/^pre-existing on base: | repair round \d+$| gate \S+ (?:failed|pending)$|^gate failed:|^Could not mark /.test(text)) return { text };
  }
  if (/^switching to |greeting fallback$/.test(text)) return { text, group: `${agent} fallbacks` };
  if (/^(?:gemini-\S+ attempt \d+ failed:|Greeting attempt \d+ failed:|rate-limited:)/.test(text)) {
    const overload = /429|503|timeout|overloaded/.test(text);
    return { text, group: overload ? `Gemini overloads (${agent})` : text.replace(/attempt \d+/, 'attempt') };
  }
  if (/^backing off /.test(text)) return { text, group: 'Gemini backoffs' };
  if (/^(?:Discord rate limit:|Discord report failed|patrol refused:|workflow interrupted;|waiting 10 minutes)/.test(text)) return { text };
}

function detail(event: LogEvent): Detail | undefined {
  const { agent, data } = event;
  switch (event.event) {
    case 'note': return note(agent, String(data.message));
    case 'iteration.infra': {
      const attempt = Number(data.attempt);
      const retry = attempt < 3 ? `; retry attempt ${attempt + 1}/3` : '';
      return { text: `${event.step} iteration ${data.iteration}, seed ${data.seed}: ${data.reason}${retry}` };
    }
    case 'subprocess':
      if (data.exitCode !== 0 && data.tool !== 'pytest') {
        return { text: `${data.tool} exited ${data.exitCode}`, critical: data.tool === 'tirion' };
      }
      return;
    case 'budget.interrupted': case 'budget.reached': case 'budget.attempts-exhausted': case 'discord.failed':
      return { text: readable(event).slice(9).trimEnd(), critical: agent === 'fixer' && event.event === 'budget.interrupted' };
  }
}

function trackRestarts(rows: Incident[]) {
  let stop: Incident | undefined;
  let recovery: Incident | undefined;
  return (event: LogEvent, time: string) => {
    if (event.event === 'iteration.retried' && recovery) recovery.repeated = (recovery.repeated ?? 0) + 1;
    if (event.agent !== 'nightjar') return;
    const message = String(event.data.message ?? '');
    if (message === 'process stopped' || event.event === 'shift.shutdown') {
      const text = message ? 'process stopped (detected on restart; crash time unknown)' : 'clean shutdown';
      stop = { time, text, count: 1, critical: true };
      rows.push(stop);
      return;
    }
    if (message.startsWith('picked up again from step ')) {
      recovery = stop ?? { time, text: 'resumed', count: 1, critical: true };
      if (!stop) rows.push(recovery);
      recovery.text += `; ${time} ${message}`;
      recovery.repeated = 0;
      stop = undefined;
    }
  };
}

function timeline(events: LogEvent[]) {
  const rows: Incident[] = [];
  const restart = trackRestarts(rows);
  const grouped = new Map<string, Incident>();
  let lastRejection: string | undefined;
  for (const event of events) {
    const time = event.ts.slice(11, 19);
    restart(event, time);
    const message = String(event.data.message ?? '');
    const item = detail(event);
    if (!item) continue;
    // The stage records why it failed even if a repair later succeeds. Don't repeat the
    // same reason in the final group decision, or once per sibling in the findings table.
    if (message.includes(': rejected: ') && lastRejection && message.includes(lastRejection)) {
      lastRejection = undefined;
      continue;
    }
    if (message.includes(' rejected (')) lastRejection = message.split(' — ')[1];
    const previous = item.group && grouped.get(item.group);
    if (previous) {
      previous.count++;
      previous.text = `last: ${item.text}`;
    } else {
      const row = { ...item, time, count: 1 };
      rows.push(row);
      if (item.group) grouped.set(item.group, row);
    }
  }
  return rows;
}

function line(row: Incident) {
  const repeated = row.repeated === undefined ? '' : `; ${row.repeated} iteration${row.repeated === 1 ? '' : 's'} repeated`;
  const group = row.group ? `${row.group} (${row.count}): ` : '';
  return `${row.time} · ${group}${row.text}${repeated}`.replaceAll(/[\r\n\u2028\u2029]/g, ' ');
}

export function problems(snapshot: Snapshot): string[] {
  const rows = timeline(snapshot.events);
  const names = new Map<string, string>();
  for (const group of repairGroups(snapshot.findings)) {
    const first = group[0]!;
    if (first.branch) names.set(first.branch, groupName(group));
    names.set(first.groupId ?? first.testId, groupName(group));
  }
  for (const row of rows) {
    row.text = row.text.replaceAll(/(nightjar\/fix-[\w.-]+)(?: [a-f0-9]{40,64})?/g, (full, branch) => names.get(branch) ?? full);
    const leader = row.text.split(': rejected: ')[0]!;
    if (names.has(leader)) row.text = names.get(leader) + row.text.slice(leader.length);
  }
  if (snapshot.discord === 'pending') rows.push({ time: 'Discord', text: 'Report delivery unconfirmed; not resending.', count: 1 });
  let slots = limit - rows.filter(row => row.critical).length;
  const kept = rows.filter(row => row.critical || slots-- > 0);
  // If critical incidents alone exceed the limit, share lines evenly in time order rather
  // than dropping any or putting every remaining incident into one long final string.
  const lines: string[] = [];
  for (const [index, row] of kept.entries()) {
    const slot = Math.floor(index * Math.min(1, limit / kept.length));
    lines[slot] = lines[slot] ? `${lines[slot]}; ${line(row)}` : line(row);
  }
  if (rows.length > kept.length) lines.push(`and ${rows.length - kept.length} more in run.log`);
  return lines;
}
