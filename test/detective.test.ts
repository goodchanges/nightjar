import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { diagnose, fixBriefSchema, investigate } from '../src/agents/detective.ts';
import { collectEvidence, type DetectiveInput } from '../src/tools/evidence.ts';
import { Sonar } from '../src/tools/sonar.ts';
import { mirror, query } from './helpers.ts';
import { brief, file, project, testId } from './repair-helpers.ts';

vi.mock('node:timers/promises', { spy: true });
const send = vi.fn<typeof fetch>();
const reply = (value: unknown) => Response.json({ choices: [{ finish_reason: 'stop',
  message: { role: 'assistant', content: typeof value === 'string' ? value : JSON.stringify(value) } }] });
const scope = { branch: 'main' };

beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', 'synthetic-gemini-credential');
  vi.stubEnv('SONAR_TOKEN', 'synthetic-web-credential');
  vi.stubGlobal('fetch', send.mockReset());
  vi.mocked(sleep).mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(sleep).mockReset();
});

test('uses the surveyed commit, linked conftests, polluter, three distinct redacted traces, git and file issues', async () => {
  const { night, target, root, repo, commitSha } = project();
  writeFileSync(join(repo, file), 'dirty content');
  const { ledger } = night;
  for (const [i, traceback] of ['a token=private', 'b', 'b', 'c', 'd'].entries()) {
    const key = { phase: 'survey', commitSha, testSelector: target.selector, iteration: i + 1 };
    ledger.completeIteration(ledger.beginIteration(key, 'scout')!.id,
      [{ testId, traceback, outcome: 'failed', durationMs: 1 }], { agent: 'scout' });
  }
  const issues = vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [{ key: 'issue',
    component: file, rule: 'python:check', message: 'avoid races', issueStatus: 'OPEN' }] });
  send.mockResolvedValueOnce(reply({ ...brief, plannedFix: 'Restore token=private' }));
  await investigate(night, target);
  await investigate(night, target);
  expect(issues.mock.calls.map(([file]) => file)).toEqual([file, 'tests/unit/test_classification.py', 'tests/unit/conftest.py']);
  expect(send).toHaveBeenCalledOnce();
  const body = JSON.parse(String(send.mock.calls[0]![1]!.body));
  expect(body.model).toBe('gemini-3.8-flash');
  expect(body.response_format).toMatchObject({ type: 'json_schema', json_schema: {
    strict: true, schema: { additionalProperties: false, required: Object.keys(fixBriefSchema.shape) },
  } });
  const log = mirror(root, 'run.log');
  expect(log).toContain(`total=${body.messages[0].content.length + body.messages[1].content.length}`);
  expect(log).not.toMatch(/avoid races|Restore token|def test_prepare|synthetic-gemini-credential/);
  const evidence = body.messages.at(-1).content;
  expect(JSON.parse(evidence).fixtures).toEqual([]); // This conftest contains only a hook, not a fixture.
  expect(evidence).not.toContain('def pytest_sessionstart(');
  for (const fragment of ['test_victim', 'def test_prepare(', 'Introduce fixture',
    'avoid races', '"tracebacks":["a [REDACTED]","b","c"]']) expect(evidence).toContain(fragment);
  expect(evidence).not.toMatch(/private|dirty content/);
  expect(JSON.parse(ledger.repairs.briefs()[0]!.brief)).toEqual({ ...brief, plannedFix: 'Restore [REDACTED]' });
  expect(mirror(root, 'run.jsonl')).not.toContain('private');
  expect(query(root, 'SELECT status FROM flaky_tests')).toEqual([{ status: 'briefed' }]);
});

test('does not invent unavailable issue results or read an unselected path', async () => {
  const { target, finding } = project();
  const sonar = new Sonar('fork', scope);
  vi.spyOn(sonar, 'openIssues').mockResolvedValue({ ok: false, reason: 'file-not-found' });
  const evidence = await collectEvidence(target, finding, [], sonar);
  expect(evidence.sonar[0]?.issues).toEqual({ ok: false, reason: 'file-not-found' });
  await expect(collectEvidence(target, { ...finding, testId: '../secret::test_a' }, [], sonar)).rejects.toThrow('Unknown');
});

