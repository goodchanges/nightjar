import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { boundedText } from '../log/redact.ts';
import { safeFile } from '../tools/evidence.ts';
import { git } from '../tools/git.ts';

const rules = z.enum(['skip', 'skipif', 'xfail', 'flaky', 'reruns', 'test-removed', 'assertions-reduced',
  'only-wait-increased', 'outside-allowed-paths', 'unparseable-diff', 'empty-diff']);
export type Reason = z.infer<typeof rules>;
const location = z.object({ reason: rules, path: z.string(), line: z.int().positive().optional() });
export type PolicyDetails = { locations?: z.infer<typeof location>[]; offendingPaths?: string[]; allowedPaths?: string[] };
export type Verdict = PolicyDetails & { ok: boolean; reasons: Reason[] };
type Hunk = { path: string; before: string[]; after: string[]; added: number[]; removed: number[];
  oldStart: number; start: number; context: string };

export function isTestFile(path: string) {
  const parts = path.split('/');
  const file = parts.pop()!;
  return safeFile(path) && (parts.includes('tests') || file === 'conftest.py' || /^test_.*\.py$/.test(file) || file.endsWith('_test.py'));
}

export function permittedFiles(paths: readonly string[], allowProductEdits: boolean) {
  return paths.filter(allowProductEdits ? safeFile : isTestFile);
}

export function describePolicy(verdict: Verdict) {
  return verdict.reasons.map(reason => {
    if (reason === 'outside-allowed-paths') {
      return `${reason}: ${JSON.stringify(verdict.offendingPaths)}; allowed paths: ${JSON.stringify(verdict.allowedPaths)}`;
    }
    const places = verdict.locations?.filter(item => item.reason === reason)
      .map(({ path, line }) => line ? `${path}:${line}` : path);
    return places?.length ? `${reason} at ${places.join(', ')}` : reason;
  }).join('; ');
}

export function outside(offending: string[], allowed: readonly string[]): Verdict {
  return { ok: false, reasons: ['outside-allowed-paths'], offendingPaths: [...new Set(offending)].map(boundedText),
    allowedPaths: allowed.map(boundedText) };
}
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
  const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/.exec(lines[index++]!);
  if (!match) throw new Error('Invalid hunk header');
  const old = Number(match[2] ?? 1);
  const next = Number(match[4] ?? 1);
  const hunk: Hunk = { path, before: [], after: [], added: [], removed: [], oldStart: Number(match[1]),
    start: Number(match[3]), context: match[5]!.trim() };
  while (hunk.before.length < old || hunk.after.length < next) {
    const line = lines[index++];
    if (line === '\\ No newline at end of file') continue;
    if (!line || !' +-'.includes(line[0]!)) throw new Error('Incomplete hunk');
    if (line[0] !== '+') hunk.before.push(line.slice(1));
    if (line[0] !== '-') hunk.after.push(line.slice(1));
    if (line[0] === '+') hunk.added.push(hunk.after.length);
    if (line[0] === '-') hunk.removed.push(hunk.before.length);
  }
  if (hunk.before.length !== old || hunk.after.length !== next) throw new Error('Inconsistent hunk');
  return { hunk, index };
}

function gitPaths(header: string) {
  const pair = /^diff --git a\/(.+) b\/(.+)$/.exec(header);
  if (!pair) throw new Error('Invalid file header');
  return pair.slice(1);
}

type Review = { file: string; outside: string[]; locations: z.infer<typeof location>[] };

function parse(diff: string, allowed: Set<string>, reasons: Set<Reason>, review: Review) {
  function requireAllowed(paths: string[]) {
    review.file = paths.at(-1) || paths[0]!;
    for (const path of paths) if (path && !allowed.has(path)) {
      reasons.add('outside-allowed-paths');
      review.outside.push(path);
    }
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
      if (review.file) review.locations.push({ reason: 'unparseable-diff', path: review.file });
    }
  }
  if (!hunks.length) reasons.add('empty-diff');
  return hunks;
}

// Parse Python as data in an isolated interpreter, never import or execute target code.
function inspect(hunks: Hunk[], signal: AbortSignal, python: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(python, ['-I', '-S', '-B', helper], {
      signal, timeout: 10_000, killSignal: 'SIGKILL', maxBuffer: 64 * 1024, env: { PATH: '/usr/bin:/bin' },
    }, (error, stdout) => error ? reject(new Error('Python policy inspection failed', { cause: error })) : resolve(stdout));
    child.stdin!.on('error', reject).end(JSON.stringify(hunks));
  });
}

export async function checkDiff(
  diff: string, paths: readonly string[], signal = new AbortController().signal, python = 'python3', allowProductEdits = false,
): Promise<Verdict> {
  const allowed = permittedFiles(paths, allowProductEdits);
  const reasons = new Set<Reason>();
  const review: Review = { file: '', outside: [], locations: [] };
  try {
    const hunks = parse(diff, new Set(allowed), reasons, review);
    if (hunks.length) {
      const output = await inspect(hunks, signal, python);
      for (const item of z.array(location).parse(JSON.parse(output))) {
        reasons.add(item.reason);
        review.locations.push(item);
      }
    }
  } catch {
    signal.throwIfAborted();
    reasons.add('unparseable-diff');
    if (review.file) review.locations.push({ reason: 'unparseable-diff', path: review.file });
  }
  const locations = review.locations.map(item => ({ ...item, path: boundedText(item.path) }));
  return { ...(review.outside.length && outside(review.outside, allowed)), ...(locations.length && { locations }),
    ok: reasons.size === 0, reasons: [...reasons] };
}

export async function reviewWorktree(
  cwd: string, sha: string, paths: readonly string[], signal: AbortSignal, python: string, allowProductEdits = false,
): Promise<Verdict> {
  const allowed = permittedFiles(paths, allowProductEdits);
  // Full context gives the AST complete test/class boundaries, even for distant edits.
  const flags = ['diff', '--no-ext-diff', '--no-textconv', '--no-renames', '--src-prefix=a/', '--dst-prefix=b/', '-U1000000'];
  let diff = await git(cwd, signal, [...flags, sha, '--']);
  const untracked = (await git(cwd, signal, ['ls-files', '--others', '-z'])).split('\0').filter(Boolean);
  const extra = untracked.filter(file => !safeFile(file) || !allowed.includes(file));
  if (extra.length) {
    const tracked = await git(cwd, signal, ['diff', '--no-renames', '--name-only', '-z', sha, '--']);
    return outside([...tracked.split('\0').filter(file => file && !allowed.includes(file)), ...extra], allowed);
  }
  for (const file of untracked) {
    diff += await git(cwd, signal, [...flags, '--no-index', '--', '/dev/null', file]);
  }
  return checkDiff(diff, allowed, signal, python, allowProductEdits);
}
