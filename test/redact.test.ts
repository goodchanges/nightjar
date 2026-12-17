import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, test, vi } from 'vitest';
import { boundedText, outputLimit, redact } from '../src/log/redact.ts';
import { Night } from '../src/night.ts';
import { key, mirror, nightId, query, workspace, writer } from './helpers.ts';

afterEach(() => vi.unstubAllEnvs());

const fake = {
  GEMINI_API_KEY: 'plant-1$&[abc]', GITHUB_TOKEN: 'plant-2-longer', GH_TOKEN: 'plant-2',
  SONAR_TOKEN: 'plant-3', DISCORD_WEBHOOK_URL: 'invalid-hook-4', OTHER_SECRET: 'plant-5',
  DB_PASSWORD: 'plant-6', privateKey: 'plant-7', mixedWebhook: 'plant-8',
};
const patterns = [
  ['Authorization: Bearer bearer-value', 'bearer-value'],
  ['Authorization: Basic YmFzaWM=', 'YmFzaWM='],
  ['ghp_mockGitHub123', 'mockGitHub123'], ['github_pat_unit_123', 'unit_123'],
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
  expect(text.length).toBe(outputLimit);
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
  const { id } = ledger.beginIteration({ ...key, testSelector: fake.DB_PASSWORD })!;
  ledger.completeIteration(id, [{
    testId: fake.OTHER_SECRET, outcome: 'error', durationMs: 0, errorSignature: dangerous,
  }], { junitPath: fake.GH_TOKEN });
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

test('invalid event data fails closed without an event or mirror update', () => {
  const root = workspace();
  const ledger = writer(root);
  const input = { agent: 'scout', step: 'test', event: 'note' as const, data: { message: 123 } };
  // @ts-expect-error External data can violate the static contract.
  expect(() => ledger.observe(input)).toThrow();
  expect(mirror(root, 'run.jsonl')).toBe('');
  expect(query(root, 'SELECT * FROM events')).toEqual([]);
});
