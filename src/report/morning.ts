import type { Head } from '../log/events.ts';
import { boundedText } from '../log/redact.ts';

type BriefAuthor = { testId: string; model: string };

function inline(value: string) {
  return '`' + boundedText(value).replaceAll(/[\p{Cc}\u2028\u2029]/gu, ' ').replaceAll('`', '\\u0060') + '`';
}

export function morningReport(head: Head, briefs: readonly BriefAuthor[] = []): string {
  return [
    '# Nightjar morning report',
    `Final event count: ${head.count}`,
    `Final hash: ${head.lastHash}`,
    'Discord is extra evidence, not proof: anyone with the webhook URL can edit or delete its messages.',
    ...(briefs.length ? ['', '## Detective briefs'] : []),
    ...briefs.map(({ testId, model }) => `- ${inline(testId)} — ${inline(model)}`),
  ].join('\n');
}
