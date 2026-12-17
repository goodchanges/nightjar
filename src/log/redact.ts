const marker = '[REDACTED]';
const secretName = /KEY|TOKEN|SECRET|PASSWORD|WEBHOOK/i;
export const outputLimit = 4096;

/** Match the complete input first: a cut through a credential must not leak its prefix. */
export function redact(input: string): string {
  const secrets = Object.entries(process.env)
    .filter(([name]) => secretName.test(name))
    .map(([, value]) => value)
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => b.length - a.length);
  let result = input;
  for (const secret of secrets) result = result.replaceAll(secret, marker);
  return result
    .replace(/authorization[ \t]*:[ \t]*(?:bearer|basic)[ \t]+\S+/gi, marker)
    .replace(/(?:ghp_|github_pat_|AIza)[\w-]+/gi, marker)
    .replace(/(?:https?:\/\/)?(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/[^\s"'<>]+/gi, marker)
    .replace(/(?:password|token)["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^&\s;]+)/gi, marker);
}

export function boundedText(input: string): string {
  return redact(input).slice(0, outputLimit).replaceAll('\0', '\\0').slice(0, outputLimit).toWellFormed();
}
