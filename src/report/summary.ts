import { basename } from 'node:path';
import { boundedText } from '../log/redact.ts';
import { shortOdds, survival } from './survival.ts';
import type { Finding, Snapshot } from '../state/report.ts';
import { missingAnalysis } from '../state/verification.ts';

export function clean(value: string): string {
  return boundedText(value).replaceAll(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ');
}

function verifiedLocally(test: Finding) {
  return test.verification?.failures === 0 && test.verification.passes > 0
    && test.verification.stages.length === 4 && test.verification.stages.every(stage => stage.passed);
}

function hasFix(test: Finding) {
  return ['merged', 'ready-for-human'].includes(test.status) && test.gate === 'OK' && verifiedLocally(test);
}

function localOnly(groups: Finding[][]) {
  const local = groups.filter(group => group.length && group.every(verifiedLocally));
  const unpublished = local.filter(group => group.every(row => row.github === 'unpublished' || row.github === 'unconfirmed')).length;
  const updates = local.filter(group => group.every(row => row.github === 'update')).length;
  const unanalysed = local.filter(group => group.every(row => !row.github
    && ['gate-pending', 'needs-human'].includes(row.status) && row.gate && missingAnalysis(row.gate))).length;
  return [unpublished && `${unpublished} verified locally but no PR confirmed on GitHub`,
    updates && `${updates} verified locally but GitHub PR update unconfirmed`,
    unanalysed && `${unanalysed} verified locally but never analysed by SonarQube`].filter(Boolean).join(', ');
}

export function forecast(findings: Finding[]) {
  const flakes = findings.filter(test => test.kind !== 'infra');
  const before = flakes.length;
  const after = before - flakes.filter(hasFix).length;
  const weather = !after ? '☀️' : after < before ? '⛅' : '☔';
  const pending = localOnly(repairGroups(flakes));
  return `Last night ${before ? '☔' : '☀️'} ${before} flaky tests → this morning ${weather} ${after} without a gate-confirmed fix`
    + (pending ? `. Repair groups: ${pending}.` : '');
}

export function repairGroups(findings: Finding[]) {
  // A rejected repair need not have a PR. Older findings can lack a group ID.
  return [...Map.groupBy(findings, row => row.groupId ?? row.branch ?? row.pr ?? row.testId).values()];
}

export function groupName(members: Finding[]) {
  const files = new Set(members.map(row => basename(row.testId.split('::', 1)[0]!)));
  const extra = files.size > 1 ? ` + ${files.size - 1} more` : '';
  return `${files.values().next().value}${extra} (${members.length} ${members.length === 1 ? 'test' : 'tests'})`;
}

export function handoff(groups: Finding[][], events: Snapshot['events']) {
  const ready = groups.filter(group => group.every(hasFix) && group.some(row => row.status === 'ready-for-human')).length;
  const rejected = groups.filter(group => group.some(row => ['rejected', 'diff-rejected'].includes(row.status))).length;
  const crashes = events.filter(event => event.agent === 'nightjar' && event.event === 'note' && event.data.message === 'process stopped').length;
  const pending = localOnly(groups);
  const none = !groups.some(group => group.length && group.every(verifiedLocally));
  return `${none ? 'No fixes tonight: ' : ''}${ready} ${ready === 1 ? 'fix' : 'fixes'} ready for review, `
    + (pending ? `${pending}, ` : '') + `${rejected} rejected, ${crashes} ${crashes === 1 ? 'crash' : 'crashes'} recovered.`;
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

function checked(row: Finding) {
  const check = row.verification;
  return check ? check.passes + check.failures : 0;
}

export function freshCheck(runs: number) {
  const checked = runs ? `checked in ${runs} fresh ${runs === 1 ? 'process' : 'processes'} instead` : 'no fresh checks completed';
  return `Could not run twice in one process on the unpatched base; ${checked}.`;
}

export function memberDetail(row: Finding) {
  const { lower95, upper95 } = row;
  const interval = lower95 === undefined || upper95 === undefined ? '' : ` · Wilson 95%: ${percent(lower95)}–${percent(upper95)}`;
  const after = rate(row.verification?.failures ?? 0, checked(row));
  const fresh = row.verification?.freshInstead;
  return `${row.testId} — before ${rate(row.failures, row.runs)}${interval}; after ${after}; ${shortOdds(lower95, checked(row))}`
    + (fresh === undefined ? '' : ` · ${freshCheck(fresh)}`);
}

function verification(row: Finding) {
  const check = row.verification;
  const stages = check?.stages.map(stage => `${stage.name}: ${stage.passed ? 'passed' : 'failed'} (${stage.runs})`) ?? [];
  if (check?.baseline.length) stages.push(`Baseline: ${check.baseline.join(', ')}`);
  return stages.join('; ') || '—';
}

export function evidence(members: Finding[]) {
  const first = members[0];
  if (!first) return { counts: ['No tests', 'not measured', 'not measured', 'unknown'],
    example: 'unknown', diagnosis: 'unknown', stages: '—', decision: 'no evidence' };
  const sum = (value: (row: Finding) => number) => members.reduce((n, row) => n + value(row), 0);
  const unique = (value: (row: Finding) => string) => [...new Set(members.map(value))].join('; ');
  // Aggregate counts, not probabilities: related tests are not independent samples.
  const logChance = (row: Finding) => checked(row) && row.lower95 !== undefined
    ? checked(row) * Math.log1p(-row.lower95) : Infinity;
  const example = members.reduce((a, b) => logChance(a) >= logChance(b) ? a : b, first);
  const before = rate(sum(row => row.failures), sum(row => row.runs));
  const after = rate(sum(row => row.verification?.failures ?? 0), sum(checked));
  return { counts: [groupName(members), before, after, shortOdds(example.lower95, checked(example))],
    example: survival(example.lower95, checked(example)), diagnosis: unique(diagnosis), stages: unique(verification),
    decision: unique(row => [row.status, row.decisionReason].filter(Boolean).join(': ')) };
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
