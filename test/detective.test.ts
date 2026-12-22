import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { diagnose, fixBriefSchema, investigate, validatedBrief } from '../src/agents/detective.ts';
import { fixerPrompt } from '../src/agents/fixer.ts';
import * as delays from '../src/agents/jitter.ts';
import { collectEvidence, type DetectiveInput } from '../src/tools/evidence.ts';
import { Sonar } from '../src/tools/sonar.ts';
import { unrepeatableMarker } from '../src/state/scout.ts';
import { Night } from '../src/night.ts';
import { mirror, nightId, query } from './helpers.ts';
import { brief, budgets, file, modelBrief, project, testId } from './repair-helpers.ts';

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
  send.mockResolvedValueOnce(reply({ ...modelBrief, plannedFix: 'Restore token=private' }));
  await investigate(night, target);
  await investigate(night, target);
  expect(issues.mock.calls.map(([file]) => file)).toEqual([file, 'tests/unit/test_classification.py', 'tests/unit/conftest.py']);
  expect(send).toHaveBeenCalledOnce();
  const body = JSON.parse(String(send.mock.calls[0]![1]!.body));
  expect(body.model).toBe('gemini-3.8-flash');
  expect(body.response_format).toMatchObject({ type: 'json_schema', json_schema: {
    strict: true, schema: { additionalProperties: false, required: Object.keys(modelBrief) },
  } });
  const log = mirror(root, 'run.log');
  expect(log).toContain(`total=${body.messages[0].content.length + body.messages[1].content.length}`);
  expect(log).not.toMatch(/avoid races|Restore token|def test_prepare|synthetic-gemini-credential/);
  const evidence = body.messages.at(-1).content;
  expect(JSON.parse(evidence).fixtures).toEqual([]); // This conftest contains only a hook, not a fixture.
  expect(JSON.parse(evidence)).not.toHaveProperty('selfPollution');
  expect(evidence).not.toContain('def pytest_sessionstart(');
  for (const fragment of ['test_victim', 'def test_prepare(', 'Introduce fixture',
    'avoid races', '"tracebacks":["a [REDACTED]","b","c"]']) expect(evidence).toContain(fragment);
  expect(evidence).not.toMatch(/private|dirty content/);
  expect(JSON.parse(ledger.repairs.briefs()[0]!.brief)).toEqual({ ...brief, memberTestFiles: [file], plannedFix: 'Restore [REDACTED]' });
  expect(mirror(root, 'run.jsonl')).not.toContain('private');
  expect(query(root, 'SELECT status FROM flaky_tests')).toEqual([{ status: 'briefed' }]);
});

