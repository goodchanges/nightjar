import { redact } from '../log/redact.ts';

/** Untrusted pytest text must not break out of its block. Indented Markdown also stays
 * valid if the PR size limit cuts the block short, and preserves literal backticks. */
export function failureBlock(detail: string, html: boolean) {
  const value = redact(detail).replaceAll(/\r\n?|\u2028|\u2029/g, '\n');
  if (!html) return value.split('\n').map(line => `    ${line}`).join('\n');
  const escaped = value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<pre>${escaped}</pre>`;
}
