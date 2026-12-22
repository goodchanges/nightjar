import { redact } from '../log/redact.ts';

/** Untrusted pytest text must not break out of its block. Indented Markdown also stays
 * valid if the PR size limit cuts the block short, and preserves literal backticks. */
export function failureBlock(detail: string) {
  const value = redact(detail).replaceAll(/\r\n?|\u2028|\u2029/g, '\n');
  return value.split('\n').map(line => `    ${line}`).join('\n');
}