test('a shared polluter and a same-file signature form one durable transitive group and one strict brief', async () => {
  const { night, target, finding, root } = project();
  const sibling = 'test_order.py::test_environment[a.b::c]';
  const other = 'test_classification.py::test_other';
  night.ledger.scout.record({ ...finding, testId: sibling, polluter: 'test_order.py::test_polluter',
    evidence: ['self-polluting: leaks state into its own reruns', 'unrelated search output'] });
  night.ledger.scout.record({ ...finding, testId: other, signatures: ['ValueError'], polluter: 'test_order.py::test_polluter',
    evidence: [unrepeatableMarker] });
  night.ledger.scout.record({ ...finding, testId: 'test_classification.py::test_unrelated', polluter: '' });
  vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  send.mockResolvedValueOnce(reply(modelBrief)).mockResolvedValueOnce(reply(modelBrief));
  await investigate(night, target);
  const ids = [testId, sibling, other];
  const payload = JSON.parse(requests()[0].messages.at(-1).content);
  expect(payload.group.map((row: { testId: string }) => row.testId)).toEqual(ids);
  expect(payload.group[2].file).toBe('tests/unit/test_classification.py');
  expect(payload.group[2].source).toContain('test_prepare');
  expect(payload.selfPollution).toBe(`Self-pollution in ${sibling}: the first fresh run passes but later in-process repeats fail, so look for state to reset in setup or teardown, not just an earlier polluter.`);
  expect(payload.selfPollution).not.toContain('unrelated search output');
  expect(payload.unrepeatable).toContain(`Not rerunnable in one process on the unpatched base: ["${other}"]`);
  expect(payload.unrepeatable).toContain('Fix the cause of the failing suite orders');
  expect(payload.unrepeatable).not.toMatch(/reset|leaks state/);
  await night.stop();
  const next = resume(root);
  await investigate(next, target);
  expect(send).toHaveBeenCalledTimes(2);
  expect(next.ledger.repairs.members(testId).map(row => row.testId)).toEqual(ids);
  const briefs = next.ledger.repairs.briefs();
  expect(briefs).toHaveLength(2);
  const files = [file, 'tests/unit/test_classification.py'];
  expect(JSON.parse(briefs[0]!.brief)).toEqual({ ...brief, testIds: ids, filesToTouch: files, memberTestFiles: files });
  const stored = validatedBrief(briefs[0]!.brief, ids)!;
  const prompt = fixerPrompt(stored, 'test_fork', 'main', false);
  expect(prompt).toContain(`Surveyed member test files: ${JSON.stringify(files)}`);
  for (const text of [requests()[0].messages[0].content, prompt]) {
    expect(text).toContain('any test order and when each file runs alone');
  }
  expect(requests()[0].response_format.json_schema.schema.properties).not.toHaveProperty('memberTestFiles');
});

test.each([false, true])('product edits opt-in=%s still adds the surveyed test, not the polluter', async allow => {
  const { night, target, root } = project();
  night.config.allowProductEdits = allow;
  const product = 'src/backend/services/operator_resume_service.py';
  const hypothesis = 'Product bug: task lifetime is not managed.';
  vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  send.mockResolvedValueOnce(reply({ ...modelBrief, hypothesis, filesToTouch: [product] }));
  await investigate(night, target);
  const stored = validatedBrief(night.ledger.repairs.briefs()[0]!.brief, [testId], allow)!;
  expect(stored.filesToTouch).toEqual(allow ? [product, file] : [file]);
  expect(night.ledger.report.snapshot(nightId).findings[0]!.brief?.hypothesis).toBe(hypothesis);
  expect(mirror(root, 'run.log').includes(product)).toBe(!allow);
  const system = requests()[0].messages[0].content;
  expect(system.includes('product bug')).toBe(!allow);
  for (const prompt of [system, fixerPrompt(stored, 'test_fork', 'main', false, allow)]) {
    expect(prompt.includes('setup, teardown or isolation; never change product code')).toBe(!allow);
  }
});

test('a product-only diagnosis without an eligible test file preserves the reason without a repair', async () => {
  const { run, input, night, root } = setup();
  input.test.file = 'src/legacy_spec.py';
  const hypothesis = 'Product bug: unfinished work outlives the request.';
  send.mockResolvedValueOnce(reply({ ...modelBrief, hypothesis, filesToTouch: ['src/service.py'] }));
  const result = await run();
  const reason = 'the fix seems to need a product code change';
  expect(result).toEqual({ status: 'needs-human', reason, hypothesis });
  night.ledger.repairs.decide('detective', testId, result);
  expect(night.ledger.repairs.briefs()).toEqual([]);
  expect(night.ledger.report.snapshot(nightId).findings[0]).toMatchObject({ reason: hypothesis, decisionReason: reason });
  expect(mirror(root, 'run.log')).toContain('src/service.py');
});

