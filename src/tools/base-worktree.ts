import { existsSync, mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import type { Scout } from '../agents/scout.ts';
import { sha256 } from '../log/hash.ts';
import { git } from './git.ts';

async function detached(base: Scout, cwd: string, signal: AbortSignal) {
  if (realpathSync(cwd) !== cwd) throw new Error('Unsafe comparison directory');
  const list = await git(base.target.repo, signal, ['worktree', 'list', '--porcelain', '-z']);
  const expected = `worktree ${cwd}\0HEAD ${base.commitSha}\0detached\0`;
  if (!list.split('\0\0').some(row => row + '\0' === expected)) throw new Error('Unexpected comparison worktree');
}

async function remove(base: Scout, cwd: string) {
  if (!existsSync(cwd)) return;
  // Cancellation stops pytest, not the cleanup of its private detached checkout. Never force a removal.
  const signal = AbortSignal.timeout(30_000);
  await detached(base, cwd, signal);
  await git(base.target.repo, signal, ['worktree', 'remove', cwd]);
}

/** A pending claim can outlive its creator. Reconcile only this exact path and SHA; never
 * switch, clean, prune, or run pytest in the user's original checkout. */
export async function withBaseTree<T>(base: Scout, source: number, patch: string, saved: T | undefined,
  run: (scout: Scout) => Promise<T>): Promise<T> {
  const { ledger, target, config, commitSha } = base;
  const parent = join(target.root, 'worktrees');
  const name = `base-${sha256(`${patch}:${source}`).slice(0, 24)}`;
  const cwd = join(parent, name);
  const key = `comparison-tree:${name}`;
  if (saved && ledger.effects.get(key)) return saved;
  mkdirSync(parent, { recursive: true, mode: 0o700 });
  if (realpathSync(parent) !== parent) throw new Error('Unsafe worktrees directory');
  if (existsSync(cwd) && !ledger.effects.get<boolean>(`${key}:owner`)) throw new Error('Unowned comparison directory');
  if (!ledger.effects.get<boolean>(`${key}:owner`)) {
    ledger.effects.start(`${key}:owner`, 'comparison-owner');
    ledger.effects.finish(`${key}:owner`, true);
  }
  ledger.effects.start(key, 'comparison-tree');
  await remove(base, cwd);
  if (saved) {
    ledger.effects.finish(key, true);
    return saved;
  }
  let result: T;
  try {
    await git(target.repo, target.signal, ['worktree', 'add', '--detach', cwd, commitSha]);
    await detached(base, cwd, target.signal);
    const changes = await git(cwd, target.signal, ['status', '--porcelain', '-z', '--untracked-files=all']);
    if (changes) throw new Error('Dirty comparison worktree');
    result = await run({ ...base, target: { ...target, repo: cwd, cwd: join(cwd, config.targetWorkdir), verification: true } });
  } finally {
    await remove(base, cwd);
  }
  ledger.effects.finish(key, true);
  return result;
}
