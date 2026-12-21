import { z } from 'zod';
import { canonicalJson, sha256 } from './hash.ts';
import { boundedText } from './redact.ts';

const text = z.string().transform(boundedText);
const count = z.int().nonnegative();
const iteration = z.object({ id: z.int().positive(), iteration: count, seed: count, label: text.exactOptional() });
const modelWork = z.object({ workKey: text, model: text, attempt: z.int().positive() });
const fields = {
  note: z.object({ message: text }),
  subprocess: z.object({
    tool: z.enum(['pytest', 'git', 'gh', 'tirion']),
    exitCode: z.int().nullable(), stdout: text, stderr: text,
  }),
  'iteration.started': iteration,
  'iteration.retried': iteration,
  'iteration.infra': iteration.extend({ reason: text, attempt: z.int().positive().exactOptional() }),
  'shift.started': z.object({}),
  'shift.ended': z.object({}),
  'shift.shutdown': z.object({}),
  'iteration.done': iteration.extend({ tests: count, passed: count, failed: count, error: count, skipped: count }),
  'budget.reserved': modelWork.extend({ requests: count }),
  'budget.interrupted': modelWork,
  'budget.done': modelWork,
  'budget.failed': modelWork,
  'budget.reused': modelWork,
  'budget.stale': modelWork.omit({ model: true }),
  'budget.reached': modelWork,
  'budget.attempts-exhausted': modelWork,
  'redaction.ignored': z.object({ name: text }),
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

const timestamp = z.iso.datetime({ offset: true, precision: 3 }).refine(value => !value.endsWith('Z'));

/** Resolve the offset for each instant (including DST); never consult the verifier's timezone. */
export function eventClock(timeZone: string): () => string {
  const clock = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hourCycle: 'h23', hour: '2-digit',
    minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3, timeZoneName: 'longOffset',
  });
  return () => {
    const parts = Object.fromEntries(clock.formatToParts(new Date()).map(({ type, value }) => [type, value]));
    const { year, month, day, hour, minute, second, fractionalSecond, timeZoneName } = parts;
    const offset = timeZoneName?.slice(3) || '+00:00'; // GMT or GMT±HH:MM
    return timestamp.parse(`${year}-${month}-${day}T${hour}:${minute}:${second}.${fractionalSecond}${offset}`);
  };
}

// Verification must use the original bytes' values, not re-apply today's environment filters.
const envelope = z.strictObject({
  seq: z.int().positive(), ts: timestamp, agent: z.string(), step: z.string(),
  event: z.enum(Object.keys(fields)), data: z.record(z.string(), z.json()),
  prev_hash: digest, hash: digest,
});
export type LogEvent = z.infer<typeof envelope>;

export function makeEvent(previous: Head, input: EventInput, ts: string): LogEvent {
  const body = {
    seq: previous.lastSeq + 1,
    ts,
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

function iterationDone(name: string, data: LogEvent['data']): string {
  if (data.label && data.tests === 1) {
    const outcome = ['passed', 'failed', 'error', 'skipped'].find(name => data[name] === 1);
    return `${data.label}: ${outcome}`;
  }
  return `${name} done, ${data.tests} tests (${data.passed} passed, ${data.failed} failed, `
    + `${data.error} error, ${data.skipped} skipped), seed ${data.seed}`;
}

function message({ event, data }: LogEvent): string {
  const name = typeof data.label === 'string' ? data.label : `iteration ${data.iteration}`;
  switch (event) {
    case 'note': return String(data.message);
    case 'subprocess': return `${data.tool} exited ${data.exitCode}`;
    case 'iteration.started': return `${name} started, seed ${data.seed}`;
    case 'iteration.retried': return `${name} restarted after an interruption, same seed ${data.seed}`;
    case 'shift.started': return 'shift started';
    case 'shift.ended': return 'shift ended';
    case 'shift.shutdown': return 'clean shutdown';
    case 'iteration.infra': return `${name} infra, seed ${data.seed}: ${data.reason}`
      + (data.attempt ? ` (attempt ${data.attempt}/3)` : '');
    case 'iteration.done': return iterationDone(name, data);
    case 'budget.reserved': return `reserved ${data.requests} ${data.model} requests for ${data.workKey}, attempt ${data.attempt}`;
    case 'budget.interrupted': return `interrupted ${data.workKey}, attempt ${data.attempt} remains charged`;
    case 'budget.done': return `completed ${data.workKey}, attempt ${data.attempt}`;
    case 'budget.failed': return `failed ${data.workKey}, attempt ${data.attempt}`;
    case 'budget.reused': return `reused ${data.workKey}, attempt ${data.attempt}`;
    case 'budget.stale': return `ignored stale settlement for ${data.workKey}, attempt ${data.attempt}`;
    case 'budget.reached': return `budget reached for ${data.model}, ${data.workKey}`;
    case 'budget.attempts-exhausted': return `attempts exhausted for ${data.workKey} after ${data.attempt}`;
    case 'redaction.ignored': return `ignored ${data.name} for redaction (shorter than 8 characters)`;
    case 'discord.failed': return `Discord witness failed (${data.slot})`;
    case 'mirror.recovered': return `mirror recovered: ${data.reExported} events re-exported`;
    default: throw new Error('Unknown event type');
  }
}

export function readable(event: LogEvent): string {
  const line = `${event.ts.slice(11, 19)} ${event.agent}: ${message(event)}`;
  return line.replace(/[\r\n\u2028\u2029]/g, ' ') + '\n';
}