test('does not invent unavailable issue results or read an unselected path', async () => {
  const { target, finding } = project();
  const sonar = new Sonar('fork', scope);
  send.mockResolvedValueOnce(Response.json({ errors: [{ msg: `Component 'fork:${file}' not found` }] }, { status: 404 }))
    .mockImplementation(async () => new Response(null, { status: 403 }));
  const log = vi.fn();
  const evidence = await collectEvidence({ ...target, log }, finding, [], sonar);
  expect(evidence.sonar[0]?.issues).toEqual({ ok: true, value: [], note: 'component-not-found' });
  expect(log).toHaveBeenCalledWith(`Sonar component not found for ${file}: 0 open issues`);
  expect(evidence.sonar[1]?.issues).toEqual({ ok: false, reason: 'http', status: 403 });
  expect(log).toHaveBeenCalledWith(expect.stringMatching(/issues unavailable for .*: HTTP 403$/));
  await expect(collectEvidence(target, { ...finding, testId: '../secret::test_a' }, [], sonar)).rejects.toThrow('Unknown');
});

test.each([0.499, 0])('low confidence %s persists needs-human without retrying', async confidence => {
  const { night, target, root } = project();
  vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  send.mockResolvedValueOnce(reply({ ...modelBrief, confidence }));
  await investigate(night, target);
  expect(query(root, 'SELECT status FROM flaky_tests')).toEqual([{ status: 'needs-human' }]);
  expect(send).toHaveBeenCalledOnce();
  expect(mirror(root, 'run.log')).toContain('low-confidence');
});

function setup(pools = budgets.pools) {
  const { night, finding, target, root } = project(pools);
  const input: DetectiveInput = { finding, test: { file, source: 'def test_victim(): pass' },
    fixtures: [], tracebacks: [], gitLog: '', sonar: [] };
  return { run: () => diagnose(night, input, target.signal), root, input, night };
}

const flash = 'gemini-3.8-flash';
const lite = 'gemini-3.5-flash-lite';
const requests = () => send.mock.calls.map(([, init]) => JSON.parse(String(init!.body)));
const models = () => requests().map(body => body.model);

test('binds the exact parameterized finding locally and never requests an ID from either model', async () => {
  const { run, input } = setup();
  input.finding.testId = 'unit/test_a.py::TestA::test_case[value::with spaces]';
  send.mockResolvedValueOnce(reply(modelBrief));
  expect(await run()).toEqual({ status: 'briefed', brief: { ...modelBrief, testId: input.finding.testId } });
  const [body] = requests();
  expect(body.response_format.json_schema.schema.properties).not.toHaveProperty('testId');
  expect(body.messages[0].content).not.toContain('testId');
  expect(fixBriefSchema.safeParse(modelBrief).success).toBe(false);
});

test('invalid JSON and a supplied testId are rejected and charged on both routes', async () => {
  const { run, root } = setup();
  send.mockResolvedValueOnce(reply('{private-response')).mockResolvedValueOnce(reply({ ...modelBrief, testId: 'private-test' }))
    .mockImplementation(async () => reply({ ...modelBrief, testId: 'private-test' }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'invalid-brief: schema fields: unexpected fields' });
  expect(query(root, 'SELECT status FROM side_effects')).toEqual(Array(4).fill({ status: 'failed' }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'attempts-exhausted' });
  expect(models()).toEqual([flash, flash, lite, lite]);
  const log = mirror(root, 'run.log');
  expect(log).toContain(`${flash} attempt 1 failed: invalid-brief: invalid JSON`);
  expect(log).toContain(`${flash} attempt 2 failed: invalid-brief: schema fields: unexpected fields`);
  expect(log).toContain(`${lite} attempt 3 failed: invalid-brief: schema fields: unexpected fields`);
  expect(log).not.toMatch(/private-response|private-test/);
});

