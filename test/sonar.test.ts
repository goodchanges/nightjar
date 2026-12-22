import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newIssues, pollGate, Sonar } from '../src/tools/sonar.ts';

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn(async () => {}) }));
const send = vi.fn<typeof fetch>();
const branch = { branch: 'feature/fix & check' };
const project = 'fork:name';
const page = (pageIndex: number, total = 2) => ({ pageIndex, pageSize: 1, total });
const path = 'tests/unit/a & b/x.py';
const component = { key: `${project}:${path}`, path };
const issue = { key: 'a', component: component.key, rule: 'python:check', message: 'text', issueStatus: 'OPEN' };

beforeEach(() => {
  vi.stubEnv('SONAR_TOKEN', 'synthetic-web-credential');
  vi.stubGlobal('fetch', send.mockReset());
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test('queries project:path directly on the selected branch and paginates OPEN issues without a tree walk', async () => {
  const client = new Sonar(project, branch);
  for (const body of [
    { paging: page(1), issues: [issue] }, { paging: page(2), issues: [{ ...issue, key: 'b' }] },
  ]) send.mockResolvedValueOnce(Response.json(body));
  expect(await client.openIssues(component.path)).toEqual({ ok: true, value: [issue, { ...issue, key: 'b' }] });
  expect(send).toHaveBeenCalledTimes(2);
  for (const [i, [input, init]] of send.mock.calls.entries()) {
    const url = input as URL;
    expect(url.origin).toBe('https://sonarcloud.io');
    expect(url.pathname).toBe('/api/issues/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({ ...branch, p: String(i + 1), ps: '100',
      componentKeys: component.key, issueStatuses: 'OPEN' });
    expect(init).toMatchObject({ headers: { Authorization: 'Bearer synthetic-web-credential' },
      signal: expect.any(AbortSignal), redirect: 'error' });
  }
});

test.each([400, 404])('only explicit missing file errors become zero issues with a note (HTTP %i)', async status => {
  const client = new Sonar(project, { pullRequest: 7 });
  const error = (msg: string) => Response.json({ errors: [{ msg }] }, { status });
  send.mockResolvedValueOnce(error(`Component '${component.key}' not found`))
    .mockResolvedValueOnce(new Response('Component not found', { status }))
    .mockResolvedValueOnce(error('Branch not found')).mockResolvedValueOnce(error("Component 'other' not found"))
    .mockResolvedValueOnce(error('Component not found'));
  for (let i = 0; i < 2; i++) expect(await client.openIssues(path)).toEqual({ ok: true, value: [], note: 'component-not-found' });
  for (let i = 0; i < 2; i++) expect(await client.openIssues(path)).toEqual({ ok: false, reason: 'http', status });
  expect(await client.qualityGate()).toEqual({ ok: false, reason: 'http', status });
  expect(Object.fromEntries((send.mock.calls[0]![0] as URL).searchParams)).toEqual({
    componentKeys: component.key, pullRequest: '7', issueStatuses: 'OPEN', p: '1', ps: '100',
  });
});

test('a second-page 404 cannot erase earlier findings', async () => {
  send.mockResolvedValueOnce(Response.json({ paging: page(1), issues: [issue] }))
    .mockResolvedValueOnce(new Response('Component not found', { status: 404 }));
  expect(await new Sonar(project, branch).openIssues(path)).toEqual({ ok: false, reason: 'http', status: 404 });
});

test.each(['OK', 'WARN', 'NONE', 'ERROR'])('PR gate: %s passes only for OK', async status => {
  send.mockResolvedValue(Response.json({ projectStatus: { status } }));
  expect(await new Sonar(project, { pullRequest: 7 }).qualityGate()).toEqual({ ok: true, value: { status, passed: status === 'OK' } });
  const url = send.mock.calls[0]![0] as URL;
  expect(url.pathname).toBe('/api/qualitygates/project_status');
  expect(Object.fromEntries(url.searchParams)).toEqual({ projectKey: project, pullRequest: '7' });
});

test('rejects ambiguous selectors and never falls back from an unavailable PR to a branch', async () => {
  expect(() => new Sonar(project, { ...branch, pullRequest: 7 })).toThrow();
  send.mockResolvedValue(new Response(null, { status: 404 }));
  expect(await new Sonar(project, { pullRequest: 7 }).openIssues('a')).toEqual({ ok: false, reason: 'http', status: 404 });
  expect(send).toHaveBeenCalledOnce();
  vi.stubEnv('SONAR_TOKEN', '');
  expect(await new Sonar(project, branch).qualityGate()).toEqual({ ok: false, reason: 'not-configured' });
});

test('bounds retries for HTTP and transport failures and rejects unknown gate values', async () => {
  send.mockResolvedValueOnce(new Response(null, { status: 429 })).mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ projectStatus: { status: 'UNKNOWN' } })).mockRejectedValue(new Error('private'));
  const client = new Sonar(project, branch);
  expect(await client.qualityGate()).toEqual({ ok: false, reason: 'invalid-response' });
  expect(await client.openIssues('file')).toEqual({ ok: false, reason: 'unavailable' });
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([250, 500, 250]);
  expect(send).toHaveBeenCalledTimes(5);
});

