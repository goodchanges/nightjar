import { z } from 'zod';
import { canonicalJson, sha256 } from './hash.ts';
import { boundedText } from './redact.ts';

const text = z.string().transform(boundedText);
const count = z.int().nonnegative();
const iteration = z.object({ id: z.int().positive(), iteration: count, seed: count });
const fields = {
  note: z.object({ message: text }),
  subprocess: z.object({
    tool: z.enum(['pytest', 'git', 'gh', 'tirion']),
    exitCode: z.int().nullable(), stdout: text, stderr: text,
  }),
  'iteration.started': iteration,
  'iteration.done': iteration.extend({ tests: count }),
  'budget.reserved': z.object({ stepIndex: count, requests: count }),
  'budget.reached': z.object({ stepIndex: count }),
  'discord.failed': z.object({ slot: text }),
  'mirror.recovered': z.object({
    reExported: count, byteOffset: count, bytesCutOff: count, partialBytes: count,
    jsonlChanged: z.boolean(), logChanged: z.boolean(), headChanged: z.boolean(),
  }),
};

export type EventInput = {
  [K in keyof typeof fields]: {
    agent: string; step: string; event: K; data: z.input<(typeof fields)[K]>;
  }
}[keyof typeof fields];
export type Observation = Extract<EventInput, { event: 'note' | 'subprocess' }>;

const digest = z.string().regex(/^[0-9a-f]{64}$/);
export const headSchema = z.strictObject({ count, lastSeq: count, lastHash: digest });
export type Head = z.infer<typeof headSchema>;
export const emptyHead: Head = { count: 0, lastSeq: 0, lastHash: '0'.repeat(64) };

// Verification must use the original bytes' values, not re-apply today's environment filters.
const envelope = z.strictObject({
  seq: z.int().positive(), ts: z.iso.datetime(), agent: z.string(), step: z.string(),
  event: z.enum(Object.keys(fields)), data: z.record(z.string(), z.json()),
  prev_hash: digest, hash: digest,
});
export type LogEvent = z.infer<typeof envelope>;

export function makeEvent(previous: Head, input: EventInput): LogEvent {
  const body = {
    seq: previous.lastSeq + 1,
    ts: new Date().toISOString(),
    agent: text.parse(input.agent),
    step: text.parse(input.step),
    event: input.event,
    data: fields[input.event].parse(input.data),
    prev_hash: previous.lastHash,
  };
  return { ...body, hash: sha256(body.prev_hash + canonicalJson(body)) };
}

export function verifyEvent(previous: Head, input: unknown): LogEvent {
  const parsed = envelope.safeParse(input);
  if (parsed.success) {
    const { hash, ...body } = parsed.data;
    if (body.seq === previous.lastSeq + 1 && body.prev_hash === previous.lastHash
      && hash === sha256(body.prev_hash + canonicalJson(body))) return parsed.data;
  }
  throw new Error(`Bad event at seq ${previous.lastSeq + 1}`);
}

export function headAfter(event: LogEvent): Head {
  return { count: event.seq, lastSeq: event.seq, lastHash: event.hash };
}

function message({ event, data }: LogEvent): string {
  switch (event) {
    case 'note': return String(data.message);
    case 'subprocess': return `${data.tool} exited ${data.exitCode}`;
    case 'iteration.started': return `iteration ${data.iteration} started, seed ${data.seed}`;
    case 'iteration.done': return `iteration ${data.iteration} done, ${data.tests} tests, seed ${data.seed}`;
    case 'budget.reserved': return `reserved ${data.requests} model requests`;
    case 'budget.reached': return 'budget reached';
    case 'discord.failed': return `Discord witness failed (${data.slot})`;
    case 'mirror.recovered': return `mirror recovered: ${data.reExported} events re-exported`;
    default: throw new Error('Unknown event type');
  }
}

export function readable(event: LogEvent): string {
  const line = `${event.ts.slice(11, 19)} ${event.agent}: ${message(event)}`;
  return line.replace(/[\r\n\u2028\u2029]/g, ' ') + '\n';
}