test('schema retry includes only known field names, never invalid values or extra model keys', async () => {
  const { run, root } = setup();
  send.mockResolvedValueOnce(reply({ ...modelBrief, rootCause: 'guess', filesToTouch: ['../private'],
    confidence: 4, 'private-response-field': 'private-output' })).mockResolvedValueOnce(reply(modelBrief));
  expect(await run()).toEqual({ status: 'briefed', brief });
  expect(send).toHaveBeenCalledTimes(2);
  const body = JSON.parse(String(send.mock.calls[1]![1]!.body));
  const { correction } = JSON.parse(body.messages.at(-1).content);
  for (const text of [correction, mirror(root, 'run.log'), mirror(root, 'run.jsonl')]) {
    expect(text).toContain('schema fields: rootCause, filesToTouch, confidence, unexpected fields');
    expect(text).not.toMatch(/guess|private|synthetic-gemini-credential|Restore state/);
  }
});

test('a 429 without a hint backs off as overload, and a settled result is replayed without a request', async () => {
  const { run, root } = setup();
  vi.spyOn(delays, 'jitter').mockImplementation(window => window / 2);
  send.mockImplementationOnce(async () => new Response(null, { status: 429 })).mockResolvedValueOnce(reply(modelBrief));
  const decision = await run();
  expect(decision).toEqual({ status: 'briefed', brief });
  expect(vi.mocked(sleep).mock.calls.map(([delay]) => delay)).toEqual([31_500]);
  expect(await run()).toEqual(decision);
  expect(send).toHaveBeenCalledTimes(2);
  expect(mirror(root, 'run.log')).toContain('rate-limited: HTTP 429');
});

function resume(root: string) {
  const night = new Night(root, nightId);
  onTestFinished(() => night.stop());
  return night;
}

test('two 503s back off with jitter, then one strict Flash Lite brief replays on restart without a charge', async () => {
  const { run, night, root, input } = setup();
  vi.spyOn(delays, 'jitter').mockImplementation(window => window / 2);
  send.mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(reply(modelBrief));
  const decision = await run();
  expect(decision).toEqual({ status: 'briefed', brief });
  expect(models()).toEqual([flash, flash, lite]);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([31_500, 126_000]);
  const [first, , fallback] = requests();
  expect(fallback.response_format).toEqual(first.response_format);
  expect(fallback.response_format).toMatchObject({ type: 'json_schema', json_schema: {
    strict: true, schema: { additionalProperties: false, required: Object.keys(modelBrief) },
  } });
  expect(fallback.messages).toEqual(first.messages);
  await night.stop();
  const next = resume(root);
  const replay = await diagnose(next, input, new AbortController().signal);
  expect(replay).toEqual(decision);
  next.ledger.repairs.decide('detective', testId, replay);
  expect(next.ledger.repairs.briefAuthors()).toEqual([{ testId, model: lite }]);
  expect(JSON.parse(next.ledger.repairs.briefs()[0]!.brief)).toEqual(brief);
  expect(mirror(root, 'run.log')).toContain(`briefed by ${lite}: ${testId}`);
  expect(send).toHaveBeenCalledTimes(3);
  expect(query(root, `SELECT status, json_extract(result_json, '$.model') AS model,
    json_extract(result_json, '$.maxModelRequests') AS cost FROM side_effects WHERE kind='model' ORDER BY rowid`))
    .toEqual([{ status: 'failed', model: flash, cost: 1 }, { status: 'failed', model: flash, cost: 1 },
      { status: 'done', model: lite, cost: 1 }]);
  expect(query(root, `SELECT json_extract(data_json, '$.model') AS model FROM events WHERE event='budget.reused'`))
    .toEqual([{ model: lite }]);
  expect(mirror(root, 'run.log')).toContain('HTTP 503 (provider overloaded)');
  next.ledger.repairs.decide('fixer', testId, { status: 'needs-human', reason: 'fixer-not-configured' });
  const print = vi.fn();
  next.finish(print);
  expect(print).toHaveBeenCalledWith(expect.stringContaining(`\`${testId}\` — \`${lite}\``));
});