test.each([
  ['timeout', async () => { throw new DOMException('private', 'TimeoutError'); }],
  ['network error', async () => { throw new TypeError('private'); }],
  ['HTTP 503', async () => new Response('private', { status: 503 })],
  ['invalid response', async () => Response.json({ paging: {} })],
  ['invalid response', async () => new Response('{')],
] as const)('file lookup retries a %s exactly once with a safe diagnosis', async (reason, first) => {
  const retry = vi.fn();
  send.mockImplementationOnce(first).mockResolvedValueOnce(Response.json({ paging: page(1, 1), issues: [issue] }));
  expect(await new Sonar(project, branch).openIssues(path, retry)).toEqual({ ok: true, value: [issue] });
  expect(send).toHaveBeenCalledTimes(2);
  expect(calls()[0]).toEqual(calls()[1]);
  expect(retry.mock.calls).toEqual([[reason]]);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([250]);
});

test('every request has a fresh 15-second abort deadline and the full query is bounded', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => ms === 15_000
    ? AbortSignal.abort(new Error('deadline')) : new AbortController().signal);
  try {
    send.mockImplementation(async (_, init) => {
      init!.signal!.throwIfAborted();
      throw new Error('missing timeout');
    });
    expect(await new Sonar(project, branch).qualityGate()).toEqual({ ok: false, reason: 'timeout' });
    expect(timeout.mock.calls.flat()).toEqual([90_000, 15_000, 15_000, 15_000]);
  } finally { timeout.mockRestore(); }
});

test('bad paging, unrelated results and cancellation cannot be mistaken for zero issues', async () => {
  const controller = new AbortController();
  const client = new Sonar(project, branch, controller.signal);
  for (const body of [{ paging: page(2), issues: [] }, { paging: page(1, 1), issues: [{ ...issue, component: 'other' }] }]) {
    send.mockResolvedValueOnce(Response.json(body)).mockResolvedValueOnce(Response.json(body));
  }
  for (let i = 0; i < 2; i++) expect(await client.openIssues(component.path)).toEqual({ ok: false, reason: 'invalid-response' });
  controller.abort();
  await expect(client.qualityGate()).rejects.toThrow(/abort/i);
});

const signal = new AbortController().signal;
const sha = 'a'.repeat(40);
const task = { id: 'scanner-task', componentKey: project, type: 'REPORT', status: 'SUCCESS', analysisId: 'scan-7' };
const scan = { key: '7', analysisDate: '2026-12-17T12:30:00+0100', commit: { sha }, status: { qualityGateStatus: 'OK' } };
const scans = (...pullRequests: unknown[]) => Response.json({ pullRequests });
const gate = (status = 'OK') => Response.json({ projectStatus: { status } });
function calls() {
  return send.mock.calls.map(([input]) => {
    const url = input as URL;
    return [url.pathname, Object.fromEntries(url.searchParams)];
  });
}
const discovery = ['/api/project_pull_requests/list', { project }];
const prGate = ['/api/qualitygates/project_status', { projectKey: project, pullRequest: '7' }];
const ce = ['/api/ce/task', { id: task.id }];

