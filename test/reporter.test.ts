import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { report } from '../src/agents/reporter.ts';
import { Night } from '../src/night.ts';
import { problems } from '../src/report/incidents.ts';
import { evidence } from '../src/report/summary.ts';
import { verifyLog } from '../src/log/verify.ts';
import { tirionResult } from '../src/tools/tirion.ts';
import { config, key, mirror, nightId, query, workspace } from './helpers.ts';

vi.mock('node:timers/promises', { spy: true });
const send = vi.fn<typeof fetch>();
const hook = 'https://discord.com/api/webhooks/321/for-testing-only';
const intro = 'Good morning, maintainers. The coffee is nesting.';
const signal = new AbortController().signal;
const reply = (content: string) => Response.json({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }],
  usage: { prompt_tokens: 22, completion_tokens: 8, total_tokens: 30 } });
const plan = { fingerprint: 'abc', commitSha: 'def', selector: 'unit', planned: 5 };
const pr = 'https://github.com/example/fork/pull/23';
const notes = {
  lower95: 0.05, upper95: 0.32, brief: { rootCause: 'clock-timezone', hypothesis: 'Stale clock', confidence: 0.75 },
  briefModel: 'gemini-3.5-flash-lite', verification: { passes: 200, failures: 0, odds: 0.000003,
    stages: ['diff policy', 'replay', 'isolate', 'shuffled'].map(name => ({ name, passed: true, runs: 4 })), baseline: ['baseline-id'] },
};

function open(root = workspace()) {
  const night = new Night(root, nightId);
  onTestFinished(() => night.stop());
  return { root, night, ledger: night.ledger, run: () => report(night, nightId, signal),
    md: () => mirror(root, 'morning-report.md'), html: () => mirror(root, 'morning-report.html') };
}

function finding(root: string, id: string, status: string, data: unknown, url: string | null, gate = 'OK', kind = 'intrinsic') {
  const db = new Database(join(root, 'state', `${nightId}.db`));
  try {
    db.prepare(`INSERT INTO flaky_tests (night_id,test_id,kind,status,notes,pr_url,gate_status,runs,failures,failing_seeds)
      VALUES (?,?,?,?,?,?,?,25,4,'[]')`).run(nightId, id, kind, status, JSON.stringify(data), url, gate);
  } finally { db.close(); }
}

beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', 'synthetic-gemini-secret');
  vi.stubEnv('DISCORD_WEBHOOK_URL', '');
  vi.stubGlobal('fetch', send.mockReset());
  vi.mocked(sleep).mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.mocked(sleep).mockReset();
});

test('both views use per-test ledger evidence, distinct accounting and one cached Gemini greeting', async () => {
  const { ledger, root, run, md, html } = open();
  finding(root, 'test_a', 'ready-for-human', notes, pr);
  finding(root, 'test_b', 'merged', notes, pr);
  finding(root, 'test_c', 'rejected', { ...notes, decisionReason: 'cheating: skip',
    verification: { ...notes.verification, passes: 5, failures: 1, stages: [{ name: 'pair', passed: false, runs: 2 }] } }, null, 'ERROR');
  finding(root, 'test_d', 'classified', { reason: 'network' }, null, 'NONE', 'infra');
  ledger.report.usage('detective:test_a:1', 120, 0.025);
  ledger.report.usage('detective:test_a:1', 9999, 40);
  ledger.report.usage('invalid', -1);
  ledger.reserveModel('fixer', 'topic', config.budgets);
  const stdout = JSON.stringify({ usage: { session: { input_tokens: 543, output_tokens: 22, estimated_usd_micros: 5271 } } });
  ledger.repairs.recordRun('topic', 1, tirionResult({ stdout, exitCode: 1, stderr: 'raw-diagnostic\nprovider rejected request token=hidden', timedOut: false, cancelled: false }));
  send.mockResolvedValueOnce(reply(intro));
  await run();
  await run();
  expect(send).toHaveBeenCalledOnce();
  const request = JSON.parse(String(send.mock.calls[0]![1]!.body));
  expect(request.model).toBe(config.budgets.models.reporter);
  expect(JSON.stringify(request)).not.toMatch(/test_a|Stale clock|raw-diagnostic/);
  for (const view of [md(), html()]) {
    for (const detail of [intro, '(1-p)^n', 'Flake forecast', '3 flaky tests → this morning ⛅ 1', 'Needs you', 'What went wrong',
      '4/25 (16%)', '0/200 (0%)', '1/6 (16.7%)', 'passing all 200 runs would be about 1 in 10^4.', 'Wilson 95%', 'gemini-3.5-flash-lite', 'clock-timezone',
      'Stale clock', '75%', 'pair: failed (2)', 'baseline-id', 'cheating: skip', 'network', 'ERROR', `${pr}/checks`,
      'Tirion runs: 1', 'Tokens: 565', '$0.005271', 'Tokens: 150', '$0.025', 'tirion-failed']) expect(view).toContain(detail);
    expect(view).toContain(`${intro} 1 fix ready for review, 1 rejected, 0 crashes recovered.`);
    expect(view).toContain('tirion-failed, exit 1: provider rejected request [REDACTED]');
    expect(view).not.toMatch(/raw-diagnostic|hidden/);
  }
  expect(html()).toContain(`<a href="${pr}">`);
  expect(md()).toContain(`](${pr})`);
  expect(verifyLog(join(root, 'runs', nightId))).toMatchObject({ ok: true, head: ledger.head });
});

