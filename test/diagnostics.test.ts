import { expect, test } from 'vitest';
import { diagnose, diagnosticText, failureReports } from '../src/tools/diagnostics.ts';
import { pytestSummary, repeatPrefix } from '../src/tools/reportlog.ts';

const event = { $report_type: 'TestReport', nodeid: 'test.py::test_one', when: 'call', outcome: 'failed' };
const log = (...events: unknown[]) => events.map(row => JSON.stringify(row)).join('\n');
const priority = () => 1;
const failure = (testId: string) => ({ testId, outcome: 'failed' as const, durationMs: 3, traceback: 'JUnit fallback' });

test('retains failed reportlog frames and exception location, not sections, warnings, paths or raw streams', () => {
  const reports = failureReports(log({ ...event, longrepr: { reprtraceback: { reprentries: [
    { data: { lines: ['in test_one', 'assert ok', 'token=private'] } }, { data: { lines: ['AssertionError'] } },
  ] }, reprcrash: { path: 'test.py', lineno: 47, message: 'bad state' }, sections: ['irrelevant logs'] } },
  { $report_type: 'WarningMessage', message: 'noisy' }, { ...event, outcome: 'passed' }));
  const summary = pytestSummary('warnings\ngenerated report log file: /private\n== 1 failed, 12 warnings in 3s ==\n');
  const detail = diagnose({ results: [failure(event.nodeid)], summary, reports }, { seed: 1 }, priority)!;
  expect(diagnosticText(detail)).toBe('test.py::test_one — failed\nin test_one\nassert ok\n[REDACTED]\nAssertionError\n'
    + 'test.py:47: bad state\n== 1 failed, 12 warnings in 3s ==');
  expect(pytestSummary('report file: /private')).toBe('');
});

test('an interrupted report supplies bounded traces without making the run valid', () => {
  const reports = failureReports(log({ ...event, when: 'setup', longrepr: 'token=private\nboom' },
    { ...event, nodeid: 'second', longrepr: Array(80).fill('frame').join('\n') },
    { ...event, nodeid: 'third', longrepr: 'a'.repeat(8000) + 'end' }, { ...event, nodeid: 'fourth' }) + '\n{');
  const detail = diagnose({ infra: 'pytest timeout', reports }, undefined, priority)!;
  expect(detail.failures).toHaveLength(3);
  expect(detail.failures[0]).toEqual({ testId: event.nodeid, outcome: 'error', traceback: '[REDACTED]\nboom' });
  expect(detail.failures[1]!.traceback.split('\n')).toHaveLength(60);
  expect(detail.failures[2]!.traceback).toBe('a'.repeat(4093) + 'end');
  expect(detail.summary).toBe('pytest timeout');
  expect(diagnose({ infra: 'missing report' }, undefined, priority)).toEqual({ failures: [], summary: 'missing report' });
});

test('the repeat pattern describes only observed transitions and diagnoses a pass followed by failure', () => {
  const mode = { testId: 'test_leak', count: 200 };
  const results = Array.from({ length: 200 }, (_, i) => ({ ...failure(`test_leak[${i + 1}-200]`),
    outcome: i === 0 ? 'passed' as const : 'failed' as const }));
  const detail = diagnose({ results }, mode, priority)!;
  expect(detail.pattern).toBe('repeat 1 passed, repeats 2-200 failed (199/200); the test leaks state into its own reruns; reset that state in setup or teardown');
  expect(detail.failures.map(row => row.testId)).toEqual(['test_leak[2-200]', 'test_leak[3-200]', 'test_leak[4-200]']);
  expect(diagnose({ results: [failure('a'), failure('b')] }, { ...mode, count: 2 }, priority)?.pattern).toBe('repeats 1-2 failed (2/2)');
  expect(diagnose({ results: [results[0]!] }, undefined, priority)).toBeUndefined();
});

test('interrupted repeats use only complete, correctly ordered cases and one trace per failing ID', () => {
  const mode = { testId: 't[x]', count: 200 };
  const phases = (index: number) => ['setup', 'call', 'teardown'].map(when => ({ ...event, when,
    nodeid: `t[x-${index}-200]`, outcome: index === 2 && when !== 'setup' ? 'failed' : 'passed', longrepr: `${when} trace` }));
  const partial = log(...phases(1), ...phases(2), phases(3)[0]) + '\n{';
  const repeats = repeatPrefix(partial, mode.testId, mode.count);
  const reports = failureReports(partial);
  const detail = diagnose({ infra: 'timeout', reports, repeats }, mode, priority)!;
  expect(detail.failures).toEqual([{ testId: 't[x-2-200]', outcome: 'error', traceback: 'call trace\nteardown trace' }]);
  expect(detail.pattern).toContain('repeat 1 passed, repeat 2 error (1/2)');
  expect(detail.pattern).toContain('infrastructure failure (2/200 complete repeats)');
  expect(repeatPrefix(log(...phases(2)), mode.testId, mode.count)).toEqual([]);
  expect(diagnose({ infra: 'timeout' }, mode, priority)?.pattern).toContain('repeat pattern unavailable');
});

test('collector errors and failed teardown can still supply traces when pytest exits early', () => {
  const reports = failureReports(log({ ...event, $report_type: 'CollectReport', nodeid: 'x.py', when: 'collect', longrepr: 'import' },
    { ...event, when: 'teardown', longrepr: 'teardown error' }));
  expect(reports).toEqual([{ testId: 'collection:x.py', outcome: 'error', traceback: 'import' },
    { testId: event.nodeid, outcome: 'error', traceback: 'teardown error' }]);
});