test.each([
  { failure: 'overload', min: [30_000, 120_000, 120_000], max: [32_999, 131_999, 131_999] },
  { failure: 'invalid', min: [100, 200, 400], max: [199, 399, 799] },
  { failure: 'server', min: [1000, 2000, 4000], max: [1999, 3999, 7999] },
])('the $failure retry window includes its first and last whole millisecond', async ({ failure, min, max }) => {
  const random = vi.spyOn(delays, 'jitter');
  for (const bounds of [min, max]) {
    const { run } = setup();
    vi.mocked(sleep).mockClear();
    random.mockImplementation(window => bounds === min ? 0 : window - 1);
    send.mockImplementation(async () => failure === 'invalid' ? reply('{')
      : new Response(null, { status: failure === 'overload' ? 503 : 500 }));
    expect(await run()).toMatchObject({ status: 'needs-human' });
    expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual(bounds);
  }
});

test('a second Lite grant succeeds after three overloads, with no extra requests on either route', async () => {
  const { run } = setup();
  vi.spyOn(delays, 'jitter').mockReturnValue(0);
  for (let i = 0; i < 3; i++) send.mockResolvedValueOnce(new Response(null, { status: 503 }));
  send.mockResolvedValueOnce(reply(modelBrief));
  expect(await run()).toEqual({ status: 'briefed', brief });
  expect(models()).toEqual([flash, flash, lite, lite]);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([30_000, 120_000, 120_000]);
});

test('consecutive Flash overloads across tests open the circuit for 15 minutes, including a restart', async () => {
  const { night, root, input, run } = setup();
  vi.useFakeTimers({ toFake: ['Date'] });
  const start = Date.now();
  night.config.budgets.maxAttemptsPerWorkKey = 1;
  send.mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(new Response(null, { status: 429 }));
  expect(await run()).toMatchObject({ reason: 'HTTP 503' });
  input.finding.testId = 'second';
  expect(await run()).toMatchObject({ reason: 'rate-limited: HTTP 429' });
  await night.stop();
  const next = resume(root);
  const check = async (id: string, elapsed: number) => {
    vi.setSystemTime(start + elapsed);
    input.finding.testId = id;
    send.mockResolvedValueOnce(reply(modelBrief));
    expect(await diagnose(next, input, new AbortController().signal)).toMatchObject({ status: 'briefed' });
  };
  await check('third', 1);
  await check('fourth', 15 * 60_000 - 1);
  await check('probe', 15 * 60_000);
  expect(models()).toEqual([flash, flash, lite, lite, flash]);
  expect(sleep).not.toHaveBeenCalled();
  const log = mirror(root, 'run.log');
  expect(log.match(/circuit opened/g)).toHaveLength(1);
  expect(log).toContain(`switching to ${lite} (circuit open): third`);
  expect(log).toContain(`circuit closed: trying ${flash} again`);
});

test('a hinted 429 honors the delay, breaks the overload streak and never opens the circuit', async () => {
  const { run, root, input, night } = setup();
  night.config.budgets.pools[flash] = 4;
  send.mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '7' } }))
    .mockResolvedValueOnce(reply(modelBrief));
  expect(await run()).toMatchObject({ status: 'briefed' });
  expect(vi.mocked(sleep).mock.calls[1]?.[0]).toBe(7000);
  input.finding.testId = 'next';
  send.mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(reply(modelBrief));
  expect(await run()).toMatchObject({ status: 'briefed' });
  expect(models()).toEqual([flash, flash, lite, flash, flash]);
  expect(mirror(root, 'run.log')).not.toContain('circuit opened');
});