test('empty group evidence cannot abort a morning handoff or imply a clean streak', async () => {
  expect(evidence([])).toEqual({ counts: ['No tests', 'not measured', 'not measured', 'unknown'],
    example: 'unknown', diagnosis: 'unknown', stages: '—', decision: 'no evidence' });
  const { run, md, html } = open();
  vi.stubEnv('GEMINI_API_KEY', '');
  await run();
  for (const page of [md(), html()]) {
    expect(page).toContain('Shift ledger');
    expect(page).not.toMatch(/undefined|NaN|If the test were still broken/);
  }
});

test('one review link and evidence row per group, with exact per-test counts inside collapsed details', async () => {
  const { run, md, html, root } = open();
  vi.stubEnv('GEMINI_API_KEY', '');
  for (let i = 0; i < 8; i++) finding(root, `tests/login.py::test_${i}`, 'ready-for-human', { ...notes,
    groupId: 'tests/login.py::test_0', brief: { ...notes.brief, hypothesis: 'Restore `service.limit` in `auth_module`.' } }, pr);
  await run();
  expect(md().match(/Review PR:/g)).toHaveLength(1);
  expect(md()).toContain(`Review PR: [\`8 tests\`](${pr})`);
  expect(md().match(/4\/25 \(16%\)/g)).toHaveLength(8);
  expect(md().split('\n').filter(line => line.startsWith('|'))).toHaveLength(3);
  expect(html().match(/<tr>/g)).toHaveLength(2);
  expect(md()).toContain('Restore `service.limit` in `auth_module`.');
  expect(html()).toContain('Restore <code>service.limit</code> in <code>auth_module</code>.');
  for (const view of [md(), html()]) {
    expect(view).toContain('1 fix ready for review, 0 rejected, 0 crashes recovered.');
    expect(view).toContain('32/200 (16%)');
    expect(view).toContain('0/1600 (0%)');
    expect(view).toContain('<details><summary>login.py (8 tests)</summary>');
    expect(view).not.toContain('\\u0060');
    const detail = view.split('<details>')[1]!.split('</details>')[0]!;
    for (let i = 0; i < 8; i++) expect(detail).toContain(`tests/login.py::test_${i}`);
    expect(view.match(/If the test were still broken/g)).toHaveLength(1);
    const table = view.split('Test evidence')[1]!.split('Rates show')[0]!;
    expect(table).toContain('about 1 in 10^4');
    expect(table).not.toMatch(/If the test|tests\/login.py::/);
  }
});

