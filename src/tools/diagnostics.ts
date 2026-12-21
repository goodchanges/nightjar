import { boundedText, outputLimit, redact } from '../log/redact.ts';
import type { TestResult } from '../state/iterations.ts';
import type { Mode } from './pytest.ts';
import type { PytestResult } from './reportlog.ts';

type Failure = { testId: string; outcome: 'failed' | 'error'; traceback: string };
export type Diagnostic = { failures: Failure[]; summary: string; pattern?: string };
type Repeat = Pick<TestResult, 'outcome'>;
export type Run = PytestResult & { summary?: string; reports?: Failure[]; repeats?: Repeat[] };

export function failed(row: Pick<TestResult, 'outcome'>) {
  return row.outcome === 'failed' || row.outcome === 'error';
}

// Pytest serializes ReprEntry and ReprEntryNative under data. Do not include captured logs,
// locals, or the repr of the entire object: only the trace lines and final crash location.
function longrepr(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  const { reprtraceback, reprcrash } = value as {
    reprtraceback?: { reprentries?: { data?: { lines?: unknown } }[] };
    reprcrash?: { path?: string; lineno?: number; message?: string };
  };
  const entries = reprtraceback?.reprentries;
  const lines: string[] = [];
  if (Array.isArray(entries)) {
    for (const entry of entries) {
      if (Array.isArray(entry?.data?.lines)) {
        for (const line of entry.data.lines) if (typeof line === 'string') lines.push(line);
      }
    }
  }
  if (typeof reprcrash?.message === 'string') {
    lines.push(`${reprcrash.path ?? ''}:${reprcrash.lineno ?? ''}: ${reprcrash.message}`);
  }
  return lines.join('\n');
}

/** Only diagnostic evidence, never a substitute for strict report reconciliation. A partial
 * report can still have a useful failure immediately before an infrastructure interruption. */
export function failureReports(log: string) {
  const reports = new Map<string, Failure>();
  for (const line of log.split('\n')) {
    try {
      const event = JSON.parse(line);
      const collector = event.$report_type === 'CollectReport';
      if (!collector && event.$report_type !== 'TestReport') continue;
      if (event.outcome !== 'failed' || typeof event.nodeid !== 'string') continue;
      const testId = collector ? `collection:${event.nodeid}` : event.nodeid;
      const traceback = [reports.get(testId)?.traceback, longrepr(event.longrepr)].filter(Boolean).join('\n');
      reports.set(testId, { testId, outcome: event.when === 'call' ? 'failed' : 'error', traceback });
    } catch { /* Incomplete JSON is infrastructure, not trusted evidence. */ }
  }
  return [...reports.values()];
}

function trace(text: string) {
  // Keep the exception end, including the assertion and final frame. Redact before truncating.
  return redact(text).trimEnd().replaceAll('\0', '\\0').replaceAll(/\r\n?|\u2028|\u2029/g, '\n')
    .slice(-outputLimit).split('\n').slice(-60).join('\n').toWellFormed();
}

function pattern(rows: Repeat[]) {
  const count = rows.length;
  const failures = rows.filter(failed).length;
  const spans: string[] = [];
  let start = 0;
  for (const [i, row] of rows.entries()) {
    if (row.outcome === rows[i + 1]?.outcome) continue;
    const range = start === i ? `repeat ${i + 1}` : `repeats ${start + 1}-${i + 1}`;
    spans.push(`${range} ${row.outcome}`);
    start = i + 1;
  }
  const sequence = spans.length <= 10 ? spans.join(', ') : `${spans.slice(0, 9).join(', ')}, …, ${spans.at(-1)}`;
  const leak = rows[0]?.outcome === 'passed' && failures > 0
    ? '; the test leaks state into its own reruns; reset that state in setup or teardown' : '';
  return `${sequence} (${failures}/${count})${leak}`;
}

function failuresFor(run: Run, priority: (id: string) => number) {
  const reports = new Map(run.reports?.map(row => [row.testId, row.traceback]));
  const rows = 'infra' in run ? run.reports ?? [] : run.results.filter(failed);
  return rows.toSorted((a, b) => priority(a.testId) - priority(b.testId)).slice(0, 3).map(row => {
    const key = row.testId.startsWith('collection:') ? row.testId.split(': ', 1)[0]! : row.testId;
    const detail = reports.get(key) || row.traceback || 'Traceback unavailable';
    return { testId: boundedText(row.testId), outcome: row.outcome as Failure['outcome'], traceback: trace(detail) };
  });
}

export function diagnose(run: Run, mode: Mode | undefined, priority: (id: string) => number): Diagnostic | undefined {
  const infra = 'infra' in run;
  if (!infra && !run.results.some(failed)) return;
  const failures = failuresFor(run, priority);
  const summary = boundedText(run.summary || (infra ? run.infra : 'pytest summary unavailable')).replaceAll(/[\r\n]/g, ' ');
  if (!mode || !('count' in mode) || mode.count === 1) return { failures, summary };
  if (!infra) return { failures, pattern: pattern(run.results), summary };
  const rows = run.repeats ?? [];
  const observed = rows.length ? pattern(rows) : 'repeat pattern unavailable';
  return { failures, pattern: `${observed}; infrastructure failure (${rows.length}/${mode.count} complete repeats)`, summary };
}

export function diagnosticText({ failures, summary, pattern }: Diagnostic, allowed?: Set<string>) {
  const traces = failures.filter(row => !allowed || allowed.has(row.testId))
    .map(row => `${row.testId} — ${row.outcome}\n${row.traceback}`);
  return [...traces, pattern, summary].filter(Boolean).join('\n');
}