test.each([0.499, 0])('low confidence %s persists needs-human without retrying', async confidence => {
  const { night, target, root } = project();
  vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  send.mockResolvedValueOnce(reply({ ...brief, confidence }));
  await investigate(night, target);
  expect(query(root, 'SELECT status FROM flaky_tests')).toEqual([{ status: 'needs-human' }]);
  expect(send).toHaveBeenCalledOnce();
  expect(mirror(root, 'run.log')).toContain('low-confidence');
});

function setup() {
  const { night, finding, target, root } = project();
  const input: DetectiveInput = { finding, test: { file, source: 'def test_victim(): pass' },
    fixtures: [], tracebacks: [], gitLog: '', sonar: [] };
  return { run: () => diagnose(night, input, target.signal), root, input, night };
}

test('invalid JSON and wrong testId are charged once each, logged and never retried a third time', async () => {
  const { run, root } = setup();
  send.mockResolvedValueOnce(reply('{private-response')).mockResolvedValueOnce(reply({ ...brief, testId: 'private-test' }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'invalid-brief: wrong testId' });
  expect(query(root, 'SELECT status FROM side_effects')).toEqual(Array(2).fill({ status: 'failed' }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'attempts-exhausted' });
  expect(send).toHaveBeenCalledTimes(2);
  const log = mirror(root, 'run.log');
  expect(log).toContain('attempt 1 failed: invalid-brief: invalid JSON');
  expect(log).toContain('attempt 2 failed: invalid-brief: wrong testId');
  expect(log).not.toMatch(/private-response|private-test/);
});

test('schema retry includes only known field names, never invalid values or extra model keys', async () => {
  const { run, root } = setup();
  send.mockResolvedValueOnce(reply({ ...brief, rootCause: 'guess', filesToTouch: ['../private'],
    confidence: 4, 'private-response-field': 'private-output' })).mockResolvedValueOnce(reply(brief));
  expect(await run()).toEqual({ status: 'briefed', brief });
  expect(send).toHaveBeenCalledTimes(2);
  const body = JSON.parse(String(send.mock.calls[1]![1]!.body));
  const { correction } = JSON.parse(body.messages.at(-1).content);
  for (const text of [correction, mirror(root, 'run.log'), mirror(root, 'run.jsonl')]) {
    expect(text).toContain('schema fields: rootCause, filesToTouch, confidence, unexpected fields');
    expect(text).not.toMatch(/guess|private|synthetic-gemini-credential|Restore state/);
  }
});

test('429s back off exponentially with jitter, and a settled result is replayed without a request', async () => {
  const { run, root } = setup();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  send.mockImplementationOnce(async () => new Response(null, { status: 429 })).mockResolvedValueOnce(reply(brief));
  const decision = await run();
  expect(decision).toEqual({ status: 'briefed', brief });
  expect(vi.mocked(sleep).mock.calls.map(([delay]) => delay)).toEqual([1500]);
  expect(await run()).toEqual(decision);
  expect(send).toHaveBeenCalledTimes(2);
  expect(mirror(root, 'run.log')).toContain('rate-limited: HTTP 429');
});

test('oversized immutable metadata is refused without a turn or a partial identifier', async () => {
  const { input, run, root } = setup();
  input.finding.testId = 'a'.repeat(40_001);
  expect(await run()).toEqual({ status: 'needs-human', reason: 'evidence-too-large' });
  expect(send).not.toHaveBeenCalled();
  expect(query(root, 'SELECT * FROM side_effects')).toEqual([]);
});

const fenced = '```json\n' + JSON.stringify(brief) + '\n```';

