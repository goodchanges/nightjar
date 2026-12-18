import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Night } from '../src/night.ts';
import { startWitness } from '../src/report/discord.ts';
import { mirror, nightId, query, workspace, writer } from './helpers.ts';

const hour = 3_600_000;
const webhook = 'https://discord.com/api/webhooks/123/unit-test-only';
const send = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  vi.stubEnv('DISCORD_WEBHOOK_URL', webhook);
  vi.stubGlobal('fetch', send);
  send.mockReset().mockImplementation(async () => new Response(null, { status: 204 }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test('disabled or unconfigured means no posts, even at shift end', async () => {
  const root = workspace();
  const ledger = writer(root);
  const disabled = startWitness(ledger, false);
  vi.stubEnv('DISCORD_WEBHOOK_URL', '');
  const missing = startWitness(ledger, true);
  await vi.advanceTimersByTimeAsync(hour);
  expect(disabled()).toBeUndefined();
  expect(missing()).toBeUndefined();
  expect(send).not.toHaveBeenCalled();
  expect(query(root, 'SELECT * FROM side_effects')).toHaveLength(0);
});

test('an interrupted shift does not send or consume the final witness', async () => {
  const root = workspace({ discordWitness: true });
  const night = new Night(root, nightId);
  night.stop();
  await vi.advanceTimersByTimeAsync(hour);
  expect(send).not.toHaveBeenCalled();
  expect(query(root, 'SELECT * FROM side_effects')).toHaveLength(0);
  writer(root);
});

test('posts only the head hourly and at end; repeated slots never resend', async () => {
  const root = workspace();
  const ledger = writer(root);
  const finish = startWitness(ledger, true);
  ledger.observe({ event: 'note', agent: 'scout', step: 'survey', data: { message: 'private note' } });
  const hourly = ledger.head;
  await vi.advanceTimersByTimeAsync(hour - 1);
  expect(send).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(send).toHaveBeenCalledOnce();
  ledger.observe({ event: 'note', agent: 'scout', step: 'patrol', data: { message: 'other' } });
  await finish();
  await vi.advanceTimersByTimeAsync(hour);
  expect(send).toHaveBeenCalledTimes(2);
  for (const [index, head] of [hourly, ledger.head].entries()) {
    const [url, init] = send.mock.calls[index]!;
    expect(String(url)).toBe(`${webhook}?wait=true`);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error', signal: expect.any(AbortSignal) });
    expect(JSON.parse(String(init?.body))).toEqual({ content: JSON.stringify(head) });
  }
  expect(query(root, 'SELECT kind, status, result_json FROM side_effects ORDER BY created_at')).toEqual(
    [hourly, ledger.head].map(head => ({ kind: 'discord', status: 'done', result_json: JSON.stringify(head) })),
  );
  ledger.close();
  const resumed = writer(root);
  expect(startWitness(resumed, true)()).toBeUndefined();
  expect(send).toHaveBeenCalledTimes(2);
});

test('the run continues on a pending webhook, and a late failure is logged without the URL', async () => {
  const root = workspace({ discordWitness: true });
  const night = new Night(root, nightId);
  const deferred = Promise.withResolvers<Response>();
  send.mockReturnValueOnce(deferred.promise);
  const print = vi.fn();
  night.finish(print);
  expect(print).toHaveBeenCalledOnce();
  expect(query(root, 'SELECT status FROM side_effects')).toEqual([{ status: 'pending' }]);
  deferred.reject(new Error(webhook));
  await vi.advanceTimersByTimeAsync(0);
  expect(query(root, 'SELECT status FROM side_effects')).toEqual([{ status: 'failed' }]);
  expect(mirror(root, 'run.log')).toContain('Discord witness failed (end)');
  expect(mirror(root, 'run.jsonl')).not.toContain('unit-test-only');
  const head = JSON.parse(mirror(root, 'HEAD.json'));
  expect(print).toHaveBeenLastCalledWith(expect.stringContaining(head.lastHash));
  expect(print).toHaveBeenLastCalledWith(expect.stringContaining('Final event count: 1'));
  expect(print).toHaveBeenLastCalledWith(expect.stringContaining('not proof'));
});

test('the end witness includes model interruption and a late result cannot change it while posting', async () => {
  const root = workspace({ discordWitness: true });
  const night = new Night(root, nightId);
  const work = Promise.withResolvers<string>();
  const post = Promise.withResolvers<Response>();
  send.mockReturnValueOnce(post.promise);
  const result = night.runStep('summary', 'reporter', () => work.promise);
  const print = vi.fn();
  night.finish(print);
  const head = night.ledger.head;
  expect(head.count).toBe(2);
  expect(JSON.parse(String(send.mock.calls[0]![1]?.body))).toEqual({ content: JSON.stringify(head) });
  work.resolve('too late');
  await expect(result).resolves.toEqual({ status: 'interrupted' });
  post.resolve(new Response(null, { status: 204 }));
  await vi.advanceTimersByTimeAsync(0);
  expect(print).toHaveBeenCalledOnce();
  expect(print).toHaveBeenCalledWith(expect.stringContaining(head.lastHash));
  expect(JSON.parse(mirror(root, 'HEAD.json'))).toEqual(head);
});

test('a stalled hourly request cannot hold up the final snapshot or change it later', async () => {
  const root = workspace();
  const ledger = writer(root);
  const stalled = Promise.withResolvers<Response>();
  send.mockReturnValueOnce(stalled.promise);
  const finish = startWitness(ledger, true);
  await vi.advanceTimersByTimeAsync(hour);
  await finish();
  expect(send.mock.calls[0]![1]?.signal?.aborted).toBe(true);
  const head = ledger.head;
  expect(head.count).toBe(1);
  expect(JSON.parse(String(send.mock.calls[1]![1]?.body))).toEqual({ content: JSON.stringify(head) });
  stalled.resolve(new Response(null, { status: 204 }));
  await vi.advanceTimersByTimeAsync(0);
  expect(ledger.head).toEqual(head);
  expect(query(root, 'SELECT status FROM side_effects ORDER BY idempotency_key'))
    .toEqual([{ status: 'failed' }, { status: 'done' }]);
});

test('rejects an invalid endpoint without sending any data', async () => {
  const root = workspace();
  const ledger = writer(root);
  vi.stubEnv('DISCORD_WEBHOOK_URL', 'http://discord.com/api/webhooks/123/unit-test-only');
  await startWitness(ledger, true)();
  expect(send).not.toHaveBeenCalled();
  expect(query(root, 'SELECT status FROM side_effects')).toEqual([{ status: 'failed' }]);
});

test('bounds HTTP retries and isolates a failed hourly post from the final one', async () => {
  const root = workspace();
  const ledger = writer(root);
  send.mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const finish = startWitness(ledger, true);
  await vi.advanceTimersByTimeAsync(hour + 249);
  expect(send).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(500);
  expect(send).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(send).toHaveBeenCalledTimes(3);
  expect(mirror(root, 'run.log')).toContain('Discord witness failed');
  await finish();
  expect(query(root, 'SELECT status FROM side_effects ORDER BY created_at')).toEqual([
    { status: 'failed' }, { status: 'done' },
  ]);
});
