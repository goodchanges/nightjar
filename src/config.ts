import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, resolve } from 'node:path';
import { z } from 'zod';

const text = z.string().trim().min(1).refine(value => !value.includes('\0'));
const positive = z.int().positive();
const relativePath = text.refine(path => !isAbsolute(path) && !/^[-@]/.test(path)
  && !path.split('/').includes('..') && !/[\r\n]/.test(path));
const paths = z.array(relativePath).min(1).refine(files => new Set(files).size === files.length);
export const flash = 'gemini-3.8-flash';
export const lite = 'gemini-3.5-flash-lite';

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
  targetSonarProjectKey: text.regex(/^[\w.:-]+$/).optional(),
  targetTestPaths: z.union([paths, text]),
  targetWorkdir: relativePath,
  targetPython: text,
  targetPytestArgs: z.array(text),
  surveyConcurrency: positive.max(4).default(4),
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
    models: z.strictObject({
      detective: z.literal(flash).default(flash),
      detectiveFallback: z.literal(lite).default(lite),
      fixer: z.literal(lite).default(lite),
      reporter: z.literal(lite).default(lite),
    }).prefault({}),
    pools: z.strictObject({
      [flash]: z.int().min(0).max(15).default(15),
      [lite]: z.int().min(0).max(450).default(450),
    }).prefault({}),
    maxAttemptsPerWorkKey: positive.default(3),
    tirionMaxModelRequests: z.int().min(2).default(40),
    tirionTimeoutSec: positive,
  }),
});

export type Config = z.infer<typeof configSchema>;
export type LoadedConfig = Config & { targetTestPaths: string[] };

export function expandPath(root: string, path: string): string {
  return path.startsWith('~/') ? resolve(homedir(), path.slice(2)) : resolve(root, path);
}

function readPaths(root: string, path: string): string[] {
  try {
    const lines = readFileSync(expandPath(root, path), 'utf8').split(/\r?\n/);
    return paths.parse(lines.filter(line => line.trim()));
  } catch {
    throw new Error('Cannot load targetTestPaths; expected one relative path per line');
  }
}

export function loadConfig(path = 'nightjar.config.json'): LoadedConfig {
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
  const files = parsed.data.targetTestPaths;
  return { ...parsed.data, targetTestPaths: typeof files === 'string' ? readPaths(dirname(path), files) : files };
}