test('aborting overload backoff does not charge a retry or send another request', async () => {
  const { input, night, root } = setup();
  const controller = new AbortController();
  send.mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.mocked(sleep).mockImplementationOnce(async (_, __, options) => {
    expect(options?.signal).toBe(controller.signal);
    controller.abort();
    controller.signal.throwIfAborted();
  });
  await expect(diagnose(night, input, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(send).toHaveBeenCalledOnce();
  expect(query(root, 'SELECT status FROM side_effects')).toEqual([{ status: 'failed' }]);
});

test('two direct Lite failures are terminal for the first pass even if Flash returns on restart', async () => {
  const { run, night, input, root } = setup();
  night.config.budgets.pools[flash] = 0;
  vi.spyOn(delays, 'jitter').mockReturnValue(0);
  send.mockImplementation(async () => new Response(null, { status: 503 }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'HTTP 503' });
  await night.stop();
  const next = resume(root);
  expect(await diagnose(next, input, new AbortController().signal)).toEqual({ status: 'needs-human', reason: 'attempts-exhausted' });
  expect(models()).toEqual([lite, lite]);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([30_000]);
});

test('an open circuit with Lite exhausted is overload, not a false exhaustion of the Flash pool', async () => {
  const { run, night, root, input } = setup();
  night.config.budgets.pools[lite] = 0;
  send.mockImplementation(async () => new Response(null, { status: 503 }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'provider-overloaded' });
  input.finding.testId = 'next';
  expect(await run()).toEqual({ status: 'needs-human', reason: 'provider-overloaded' });
  expect(models()).toEqual([flash, flash]);
  expect(mirror(root, 'run.log')).toContain(`budget reached for ${lite}`);
  expect(mirror(root, 'run.log')).not.toContain(`budget reached for ${flash},`);
});

test('Flash exhaustion dispatches Lite once; only two spent pools yield budget-reached on restart', async () => {
  const { run, night, root, input } = setup({ [flash]: 1, [lite]: 1 });
  send.mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(reply(modelBrief));
  expect(await run()).toMatchObject({ status: 'briefed' });
  await night.stop();
  const next = resume(root);
  input.finding.testId = 'other';
  expect(await diagnose(next, input, new AbortController().signal)).toEqual({ status: 'needs-human', reason: 'budget-reached' });
  expect(models()).toEqual([flash, lite]);
  const log = mirror(root, 'run.log');
  for (const model of [flash, lite]) expect(log).toContain(`budget reached for ${model}, other`);
});

test('one delayed pass follows all investigations and retries only pure overloads, once per test', async () => {
  const { night, root, target, finding } = project({ [flash]: 0, [lite]: 20 });
  const ids = [testId, ...['second', 'mixed', 'denied', 'low', 'ready'].map(label => `${testId}[${label}]`)];
  for (const id of ids.slice(1)) night.ledger.scout.record({ ...finding, testId: id, signatures: [id], polluter: '' });
  vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  const busy = () => new Response(null, { status: 503 });
  send.mockResolvedValueOnce(busy()).mockResolvedValueOnce(busy())
    .mockRejectedValueOnce(new DOMException('deadline', 'TimeoutError'))
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '3' } }))
    .mockResolvedValueOnce(reply('malformed')).mockResolvedValueOnce(busy())
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(reply({ ...modelBrief, confidence: 0.1 })).mockResolvedValueOnce(reply(modelBrief))
    .mockResolvedValueOnce(reply(modelBrief)).mockResolvedValueOnce(busy());
  await investigate(night, target);
  await investigate(night, target);
  const order = requests().map(body => JSON.parse(body.messages.at(-1).content).finding.testId);
  expect(order).toEqual([ids[0], ids[0], ids[1], ids[1], ids[2], ids[2], ids[3], ids[4], ids[5], ids[0], ids[1]]);
  expect(vi.mocked(sleep).mock.calls.filter(([ms]) => ms === 600_000)).toEqual([[600_000, undefined, { signal: target.signal }]]);
  expect(query(root, 'SELECT status FROM flaky_tests ORDER BY rowid')).toEqual([
    'briefed', 'needs-human', 'needs-human', 'needs-human', 'needs-human', 'briefed',
  ].map(status => ({ status })));
  expect(night.ledger.repairs.briefAuthors()).toEqual([{ testId, model: lite }, { testId: ids[5], model: lite }]);
  const log = mirror(root, 'run.log');
  expect(log.match(/starting overload pass for 2 tests/g)).toHaveLength(1);
  expect(log.indexOf(`briefed by ${lite}: ${ids[5]}`)).toBeLessThan(log.indexOf('waiting 10 minutes'));
  expect(log).not.toContain('malformed');
}, 15_000);

