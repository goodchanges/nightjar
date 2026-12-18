import { expect, test } from 'vitest';
import { parseJUnit, signature } from '../src/tools/junit.ts';
import { reconcile } from '../src/tools/reportlog.ts';

const loc = { repo: '/fork', cwd: '/fork/tests' };
const xml = '<testsuites><testsuite tests="1" failures="0" errors="0" skipped="0">'
  + '<testcase name="wrong.name" time="0.125"/></testsuite></testsuites>';
const run = { code: 0, stdout: 'collected 2 items / 1 deselected / 1 selected\n== 1 passed, 1 deselected in 0.3s ==\n',
  stderr: '', timedOut: false };
const nodeid = 'unit/foo.py::Cls::test_x[a.b::c]';
const session = [{ $report_type: 'WarningMessage' }, { $report_type: 'SessionStart' },
  { $report_type: 'CollectReport', outcome: 'passed' }];
const finish = { $report_type: 'SessionFinish', exitstatus: 0 };
const phases = ['setup', 'call', 'teardown'].map(when => ({ $report_type: 'TestReport', nodeid, when, outcome: 'passed' }));
const log = (...rows: unknown[]) => rows.map(row => JSON.stringify(row)).join('\n');
const report = log(...session, ...phases, finish);

test('keeps reportlog IDs verbatim and combines durations, errors and skips from strict XML', () => {
  expect(reconcile(loc, run, xml, report)).toEqual({ results: [{ testId: nodeid, outcome: 'passed', durationMs: 125 }] });
  const multiple = `<testsuite tests="3" failures="1" errors="1" skipped="1">
    <testcase time="0.1"><failure message="expected &gt; 0"><![CDATA[unit/test.py:23: AssertionError]]></failure></testcase>
    <testcase><error type="OSError">File "/fork/src/a.py", line 58, in start</error></testcase>
    <testcase><skipped message="skip"/></testcase></testsuite>`;
  expect(parseJUnit(multiple, loc)).toEqual([
    { durationMs: 100, outcome: 'failed', errorSignature: 'AssertionError @ tests/unit/test.py' },
    { durationMs: 0, outcome: 'error', errorSignature: 'OSError @ src/a.py::start' },
    { durationMs: 0, outcome: 'skipped' },
  ]);
});

test('signatures ignore line numbers, memory addresses and external frames', () => {
  const trace = `tests.py:7: in test\n../src/a.py:77: in fn\n/usr/lib/x.py:9: in lib\nE   ValueError: <at 0xDEADBEEF>`;
  expect(signature(trace, loc)).toBe('ValueError @ src/a.py::fn');
  expect(signature(trace.replace('77', '1').replace('DEADBEEF', '123'), loc)).toBe(signature(trace, loc));
  expect(signature('Failed: Timeout >300.0s', loc)).toBe('TimeoutError');
  expect(signature('E   MyCustomFault: x', loc)).toBe('MyCustomFault');
});

test.each(['No space left on device', 'HTTP 507: not enough free staging space', 'MemoryError', 'Cannot allocate memory'])(
  'drops the entire iteration for %s even if all tests passed', stderr => {
    expect(reconcile(loc, { ...run, stderr }, xml, report)).toHaveProperty('infra');
  },
);

test('rejects missing, malformed, truncated, collected-but-unreported and inconsistent results', () => {
  for (const bad of ['', '<!DOCTYPE x>' + xml, xml.slice(0, -8), xml.replace('0.125', '-1'),
    xml.replace('tests="1"', 'tests="2"'), xml.replace('failures="0"', 'failures="1"')]) {
    expect(reconcile(loc, run, bad, report), bad).toHaveProperty('infra');
  }
  for (const bad of ['', '{', log(...session, ...phases), log(...session, ...phases.slice(0, 2), finish),
    log(...session, ...phases, ...phases, finish), log(...session, { $report_type: 'CollectReport', outcome: 'failed' }, ...phases, finish),
    report.replace('"call"', '"other"'), report.replace('"exitstatus":0', '"exitstatus":1')]) {
    expect(reconcile(loc, run, xml, bad)).toHaveProperty('infra');
  }
  for (const stdout of ['', 'collected 1 item', '1 passed in 2s', run.stdout.replace('2 items', '3 items'),
    run.stdout.replace('1 passed', '2 passed'), run.stdout.replace('1 passed', '1 failed')]) {
    expect(reconcile(loc, { ...run, stdout }, xml, report)).toHaveProperty('infra');
  }
  expect(reconcile(loc, { ...run, code: 2 }, xml, report)).toHaveProperty('infra');
  expect(reconcile(loc, { ...run, timedOut: true }, xml, report)).toHaveProperty('infra');
});

test.each(['failed', 'skipped'])('a %s setup has no call phase but must have teardown', outcome => {
  const code = Number(outcome === 'failed');
  const name = code ? 'error' : 'skipped';
  const field = code ? 'errors' : 'skipped';
  const raw = xml.replace(`${field}="0"`, `${field}="1"`).replace('/></testsuite>', `><${name}/></testcase></testsuite>`);
  const rows = log(...session, { ...phases[0], outcome }, phases[2], { ...finish, exitstatus: code });
  const execution = { ...run, code, stdout: run.stdout.replace('passed', name) };
  expect(reconcile(loc, execution, raw, rows)).toMatchObject({ results: [{ outcome: name, testId: nodeid }] });
  expect(reconcile(loc, execution, xml, rows)).toHaveProperty('infra');
});
