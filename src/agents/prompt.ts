import { redact } from '../log/redact.ts';
import { excerpt, type DetectiveInput } from '../tools/evidence.ts';

const limit = 40_000;
const size = (part: unknown) => JSON.stringify(part).length;

/** Reduce a section only when necessary, accounting for JSON escapes, not just source length. */
function fit<T>(value: T, available: number, shorten: (n: number) => T, length: number) {
  if (size(value) <= available) return value;
  let low = 0;
  let high = length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (size(shorten(mid)) <= available) low = mid;
    else high = mid - 1;
  }
  return shorten(low);
}

function trimSource(source: string, id: string, available: number) {
  return fit(source, available, n => excerpt(source, id, n), source.length);
}

function trimList(items: string[], available: number) {
  const longest = Math.max(0, ...items.map(item => item.length));
  return fit(items, available, n => items.map(item => item.length <= n ? item : `${item.slice(0, n).toWellFormed()}…`), longest);
}

function compact(input: DetectiveInput, available: number) {
  // Keep the test intact when possible. Prioritize the test and polluter over verbose history,
  // issue lists, search transcripts and tracebacks. Never truncate the serialized JSON itself.
  const { finding, test, polluter, fixtures } = input;
  const room = (part: unknown, floor: number) => Math.max(floor, available - size(input) + size(part));
  input.gitLog = fit(input.gitLog, room(input.gitLog, 600), n => input.gitLog.slice(0, n), input.gitLog.length);
  for (const row of input.group ?? []) {
    if (row.source) row.source = trimSource(row.source, row.testId, room(row.source, 0));
  }
  for (const row of input.sonar) {
    if (!row.issues.ok) continue;
    const issues = row.issues.value;
    const keep = fit(issues, room(issues, 1200), n => issues.slice(0, n), issues.length);
    if (keep.length < issues.length) Object.assign(row, { omitted: issues.length - keep.length });
    row.issues.value = keep;
  }
  if (finding.evidence) finding.evidence = trimList(finding.evidence, room(finding.evidence, 1000));
  finding.signatures = trimList(finding.signatures, room(finding.signatures, 1000));
  input.tracebacks = trimList(input.tracebacks, room(input.tracebacks, 2400));
  for (const fixture of fixtures) {
    const budget = room(fixture.source, 5000 / fixtures.length);
    fixture.source = fit(fixture.source, budget, n => `${fixture.source.slice(0, n).toWellFormed()}\n…`, fixture.source.length);
  }
  if (polluter) polluter.source = trimSource(polluter.source, finding.polluter ?? '', room(polluter.source, 4000));
  test.source = trimSource(test.source, finding.testId, room(test.source, 0));
}

export function buildPrompt(evidence: DetectiveInput, instructions: string, correction?: string) {
  // Clone while redacting, before any truncation that might split a credential. Repairs reuse the original input.
  const input: DetectiveInput = JSON.parse(JSON.stringify(evidence, (_, value) => typeof value === 'string' ? redact(value) : value));
  if (correction) Object.assign(input, { correction });
  const available = limit - instructions.length;
  if (size(input) > available) compact(input, available);
  const prompt = JSON.stringify(input);
  if (prompt.length > available) return; // Never split an identifier, send malformed JSON or reserve a wasted turn.
  const fields = ['finding', 'test', 'group', 'selfPollution', 'unrepeatable', 'polluter', 'fixtures', 'tracebacks', 'gitLog', 'sonar'] as const;
  const parts = fields.map(name => `${name}=${input[name] === undefined ? 0 : size(input[name])}`);
  if (correction) parts.push(`correction=${size(correction)}`);
  const perFixture = input.fixtures.map(({ source }, i) => `fixture${i + 1}=${size(source)}`);
  const sizes = [`instructions=${instructions.length}`, ...parts, ...perFixture, `total=${instructions.length + prompt.length}`];
  return { prompt, sizes: `prompt chars: ${sizes.join(' ')}` };
}
