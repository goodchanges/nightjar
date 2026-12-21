import { relative, resolve } from 'node:path';
import sax from 'sax';
import { boundedText } from '../log/redact.ts';
import type { TestResult } from '../state/iterations.ts';

export type Location = { repo: string; cwd: string };
export type Case = Omit<TestResult, 'testId'>;

function topFrame(trace: string, { repo, cwd }: Location): string | undefined {
  // Pytest prints outer frames first. Do not retain source text, messages or addresses.
  let frame: string | undefined;
  for (const raw of trace.split('\n')) {
    const line = raw.trim();
    const file = /^(.+?\.py):\d+(?::|$)/.exec(line)?.[1]
      ?? /^File "([^"]+\.py)", line \d+/.exec(line)?.[1];
    if (!file) continue;
    const path = relative(repo, resolve(cwd, file));
    if (path.startsWith('../') || /(?:^|\/)(?:\.venv[^/]*|site-packages)\//.test(path)) continue;
    const fn = /\bin ([\w.<>]+)$/.exec(line)?.[1];
    const name = path.replace(/0x[\da-f]+/gi, '');
    if (fn || !frame?.startsWith(`${name}::`)) frame = fn ? `${name}::${fn}` : name;
  }
  return frame;
}

// Find the last exception suffix first. Walking back once avoids retrying a long
// dotted name at each word boundary when the suffix is absent.
function namedException(text: string): string | undefined {
  let end = 0;
  for (const suffix of text.matchAll(/(?:Error|Exception|Timeout|Interrupt|Failure|Warning|Exit)\b/g)) {
    end = suffix.index + suffix[0].length;
  }
  if (!end) return;
  let start = end;
  while (start > 0 && /[\w.]/.test(text[start - 1]!)) start--;
  while (text[start] === '.') start++;
  return text.slice(start, end);
}

function exceptionType(text: string): string {
  if (/\b(?:timed out|timeout >)/i.test(text)) return 'TimeoutError';
  const frames = text.matchAll(/\.py:\d+: ([\w.]+)(?::|$)/gm);
  const summary = Array.from(frames).at(-1)?.[1];
  if (summary) return summary;
  const last = namedException(text);
  if (last) return last;
  // The frame scan already handled every .py:<line>: <type> summary.
  const custom = /^E\s+([\w.]+)(?::|$)/m.exec(text)?.[1];
  return custom ?? (/\bassert\b/.test(text) ? 'AssertionError' : 'UnknownException');
}

export function signature(text: string, location: Location): string {
  const frame = topFrame(text, location);
  return [exceptionType(text), frame].filter(Boolean).join(' @ ');
}

export function parseJUnit(xml: string, location: Location): Case[] {
  const options = { xmlns: false, strictEntities: true };
  const parser = sax.parser(true, options);
  const cases: Case[] = [];
  let current: Case | undefined;
  let trace: string | undefined;
  let counts: Record<string, string> | undefined;
  parser.onerror = () => { throw new Error('Invalid XML'); };
  parser.ondoctype = () => { throw new Error('Unexpected DTD'); };
  parser.onopentag = ({ name, attributes }) => {
    if (name === 'testsuite') {
      if (counts) throw new Error('Expected one pytest suite');
      counts = attributes as Record<string, string>; // xmlns is off; attributes are plain strings.
    } else if (name === 'testcase') {
      const durationMs = Number(attributes.time ?? '0') * 1000;
      if (current || !Number.isFinite(durationMs) || durationMs < 0) throw new Error('Invalid testcase');
      current = { durationMs, outcome: 'passed' };
    } else if (current && ['failure', 'error', 'skipped'].includes(name)) {
      if (current.outcome !== 'passed') throw new Error('Ambiguous testcase');
      current.outcome = name === 'failure' ? 'failed' : name === 'error' ? 'error' : 'skipped';
      if (name !== 'skipped') trace = `${attributes.type ?? ''}\n${attributes.message ?? ''}\n`;
    }
  };
  const append = (text: string) => { if (trace !== undefined) trace += text; };
  parser.ontext = append;
  parser.oncdata = append;
  parser.onclosetag = name => {
    if (!current) return;
    if (trace !== undefined && (name === 'failure' || name === 'error')) {
      current.errorSignature = signature(trace, location);
      current.traceback = boundedText(trace.trim());
      trace = undefined;
    }
    if (name === 'testcase') {
      cases.push(current);
      current = undefined;
    }
  };
  parser.write(xml).close();
  validateCounts(counts, cases);
  return cases;
}

function validateCounts(counts: Record<string, string> | undefined, cases: Case[]) {
  const totals = { tests: cases.length, errors: 0, failures: 0, skipped: 0 };
  for (const row of cases) {
    if (row.outcome === 'failed') totals.failures++;
    if (row.outcome === 'error') totals.errors++;
    if (row.outcome === 'skipped') totals.skipped++;
  }
  for (const [field, value] of Object.entries(totals)) {
    if (!cases.length || String(value) !== counts?.[field]) throw new Error('Incomplete JUnit report');
  }
}
