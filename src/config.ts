import { readFileSync } from 'node:fs';
import { z } from 'zod';

const text = z.string().trim().min(1).refine(value => !value.includes('\0'));
const positive = z.int().positive();

function validTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export const configSchema = z.strictObject({
  targetRepoPath: text,
  targetTestPath: text,
  forkRemote: text,
  baseBranch: text,
  surveyIterations: positive.default(150),
  isolationRepeats: positive.default(50),
  verifyRepeats: positive.default(200),
  verifyShuffledSuites: positive.default(20),
  shiftEnd: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).default('07:00'),
  timezone: text.refine(validTimezone),
  maxGateRounds: z.int().nonnegative().default(2),
  autoMerge: z.boolean().default(false),
  discordWitness: z.boolean().default(false),
  budgets: z.strictObject({
    maxGeminiRequestsPerNight: z.int().nonnegative(),
    tirionMaxModelRequests: z.int().nonnegative(),
    tirionTimeoutSec: positive,
  }),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(path = 'nightjar.config.json'): Config {
  let input: unknown;
  try {
    input = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error('Cannot read nightjar.config.json as JSON');
  }
  const parsed = configSchema.safeParse(input);
  if (!parsed.success) {
    // Never echo submitted values, unknown keys or JSON parser excerpts.
    const fields = parsed.error.issues.map(issue => issue.path.join('.') || 'root');
    throw new Error(`Invalid nightjar.config.json: ${fields.join(', ')}`);
  }
  return parsed.data;
}
