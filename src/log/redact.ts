import { sha256 } from './hash.ts';

const marker = '[REDACTED]';
const secretName = /KEY|TOKEN|SECRET|PASSWORD|WEBHOOK/i;
export const outputLimit = 4096;

function environmentSecrets() {
  const values: string[] = [];
  const ignored: string[] = [];
  for (const [name, value] of Object.entries(process.env)) {
    if (!value || !secretName.test(name)) continue;
    if (value.length < 8) ignored.push(name);
    else values.push(value);
  }
  return { values, ignored };
}

export function ignoredSecretNames(): string[] {
  return environmentSecrets().ignored;
}

/** Only for rerun keys in private SQLite, never for display or free-form text. */
export function localIdentity(raw: string): string {
  return environmentSecrets().values.some(value => raw.includes(value)) ? `sha256:${sha256(raw)}` : raw;
}

/** Match the complete input first: a cut through a credential must not leak its prefix. */
export function redact(input: string): string {
  const { values } = environmentSecrets();
  let result = input;
  for (const secret of values.sort((a, b) => b.length - a.length)) result = result.replaceAll(secret, marker);
  return result
    .replace(/authorization[ \t]*:[ \t]*(?:bearer|basic)[ \t]+\S+/gi, marker)
    .replace(/(?:gh[pousr]_|github_pat_|sq[upa]_|AIza)[\w-]+/gi, marker)
    .replace(/(?:https?:\/\/)?(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/[^\s"'<>]+/gi, marker)
    .replace(/(?:password|token)["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^&\s;]+)/gi, marker);
}

export function boundedText(input: string): string {
  return redact(input).slice(0, outputLimit).replaceAll('\0', '\\0').slice(0, outputLimit).toWellFormed();
}
