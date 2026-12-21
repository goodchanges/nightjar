import type { FixBrief } from '../agents/detective.ts';
import { verifyTree, type Tree } from '../agents/fixer.ts';
import type { Scout } from '../agents/scout.ts';
import { checkDiff, reviewWorktree } from '../guardrails/diff-policy.ts';
import { redact } from '../log/redact.ts';
import { commitOf, git } from './git.ts';

export async function assertClean(scout: Scout, tree: Tree, sha: string) {
  await verifyTree({ ...scout, commitSha: sha }, tree);
  const changes = await git(tree.cwd, scout.target.signal, ['status', '--porcelain', '-z', '--untracked-files=all']);
  if (changes) throw new Error('Worktree changed');
}

// Check the actual index as well as the worktree. Never commit a pre-staged file outside the brief.
async function snapshot(scout: Scout, tree: Tree, brief: FixBrief, parent: string) {
  const { signal, python } = scout.target;
  const run = (...args: string[]) => git(tree.cwd, signal, args);
  const changed = await run('diff', '--no-renames', '--name-only', '-z', parent, '--');
  const added = await run('ls-files', '--others', '-z');
  const paths = (changed + added).split('\0').filter(Boolean);
  if (!paths.length || paths.some(path => !brief.filesToTouch.includes(path))) throw new Error('Unexpected paths');
  await run('add', '-A', '--', ...paths);
  const diff = await run('diff', '--cached', '--no-renames', '--no-ext-diff', '--no-textconv', '-U1000000', scout.commitSha, '--');
  if (diff.split('\n').some(line => line.startsWith('+') && redact(line) !== line)) throw new Error('Sensitive addition');
  const verdict = await checkDiff(diff, brief.filesToTouch, signal, python);
  if (!verdict.ok) throw new Error('Rejected index');
  const index = (await run('write-tree')).trim();
  return (await run('-c', 'user.name=Nightjar', '-c', 'user.email=nightjar@localhost',
    'commit-tree', index, '-p', parent, '-m', 'Repair flaky pytest group')).trim();
}

/** Persist the commit object before advancing the branch. On recovery only a missing ref update is repeated. */
export async function checkedCommit(scout: Scout, tree: Tree, brief: FixBrief, parent: string, round: number) {
  const { ledger, target } = scout;
  const key = `commit:${tree.branch}:${round}`;
  let sha = ledger.effects.get<string>(key);
  const current = await commitOf(tree.cwd, target.signal);
  if (current !== parent && current !== sha) throw new Error('Wrong worktree commit');
  await verifyTree({ ...scout, commitSha: current }, tree);
  const verdict = await reviewWorktree(tree.cwd, scout.commitSha, brief.filesToTouch, target.signal, target.python);
  if (!verdict.ok) return { reason: `diff-rejected: ${verdict.reasons.join(', ')}` };
  if (!sha) {
    if (round) {
      const delta = await reviewWorktree(tree.cwd, parent, brief.filesToTouch, target.signal, target.python);
      if (!delta.ok) return { reason: `gate edit rejected: ${delta.reasons.join(', ')}` };
    }
    ledger.effects.start(key, 'commit');
    sha = await snapshot(scout, tree, brief, parent);
    ledger.effects.finish(key, sha);
  }
  if (current === parent) {
    await git(tree.cwd, target.signal, ['update-ref', `refs/heads/${tree.branch}`, sha, parent]);
  }
  await assertClean(scout, tree, sha);
  return { sha };
}
