import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Sonar } from '../src/tools/sonar.ts';

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn(async () => {}) }));
const send = vi.fn<typeof fetch>();
const branch = { branch: 'feature/fix & check' };
const project = 'fork:name';
const page = (pageIndex: number, total = 2) => ({ pageIndex, pageSize: 1, total });
const component = { key: 'opaque:component-id', path: 'tests/x.py' };
const issue = { key: 'a', component: component.key, rule: 'python:check', message: 'text', issueStatus: 'OPEN' };

beforeEach(() => {
  vi.stubEnv('SONAR_TOKEN', 'synthetic-web-credential');
  vi.stubGlobal('fetch', send.mockReset());
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test('resolves a file key by exact path on the selected branch and paginates OPEN issues', async () => {
  const client = new Sonar(project, branch);
  for (const body of [
    { paging: page(1), components: [{ key: 'other', path: 'other/x.py' }] },
    { paging: page(2), components: [component] },
    { paging: page(1), issues: [issue] }, { paging: page(2), issues: [{ ...issue, key: 'b' }] },
  ]) send.mockResolvedValueOnce(Response.json(body));
  expect(await client.openIssues(component.path)).toEqual({ ok: true, value: [issue, { ...issue, key: 'b' }] });
  expect(await client.openIssues('x.py')).toEqual({ ok: false, reason: 'file-not-found' });
  expect(send).toHaveBeenCalledTimes(4);
  for (const [i, [input, init]] of send.mock.calls.entries()) {
    const url = input as URL;
    expect(url.origin).toBe('https://sonarcloud.io');
    expect(url.pathname).toBe(i < 2 ? '/api/components/tree' : '/api/issues/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({ ...branch, p: String(i % 2 + 1), ps: '100',
      ...(i < 2 ? { component: project } : { componentKeys: component.key, onComponentOnly: 'true', issueStatuses: 'OPEN' }) });
    expect(init).toMatchObject({ headers: { Authorization: 'Bearer synthetic-web-credential' },
      signal: expect.any(AbortSignal), redirect: 'error' });
  }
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
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([250, 500, 250, 500]);
  expect(send).toHaveBeenCalledTimes(6);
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
  send.mockResolvedValueOnce(Response.json({ paging: page(2), components: [] }))
    .mockResolvedValueOnce(Response.json({ paging: page(1, 1), components: [component] }))
    .mockResolvedValueOnce(Response.json({ paging: page(1, 1), issues: [{ ...issue, component: 'other' }] }));
  for (let i = 0; i < 2; i++) expect(await client.openIssues(component.path)).toEqual({ ok: false, reason: 'invalid-response' });
  controller.abort();
  await expect(client.qualityGate()).rejects.toThrow(/abort/i);
});