test('waits through absent and older PR analyses, with capped backoff and no branch substitution', async () => {
  send.mockResolvedValueOnce(scans()).mockResolvedValueOnce(scans({ ...scan, key: '8' }));
  for (let i = 0; i < 5; i++) send.mockResolvedValueOnce(scans({ ...scan, commit: { sha: 'b'.repeat(40) } }));
  send.mockResolvedValueOnce(scans({ key: '8' }, scan)).mockResolvedValueOnce(gate());
  expect(await pollGate(project, 7, sha, signal)).toEqual({ passed: true, status: 'OK' });
  expect(calls()).toEqual([...Array(8).fill(discovery), prGate]);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([2000, 4000, 8000, 16000, 30000, 30000, 30000]);
});

test('automatic analysis goes from absent, to listed, to stale, to a complete green analysis of our SHA', async () => {
  send.mockResolvedValueOnce(scans()).mockResolvedValueOnce(scans({ key: '7' }))
    .mockResolvedValueOnce(scans({ ...scan, commit: { sha: 'c'.repeat(40) } }))
    .mockResolvedValueOnce(scans(scan)).mockResolvedValueOnce(gate());
  expect(await pollGate(project, 7, sha, signal)).toEqual({ passed: true, status: 'OK' });
  expect(calls()).toEqual([discovery, discovery, discovery, discovery, prGate]);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([2000, 4000, 8000]);
});

test('one patrol probe never waits for an absent or stale analysis and still requires both exact results', async () => {
  const probe = () => pollGate(project, 7, sha, signal, undefined, 60_000, true);
  send.mockResolvedValueOnce(scans()).mockResolvedValueOnce(scans({ ...scan, commit: { sha: 'b'.repeat(40) } }))
    .mockResolvedValueOnce(scans(scan)).mockResolvedValueOnce(gate());
  expect(await probe()).toEqual({ passed: false, status: 'TIMEOUT' });
  expect(await probe()).toEqual({ passed: false, status: 'TIMEOUT' });
  expect(await probe()).toEqual({ passed: true, status: 'OK' });
  expect(calls()).toEqual([discovery, discovery, discovery, prGate]);
  expect(sleep).not.toHaveBeenCalled();
});

test('a listed PR that never completes times out, with no premature gate lookup', async () => {
  fakeTimeouts();
  send.mockImplementation(async () => scans({ key: '7', status: {} }));
  vi.mocked(sleep).mockImplementationOnce(ms => new Promise(resolve => setTimeout(resolve, ms)))
    .mockImplementationOnce((_, __, options) => untilAborted(options!.signal!));
  const pending = pollGate(project, 7, sha, signal, undefined, 5000);
  await vi.advanceTimersByTimeAsync(5000);
  expect(await pending).toEqual({ passed: false, status: 'TIMEOUT' });
  expect(calls()).toEqual([discovery, discovery]);
});

test.each(['NONE', 'ERROR', 'WARN'])('exact PR result %s is terminal and never passing', async status => {
  send.mockResolvedValueOnce(scans({ ...scan, status: { qualityGateStatus: status } })).mockResolvedValueOnce(gate(status));
  expect(await pollGate(project, 7, sha, signal)).toEqual({ passed: false, status });
  expect(calls()).toEqual([discovery, prGate]);
});

test.each([
  { ...scan, commit: undefined }, { ...scan, commit: { sha: sha.slice(0, 7) } },
  { ...scan, analysisDate: undefined }, { ...scan, analysisDate: 'not a date' },
  { ...scan, status: undefined }, { ...scan, status: { qualityGateStatus: 'UNKNOWN' } },
])('a matching PR needs a real analysis, full SHA and gate in the same record (%#)', async row => {
  fakeTimeouts();
  send.mockResolvedValueOnce(scans(row));
  vi.mocked(sleep).mockImplementationOnce((_, __, options) => untilAborted(options!.signal!));
  const pending = pollGate(project, 7, sha, signal, undefined, 1500);
  await vi.advanceTimersByTimeAsync(1500);
  expect(await pending).toEqual({ passed: false, status: 'TIMEOUT' });
  expect(calls()).toEqual([discovery]);
});

