import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { safeFile } from '../tools/evidence.ts';
import { git } from '../tools/git.ts';

const rules = z.enum(['skip', 'skipif', 'xfail', 'flaky', 'reruns', 'test-removed', 'assertions-reduced',
  'only-wait-increased', 'outside-allowed-paths', 'unparseable-diff', 'empty-diff']);
export type Reason = z.infer<typeof rules>;
export type Verdict = { ok: boolean; reasons: Reason[] };
type Hunk = { path: string; before: string[]; after: string[]; added: number[]; context: string };
const helper = fileURLToPath(new URL('./python_policy.py', import.meta.url));

function fileName(header: string) {
  const path = header.slice(4).split('\t', 1)[0]!;
  if (path === '/dev/null') return '';
  // Fail closed on quoted/escaped Git paths rather than guessing what they name.
  const name = path.replace(/^[ab]\//, '');
  if (path.startsWith('"') || !safeFile(name)) throw new Error('Invalid path');
  return name;
}

function readHunk(lines: string[], index: number, path: string) {
  const match = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@(.*)$/.exec(lines[index++]!);
  if (!match) throw new Error('Invalid hunk header');
  const old = Number(match[1] ?? 1);
  const next = Number(match[2] ?? 1);
  const hunk: Hunk = { path, before: [], after: [], added: [], context: match[3]!.trim() };
  while (hunk.before.length < old || hunk.after.length < next) {
    const line = lines[index++];
    if (line === '\\ No newline at end of file') continue;
    if (!line || !' +-'.includes(line[0]!)) throw new Error('Incomplete hunk');
    if (line[0] !== '+') hunk.before.push(line.slice(1));
    if (line[0] !== '-') hunk.after.push(line.slice(1));
    if (line[0] === '+') hunk.added.push(hunk.after.length);
  }
  if (hunk.before.length !== old || hunk.after.length !== next) throw new Error('Inconsistent hunk');
  return { hunk, index };
}

function gitPaths(header: string) {
  const pair = /^diff --git a\/(.+) b\/(.+)$/.exec(header);
  if (!pair) throw new Error('Invalid file header');
  return pair.slice(1);
}

function parse(diff: string, allowed: Set<string>, reasons: Set<Reason>) {
  function requireAllowed(paths: string[]) {
    if (paths.some(path => path && !allowed.has(path))) reasons.add('outside-allowed-paths');
  }
  const lines = diff.split(/\r?\n/);
  const hunks: Hunk[] = [];
  let path = '';
  for (let index = 0; index < lines.length;) {
    const line = lines[index++]!;
    if (line.startsWith('diff --git ')) {
      requireAllowed(gitPaths(line));
      path = '';
    } else if (line.startsWith('--- ') && lines[index]?.startsWith('+++ ')) {
      const from = fileName(line);
      const to = fileName(lines[index++]!);
      path = to || from;
      requireAllowed([from, to]);
    } else if (line.startsWith('@@ ') && path) {
      const result = readHunk(lines, index - 1, path);
      index = result.index;
      hunks.push(result.hunk);
    } else if (line && !/^(?:index |(?:new|deleted) file mode 100[67]\d{2}$|\\ No newline at end of file$)/.test(line)) {
      // Reject binary, symlink, submodule, mode-only, rename-only and unknown changes.
      reasons.add('unparseable-diff');
    }
  }
  if (!hunks.length) reasons.add('empty-diff');
  return hunks;
}

// Parse Python as data in an isolated interpreter, never import or execute target code.
function inspect(hunks: Hunk[], signal: AbortSignal, python: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(python, ['-I', '-S', '-B', helper], {
      signal, timeout: 10_000, maxBuffer: 64 * 1024, env: { PATH: '/usr/bin:/bin' },
    }, (error, stdout) => error ? reject(new Error('Python policy inspection failed', { cause: error })) : resolve(stdout));
    child.stdin!.on('error', reject).end(JSON.stringify(hunks));
  });
}

export async function checkDiff(
  diff: string, allowed: readonly string[], signal = new AbortController().signal, python = 'python3',
): Promise<Verdict> {
  const reasons = new Set<Reason>();
  try {
    const hunks = parse(diff, new Set(allowed), reasons);
    if (hunks.length) {
      const output = await inspect(hunks, signal, python);
      for (const reason of z.array(rules).parse(JSON.parse(output))) reasons.add(reason);
    }
  } catch {
    signal.throwIfAborted();
    reasons.add('unparseable-diff');
  }
  return { ok: reasons.size === 0, reasons: [...reasons] };
}

export async function reviewWorktree(
  cwd: string, sha: string, allowed: readonly string[], signal: AbortSignal, python: string,
): Promise<Verdict> {
  // Full context gives the AST complete test/class boundaries, even for distant edits.
  const flags = ['diff', '--no-ext-diff', '--no-textconv', '--no-renames', '--src-prefix=a/', '--dst-prefix=b/', '-U1000000'];
  let diff = await git(cwd, signal, [...flags, sha, '--']);
  const untracked = (await git(cwd, signal, ['ls-files', '--others', '-z'])).split('\0').filter(Boolean);
  for (const file of untracked) {
    if (!safeFile(file) || !allowed.includes(file)) return { ok: false, reasons: ['outside-allowed-paths'] };
    diff += await git(cwd, signal, [...flags, '--no-index', '--', '/dev/null', file]);
  }
  return checkDiff(diff, allowed, signal, python);
}