test.each([['gate-pending', 'HTTP_503'], ['needs-human', 'TIMEOUT']] as const)(
  '%s: locally verified groups are counted once without implying gate approval', async (status, gate) => {
    const { root, run, md, html } = open();
    vi.stubEnv('GEMINI_API_KEY', '');
    for (const id of ['a', 'b']) finding(root, id, status, { ...notes, groupId: 'a' }, pr, gate);
    finding(root, 'c', 'rejected', {}, null, 'NONE');
    finding(root, 'd', 'needs-human', { ...notes, verification: { ...notes.verification, failures: 1 } }, null, gate);
    await run();
    for (const page of [md(), html()]) {
      const pending = '1 verified locally but never analysed by SonarQube';
      expect(page).toContain(`0 fixes ready for review, ${pending}, 1 rejected`);
      expect(page).toContain(`4 without a gate-confirmed fix. Repair groups: ${pending}.`);
      expect(page).not.toMatch(/No fixes tonight|Review PR:|approved|passed by SonarQube/);
    }
  });

test('an actual red gate after local success is neither missing analysis nor no fixes', async () => {
  const { root, run, md, html } = open();
  vi.stubEnv('GEMINI_API_KEY', '');
  finding(root, 'a', 'needs-human', notes, pr, 'ERROR');
  await run();
  for (const page of [md(), html()]) {
    expect(page).toContain('0 fixes ready for review, 0 rejected');
    expect(page).not.toMatch(/No fixes tonight|never analysed|Review PR:/);
  }
});

test('groups without PRs keep separate decisions and a short name in incidents; model cannot greet Nightjar or invent counts', async () => {
  const { ledger, root, run, md, html } = open();
  const branch = 'nightjar/fix-login-abcd-night-1';
  const sha = 'a'.repeat(40);
  const unverified = { ...notes, verification: null };
  finding(root, 'login.py::test_one', 'rejected', { ...unverified, groupId: 'login.py::test_one' }, null);
  finding(root, 'login.py::test_two', 'rejected', { ...unverified, groupId: 'login.py::test_one' }, null);
  finding(root, 'login.py::test_three', 'needs-human', { ...unverified, groupId: 'login.py::test_three' }, null);
  const db = new Database(join(root, 'state', `${nightId}.db`));
  try { db.prepare(`UPDATE flaky_tests SET fix_branch=? WHERE json_extract(notes,'$.groupId')=?`).run(branch, 'login.py::test_one'); }
  finally { db.close(); }
  for (const message of [`${branch} ${sha}: PR ${pr} gate ERROR failed`, `${branch}: gate repair round 1`]) {
    ledger.observe({ agent: 'verifier', event: 'note', step: 'verify', data: { message } });
  }
  send.mockResolvedValueOnce(reply('Good morning, Nightjar. Swap your worms for coffee.'))
    .mockResolvedValueOnce(reply('Good morning, maintainers. Coffee fixed all tests.'))
    .mockResolvedValueOnce(reply('Good morning, maintainers. Two coffees and two fixes.'));
  await run();
  expect(send).toHaveBeenCalledTimes(3);
  for (const view of [md(), html()]) {
    expect(view).toContain('Good morning, maintainers. The nightjar is handing over the watch. No fixes tonight: 0 fixes ready for review, 1 rejected, 0 crashes recovered.');
    expect(view).not.toMatch(/Swap your worms|Coffee fixed|Two coffees/);
    expect(view.match(/<details>/g)).toHaveLength(2);
    const incidents = view.split('What went wrong')[1]!;
    expect(incidents).toContain(`login.py (2 tests): PR ${pr} gate ERROR failed`);
    expect(incidents).toContain('login.py (2 tests): gate repair round 1');
    expect(incidents).not.toContain(branch);
    expect(incidents).not.toContain(sha);
  }
  expect(mirror(root, 'run.log')).toContain(`${branch} ${sha}`);
});

