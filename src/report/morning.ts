import type { Head } from '../log/events.ts';

export function morningReport(head: Head): string {
  return [
    '# Nightjar morning report',
    `Final event count: ${head.count}`,
    `Final hash: ${head.lastHash}`,
    'Discord is extra evidence, not proof: anyone with the webhook URL can edit or delete its messages.',
  ].join('\n');
}
