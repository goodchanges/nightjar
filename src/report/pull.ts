import type { FixBrief } from '../agents/detective.ts';
import { redact } from '../log/redact.ts';
import type { Finding } from '../state/scout.ts';
import type { Evidence } from '../state/verification.ts';

function inline(value: string) {
  return '`' + redact(value).replaceAll(/[\p{Cc}\u2028\u2029]/gu, ' ').replaceAll('`', '\\u0060').replaceAll('|', '\\|') + '`';
}

export function pullBody(members: Finding[], brief: FixBrief, proof: Evidence, gate = 'pending') {
  const rows = members.map(({ testId, runs, failures, failingSeeds }, i) => {
    const result = proof.counts[i]!;
    const n = result.passes + result.failures;
    return `| ${inline(testId)} | ${failures}/${runs} | ${result.failures}/${n} | ${result.odds.toPrecision(4)} | ${failingSeeds.join(', ')} |`;
  });
  const pairs = members.flatMap(({ testId, polluter }) => polluter ? [`- ${inline(polluter)} → ${inline(testId)}`] : []);
  const stages = proof.stages.map(({ name, passed, runs, seeds }) => {
    const detail = seeds.length ? `; seeds: ${seeds.join(', ')}` : '';
    return `- ${name}: ${passed ? 'passed' : 'rejected'} (${runs}${detail})`;
  });
  return redact([
    '## Nightjar verification', '', `Commit: ${inline(proof.sha ?? 'not committed')}`,
    `Tirion session: ${inline(proof.session ?? 'unknown')}`, `SonarQube PR gate: ${inline(gate)}`,
    '', `Detective hypothesis (${brief.rootCause}): ${inline(brief.hypothesis)}`, '',
    '| Test | Failures before | Failures after | Survival odds | Original failing seeds |',
    '|---|---:|---:|---:|---|', ...rows, '',
    'Survival odds: P(all n runs pass at the old failure rate p) = (1-p)^n, assuming independent runs.',
    '', '### Stages', ...stages, ...(proof.reason ? [`- Rejected: ${inline(proof.reason)}`] : []),
    ...(pairs.length ? ['', '### Direct replay pairs', ...pairs] : []),
    '', '### Other failures already seen in the survey',
    ...proof.baseline.map(id => `- ${inline(id)}`), ...(proof.baseline.length ? [] : ['None.']),
  ].join('\n'));
}