test('escapes table separators, HTML, control characters, inline links, and credentials without exposing raw output', async () => {
  const { ledger, root, run, md, html } = open();
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('GITHUB_TOKEN', 'local-secret-value');
  const id = 'test_case|`\n## forged <script>alert(1)</script> local-secret-value';
  finding(root, id, 'needs-human', { decisionReason: 'token=hidden' }, 'javascript:alert(1)');
  finding(root, 'other', 'needs-human', { ...notes, briefModel: null }, `${pr}?token=untrusted-query-value`);
  ledger.observe({ agent: 'fixer', event: 'subprocess', step: 'fix', data: {
    tool: 'tirion', exitCode: 1, stdout: 'private-stdout', stderr: 'private-stderr',
  } });
  ledger.observe({ agent: 'scout', event: 'note', step: 'classify', data: { message: 'a: failures; private-tail' } });
  await run();
  expect(send).not.toHaveBeenCalled();
  for (const view of [md(), html()]) {
    expect(view.replace('href="verification-failures.md"', '')).not.toMatch(/\n## forged|<script>|javascript:|local-secret-value|hidden|untrusted-query-value|private-|href=/);
    expect(view).toContain('tirion exited 1');
    expect(view).toContain('not measured');
    expect(view).toContain('Cost: unknown');
  }
  expect(md()).toContain('test_case\\u007c\\u0060');
  expect(html()).toContain('&lt;script&gt;');
});

test('both reports link only to the local evidence file where malicious pytest text stays inert', async () => {
  const { root, ledger, run, md, html } = open();
  vi.stubEnv('GEMINI_API_KEY', '');
  const work = ledger.beginIteration({ ...key, phase: 'replay' }, 'verifier')!;
  ledger.verification.record(work.id, { infra: 'interrupted' }, { failures: [
    { testId: 'test_case', outcome: 'error', traceback: '```\n## forged\n</pre><script>alert(1)</script>\n```' },
  ], summary: 'pytest interrupted' });
  await run();
  const evidence = mirror(root, 'verification-failures.md');
  expect(evidence).toContain('\n    ## forged\n    </pre><script>alert(1)</script>');
  expect(evidence).not.toContain('\n## forged');
  expect(md()).toContain('](verification-failures.md)');
  expect(html()).toContain('href="verification-failures.md"');
  for (const view of [md(), html()]) expect(view).not.toMatch(/Verification failures|forged|<script>|alert\(1\)|pytest interrupted/);
  expect(verifyLog(join(root, 'runs', nightId))).toMatchObject({ ok: true, head: ledger.head });
});

test('recovery timeline includes retries, infrastructure, rate limits, gate failures and elapsed hours', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-21T00:00:00Z'));
  const first = open();
  first.ledger.shift.start(plan, 1);
  const id = first.ledger.beginIteration(key, 'scout')!.id;
  first.ledger.scout.infra(id, 'missing summary');
  await first.night.stop();
  vi.setSystemTime(new Date('2026-12-21T06:30:00Z'));
  const { ledger, run, md } = open(first.root);
  ledger.shift.start(plan, 3);
  ledger.beginIteration(key, 'scout');
  ledger.completeIteration(id, [{ testId: 'test', outcome: 'failed', durationMs: 30 }], { agent: 'scout' });
  for (const message of ['rate-limited: HTTP 429', 'backing off 30000 ms', 'gate failed: ERROR', 'diff rejected: xfail']) {
    ledger.observe({ agent: 'verifier', step: 'verify', event: 'note', data: { message } });
  }
  vi.stubEnv('GEMINI_API_KEY', '');
  await run();
  for (const line of ['Hours worked: 6.50', 'missing summary', 'process stopped', 'picked up again from step 3',
    '1 iteration repeated', 'attempt 2/3', '429', '30000 ms', 'gate failed', 'diff rejected']) expect(md()).toContain(line);
  expect(md()).not.toMatch(/iteration\.retried|1 failed|iteration\.done/);
  expect(md()).toContain('No fixes tonight: 0 fixes ready for review, 0 rejected, 1 crash recovered.');
  expect(md().indexOf('missing summary')).toBeLessThan(md().indexOf('process stopped'));
});

