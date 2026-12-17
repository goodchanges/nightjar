import { createHash } from 'node:crypto';

export function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** Canonical JSON for plain data: lexical object keys, ordered arrays, no whitespace. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${Array.from(value, canonicalJson).join(',')}]`;
  if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError('Expected plain JSON data');
  }
  const record = value as Record<string, unknown>;
  // The hash format orders UTF-16 code units, independent of the machine's locale.
  const keys = Object.keys(record).sort((a, b) => {
    if (a === b) return 0;
    return a < b ? -1 : 1;
  });
  const pairs = keys.map(key => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${pairs.join(',')}}`;
}
