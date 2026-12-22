import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, test, vi } from 'vitest';
import { boundedText, outputLimit, redact } from '../src/log/redact.ts';
import { Night } from '../src/night.ts';
import { config, key, mirror, nightId, query, workspace, writer } from './helpers.ts';

afterEach(() => vi.unstubAllEnvs());

const fake = {
  GEMINI_API_KEY: 'plant-1$&[abc]', GITHUB_TOKEN: 'plant-02-longer', GH_TOKEN: 'plant-02',
  SONAR_TOKEN: 'plant-03', DISCORD_WEBHOOK_URL: 'invalid-hook-4', OTHER_SECRET: 'plant-05',
  DB_PASSWORD: 'plant-06', privateKey: 'plant-07', mixedWebhook: 'plant-08',
};
const patterns = [
  ['Authorization: Bearer bearer-value', 'bearer-value'],
  ['Authorization: Basic YmFzaWM=', 'YmFzaWM='],
  ['ghp_mockGitHub123', 'mockGitHub123'], ['github_pat_unit_123', 'unit_123'],
  ['gho_oauth123', 'oauth123'], ['ghu_user123', 'user123'], ['ghs_server123', 'server123'],
  ['ghr_refresh123', 'refresh123'], ['squ_user456', 'user456'], ['sqp_project456', 'project456'],
  ['sqa_analysis456', 'analysis456'],
  ['AIzaSynthetic-Key_08', 'Synthetic-Key_08'],
  ['https://discord.com/api/webhooks/123/abcXYZ', 'abcXYZ'],
  ['?token=query-value&ok=yes', 'query-value'], ['password="quoted value"', 'quoted value'],
  ['TOKEN=kv-secret', 'kv-secret'], ['password=pair-value', 'pair-value'],
] as const;

test.each(patterns)('redacts credential pattern %s without an environment match', (input, secret) => {
  const result = redact(input);
  expect(result).toContain('[REDACTED]');
  expect(result).not.toContain(secret);
});

test('matches longer secrets literally and redacts before cutting a stream', () => {
  for (const [name, value] of Object.entries(fake)) vi.stubEnv(name, value);
  expect(redact(Object.values(fake).join(' '))).toBe(Object.values(fake).map(() => '[REDACTED]').join(' '));
  const text = boundedText('a'.repeat(outputLimit - 5) + fake.GEMINI_API_KEY + 'tail');
  expect(text).toHaveLength(outputLimit);
  expect(text).not.toContain('plant');
});

test('subprocess streams, fields, identifiers and reports cannot carry credentials or extra keys', () => {
  for (const [name, value] of Object.entries(fake)) vi.stubEnv(name, value);
  const root = workspace();
  const night = new Night(root, nightId);
  const ledger = night.ledger;
  const script = fileURLToPath(new URL('./fixtures/streams.ts', import.meta.url));
  const child = spawnSync(process.execPath, [script], { cwd: root, env: fake, encoding: 'utf8', timeout: 5000 });
  expect(child.status).toBe(0);
  expect(child.stdout).toContain(fake.GEMINI_API_KEY);
  expect(child.stderr).toContain(fake.SONAR_TOKEN);
  const dangerous = patterns.map(([input]) => input).join('\n');
  const data = {
    tool: 'pytest' as const, exitCode: child.status, stdout: child.stdout + 'x'.repeat(8000),
    stderr: `${child.stderr}\n${dangerous}`, unrelated: 'drop-me',
  };
  ledger.observe({ agent: 'scout', step: 'survey', event: 'subprocess', data });
  const note = { message: `${fake.GITHUB_TOKEN}\r\n${dangerous}`, extra: 'drop-me' };
  ledger.observe({ agent: fake.privateKey, step: fake.mixedWebhook, event: 'note', data: note });
  const { id } = ledger.beginIteration({ ...key, testSelector: fake.DB_PASSWORD }, 'scout')!;
  ledger.completeIteration(id, [{
    testId: fake.OTHER_SECRET, outcome: 'error', durationMs: 0, errorSignature: dangerous,
  }], { agent: 'scout', junitPath: fake.GH_TOKEN });
  const head = ledger.head;
  let report = '';
  night.finish(text => { report += text; });
  expect(report).toContain(`Final event count: ${head.count}`);
  expect(report).toContain(head.lastHash);
  expect(mirror(root, 'run.log').trim().split('\n')).toHaveLength(head.count);
  const jsonl = mirror(root, 'run.jsonl');
  expect(JSON.parse(jsonl.split('\n')[0]!).data.stdout).toHaveLength(outputLimit);
  expect(jsonl).toContain('[REDACTED]');
  const sinks = [jsonl, mirror(root, 'run.log'), mirror(root, 'HEAD.json'), report,
    ...['events', 'iterations', 'test_results'].map(table => JSON.stringify(query(root, `SELECT * FROM ${table}`)))];
  for (const sink of sinks) {
    for (const value of [...Object.values(fake), ...patterns.map(([, secret]) => secret), 'drop-me']) {
      expect(sink).not.toContain(value);
    }
  }
});