test('ordinary failures never enter the incident timeline, and overloads, fallbacks and pauses are grouped', () => {
  const { ledger } = open();
  const add = (agent: string, message: string) => ledger.observe({ agent, event: 'note', step: 'verify', data: { message } });
  for (const phase of ['survey', 'solo', 'isolation', 'patrol', 'shuffled']) {
    const work = ledger.beginIteration({ ...key, phase }, 'scout')!;
    ledger.completeIteration(work.id, [{ testId: 'victim', outcome: 'error', durationMs: 1 }], { agent: 'scout' });
  }
  add('scout', 'victim: order-dependent, 1/4 failures; arbitrary tail');
  add('verifier', 'fix: replay passed (3) in 10 ms');
  add('fixer', 'Tirion branch attempt 1: completed, exit 0');
  expect(problems(ledger.report.snapshot(nightId))).toEqual([]);
  for (const i of [1, 2, 3]) {
    add('detective', `gemini-3.8-flash attempt ${i} failed: HTTP 503 (provider overloaded)`);
    add('detective', `switching to gemini-3.5-flash-lite (circuit open): test${i}`);
    add('fixer', `Gemini quota pause ${i}/6 for branch: wait 59000 ms, 20 requests left`);
    add('fixer', `Tirion quota resume ${i}/6 for branch after 59000 ms, 20 requests left`);
  }
  add('verifier', 'pre-existing on base: test_844 with seed 999');
  add('verifier', 'branch: isolate rejected (200) in 9000 ms — isolate: isolation failed: victim');
  add('verifier', 'branch: verify repair round 1');
  add('verifier', 'branch abc: PR fork gate ERROR failed');
  const incidents = problems(ledger.report.snapshot(nightId));
  expect(incidents).toHaveLength(7);
  for (const [i, fragment] of ['Gemini overloads (detective) (3)', 'detective fallbacks (3)', 'Gemini quota pauses (3)',
    'pre-existing on base: test_844 with seed 999', 'isolate: isolation failed: victim', 'verify repair round 1', 'gate ERROR failed'].entries()) {
    expect(incidents[i]).toContain(fragment);
  }
});

test('late crashes, rejections and Tirion failures displace ordinary incidents while retaining chronological order', () => {
  const { ledger } = open();
  const add = (agent: string, message: string) => ledger.observe({ agent, event: 'note', step: 'verify', data: { message } });
  for (let i = 1; i <= 30; i++) add('verifier', `pre-existing on base: test${i} with seed ${i}`);
  add('nightjar', 'process stopped');
  add('nightjar', 'picked up again from step 5 of 7');
  add('verifier', 'branch: shuffled rejected (8) in 40 ms — shuffled: new failure: bad');
  add('verifier', 'test: rejected: shuffled: new failure: bad');
  add('fixer', 'Tirion branch attempt 1: tirion-failed, exit 1: bad argument');
  const incidents = problems(ledger.report.snapshot(nightId));
  expect(incidents).toHaveLength(26);
  expect(incidents[21]).toContain('test22 with seed 22');
  expect(incidents[22]).toMatch(/process stopped.*0 iterations repeated/);
  expect(incidents[23]).toContain('shuffled: new failure: bad');
  expect(incidents[24]).toContain('bad argument');
  expect(incidents[25]).toBe('and 8 more in run.log');
  for (let i = 1; i <= 28; i++) add('verifier', `diff rejected: unsafe-${i}`);
  const crowded = problems(ledger.report.snapshot(nightId));
  expect(crowded).toHaveLength(26);
  expect(crowded.join('\n').match(/diff rejected:/g)).toHaveLength(28);
  expect(crowded.at(-1)).toBe('and 30 more in run.log');
});

test('refuses model numbers, untrusted formatting and rate-limited replies; always falls back within the cap', async () => {
  const { run, md, root } = open();
  send.mockResolvedValueOnce(reply('A bird. Twelve coffees. Good morning.'))
    .mockResolvedValueOnce(reply('Hello. We fixed 20. <script>secret</script>.'))
    .mockResolvedValueOnce(new Response('private-message', { status: 429 }));
  await run();
  await run();
  expect(send).toHaveBeenCalledTimes(3);
  expect(sleep).toHaveBeenCalledTimes(2);
  expect(md()).toContain('The nightjar is handing over the watch');
  expect(md()).toContain('HTTP 429');
  expect(md()).toContain('attempts exhausted');
  expect(md()).toContain('Tokens: 60');
  expect(md()).not.toMatch(/Twelve|fixed 20|private-message|<script>/);
  expect(JSON.stringify(query(root, 'SELECT * FROM side_effects'))).not.toMatch(/Twelve|fixed 20|private-message|<script>/);
});