test('rejects duplicate completed PRs and never passes a missing endpoint', async () => {
  send.mockResolvedValueOnce(scans(scan, scan))
    .mockResolvedValueOnce(scans(scan)).mockResolvedValueOnce(new Response('private', { status: 404 }));
  expect(await pollGate(project, 7, sha, signal)).toEqual({ passed: false, status: 'INVALID_RESPONSE' });
  expect(await pollGate(project, 7, sha, signal)).toEqual({ passed: false, status: 'HTTP_404' });
  expect(calls()).toEqual([discovery, discovery, prGate]);
});

test('partial JSON and inconsistent views wait for a fresh matching pair, never a stale green status', async () => {
  const red = { ...scan, status: { qualityGateStatus: 'ERROR' } };
  send.mockResolvedValueOnce(new Response('{')).mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(scans(scan)).mockResolvedValueOnce(gate('private'))
    .mockResolvedValueOnce(scans(red)).mockResolvedValueOnce(gate())
    .mockResolvedValueOnce(scans(red)).mockResolvedValueOnce(gate('ERROR'));
  expect(await pollGate(project, 7, sha, signal)).toEqual({ passed: false, status: 'ERROR' });
  expect(calls()).toEqual([discovery, discovery, discovery, prGate, discovery, prGate, discovery, prGate]);
});

test('permanent disagreement between the PR row and the decision expires without passing', async () => {
  fakeTimeouts();
  send.mockResolvedValueOnce(scans(scan)).mockResolvedValueOnce(gate('NONE'));
  vi.mocked(sleep).mockImplementationOnce((_, __, options) => untilAborted(options!.signal!));
  const pending = pollGate(project, 7, sha, signal, undefined, 1000);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await pending).toEqual({ passed: false, status: 'TIMEOUT' });
  expect(calls()).toEqual([discovery, prGate]);
});

test('polls only the supplied scanner task then checks analysisId and exact PR revision', async () => {
  for (const status of ['PENDING', 'IN_PROGRESS']) {
    send.mockResolvedValueOnce(Response.json({ task: { ...task, status, analysisId: undefined } }));
  }
  send.mockResolvedValueOnce(Response.json({ task })).mockResolvedValueOnce(scans(scan)).mockResolvedValueOnce(gate());
  expect(await pollGate(project, 7, sha, signal, task.id)).toEqual({ passed: true, status: 'OK' });
  expect(calls()).toEqual([ce, ce, ce, discovery, ['/api/qualitygates/project_status', { analysisId: task.analysisId }]]);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([2000, 4000]);
});

test.each([
  { id: 'other' }, { componentKey: 'other' }, { type: 'other' }, { pullRequest: '6' },
  { analysisId: undefined }, { analysisId: ' ' }, { status: 'UNKNOWN' },
])('bad scanner task cannot fall back to the latest green PR (%#)', async fields => {
  send.mockResolvedValueOnce(Response.json({ task: { ...task, ...fields } }));
  expect(await pollGate(project, 7, sha, signal, task.id)).toEqual({ passed: false, status: 'INVALID_RESPONSE' });
  expect(calls()).toEqual([ce]);
});

test.each(['FAILED', 'CANCELED'])('does not follow an analysis ID on a %s task', async status => {
  send.mockResolvedValueOnce(Response.json({ task: { ...task, status } }));
  expect(await pollGate(project, 7, sha, signal, task.id)).toEqual({ passed: false, status: `CE_${status}` });
  expect(calls()).toEqual([ce]);
});

test('invalid selectors and unusable deadlines fail before any remote request', async () => {
  for (const ms of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(await pollGate(project, 7, sha, signal, undefined, ms)).toEqual({ passed: false, status: 'TIMEOUT' });
  }
  for (const result of [pollGate(project, 7, sha.slice(0, 7), signal), pollGate(project, 0, sha, signal),
    pollGate(project, 7, sha, signal, ''), pollGate('a,b', 7, sha, signal)]) {
    expect(await result).toEqual({ passed: false, status: 'INVALID_RESPONSE' });
  }
  expect(send).not.toHaveBeenCalled();
});

function fakeTimeouts() {
  vi.useFakeTimers();
  vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => {
    const clock = new AbortController();
    setTimeout(() => clock.abort(), ms);
    return clock.signal;
  });
}

