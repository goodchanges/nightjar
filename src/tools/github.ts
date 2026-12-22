import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import type { Scout } from '../agents/scout.ts';
import { sha256 } from '../log/hash.ts';
import { redact } from '../log/redact.ts';
import { isPrivateDirectory, privateDirectory } from './private-directory.ts';

export type Pull = { number: number; url: string };
const fork = 'goodchanges/trinity';
const web = `https://github.com/${fork}`;
const destination = `${web}.git`;
const repository = z.object({
  nameWithOwner: z.literal(fork), url: z.literal(web), isFork: z.literal(true),
  owner: z.object({ login: z.literal('goodchanges') }), defaultBranchRef: z.object({ name: z.literal('main') }),
  parent: z.object({ name: z.literal('trinity'), owner: z.object({ login: z.literal('Abilityai') }) }),
});
const labels = z.array(z.object({ name: z.string() }));
const oid = z.string().regex(/^[a-f0-9]{40}$/);
const pull = z.object({
  number: z.int().positive(), url: z.string(), state: z.enum(['OPEN', 'MERGED']),
  headRefName: z.string(), headRefOid: oid, headRepositoryOwner: z.object({ login: z.literal('goodchanges') }),
  isCrossRepository: z.literal(false), baseRefName: z.literal('main'), title: z.string(), body: z.string(), labels,
});
type Detail = z.infer<typeof pull>;
const qualified = ['-R', fork];
const path = '/usr/bin:/bin';

function configuredToken() {
  return process.env.GH_TOKEN?.trim() || process.env.GITHUB_TOKEN?.trim();
}

/** Startup only. Never refresh (and thereby persist) a credential or expose command diagnostics. */
export async function publishingToken(signal: AbortSignal): Promise<string | undefined> {
  const { GH_CONFIG_DIR, XDG_CONFIG_HOME, XDG_RUNTIME_DIR, DBUS_SESSION_BUS_ADDRESS } = process.env;
  const configured = configuredToken();
  if (configured) return validToken(configured);
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(250 * 2 ** (attempt - 1), undefined, { signal });
    signal.throwIfAborted();
    const result = await lookupToken(signal, { GH_CONFIG_DIR, XDG_CONFIG_HOME, XDG_RUNTIME_DIR, DBUS_SESSION_BUS_ADDRESS });
    signal.throwIfAborted();
    if (result !== undefined) return validToken(result);
  }
}

function validToken(token: string) {
  return token.length >= 8 && !/[\s\0]/.test(token) ? token : undefined;
}

// Only retry a transient launch failure or timeout, never a refused or malformed credential.
function lookupToken(signal: AbortSignal, config: NodeJS.ProcessEnv) {
  return new Promise<string | undefined>(resolve => {
    const child = execFile('/usr/bin/gh', ['auth', 'token', '--hostname', 'github.com', '--no-refresh'], {
      cwd: homedir(), signal, timeout: 10_000, killSignal: 'SIGKILL', maxBuffer: 8192, encoding: 'utf8',
      env: { PATH: path, HOME: homedir(), GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', GH_TELEMETRY: '0',
        ...config },
    }, (error, stdout) => {
      if (error?.killed || error?.code === 'EAGAIN') resolve(undefined);
      else resolve(error ? '' : stdout.trim());
    });
    child.stdin?.on('error', () => {}).end();
  }).catch(() => '');
}

// Only command failures or an unconfirmed write are retryable. Identity and schema checks fail closed.
export class GitHubUnavailable extends Error {
  readonly noPull: boolean;
  constructor(noPull = false) {
    super('GitHub transport unavailable');
    this.noPull = noPull;
  }
}

function safeFailure(error: unknown) {
  // Parser diagnostics and process exceptions can quote untrusted or credentialed input.
  return error instanceof GitHubUnavailable ? error : new Error('GitHub operation failed or unsafe');
}

function requireSafe(ok: unknown): asserts ok {
  if (!ok) throw new Error('GitHub publication refused');
}

function same(a: Pull | undefined, b: Pull) {
  return a?.number === b.number && a.url === b.url;
}

function text(body: string) {
  return body.replaceAll('\r\n', '\n').trim();
}

// Called under the workspace writer lock. Probe only positive PIDs with signal zero;
// a reused PID or an inaccessible process is not proof that the owner is gone.
export function recoverGitHubHomes(root: string) {
  const state = privateDirectory(join(root, 'state'));
  for (const entry of readdirSync(state, { withFileTypes: true })) {
    const match = /^nightjar-gh-([1-9]\d{0,6})-[A-Za-z0-9]{6}$/.exec(entry.name);
    if (!match || !entry.isDirectory()) continue;
    const home = join(state, entry.name);
    if (!isPrivateDirectory(home)) continue;
    try {
      process.kill(Number(match[1]), 0);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ESRCH') rmSync(home, { recursive: true, force: true });
    }
  }
}