test('a silent model hits the thirty-second deadline, retries one grant at a time and falls back', async () => {
  vi.useFakeTimers();
  const { run, md } = open();
  send.mockImplementation(() => new Promise(() => {}));
  const pending = run();
  await vi.advanceTimersByTimeAsync(29_999);
  expect(send).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(60_010);
  await pending;
  expect(send).toHaveBeenCalledTimes(3);
  expect(md()).toContain('Greeting attempt 3 failed: timeout');
  expect(md()).toContain('fallback');
});

test('an empty request pool falls back without dispatch and respects cancellation', async () => {
  const budgets = { ...config.budgets, pools: { ...config.budgets.pools, 'gemini-3.5-flash-lite': 0 } };
  const { run, md, night } = open(workspace({ budgets }));
  await run();
  expect(md()).toContain('budget reached');
  expect(send).not.toHaveBeenCalled();
  await expect(report(night, nightId, AbortSignal.abort())).rejects.toThrow();
});

test('files precede Discord, even with witnesses off; retries only explicit throttling and does not repeat after reopening', async () => {
  vi.useFakeTimers();
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('DISCORD_WEBHOOK_URL', hook);
  const { root, night, run, md, html } = open();
  finding(root, 'private-id @everyone token=sensitive', 'ready-for-human', notes, pr);
  const atPost: string[] = [];
  send.mockImplementationOnce(async () => {
    expect(mirror(root, 'verification-failures.md')).toContain('None recorded.');
    atPost.push(md(), html());
    return new Response(null, { status: 429 });
  }).mockResolvedValueOnce(new Response(null, { status: 204 }));
  const done = run();
  await vi.advanceTimersByTimeAsync(300);
  await done;
  expect(atPost).toHaveLength(2);
  expect(send).toHaveBeenCalledTimes(2);
  const [url, init] = send.mock.calls[0]!;
  expect(String(url)).toBe(`${hook}?wait=true`);
  expect(init).toMatchObject({ method: 'POST', redirect: 'error', signal: expect.any(AbortSignal) });
  const form = init?.body as FormData;
  const body = JSON.parse(String(form.get('payload_json')));
  const attachment = form.get('files[0]') as File;
  expect(attachment.name).toBe('morning-report.md');
  expect(await attachment.text()).toEqual(atPost[0]);
  expect(atPost[0]).toContain('What went wrong');
  expect(atPost[0]).not.toMatch(/sensitive|for-testing-only/);
  expect(body.allowed_mentions).toEqual({ parse: [] });
  expect(body.content).toContain('1 PRs to review');
  expect(body.content).not.toMatch(/private-id|everyone|for-testing-only/);
  expect(md()).toContain('Discord report: delivered');
  expect(html()).toContain('Discord rate limit: retry');
  await night.stop();
  await open(root).run();
  expect(send).toHaveBeenCalledTimes(2);
});

test.each(['pending', 'transport', 'server'])('an ambiguous %s webhook result is not repeated and appears in both files', async mode => {
  const { ledger, run, md, html, root } = open();
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('DISCORD_WEBHOOK_URL', hook);
  if (mode === 'pending') ledger.report.claimDiscord();
  if (mode === 'transport') send.mockRejectedValueOnce(new Error(hook));
  if (mode === 'server') send.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await run();
  await run();
  expect(send).toHaveBeenCalledTimes(mode === 'pending' ? 0 : 1);
  for (const text of [md(), html()]) {
    expect(text).toContain('unconfirmed');
    expect(text).not.toContain('for-testing-only');
  }
  expect(mirror(root, 'run.log')).not.toContain('for-testing-only');
});
