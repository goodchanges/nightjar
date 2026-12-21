import type { TestResult } from '../state/iterations.ts';
import { parseJUnit, type Case, type Location } from './junit.ts';
import type { Execution } from './process.ts';

type Phase = { $report_type: string; nodeid: string; outcome: string; when: string; exitstatus: number };
type Report = { id: string; outcome: TestResult['outcome'] };
export type PytestResult = { results: TestResult[] } | { infra: string };

export function machineError(text: string): string | undefined {
  if (/no space left on device/i.test(text)) return 'No space left on device';
  if (/not enough free staging space/i.test(text)) return 'HTTP 507: not enough free staging space';
  if (/\bMemoryError\b|cannot allocate memory/i.test(text)) return 'MemoryError / Cannot allocate memory';
}

function readCase(setup: Phase, call: Phase | undefined, teardown: Phase | undefined): Report {
  const id = setup.nodeid;
  if (!id || typeof id !== 'string' || /[\r\n\0]/.test(id) || setup.when !== 'setup'
    || teardown?.when !== 'teardown' || teardown.nodeid !== id) throw new Error('Partial pytest report');
  if (call && (call.when !== 'call' || call.nodeid !== id)) throw new Error('Interleaved report');
  if (teardown.outcome !== 'passed' && teardown.outcome !== 'failed') throw new Error('Invalid teardown');
  if (setup.outcome === 'failed' || teardown.outcome === 'failed') return { id, outcome: 'error' };
  if (setup.outcome === 'skipped') return { id, outcome: 'skipped' };
  if (call?.outcome === 'skipped' || call?.outcome === 'passed' || call?.outcome === 'failed') {
    return { id, outcome: call.outcome };
  }
  throw new Error('Missing pytest outcome');
}

export function repeatedId(id: string, index: number, count: number) {
  if (count === 1) return id;
  const prefix = id.endsWith(']') ? `${id.slice(0, -1)}-` : `${id}[`;
  return `${prefix}${index + 1}-${count}]`;
}

/** Diagnostic only: count complete, consecutive repeats before an infrastructure interruption.
 * Missing phases or a different selection must never be inferred to be passes. */
export function repeatPrefix(log: string, testId: string, count: number) {
  const completed: Report[] = [];
  const phases: Phase[] = [];
  try {
    for (const line of log.trimEnd().split('\n')) {
      const event: Phase = JSON.parse(line);
      if (event.$report_type !== 'TestReport') continue;
      phases.push(event);
      if (event.when !== 'teardown') continue;
      const setup = phases[0]!;
      const called = setup.outcome === 'passed';
      if (phases.length !== (called ? 3 : 2)) break;
      const row = readCase(setup, called ? phases[1] : undefined, event);
      if (row.id !== repeatedId(testId, completed.length, count)) break;
      completed.push(row);
      if (completed.length === count) break;
      phases.length = 0;
    }
  } catch { /* A partial final JSON line or phase sequence ends the usable prefix. */ }
  return completed;
}

// Pytest writes one JUnit error per failed collector *in addition* to the collected items.
// Preserve these separately from executable node IDs. A bare error count is not a baseline.
function collectors(events: Phase[]): Report[] {
  return events.filter(e => e.$report_type === 'CollectReport' && e.outcome === 'failed').map(e => {
    if (typeof e.nodeid !== 'string' || !e.nodeid || /[\r\n\0]/.test(e.nodeid)) throw new Error('Unknown collector');
    return { id: `collection:${e.nodeid}`, outcome: 'error' };
  });
}

function reports(log: string, exit: number) {
  const events = log.trimEnd().split('\n').map(line => JSON.parse(line) as Phase)
    .filter(e => e.$report_type !== 'WarningMessage'); // config warnings can precede SessionStart
  const finish = events.at(-1);
  if (events[0]?.$report_type !== 'SessionStart' || finish?.$report_type !== 'SessionFinish'
    || finish.exitstatus !== exit || events.filter(e => e.$report_type.startsWith('Session')).length !== 2) {
    throw new Error('Invalid session');
  }
  const phases = events.filter(e => e.$report_type === 'TestReport');
  const rows = collectors(events);
  const errors = rows.length;
  if (!phases.length) throw new Error('No tests ran');
  let index = 0;
  while (index < phases.length) {
    const setup = phases[index++]!;
    const call = setup.outcome === 'passed' ? phases[index++] : undefined;
    rows.push(readCase(setup, call, phases[index++]));
  }
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Duplicate node ID');
  return { rows, errors };
}