test('keeps rerun identities exact locally but redacts them at the event boundary', () => {
  const root = workspace();
  const ledger = writer(root);
  const id = 'tests/x.py::test_a[token=abc]';
  const longId = `tests/x.py::test_a[${'x'.repeat(outputLimit + 10)}]`;
  const commitSha = 'decafbad'.repeat(5);
  const input = { ...key, commitSha, testSelector: id };
  const current = ledger.beginIteration(input, 'verifier')!;
  ledger.completeIteration(current.id, [id, longId].map(testId => ({
    testId, outcome: 'passed', durationMs: 0,
  })), { agent: 'verifier' });
  ledger.observe({ agent: 'verifier', step: 'replay', event: 'note', data: { message: id } });
  ledger.reserveModel('detective', id, config.budgets);
  ledger.close();
  const resumed = writer(root);
  expect(resumed.beginIteration(input, 'verifier')).toBeUndefined();
  expect(query(root, 'SELECT commit_sha, test_selector FROM iterations')).toEqual([
    { commit_sha: commitSha, test_selector: id },
  ]);
  expect(query(root, 'SELECT test_id FROM test_results ORDER BY rowid')).toEqual([{ test_id: id }, { test_id: longId }]);
  expect(query(root, "SELECT json_extract(result_json, '$.workKey') AS work FROM side_effects")).toEqual([{ work: id }]);
  for (const file of ['run.jsonl', 'run.log']) {
    expect(mirror(root, file)).toContain('[REDACTED]');
    expect(mirror(root, file)).not.toContain('token=abc');
  }
});

test('an actual environment secret inside an identity or model result is never stored', () => {
  vi.stubEnv('UNIT_TEST_SECRET', fake.GEMINI_API_KEY);
  const root = workspace();
  const ledger = writer(root);
  const id = `tests/x.py::test_a[${fake.GEMINI_API_KEY}]`;
  const input = { ...key, testSelector: id, commitSha: `prefix${fake.GEMINI_API_KEY}` };
  const current = ledger.beginIteration(input, 'scout')!;
  ledger.completeIteration(current.id, [id, `${id}:another`].map(testId => ({
    testId, outcome: 'passed', durationMs: 0,
  })), { agent: 'scout' });
  expect(ledger.beginIteration(input, 'scout')).toBeUndefined();
  ledger.reserveModel('reporter', id, config.budgets);
  ledger.settleModel('reporter', id, 1, { status: 'done', result: { [id]: [id, 'sqa_analysis456'] } });
  const stored = ['iterations', 'test_results', 'side_effects', 'events'].map(table => query(root, `SELECT * FROM ${table}`));
  const sinks = JSON.stringify([stored, mirror(root, 'run.jsonl'), mirror(root, 'run.log')]);
  expect(sinks).not.toContain(fake.GEMINI_API_KEY);
  expect(sinks).not.toContain('analysis456');
  expect(stored[1]).toHaveLength(2);
});

test('short values are not literal filters and only their names are warned about once across restart', () => {
  vi.stubEnv('SOME_KEY', '1');
  vi.stubEnv('TINY_PASSWORD', 'short77');
  vi.stubEnv('LONG_TOKEN', 'eight888');
  const root = workspace();
  const ledger = writer(root);
  ledger.observe({ agent: 'scout', step: 'survey', event: 'note', data: { message: 'iteration 11: eight888' } });
  ledger.close();
  writer(root);
  expect(redact('11 short77 eight888')).toBe('11 short77 [REDACTED]');
  const log = mirror(root, 'run.log');
  expect(log).toContain('iteration 11: [REDACTED]');
  expect(log.match(/SOME_KEY/g)).toHaveLength(1);
  expect(log.match(/TINY_PASSWORD/g)).toHaveLength(1);
  expect(mirror(root, 'run.jsonl')).not.toMatch(/short77|eight888|LONG_TOKEN/);
  expect(query(root, "SELECT data_json FROM events WHERE event = 'redaction.ignored' ORDER BY data_json"))
    .toEqual([{ data_json: '{"name":"SOME_KEY"}' }, { data_json: '{"name":"TINY_PASSWORD"}' }]);
});

test('invalid event data fails closed without an event or mirror update', () => {
  const root = workspace();
  const ledger = writer(root);
  const input = { agent: 'scout', step: 'test', event: 'note' as const, data: { message: 123 } };
  // @ts-expect-error External data can violate the static contract.
  expect(() => ledger.observe(input)).toThrow();
  expect(mirror(root, 'run.jsonl')).toBe('');
  expect(query(root, 'SELECT * FROM events')).toEqual([]);
});
