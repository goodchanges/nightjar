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

function reports(log: string, exit: number): Report[] {
  const events = log.trimEnd().split('\n').map(line => JSON.parse(line) as Phase)
    .filter(e => e.$report_type !== 'WarningMessage'); // config warnings can precede SessionStart
  const finish = events.at(-1);
  if (events[0]?.$report_type !== 'SessionStart' || finish?.$report_type !== 'SessionFinish'
    || finish.exitstatus !== exit || events.filter(e => e.$report_type.startsWith('Session')).length !== 2) {
    throw new Error('Invalid session');
  }
  if (events.some(e => e.$report_type === 'CollectReport' && e.outcome === 'failed')) {
    throw new Error('Collection error');
  }
  const phases = events.filter(e => e.$report_type === 'TestReport');
  const rows: Report[] = [];
  let index = 0;
  while (index < phases.length) {
    const setup = phases[index++]!;
    const call = setup.outcome === 'passed' ? phases[index++] : undefined;
    rows.push(readCase(setup, call, phases[index++]));
  }
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Duplicate node ID');
  return rows;
}

function completeOutput(output: string, cases: Case[]): boolean {
  const collected = /^collected (\d+) items?([^\n]*)/m.exec(output);
  if (!collected) return false;
  const deselected = Number(/(\d+) deselected/.exec(collected[2]!)?.[1] ?? 0);
  if (Number(collected[1]) - deselected !== cases.length) return false;
  const summary = output.trimEnd().split('\n').at(-1)!;
  if (!/\bin \d+(?:\.\d+)?s(?: \([\d:]+\))?\s*=*\s*$/.test(summary)) return false;
  const totals: Record<string, number> = {};
  for (const [, amount, name] of summary.matchAll(/(\d+) (passed|failed|skipped|errors?|xfailed|xpassed)\b/g)) {
    totals[name!] = (totals[name!] ?? 0) + Number(amount);
  }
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
    return { ...row, testId: report.id };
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
    const order = reports(log, run.code);
    if (cases.length !== order.length || !completeOutput(run.stdout, cases)) {
      return { infra: 'incomplete pytest summary or reports' };
    }
    const failed = cases.some(row => row.outcome === 'failed' || row.outcome === 'error');
    if (failed !== (run.code === 1)) return { infra: 'inconsistent pytest exit status' };
    return { results: attachIds(cases, order) };
  } catch {
    return { infra: 'invalid pytest reports or collection error' };
  }
}