// Consume each digit run once. A failed label match must not retry every suffix
// of the number. Pytest separates the number and its label with one literal space.
function deselectedCount(collection: string): number {
  for (const number of collection.matchAll(/\d+/g)) {
    if (collection.startsWith(' deselected', number.index + number[0].length)) return Number(number[0]);
  }
  return 0;
}

function hasDuration(summary: string): boolean {
  // The line is already right-trimmed. Strip the final contiguous banner before
  // testing the duration, so trailing spaces can never be split two ways.
  let end = summary.length;
  while (summary[end - 1] === '=') end--;
  const content = summary.slice(0, end).trimEnd();
  const start = content.lastIndexOf('in ');
  if (start < 0 || (start > 0 && /\w/.test(content[start - 1]!))) return false;
  return /^in \d+(?:\.\d+)?s(?: \([\d:]+\))?$/.test(content.slice(start));
}

function outcomeCounts(summary: string): Record<string, number> {
  const totals: Record<string, number> = {};
  const label = / (passed|failed|skipped|errors?|xfailed|xpassed)\b/y;
  for (const number of summary.matchAll(/\d+/g)) {
    label.lastIndex = number.index + number[0].length;
    const name = label.exec(summary)?.[1];
    if (name) totals[name] = (totals[name] ?? 0) + Number(number[0]);
  }
  return totals;
}

export function pytestSummary(output: string) {
  const line = output.trimEnd().split('\n').at(-1)!;
  return hasDuration(line) ? line : '';
}

function completeOutput(output: string, cases: Case[], errors: number): boolean {
  const collected = /^collected (\d+) items?([^\n]*)/m.exec(output);
  if (!collected) return false;
  if (Number(collected[1]) - deselectedCount(collected[2]!) + errors !== cases.length) return false;
  const summary = pytestSummary(output);
  if (!summary) return false;
  const totals = outcomeCounts(summary);
  const counts = { passed: 0, failed: 0, error: 0, skipped: 0 };
  for (const row of cases) counts[row.outcome]++;
  return counts.passed === (totals.passed ?? 0) + (totals.xpassed ?? 0)
    && counts.failed === (totals.failed ?? 0) && counts.error === (totals.error ?? 0) + (totals.errors ?? 0)
    && counts.skipped === (totals.skipped ?? 0) + (totals.xfailed ?? 0);
}

function attachIds(cases: Case[], order: Report[]): TestResult[] {
  return cases.map((row, index) => {
    const report = order[index]!;
    if (row.outcome !== report.outcome) throw new Error('Outcome mismatch');
    if (!report.id.startsWith('collection:')) return { ...row, testId: report.id };
    if (!row.traceback?.startsWith('collection failure\n')) throw new Error('Unconfirmed collector error');
    return { ...row, testId: `${report.id}: ${row.errorSignature}` };
  });
}

export function reconcile(
  location: Location, run: Execution, xml: string, log: string,
): PytestResult {
  const issue = [run.stdout, run.stderr, xml, log].map(machineError).find(Boolean);
  if (issue) return { infra: issue };
  if (run.timedOut) return { infra: 'pytest timeout' };
  if (run.code !== 0 && run.code !== 1) return { infra: `pytest collection or process failure (exit ${run.code})` };
  if (!xml || !log) return { infra: 'missing pytest report' };
  try {
    const cases = parseJUnit(xml, location);
    const { rows: order, errors } = reports(log, run.code);
    if (cases.length !== order.length || !completeOutput(run.stdout, cases, errors)) {
      return { infra: 'incomplete pytest summary or reports' };
    }
    const failed = cases.some(row => row.outcome === 'failed' || row.outcome === 'error');
    if (failed !== (run.code === 1)) return { infra: 'inconsistent pytest exit status' };
    return { results: attachIds(cases, order) };
  } catch {
    return { infra: 'invalid pytest reports or collection error' };
  }
}