function untilAborted(stop: AbortSignal) {
  return new Promise<never>((_, reject) => {
    stop.throwIfAborted();
    stop.addEventListener('abort', () => reject(stop.reason), { once: true });
  });
}

test('the total deadline cuts a stale revision wait short even after successful CE processing', async () => {
  fakeTimeouts();
  send.mockResolvedValueOnce(Response.json({ task })).mockResolvedValueOnce(scans({ ...scan, commit: { sha: 'c'.repeat(40) } }));
  vi.mocked(sleep).mockImplementationOnce((_, __, options) => untilAborted(options!.signal!));
  const pending = pollGate(project, 7, sha, signal, task.id, 1000);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await pending).toEqual({ passed: false, status: 'TIMEOUT' });
  expect(calls()).toEqual([ce, discovery]);
  expect(sleep).toHaveBeenCalledOnce();
});

test('the gate deadline covers an in-flight request and prevents a late pass', async () => {
  fakeTimeouts();
  send.mockResolvedValueOnce(scans(scan)).mockImplementationOnce((_, init) => untilAborted(init!.signal!));
  const pending = pollGate(project, 7, sha, signal, undefined, 1000);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await pending).toEqual({ passed: false, status: 'TIMEOUT' });
  expect(calls()).toEqual([discovery, prGate]);
});

test('caller cancellation interrupts backoff and propagates to both APIs', async () => {
  const controller = new AbortController();
  send.mockResolvedValueOnce(scans());
  vi.mocked(sleep).mockImplementationOnce((_, __, options) => {
    controller.abort(new Error('shift ended'));
    return untilAborted(options!.signal!);
  });
  await expect(pollGate(project, 7, sha, controller.signal)).rejects.toThrow('shift ended');
  await expect(newIssues(project, 7, controller.signal)).rejects.toThrow('shift ended');
  expect(calls()).toEqual([discovery]);
});

const prIssue = { ...issue, project };
test('pages OPEN issues for the whole PR including descendant files, without a branch or file filter', async () => {
  const other = { ...prIssue, key: 'b', component: `${project}:src/setup.py` };
  send.mockResolvedValueOnce(Response.json({ paging: page(1), issues: [prIssue] }))
    .mockResolvedValueOnce(Response.json({ paging: page(2), issues: [other] }))
    .mockResolvedValueOnce(Response.json({ paging: page(1, 0), issues: [] }));
  expect(await newIssues(project, 7, signal)).toEqual([prIssue, other]);
  expect(await newIssues(project, 7, signal)).toEqual([]);
  expect(calls()).toEqual(['1', '2', '1'].map(p => ['/api/issues/search', {
    componentKeys: project, issueStatuses: 'OPEN', pullRequest: '7', p, ps: '100',
  }]));
});

test.each([{ ...prIssue, issueStatus: 'FIXED' }, { ...prIssue, project: 'other' }, { ...prIssue, component: 'other:file' }])(
  'rejects unrelated or closed PR issues (%#)', async row => {
    send.mockResolvedValueOnce(Response.json({ paging: page(1, 1), issues: [row] }));
    await expect(newIssues(project, 7, signal)).rejects.toThrow('invalid-response');
  },
);

test('unavailable PR feedback never looks empty or returns partial issues, credentials or server errors', async () => {
  send.mockResolvedValueOnce(new Response('Component not found', { status: 404 }))
    .mockResolvedValueOnce(Response.json({ paging: page(1), issues: [prIssue] }))
    .mockResolvedValueOnce(new Response('private', { status: 403 }))
    .mockRejectedValue(new Error('private'));
  await expect(newIssues(project, 7, signal)).rejects.toThrow('file-not-found');
  await expect(newIssues(project, 7, signal)).rejects.toThrow(/^http$/);
  await expect(newIssues(project, 7, signal)).rejects.toThrow(/^unavailable$/);
  vi.stubEnv('SONAR_TOKEN', '');
  await expect(newIssues(project, 7, signal)).rejects.toThrow('not-configured');
  expect(await pollGate(project, 7, sha, signal)).toEqual({ passed: false, status: 'NOT_CONFIGURED' });
  expect(send).toHaveBeenCalledTimes(6);
});