/** Never launch credentialed commands in a target checkout or with its Git configuration. */
class Transport {
  readonly #home: string;
  readonly #signal: AbortSignal;
  readonly #log: (message: string) => void;
  constructor({ root, signal, log }: Scout['target']) {
    this.#signal = signal;
    this.#log = log;
    const state = privateDirectory(join(root, 'state'));
    requireSafe(!state.includes(delimiter)); // Git interprets the ceiling as a path list.
    this.#home = mkdtempSync(join(state, `nightjar-gh-${process.pid}-`));
  }

  close() {
    if (isPrivateDirectory(dirname(this.#home))) rmSync(this.#home, { recursive: true, force: true });
  }

  async #run(program: string, args: string[], env: NodeJS.ProcessEnv, cwd: string, write: boolean, input?: string) {
    for (let i = 0; ; i++) {
      if (i) await sleep(1000 * 2 ** (i - 1), undefined, { signal: this.#signal });
      this.#signal.throwIfAborted();
      if (env.GH_TOKEN) requireSafe(isPrivateDirectory(dirname(this.#home)) && isPrivateDirectory(this.#home));
      const result = await new Promise<string | undefined>(resolve => {
        const child = execFile(program, args, { cwd, env, signal: this.#signal, timeout: 30_000,
          killSignal: 'SIGKILL', maxBuffer: 1024 ** 2, encoding: 'utf8' },
        (error, stdout) => resolve(error ? undefined : stdout));
        child.stdin?.on('error', () => {}).end(input);
      });
      this.#signal.throwIfAborted();
      if (result === undefined) {
        // Do not log argv, environment, or either stream: any of them can contain credentials.
        const action = write ? 'write unconfirmed; checking remote state' : `lookup failed (attempt ${i + 1}/5)`;
        this.#log(`GitHub transport: ${program} ${action}`);
      }
      // A write may have succeeded even on timeout. Only the remote postcondition can confirm it.
      if (write) return '';
      if (result !== undefined) return result;
      if (i === 4) throw new GitHubUnavailable();
    }
  }

  #env() {
    const token = configuredToken();
    requireSafe(token && token.length >= 8);
    return { PATH: path, HOME: this.#home, GH_TOKEN: token, GH_HOST: 'github.com', GH_PROMPT_DISABLED: '1',
      GH_NO_UPDATE_NOTIFIER: '1', GH_TELEMETRY: '0', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '/bin/false', GIT_EDITOR: '/bin/false', GH_PAGER: 'cat',
      GIT_ALLOW_PROTOCOL: 'https', GIT_CEILING_DIRECTORIES: dirname(this.#home),
      GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.followRedirects', GIT_CONFIG_VALUE_0: 'false' };
  }

  local(cwd: string, ...args: string[]) {
    return this.#run('git', args, { PATH: path, HOME: homedir(), GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '/bin/false' }, cwd, false);
  }

  async read(args: string[]): Promise<unknown> {
    return JSON.parse(await this.#run('gh', args, this.#env(), this.#home, false));
  }

  write(args: string[], input?: string) {
    return this.#run('gh', [...args, ...qualified], this.#env(), this.#home, true, input);
  }

  async remote(ref: string) {
    const out = await this.#run('git', ['ls-remote', '--refs', destination, ref], this.#env(), this.#home, false);
    if (!out) return undefined;
    const sha = oid.parse(out.slice(0, 40));
    requireSafe(out === `${sha}\t${ref}\n`);
    return sha;
  }

  async push(cwd: string, refspec: string) {
    // Borrow objects only. A bare, empty repository has no remote push options, URL rewrites,
    // credential helpers, hooks, tags, replacement refs or submodule configuration from the target.
    const objects = (await this.local(cwd, 'rev-parse', '--path-format=absolute', '--git-path', 'objects')).trimEnd();
    requireSafe(isAbsolute(objects) && !objects.includes('\n'));
    const dir = `${this.#home}/outgoing.git`;
    await this.#run('git', ['init', '--bare', '--template=', dir], this.#env(), this.#home, false);
    const env = { ...this.#env(), GIT_OBJECT_DIRECTORY: objects };
    await this.#run('git', ['-c', 'credential.helper=!gh auth git-credential', 'push',
      '--no-follow-tags', '--recurse-submodules=no', destination, refspec], env, dir, true);
  }
}

export class GitHub {
  readonly #scout: Scout;
  readonly #cwd: string;
  readonly #branch: string;
  readonly #sha: string;
  readonly #title: string;

  constructor(scout: Scout, cwd: string, branch: string, sha: string, title: string) {
    this.#title = redact(title);
    this.#scout = scout;
    this.#cwd = cwd;
    this.#branch = branch;
    this.#sha = sha;
  }

  async #fork(io: Transport) {
    const { forkRemote, baseBranch, targetSonarProjectKey } = this.#scout.config;
    requireSafe(targetSonarProjectKey === 'goodchanges_trinity');
    requireSafe(baseBranch === 'main' && /^\w[\w.-]*$/.test(forkRemote));
    requireSafe(/^nightjar\/fix-[\w.-]+$/.test(this.#branch) && !this.#branch.includes('..')
      && !this.#branch.endsWith('.lock') && !this.#branch.endsWith('.') && redact(this.#branch) === this.#branch);
    oid.parse(this.#sha);
    for (const flags of [[], ['--push']]) {
      const urls = await io.local(this.#cwd, 'remote', 'get-url', ...flags, '--all', forkRemote);
      // get-url expands insteadOf and pushInsteadOf. Reject even a second destination.
      requireSafe(/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)goodchanges\/trinity(?:\.git)?\/?\n$/.test(urls));
    }
    repository.parse(await io.read(['repo', 'view', fork, '--json', Object.keys(repository.shape).join(',')]));
  }

  async #run<T>(body: string, fn: (io: Transport, evidence: string) => Promise<T>) {
    const { signal } = this.#scout.target;
    signal.throwIfAborted();
    let io: Transport | undefined;
    try {
      io = new Transport(this.#scout.target);
      const evidence = text(redact(body));
      requireSafe(evidence && evidence.length < 60_000);
      requireSafe(this.#title && this.#title.length <= 255 && !/[\p{Cc}\u2028\u2029]/u.test(this.#title));
      await this.#fork(io);
      return await fn(io, evidence);
    } catch (error) {
      signal.throwIfAborted();
      throw safeFailure(error);
    } finally { io?.close(); }
  }

  async #list(io: Transport) {
    const result = await io.read(['pr', 'list', ...qualified, '--head', this.#branch, '--state', 'all',
      '--limit', '2', '--json', Object.keys(pull.shape).join(',')]);
    const [row] = z.array(pull).max(1).parse(result);
    if (row) requireSafe(row.headRefName === this.#branch && row.url === `${web}/pull/${row.number}`);
    return row;
  }

  async #current(io: Transport, pr: Pull, allowMerged = false) {
    const row = await this.#list(io);
    requireSafe(row && same(row, pr) && row.headRefOid === this.#sha && (allowMerged || row.state === 'OPEN'));
    if (row.state === 'OPEN') requireSafe(await io.remote(`refs/heads/${this.#branch}`) === this.#sha);
    return row;
  }

  // Re-read after *every* attempt, including errors, and before resuming a pending operation.
  // Merge is single-send forever. Create is single-send per pass, only after #open verifies
  // both an empty all-states PR list and the exact remote SHA, even with a pending receipt.
  async #ensure<T>(kind: string, id: string, check: () => Promise<T | undefined>, send: () => Promise<unknown>) {
    const { ledger: { effects }, target: { signal } } = this.#scout;
    const key = `${kind}:${this.#branch}:${id}`;
    const done = effects.get<T>(key);
    for (let i = 0; i <= 3; i++) {
      if (i) await sleep(250 * 2 ** (i - 1), undefined, { signal });
      const value = await check();
      signal.throwIfAborted();
      if (done !== undefined) {
        requireSafe(JSON.stringify(done) === JSON.stringify(value));
        return done;
      }
      const fresh = effects.start(key, kind);
      if (value !== undefined) {
        effects.finish(key, value);
        return value;
      }
      if (i < 3 && (kind !== 'merge' || fresh) && (kind !== 'pr-create' || i === 0)) await send();
    }
    // For a create, reaching here means the final all-states lookup succeeded and found no PR.
    throw new GitHubUnavailable(kind === 'pr-create');
  }

  #published(sha: string) {
    return this.#scout.ledger.effects.get<Pull>(`publish:${this.#branch}:${sha}`);
  }

  async #push(io: Transport, before?: Detail) {
    const ref = `refs/heads/${this.#branch}`;
    if (before && before.headRefOid !== this.#sha) requireSafe(same(this.#published(before.headRefOid), before));
    await this.#ensure('push', this.#sha, async () => {
      const remote = await io.remote(ref);
      if (remote === this.#sha) return true;
      requireSafe(remote === before?.headRefOid);
      return undefined;
    }, async () => {
      await this.#fork(io);
      await io.push(this.#cwd, `${this.#sha}:${ref}`);
    });
  }

  async #write(io: Transport, args: string[], input?: string) {
    // A lookup, push or retry may have taken seconds. Recheck both identities at the write boundary.
    await this.#fork(io);
    return io.write(args, input);
  }

  async #open(io: Transport, body: string, before?: Detail) {
    return this.#ensure('pr-create', 'main', async () => {
      const row = await this.#list(io);
      if (!row && !before) {
        requireSafe(await io.remote(`refs/heads/${this.#branch}`) === this.#sha);
        return undefined;
      }
      requireSafe(row && row.headRefOid === this.#sha && row.state === 'OPEN' && (!before || same(row, before)));
      return { number: row.number, url: row.url };
    }, () => this.#write(io, ['pr', 'create', '--base', 'main', '--head', this.#branch,
      '--title', this.#title, '--body-file', '-'], body));
  }

  publish(body: string): Promise<Pull> {
    return this.#run(body, async (io, evidence) => {
      const before = await this.#list(io);
      const done = this.#published(this.#sha);
      if (done) {
        requireSafe(before && same(done, before) && before.headRefOid === this.#sha);
        if (before.state === 'MERGED') {
          requireSafe(this.#approved(done));
          return done;
        }
      }
      requireSafe(!before || before.state === 'OPEN');
      await this.#push(io, before);
      if (done) return done; // Do not overwrite a later conclusion with the initial evidence on resume.
      const pr = await this.#open(io, evidence, before);
      return this.#ensure('publish', this.#sha, async () => {
        const row = await this.#current(io, pr);
        return row.title === this.#title && text(row.body) === evidence ? pr : undefined;
      }, () => this.#write(io, ['pr', 'edit', String(pr.number), '--title', this.#title, '--body-file', '-'], evidence));
    });
  }

  #approved(pr: Pull) {
    const key = `conclude:${this.#branch}:${pr.number}:${this.#sha}:ready-for-human`;
    return this.#scout.config.autoMerge && this.#scout.ledger.effects.get<string>(key);
  }

  async #label(io: Transport, name: string) {
    await this.#ensure('label', name, async () => {
      const rows = labels.parse(await io.read(['label', 'list', ...qualified, '--limit', '1000', '--json', 'name']));
      return rows.some(row => row.name === name) || undefined;
    }, () => this.#write(io, ['label', 'create', name]));
  }

  conclude(pr: Pull, body: string, ready: boolean): Promise<void> {
    return this.#run(body, async (io, evidence) => {
      requireSafe(same(this.#published(this.#sha), pr));
      const merge = ready && this.#scout.config.autoMerge;
      const label = ready ? 'ready-for-human' : 'needs-human';
      const opposite = ready ? 'needs-human' : 'ready-for-human';
      const id = `${pr.number}:${this.#sha}`;
      const correct = (row: Detail) => row.title === this.#title && text(row.body) === evidence && row.labels.some(l => l.name === label)
        && !row.labels.some(l => l.name === opposite);
      const current = await this.#current(io, pr, merge);
      if (current.state === 'OPEN') await this.#label(io, label);
      else requireSafe(this.#approved(pr) === sha256(evidence));
      // Patrol can add a newly verified member without changing the patch SHA.
      const revision = merge ? `${id}:${label}` : `${id}:${label}:${sha256(evidence)}`;
      await this.#ensure('conclude', revision, async () => {
        const row = await this.#current(io, pr, merge);
        return correct(row) ? sha256(evidence) : undefined;
      }, async () => {
        const row = await this.#current(io, pr);
        const remove = row.labels.some(l => l.name === opposite) ? ['--remove-label', opposite] : [];
        await this.#write(io, ['pr', 'edit', String(pr.number), '--title', this.#title, '--body-file', '-', '--add-label', label, ...remove], evidence);
      });
      if (merge) await this.#ensure('merge', id, async () => {
        const row = await this.#current(io, pr, true);
        requireSafe(correct(row));
        return row.state === 'MERGED' || undefined;
      }, () => this.#write(io, ['pr', 'merge', String(pr.number), '--merge', '--match-head-commit', this.#sha]));
    });
  }
}
