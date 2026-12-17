import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { onTestFinished } from 'vitest';
import type { Config } from '../src/config.ts';
import { Ledger } from '../src/state/ledger.ts';

export const nightId = 'night-1';
export const key = { phase: 'survey', commitSha: 'abc', testSelector: 'tests/unit', iteration: 1 };
export const config = {
  targetRepoPath: '../target', targetTestPath: 'tests/unit', forkRemote: 'origin',
  baseBranch: 'main', timezone: 'Asia/Kolkata',
  budgets: { maxGeminiRequestsPerNight: 3, tirionMaxModelRequests: 2, tirionTimeoutSec: 1800 },
};

export function workspace(overrides: Partial<Config> = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'nightjar-test-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'nightjar.config.json'), JSON.stringify({ ...config, ...overrides }));
  return root;
}

export function writer(root: string): Ledger {
  const ledger = new Ledger(root, nightId);
  onTestFinished(() => ledger.close());
  return ledger;
}

export function query(root: string, sql: string): unknown[] {
  const db = new Database(join(root, 'state', `${nightId}.db`), { readonly: true });
  try {
    return db.prepare(sql).all();
  } finally {
    db.close();
  }
}

export function mirror(root: string, name: string): string {
  return readFileSync(join(root, 'runs', nightId, name), 'utf8');
}