test('a restart waits only the remaining ten-minute pause and reuses a settled probe before handoff', async () => {
  const { night, root, target } = project();
  vi.useFakeTimers({ toFake: ['Date'] });
  const start = Date.now();
  const stop = new AbortController();
  vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  send.mockImplementation(async () => new Response(null, { status: 503 }));
  vi.mocked(sleep).mockImplementation(async (ms, _, options) => {
    if (ms !== 600_000) return;
    expect(options?.signal).toBe(stop.signal);
    stop.abort();
    stop.signal.throwIfAborted();
  });
  await expect(investigate(night, { ...target, signal: stop.signal })).rejects.toMatchObject({ name: 'AbortError' });
  expect(models()).toEqual([flash, flash, lite, lite]);
  await night.stop();
  vi.setSystemTime(start + 4 * 60_000);
  const next = resume(root);
  send.mockResolvedValueOnce(reply(modelBrief));
  vi.spyOn(next.ledger.repairs, 'decide').mockImplementationOnce(() => { throw new Error('lost handoff'); });
  await expect(investigate(next, target)).rejects.toThrow('lost handoff');
  expect(sleep).toHaveBeenLastCalledWith(360_000, undefined, { signal: target.signal });
  await next.stop();
  const last = resume(root);
  await investigate(last, target);
  expect(models()).toEqual([flash, flash, lite, lite, lite]);
  expect(last.ledger.repairs.briefAuthors()).toEqual([{ testId, model: lite }]);
  expect(mirror(root, 'run.log').match(/starting overload pass/g)).toHaveLength(1);
  expect(query(root, `SELECT status FROM side_effects WHERE kind='model' AND status='done'`)).toHaveLength(1);
}, 15_000);

test('a crash after the one delayed failure cannot start another pass or buy a second probe', async () => {
  const { night, root, target } = project({ [flash]: 0, [lite]: 10 });
  vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  send.mockImplementation(async () => new Response(null, { status: 503 }));
  vi.spyOn(night.ledger.repairs, 'decide').mockImplementationOnce(() => { throw new Error('interrupted'); });
  await expect(investigate(night, target)).rejects.toThrow('interrupted');
  await night.stop();
  await investigate(resume(root), target);
  expect(models()).toEqual([lite, lite, lite]);
  expect(vi.mocked(sleep).mock.calls.filter(([ms]) => ms === 600_000)).toHaveLength(1);
  expect(query(root, 'SELECT status FROM flaky_tests')).toEqual([{ status: 'needs-human' }]);
});