test('a 219.8 second answer with exactly one JSON fence succeeds on a single charge', async () => {
  const { run, root, input } = setup();
  input.test.source = `${'large'.repeat(9200)}\ndef test_victim(): pass`;
  vi.useFakeTimers();
  send.mockImplementationOnce(() => new Promise(resolve => setTimeout(() => resolve(reply(` \n${fenced}\n`)), 219_800)));
  const outcome = run();
  await vi.advanceTimersByTimeAsync(219_800);
  expect(await outcome).toEqual({ status: 'briefed', brief });
  expect(send).toHaveBeenCalledOnce();
  const messages = JSON.parse(String(send.mock.calls[0]![1]!.body)).messages;
  expect(messages[0].content.length + messages[1].content.length).toBeLessThanOrEqual(40_000);
  expect(mirror(root, 'run.log')).not.toContain('large');
});

test.each([`answer:\n${fenced}`, `${fenced}\nexplanation`, `${fenced}\n${fenced}`,
  `\`\`\`json\n${fenced}\n\`\`\``, fenced.replace('```json', '```'), `${JSON.stringify(brief)} junk`])(
  'rejects surrounding prose, extra objects and unsupported fences (%#)', async invalid => {
    const { run } = setup();
    send.mockResolvedValueOnce(reply(invalid)).mockResolvedValueOnce(reply(invalid));
    expect(await run()).toEqual({ status: 'needs-human', reason: 'invalid-brief: invalid JSON' });
    expect(send).toHaveBeenCalledTimes(2);
  },
);

test('a silent provider reaches the 300 s wall clock, backs off, then has its own new deadline', async () => {
  const { run, root } = setup();
  vi.useFakeTimers();
  send.mockImplementation(() => new Promise(() => {}));
  const outcome = run();
  await vi.advanceTimersByTimeAsync(299_999);
  expect(send).toHaveBeenCalledOnce();
  expect(sleep).not.toHaveBeenCalled();
  const signal = send.mock.calls[0]![1]!.signal!;
  expect(signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(signal.reason.name).toBe('TimeoutError');
  await vi.advanceTimersByTimeAsync(1); // Omega settles a fetch ignoring abort on the next timer turn.
  expect(sleep).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(300_001);
  expect(await outcome).toEqual({ status: 'needs-human', reason: 'timeout' });
  expect(send).toHaveBeenCalledTimes(2);
  expect(mirror(root, 'run.log').match(/attempt [12] failed: timeout/g)).toHaveLength(2);
});

test.each([400, 401, 403, 422, 429, 500, 503, 599])('HTTP %i has no hidden provider retries or response logging', async status => {
  const { run, root } = setup();
  send.mockImplementation(async () => Response.json({ error: { message: 'response_format private-error' } }, { status }));
  const attempts = status === 429 || status >= 500 ? 2 : 1;
  expect(await run()).toMatchObject({ status: 'needs-human', reason: expect.stringContaining(`HTTP ${status}`) });
  expect(send).toHaveBeenCalledTimes(attempts);
  expect(sleep).toHaveBeenCalledTimes(attempts - 1);
  const log = mirror(root, 'run.jsonl');
  expect(log).toContain(`HTTP ${status}`);
  expect(log).not.toMatch(/private-error|synthetic-gemini-credential|def test_victim/);
});

test('a lower configured attempt cap is binding even on a transient failure', async () => {
  const { run, night } = setup();
  night.config.budgets.maxAttemptsPerWorkKey = 1;
  send.mockResolvedValueOnce(new Response(null, { status: 502 }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'HTTP 502' });
  expect(send).toHaveBeenCalledOnce();
  expect(sleep).not.toHaveBeenCalled();
});

test('brief is strict and cannot authorize unsafe paths, empty evidence or out-of-range confidence', () => {
  for (const bad of [{ confidence: 1.1 }, { evidence: [] }, { extra: true }, { plannedFix: '  ' },
    ...['../escape', 'a/../b', '/absolute', '.git/config', 'foo\\bar'].map(path => ({ filesToTouch: [path] }))]) {
    expect(fixBriefSchema.safeParse({ ...brief, ...bad }).success).toBe(false);
  }
});
