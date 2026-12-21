import { readable, type LogEvent } from '../log/events.ts';
import { boundedText } from '../log/redact.ts';
import type { Finding, Snapshot } from '../state/report.ts';

export function clean(value: string): string {
  return boundedText(value).replaceAll(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ');
}

function hasFix(test: Finding) {
  return ['merged', 'ready-for-human'].includes(test.status) && test.gate === 'OK'
    && test.verification?.failures === 0 && test.verification.passes > 0
    && test.verification.stages.length === 4 && test.verification.stages.every(stage => stage.passed);
}

export function forecast(findings: Finding[]) {
  const flakes = findings.filter(test => test.kind !== 'infra');
  const before = flakes.length;
  const after = before - flakes.filter(hasFix).length;
  const weather = !after ? '☀️' : after < before ? '⛅' : '☔';
  return `Last night ${before ? '☔' : '☀️'} ${before} flaky tests → this morning ${weather} ${after} without a verified fix`;
}

function percent(fraction: number): string {
  return `${Number((fraction * 100).toPrecision(3))}%`;
}

function rate(failed: number, total: number): string {
  return total ? `${failed}/${total} (${percent(failed / total)})` : 'not measured';
}

function diagnosis(row: Finding) {
  if (!row.brief) return row.reason ?? row.kind ?? 'unknown';
  const { rootCause, hypothesis, confidence } = row.brief;
  const score = confidence === undefined ? '' : `, confidence ${percent(confidence)}`;
  return `${rootCause}: ${hypothesis} (${row.briefModel}${score})`;
}

export function evidence(row: Finding) {
  const { verification: check, lower95, upper95 } = row;
  const before = rate(row.failures, row.runs);
  const interval = lower95 === undefined || upper95 === undefined ? '' : ` · Wilson 95%: ${percent(lower95)}–${percent(upper95)}`;
  const runs = check ? check.passes + check.failures : 0;
  const stages = check?.stages.map(stage => `${stage.name}: ${stage.passed ? 'passed' : 'failed'} (${stage.runs})`) ?? [];
  if (check?.baseline.length) stages.push(`Baseline: ${check.baseline.join(', ')}`);
  return [row.testId, before + interval, check ? rate(check.failures, runs) : 'not measured',
    runs && check ? percent(check.odds) : 'unknown', diagnosis(row), stages.join('; ') || '—',
    [row.status, row.decisionReason].filter(Boolean).join(': ')];
}

// Notes do not carry a severity. Omit known bookkeeping rather than assuming an unfamiliar note is harmless.
function routine(message: string) {
  return /^[a-z]+ (?:running|done)$/.test(message) || message === 'Discord report delivered'
    || ['prompt chars:', 'briefed by ', 'repair group ', 'worktree ready:', 'polluter search for ']
      .some(prefix => message.startsWith(prefix))
    || /: (?:patched|merged|ready-for-human): |: completed, exit 0$/.test(message);
}

function relevant({ event, data, agent }: LogEvent): boolean {
  switch (event) {
    case 'subprocess': return data.exitCode !== 0;
    case 'iteration.done': return Boolean(data.failed || data.error);
    case 'iteration.started': return /attempt [2-9]/.test(String(data.label));
    case 'budget.reserved': return Number(data.attempt) > 1;
    case 'budget.done': case 'budget.reused': case 'shift.started': case 'shift.ended': return false;
    case 'note': {
      const message = String(data.message);
      if (agent === 'verifier' && (message.includes(': estimated verification ') || /(?: passed \(\d+\)(?: in \d+ ms)?| gate OK)$/.test(message))) return false;
      return !routine(message);
    }
    default: return true;
  }
}

function incident(event: LogEvent) {
  // readable omits subprocess output. Do not copy the Scout's polluter tail or Tirion's stderr cause.
  let description = readable(event).slice(9).trimEnd();
  if (event.agent === 'scout' && event.step === 'classify') description = description.split(';')[0]!;
  if (event.agent === 'fixer') description = description.replace(/(, exit -?\d+):.*/, '$1');
  const recovery = event.data.message === 'process stopped' ? ' (detected on restart; crash time unknown)' : '';
  return `${event.ts} · #${event.seq} ${event.event} · ${description}${recovery}`;
}

export function problems(snapshot: Snapshot): string[] {
  const incidents = snapshot.events.filter(relevant).map(incident);
  for (const row of snapshot.findings) {
    if (['rejected', 'needs-human'].includes(row.status)) {
      incidents.push(`Decision · ${row.testId}: ${row.status} — ${row.decisionReason ?? 'reason not recorded'}`);
    }
  }
  if (snapshot.discord === 'pending') incidents.push('Discord report delivery unconfirmed; not resending.');
  return incidents;
}

function usage(label: string, counts: Snapshot['tirion']) {
  const { runs, metered, tokens, usd, priced } = counts;
  const cost = usd === null ? 'unknown' : `$${Number(usd.toPrecision(9))}`;
  return `${label}: ${runs} · Tokens: ${tokens ?? 'unknown'} (${metered} metered) · Cost: ${cost} (${priced} priced)`;
}

export function accounting(snapshot: Snapshot): string[] {
  const start = snapshot.events.find(event => event.event === 'shift.started');
  const end = snapshot.events.at(-1);
  const hours = start && end ? ((Date.parse(end.ts) - Date.parse(start.ts)) / 3_600_000).toFixed(2) : 'unknown';
  const delivery = { done: 'delivered', pending: 'unconfirmed', failed: 'failed or unconfirmed' };
  const surveys = snapshot.events.filter(event => event.event === 'iteration.done' && ['survey', 'patrol'].includes(event.step));
  return [
    `Hours worked: ${hours} (elapsed through this snapshot, including any downtime)`,
    `Completed survey and patrol iterations: ${surveys.length}`,
    usage('Tirion runs', snapshot.tirion), usage('Omega model grants', snapshot.omega),
    'Reported subtotals only. Missing usage is unknown, not free. Tirion cost is an estimate, not an invoice.',
    `Discord report: ${snapshot.discord ? delivery[snapshot.discord] : 'not sent'}`,
    `Evidence through event ${end?.seq ?? 0}${end ? ` · ${end.hash}` : ''}`,
  ];
}