test('an unfunded overload pass never waits or overspends the last two Lite requests', async () => {
  const { night, root, target } = project({ [flash]: 0, [lite]: 2 });
  vi.spyOn(Sonar.prototype, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  send.mockImplementation(async () => new Response(null, { status: 503 }));
  await investigate(night, target);
  expect(models()).toEqual([lite, lite]);
  expect(sleep).toHaveBeenCalledOnce();
  expect(mirror(root, 'run.log')).toContain('overload pass skipped: Flash and Flash Lite pools exhausted');
  expect(query(root, `SELECT status, json_extract(notes,'$.decisionReason') AS reason FROM flaky_tests`))
    .toEqual([{ status: 'needs-human', reason: 'budget-reached' }]);
});

test('oversized immutable metadata is refused without a turn or a partial identifier', async () => {
  const { input, run, root } = setup();
  input.finding.testId = 'a'.repeat(40_001);
  expect(await run()).toEqual({ status: 'needs-human', reason: 'evidence-too-large' });
  expect(send).not.toHaveBeenCalled();
  expect(query(root, 'SELECT * FROM side_effects')).toEqual([]);
});

const fenced = '```json\n' + JSON.stringify(modelBrief) + '\n```';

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
  `\`\`\`json\n${fenced}\n\`\`\``, fenced.replace('```json', '```'), `${JSON.stringify(modelBrief)} junk`])(
  'rejects surrounding prose, extra objects and unsupported fences (%#)', async invalid => {
    const { run } = setup();
    send.mockImplementation(async () => reply(invalid));
    expect(await run()).toEqual({ status: 'needs-human', reason: 'invalid-brief: invalid JSON' });
    expect(models()).toEqual([flash, flash, lite, lite]);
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
  expect(models()).toEqual([flash, flash, lite]);
  expect(sleep).toHaveBeenCalledTimes(2);
  const fallback = send.mock.calls[2]![1]!.signal!;
  await vi.advanceTimersByTimeAsync(299_999);
  expect(fallback.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(2);
  expect(fallback.reason.name).toBe('TimeoutError');
  await vi.advanceTimersByTimeAsync(300_001);
  expect(await outcome).toEqual({ status: 'needs-human', reason: 'timeout' });
  expect(models()).toEqual([flash, flash, lite, lite]);
  expect(mirror(root, 'run.log').match(/attempt [1234] failed: timeout \(provider overloaded\)/g)).toHaveLength(4);
});

test('a transient model connection failure is recorded and charged before another attempt', async () => {
  const { run, root } = setup();
  const cause = Object.assign(new Error('private-transport-detail'), { code: 'ECONNRESET' });
  send.mockRejectedValueOnce(new TypeError('fetch failed', { cause })).mockResolvedValueOnce(reply(modelBrief));
  expect(await run()).toMatchObject({ status: 'briefed' });
  expect(send).toHaveBeenCalledTimes(2);
  expect(sleep).toHaveBeenCalledOnce();
  expect(query(root, `SELECT status FROM side_effects WHERE kind='model' ORDER BY rowid`)).toEqual([
    { status: 'failed' }, { status: 'done' },
  ]);
  const log = mirror(root, 'run.log');
  expect(log).toContain('attempt 1 failed: provider connection failed');
  expect(log).not.toContain('private-transport-detail');
});

test.each([400, 401, 403, 408, 409, 422, 429, 500, 503, 599])('HTTP %i has no hidden provider retries or response logging', async status => {
  const { run, root } = setup();
  send.mockImplementation(async () => Response.json({ error: { message: 'response_format private-error' } }, { status }));
  const attempts = [408, 409, 429].includes(status) || status >= 500 ? 4 : 1;
  expect(await run()).toMatchObject({ status: 'needs-human', reason: expect.stringContaining(`HTTP ${status}`) });
  expect(send).toHaveBeenCalledTimes(attempts);
  expect(sleep).toHaveBeenCalledTimes(attempts - 1);
  const log = mirror(root, 'run.jsonl');
  expect(log).toContain(`HTTP ${status}`);
  expect(log).not.toMatch(/private-error|synthetic-gemini-credential|def test_victim/);
});

test('a two-attempt ceiling blocks a third charge without disabling the breaker for the next test', async () => {
  const { run, night, input } = setup();
  night.config.budgets.maxAttemptsPerWorkKey = 2;
  send.mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(new Response(null, { status: 503 }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'HTTP 503' });
  expect(models()).toEqual([flash, flash]);
  expect(sleep).toHaveBeenCalledOnce();
  input.finding.testId = 'next';
  send.mockResolvedValueOnce(reply({ ...modelBrief, confidence: 0.49 }));
  expect(await run()).toEqual({ status: 'needs-human', reason: 'low-confidence' });
  expect(models()).toEqual([flash, flash, lite]);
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
