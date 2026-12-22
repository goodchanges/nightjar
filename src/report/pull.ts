import { basename } from 'node:path';
import type { FixBrief } from '../agents/detective.ts';
import { redact } from '../log/redact.ts';
import type { Finding } from '../state/scout.ts';
import type { Evidence } from '../state/verification.ts';
import { failureBlock } from './failures.ts';
import { freshCheck } from './summary.ts';
import { oddsExplanation, shortOdds, survival } from './survival.ts';

function plain(value: string) {
  return redact(value).replaceAll(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ');
}

// Use a longer Markdown code fence than any embedded run, not a JSON escape.
function inline(value: string) {
  const text = plain(value).replaceAll('|', '\\|');
  let fence = '`';
  for (const run of text.matchAll(/`+/g)) if (run[0].length >= fence.length) fence = run[0] + '`';
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

export function hypothesis(value: string) {
  // Allow inline code in the diagnosis, never model-supplied links, headings or HTML.
  return plain(value).split(/(`[^`]+`)/g).map((part, i) => i % 2 ? inline(part.slice(1, -1))
    : part.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      .replaceAll(/[\\`*_[\]~!|]/g, '\\$&')).join('');
}

export function pullTitle(members: Finding[], brief: FixBrief) {
  const files = new Set(members.map(row => basename(row.testId.split('::', 1)[0]!)));
  const names = plain([...files].join(', '));
  const file = names.length > 160 ? names.slice(0, 159).toWellFormed() + '…' : names;
  const noun = members.length === 1 ? 'test' : 'tests';
  return `Nightjar: fix ${members.length} flaky ${noun} in ${file} (${brief.rootCause})`;
}

const omitted = '\n\n_Additional evidence omitted for size. See the night ledger for the complete results._';
function boundedBody(lines: string[]) {
  const body = redact(lines.join('\n'));
  if (body.length < 60_000) return body;
  return body.slice(0, body.lastIndexOf('\n', 59_999 - omitted.length)) + omitted;
}

type History = { baseline: string[]; failures: string[] };

export function pullBody(members: Finding[], brief: FixBrief, proof: Evidence, gate = 'pending', history?: History) {
  const baseline = [...new Set([...proof.baseline, ...(history?.baseline ?? [])])];
  const comparisons = proof.comparisons.filter(row => row.decision !== 'pre-existing');
  let example = '';
  const rows = members.map(({ testId, runs, failures, failingSeeds, lower95 }, i) => {
    const result = proof.counts[i]!;
    const n = result.passes + result.failures;
    if (!example && n) example = `Example: ${survival(lower95, n)}`;
    return `| ${inline(testId)} | ${failures}/${runs} | ${result.failures}/${n} | ${shortOdds(lower95, n)} | ${failingSeeds.join(', ')} |`;
  });
  const pairs = members.flatMap(({ testId, polluter }) => polluter ? [`- ${inline(polluter)} → ${inline(testId)}`] : []);
  const stages = proof.stages.map(({ name, passed, runs, seeds }) => {
    const detail = seeds.length ? `; seeds: ${seeds.join(', ')}` : '';
    return `- ${name}: ${passed ? 'passed' : 'rejected'} (${runs}${detail})`;
  });
  return boundedBody([
    '## Nightjar verification', '', `Commit: ${inline(proof.sha ?? 'not committed')}`,
    `Tirion session: ${inline(proof.session ?? 'unknown')}`, `SonarQube PR gate: ${inline(gate)}`,
    '', `Detective hypothesis (${brief.rootCause}): ${hypothesis(brief.hypothesis)}`, '',
    '### Stages', ...stages, ...(proof.reason ? [`- Rejected: ${inline(proof.reason)}`] : []),
    ...proof.counts.flatMap(({ testId, freshInstead }) => freshInstead === undefined ? [] : [`- ${inline(testId)}: ${freshCheck(freshInstead)}`]), '',
    '| Test | Failures before | Failures after | Survival odds | Original failing seeds |',
    '|---|---:|---:|---:|---|', ...rows, '',
    oddsExplanation, example,
    ...(pairs.length ? ['', '### Direct replay pairs', ...pairs] : []),
    ...(comparisons.length ? ['', '### Failure attribution',
      ...comparisons.map(({ testId, decision, seed }) => `- ${inline(testId)}: ${decision} with seed ${seed}`)] : []),
    '', '### Other failures observed on the base (not caused by this patch)',
    ...baseline.map(id => `- ${inline(id)}`), ...(baseline.length ? [] : ['None.']),
    '', '### Verification failures (including earlier attempts)', '',
    ...(history?.failures.length ? history.failures.flatMap(detail => [failureBlock(detail), '']) : ['None']),
  ]);
}
