import type * as ChildProcess from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { GitHub, GitHubUnavailable, publishingToken, recoverGitHubHomes } from '../src/tools/github.ts';
import { targetFor } from '../src/tools/pytest.ts';
import { query, workspace, writer } from './helpers.ts';

const exec = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', () => ({ execFile: exec }));
vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }));

const fork = 'goodchanges/trinity';
const web = `https://github.com/${fork}`;
const upstream = 'https://github.com/Abilityai/trinity.git\n';
const branch = 'nightjar/fix-test-night-1';
const ref = `refs/heads/${branch}`;
const sha = 'a'.repeat(40);
const next = 'b'.repeat(40);
const pr = { number: 17, url: `${web}/pull/17` };
const secret = 'synthetic-gh-credential';
const title = 'Nightjar: fix 8 flaky tests in test_login_rate_limit_split.py (shared-state)';
const initial = { ...pr, title, headRefName: branch, headRefOid: sha, baseRefName: 'main', isCrossRepository: false,
  headRepositoryOwner: { login: 'goodchanges' }, state: 'OPEN', body: 'initial', labels: [] as { name: string }[] };
type Call = { args: string[]; input?: string; command: string };
type Options = { env: NodeJS.ProcessEnv; cwd: string; timeout: number; signal: AbortSignal };
const flag = (args: string[], name: string) => args[args.indexOf(name) + 1]!;
const updates = ['push', 'pr create', 'pr edit', 'label create', 'pr merge'];

// A stateful destination, independent of the ledger. It can lose a response *after* accepting a write.
class Server {
  repo = { nameWithOwner: fork, url: web, isFork: true, owner: { login: 'goodchanges' },
    parent: { owner: { login: 'Abilityai' }, name: 'trinity' }, defaultBranchRef: { name: 'main' } };
  fetch = `${web}.git\n`;
  push = 'git@github.com:goodchanges/trinity.git\n';
  head = '';
  rows: (typeof initial)[] = [];
  labels: { name: string }[] = [];
  writes: Call[] = [];
  fail = '';
  lose = false;
  after: (command: string) => void = () => {};

  read({ args, command }: Call) {
    switch (command) {
      case 'remote': return args.includes('--push') ? this.push : this.fetch;
      case 'repo view': return JSON.stringify(this.repo);
      case 'ls-remote': return this.head ? `${this.head}\t${ref}\n` : '';
      case 'pr list': return JSON.stringify(this.rows);
      case 'label list': return JSON.stringify(this.labels);
      case 'rev-parse': return '/fixture/.git/objects\n';
      case 'init': return '';
      default: throw new Error(`Unexpected fake transport call: ${command}`);
    }
  }

  write({ args, command, input }: Call) {
    const row = this.rows[0]!;
    switch (command) {
      case 'push':
        this.head = args.at(-1)!.slice(0, 40);
        if (row) row.headRefOid = this.head;
        break;
      case 'pr create': this.rows.push({ ...initial, headRefOid: this.head, title: flag(args, '--title'), body: input! }); break;
      case 'label create': this.labels.push({ name: args[2]! }); break;
      case 'pr edit':
        row.body = input!;
        if (args.includes('--title')) row.title = flag(args, '--title');
        if (args.includes('--remove-label')) row.labels = row.labels.filter(l => l.name !== flag(args, '--remove-label'));
        if (args.includes('--add-label')) row.labels = [...row.labels, { name: flag(args, '--add-label') }];
        break;
      case 'pr merge': row.state = 'MERGED'; break;
    }
  }

  transport(program: string, args: string[], _options: Options, callback: (error: Error | null, output: string) => void) {
    const command = program === 'gh' ? args.slice(0, 2).join(' ') : args.includes('push') ? 'push' : args[0]!;
    const end = (input?: string) => {
      const call = { args, command, ...(input && { input }) };
      const write = updates.includes(command);
      if (write) this.writes.push(call);
      if (command === this.fail) return callback(new Error(secret), secret);
      if (write) this.write(call);
      const output = write ? '' : this.read(call);
      this.after(command);
      callback(write && this.lose ? new Error(secret) : null, output);
    };
    return { stdin: { on: () => ({ end }) } };
  }
}

function setup(autoMerge = false) {
  const root = workspace({ autoMerge, forkRemote: 'fork', targetSonarProjectKey: 'goodchanges_trinity' });
  const config = loadConfig(join(root, 'nightjar.config.json'));
  const controller = new AbortController();
  const log = vi.fn();
  const target = targetFor(root, config, controller.signal, log);
  // Rejected endpoints should not even need a database. Where effects are reached use real SQLite.
  let ledger: ReturnType<typeof writer> | undefined;
  const scout = { get ledger() { ledger ??= writer(root); return ledger; }, config, target, commitSha: '0'.repeat(40) };
  const server = new Server();
  exec.mockImplementation(server.transport.bind(server));
  const client = (oid = sha, name = branch) => new GitHub(scout, '/fixture', name, oid, title);
  return { root, server, client, controller, config, log };
}

beforeEach(() => {
  vi.stubEnv('GH_TOKEN', secret);
  vi.stubEnv('GITHUB_TOKEN', 'other-gh-credential');
  vi.stubEnv('GEMINI_API_KEY', 'model-credential');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

test('isolates every credentialed call, pins both remotes and submits only the verified ref and safe evidence', async () => {
  const { client, root, server } = setup();
  expect(await client().publish(`evidence: ${secret} model-credential`)).toEqual(pr);
  const [push, create] = server.writes;
  expect(server.writes.map(w => w.command)).toEqual(['push', 'pr create']);
  expect(push!.args.slice(-5)).toEqual(['push', '--no-follow-tags', '--recurse-submodules=no',
    `${web}.git`, `${sha}:${ref}`]);
  expect(push!.args.join(' ')).not.toMatch(/--force|\+/);
  expect(create!.args).toEqual(expect.arrayContaining(['--head', branch, '--base', 'main', '--body-file', '-']));
  expect(flag(create!.args, '--title')).toBe(title);
  expect(create!.input).toBe('evidence: [REDACTED] [REDACTED]');
  expect(JSON.stringify(query(root, 'SELECT * FROM side_effects'))).not.toContain(secret);
  const calls = exec.mock.calls as [string, string[], Options][];
  expect(calls.slice(0, 3).map(c => c[1])).toEqual([
    ['remote', 'get-url', '--all', 'fork'], ['remote', 'get-url', '--push', '--all', 'fork'],
    ['repo', 'view', fork, '--json', expect.stringContaining('parent')],
  ]);
  for (const [program, args, { env, cwd, timeout, signal }] of calls) {
    expect(timeout).toBe(30_000);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(args.join(' ')).not.toContain(secret);
    expect(env.GIT_TERMINAL_PROMPT).toBe('0');
    expect(env.GIT_ASKPASS).toBe('/bin/false');
    expect(env.GEMINI_API_KEY).toBeUndefined();
    if (cwd === '/fixture') {
      expect(env.GH_TOKEN).toBeUndefined();
      continue;
    }
    expect(env).toMatchObject({ GH_PROMPT_DISABLED: '1', GH_HOST: 'github.com', GH_TOKEN: secret,
      GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_ALLOW_PROTOCOL: 'https',
      GIT_CEILING_DIRECTORIES: join(root, 'state') });
    expect(dirname(env.HOME!)).toBe(join(root, 'state'));
    expect(basename(env.HOME!)).toMatch(new RegExp(`^nightjar-gh-${process.pid}-[A-Za-z0-9]{6}$`));
    expect(cwd).toBe(args.includes('push') ? join(env.HOME!, 'outgoing.git') : env.HOME);
    expect(existsSync(env.HOME!)).toBe(false);
    if (program === 'gh' && args[0] !== 'repo') expect(flag(args, '-R')).toBe(fork);
    if (args.includes('push')) expect(env.GIT_OBJECT_DIRECTORY).toBe('/fixture/.git/objects');
    if (args[0] === 'pr' && args[1] === 'list') {
      expect(flag(args, '--head')).toBe(branch);
      expect(flag(args, '--state')).toBe('all');
      expect(args).not.toContain('--base');
    }
  }
});

test('real Git cannot discover the enclosing project from a live credentialed HOME', async () => {
  const { spawnSync } = await vi.importActual<typeof ChildProcess>('node:child_process');
  const { root, client, server } = setup();
  const options = { encoding: 'utf8' as const, timeout: 5000 };
  expect(spawnSync('git', ['init', '-q'], { ...options, cwd: root, env: { PATH: '/usr/bin:/bin' } }).status).toBe(0);
  const probes: number[] = [];
  server.after = command => {
    if (command !== 'repo view' || probes.length) return;
    const { cwd, env } = exec.mock.calls.at(-1)![2] as Options;
    for (const dir of [cwd, dirname(cwd)]) {
      const stat = lstatSync(dir);
      expect(stat.isDirectory()).toBe(true);
      expect(stat.uid).toBe(process.getuid!());
      expect(stat.mode & 0o7777).toBe(0o700);
    }
    const git = (variables: NodeJS.ProcessEnv) => spawnSync('git', ['rev-parse', '--show-toplevel'],
      { ...options, cwd, env: variables });
    const control = git({ ...env, GIT_CEILING_DIRECTORIES: undefined });
    expect(control.stdout.trim()).toBe(root);
    const isolated = git(env);
    expect(isolated.stderr).toContain('not a git repository');
    probes.push(control.status!, isolated.status!);
  };
  await client().publish('evidence');
  expect(probes).toEqual([0, 128]);
});

test.each(['permissions', 'owner', 'file', 'symlink'])('unsafe state directory (%s) blocks publication and cleanup before use', async kind => {
  const { root, client } = setup();
  const state = join(root, 'state');
  const other = workspace();
  if (kind === 'symlink') symlinkSync(other, state);
  else if (kind === 'file') writeFileSync(state, 'not a directory');
  else mkdirSync(state, { mode: 0o700 });
  if (kind === 'permissions') chmodSync(state, 0o750);
  if (kind === 'owner') vi.spyOn(process, 'getuid').mockReturnValue(process.getuid!() + 1);
  await expect(client().publish('evidence')).rejects.toThrow(/unsafe/);
  expect(() => recoverGitHubHomes(root)).toThrow(/private directory/);
  expect(exec).not.toHaveBeenCalled();
  expect(readdirSync(other)).toEqual(['nightjar.config.json']);
  if (kind === 'permissions') expect(lstatSync(state).mode & 0o777).toBe(0o750);
});

test('a permissions change during local remote checks stops the first token-bearing command', async () => {
  const { root, client, server } = setup();
  const state = join(root, 'state');
  server.after = command => { if (command === 'remote') chmodSync(state, 0o755); };
  await expect(client().publish('x')).rejects.toThrow(/unsafe/);
  expect(exec.mock.calls.map(call => call[2].env.GH_TOKEN)).toEqual([undefined, undefined]);
  expect(server.writes).toEqual([]);
});

test('cleanup preserves an inaccessible process and never sends a nonzero signal', () => {
  const root = workspace();
  const home = join(root, 'state', 'nightjar-gh-12345-abc123');
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const probe = vi.spyOn(process, 'kill').mockImplementation(() => { throw Object.assign(new Error(), { code: 'EPERM' }); });
  recoverGitHubHomes(root);
  expect(probe).toHaveBeenCalledExactlyOnceWith(12345, 0);
  expect(existsSync(home)).toBe(true);
});

test.each([
  { fetch: upstream }, { push: upstream }, { push: `${web}.git\n${upstream}` },
  { push: 'https://github.com@git.example/goodchanges/trinity\n' }, { push: `${web}/../trinity\n` },
  { fetch: 'https://github.com.evil.example/goodchanges/trinity\n' }, { fetch: `${web}.git\n${upstream}` },
])('rejects unsafe or multiple destinations before authentication: %o', async urls => {
  const { client, server } = setup();
  Object.assign(server, urls);
  await expect(client().publish('x')).rejects.toThrow(/unsafe/);
  expect(exec.mock.calls.every(([program]) => program === 'git')).toBe(true);
});

test.each([
  { nameWithOwner: 'Abilityai/trinity' }, { isFork: false }, { parent: null }, { owner: { login: 'other' } },
  { url: 'https://example.com/goodchanges/trinity' }, { defaultBranchRef: { name: 'master' } },
  { parent: { name: 'other', owner: { login: 'Abilityai' } } },
])('rejects an unverified fork: %o', async mismatch => {
  const { client, server } = setup();
  Object.assign(server.repo, mismatch);
  await expect(client().publish('x')).rejects.toThrow(/unsafe/);
  expect(server.writes).toEqual([]);
});

test.each([
  { state: 'CLOSED' }, { state: 'MERGED' }, { baseRefName: 'dev' }, { headRefOid: next },
  { headRepositoryOwner: { login: 'other' } }, { isCrossRepository: true }, { headRefName: 'other' },
  { url: 'https://github.com/Abilityai/trinity/pull/17' },
])('rejects mismatched PR even before the push: %o', async mismatch => {
  const { client, server } = setup();
  server.rows.push({ ...initial, ...mismatch });
  await expect(client().publish('x')).rejects.toThrow(/unsafe/);
  expect(server.writes).toEqual([]);
});

test.each(['ls-remote', 'push'])('a remote changed after %s blocks the very next write', async stop => {
  const { client, server } = setup();
  server.after = command => { if (command === stop) server.push = upstream; };
  await expect(client().publish('evidence')).rejects.toThrow(/unsafe/);
  expect(server.writes.map(call => call.command)).toEqual(stop === 'push' ? ['push'] : []);
});

test('rejects invalid refs, config, unexpected remote heads and ambiguous matches without any writes', async () => {
  const { client, server, config } = setup();
  for (const bad of ['main', branch + ':dev', branch + '..', branch + '.lock']) {
    await expect(client(sha, bad).publish('x')).rejects.toThrow();
  }
  await expect(client(`+${sha}`).publish('x')).rejects.toThrow();
  config.baseBranch = 'dev';
  await expect(client().publish('x')).rejects.toThrow();
  expect(exec).not.toHaveBeenCalled();
  config.baseBranch = 'main';
  config.targetSonarProjectKey = 'goodchanges_nightjar';
  await expect(client().publish('x')).rejects.toThrow();
  expect(exec).not.toHaveBeenCalled();
  config.targetSonarProjectKey = 'goodchanges_trinity';
  server.head = next;
  await expect(client().publish('x')).rejects.toThrow();
  server.rows = [initial, initial];
  await expect(client().publish('x')).rejects.toThrow();
  expect(server.writes).toEqual([]);
});

test('reuses a matching PR, updates evidence after rework and never reverts a later conclusion', async () => {
  const { client, server } = setup();
  server.head = sha;
  server.rows.push({ ...initial });
  server.labels.push({ name: 'ready-for-human' });
  expect(await client().publish('initial')).toEqual(pr);
  expect(server.writes).toEqual([]);
  expect(await client(next).publish('round two')).toEqual(pr);
  expect(server.rows[0]!.body).toBe('round two');
  await client(next).conclude(pr, 'gate OK', true);
  expect(await client(next).publish('round two')).toEqual(pr);
  await client(next).conclude(pr, 'gate OK', true);
  expect(server.rows[0]).toMatchObject({ body: 'gate OK', labels: [{ name: 'ready-for-human' }] });
  expect(server.writes.map(w => w.command)).toEqual(['push', 'pr edit', 'pr edit']);
  await client(next).conclude(pr, 'gate OK with extra member', true);
  expect(server.rows[0]!.body).toBe('gate OK with extra member');
  await expect(client().publish('initial')).rejects.toThrow();
});

test('replaces a legacy slug on the existing fork PR even when its body matches', async () => {
  const { client, server } = setup();
  server.head = sha;
  server.rows.push({ ...initial, title: branch });
  expect(await client().publish('initial')).toEqual(pr);
  expect(server.writes.map(w => w.command)).toEqual(['pr edit']);
  expect(server.rows[0]!.title).toBe(title);
});

test('removes conflicting labels, keeps unrelated labels, and never merges failed verification', async () => {
  const { client, server } = setup(true);
  await client().publish('initial');
  server.rows[0]!.labels = [{ name: 'ready-for-human' }, { name: 'other' }];
  await client().conclude(pr, 'gate failed', false);
  expect(server.labels).toEqual([{ name: 'needs-human' }]);
  expect(server.rows[0]).toMatchObject({ body: 'gate failed', labels: [{ name: 'other' }, { name: 'needs-human' }] });
  expect(server.writes.map(w => w.command)).toEqual(['push', 'pr create', 'label create', 'pr edit']);
});

test('reconciles timeouts after acceptance, including a SHA-guarded opt-in merge and branch deletion', async () => {
  const { client, server } = setup(true);
  server.lose = true;
  await client().publish('initial');
  await client().conclude(pr, 'gate OK', true);
  server.head = '';
  expect(await client().publish('initial')).toEqual(pr);
  await client().conclude(pr, 'gate OK', true);
  expect(server.writes.map(w => w.command)).toEqual(['push', 'pr create', 'label create', 'pr edit', 'pr merge']);
  expect(server.writes.at(-1)!.args).toEqual(['pr', 'merge', '17', '--merge', '--match-head-commit', sha, '-R', fork]);
  expect(server.rows[0]!.state).toBe('MERGED');
});

test.each(updates)('resumes pending %s from the remote postcondition, not another dispatch', async stop => {
  const { client, server, root } = setup(true);
  server.after = command => {
    if (command === stop) server.fail = command === 'push' ? 'ls-remote' : command === 'label create' ? 'label list' : 'pr list';
  };
  const execute = async () => {
    const pub = client();
    const pull = await pub.publish('initial');
    await pub.conclude(pull, 'OK', true);
  };
  await expect(execute()).rejects.toBeInstanceOf(GitHubUnavailable);
  expect(query(root, "SELECT kind FROM side_effects WHERE status='pending'")).toHaveLength(1);
  server.fail = '';
  await execute();
  expect(server.writes.map(w => w.command)).toEqual(['push', 'pr create', 'label create', 'pr edit', 'pr merge']);
  expect(query(root, "SELECT kind FROM side_effects WHERE status='pending'")).toHaveLength(0);
}, 30_000);

test.each(['arrived', 'lost', 'drift'])('reconciles an unconfirmed create before retry: %s', async outcome => {
  const { client, server, log } = setup();
  server.fail = 'pr create';
  const attempt = client().publish('initial');
  await expect(attempt).rejects.toBeInstanceOf(GitHubUnavailable);
  await expect(attempt).rejects.toMatchObject({ noPull: true });
  expect(server.writes.map(w => w.command)).toEqual(['push', 'pr create']);
  expect(log).toHaveBeenCalledExactlyOnceWith('GitHub transport: gh write unconfirmed; checking remote state');
  server.fail = 'pr list';
  await expect(client().publish('initial')).rejects.toBeInstanceOf(GitHubUnavailable);
  expect(server.writes).toHaveLength(2);
  server.fail = '';
  if (outcome === 'arrived') server.rows.push({ ...initial });
  if (outcome === 'drift') {
    server.head = next;
    await expect(client().publish('initial')).rejects.toThrow(/unsafe/);
  } else expect(await client().publish('initial')).toEqual(pr);
  expect(server.writes.filter(w => w.command === 'pr create')).toHaveLength(outcome === 'lost' ? 2 : 1);
});

test('an unconfirmed merge is never dispatched again', async () => {
  const { client, server } = setup(true);
  await client().publish('initial');
  server.fail = 'pr merge';
  await expect(client().conclude(pr, 'OK', true)).rejects.toBeInstanceOf(GitHubUnavailable);
  server.fail = '';
  await expect(client().conclude(pr, 'OK', true)).rejects.toBeInstanceOf(GitHubUnavailable);
  expect(server.writes.filter(w => w.command === 'pr merge')).toHaveLength(1);
});

test.each(['remote', 'repo view', 'pr list', 'ls-remote', 'rev-parse', 'init', 'label list'])(
  'exhausted %s lookup is retryable; later reconciliation completes without duplicate writes', async command => {
    const { client, server } = setup();
    server.fail = command;
    const publish = async () => client().conclude(await client().publish('initial'), 'OK', true);
    await expect(publish()).rejects.toBeInstanceOf(GitHubUnavailable);
    expect(vi.mocked(sleep).mock.calls.slice(-4).map(([ms]) => ms)).toEqual([1000, 2000, 4000, 8000]);
    server.fail = '';
    await publish();
    expect(server.writes.map(w => w.command)).toEqual(['push', 'pr create', 'label create', 'pr edit']);
  });

test('a fourth connection failure still permits success on the fifth lookup', async () => {
  const { client, server } = setup();
  server.fail = 'repo view';
  vi.mocked(sleep).mockImplementationOnce(async () => {}).mockImplementationOnce(async () => {})
    .mockImplementationOnce(async () => {}).mockImplementationOnce(async () => { server.fail = ''; });
  expect(await client().publish('initial')).toEqual(pr);
  expect(vi.mocked(sleep).mock.calls.slice(0, 4).map(([ms]) => ms)).toEqual([1000, 2000, 4000, 8000]);
});

test('checks the exact PR and new head before every change and again before merge', async () => {
  const { client, server } = setup(true);
  await client().publish('initial');
  await expect(client().conclude({ ...pr, number: 42 }, 'ok', true)).rejects.toThrow();
  server.push = upstream;
  await expect(client().conclude(pr, 'ok', true)).rejects.toThrow();
  server.push = server.fetch;
  server.rows[0]!.headRefOid = next;
  await expect(client().conclude(pr, 'ok', true)).rejects.toThrow();
  expect(server.writes.map(w => w.command)).toEqual(['push', 'pr create']);
  server.rows[0]!.headRefOid = sha;
  server.after = command => { if (command === 'pr edit') server.rows[0]!.headRefOid = next; };
  await expect(client().conclude(pr, 'ok', true)).rejects.toThrow();
  expect(server.writes.at(-1)!.command).toBe('pr edit');
});

test('rejects remote drift and an externally merged PR without a recorded approval', async () => {
  const { client, server } = setup(true);
  await client().publish('initial');
  server.head = next;
  await expect(client().conclude(pr, 'ok', true)).rejects.toThrow();
  server.rows[0]!.state = 'MERGED';
  await expect(client().publish('initial')).rejects.toThrow();
  await expect(client().conclude(pr, 'ok', true)).rejects.toThrow();
  expect(server.writes.map(w => w.command)).toEqual(['push', 'pr create']);
});

test('fails closed when a label or push cannot be confirmed, even with auto merge', async () => {
  const { client, server } = setup(true);
  server.fail = 'push';
  await expect(client().publish('initial')).rejects.toThrow();
  expect(server.writes.map(w => w.command)).toEqual(['push', 'push', 'push']);
  server.fail = 'label create';
  await client().publish('initial');
  await expect(client().conclude(pr, 'ok', true)).rejects.toThrow();
  expect(server.writes.at(-1)!.command).toBe('label create');
  expect(server.rows[0]!.body).toBe('initial');
});

test('startup prefers GH_TOKEN then GITHUB_TOKEN and never invokes gh when configured', async () => {
  const { signal } = new AbortController();
  exec.mockClear();
  expect(await publishingToken(signal)).toBe(secret);
  vi.stubEnv('GH_TOKEN', ' ');
  expect(await publishingToken(signal)).toBe('other-gh-credential');
  expect(exec).not.toHaveBeenCalled();
});

test.each(['success', 'failed', 'blank', 'multiline'])('startup uses a single noninteractive gh auth token lookup: %s', async mode => {
  vi.stubEnv('GH_TOKEN', '');
  vi.stubEnv('GITHUB_TOKEN', undefined);
  const output = { success: `${secret}\n`, failed: secret, blank: ' ', multiline: `private\n${secret}` }[mode];
  exec.mockReset().mockImplementationOnce((_cmd, _args, _opts, callback) => {
    callback(mode === 'failed' ? new Error('private') : null, output, 'private stderr');
    return {};
  });
  expect(await publishingToken(new AbortController().signal)).toBe(mode === 'success' ? secret : undefined);
  expect(exec).toHaveBeenCalledOnce();
  expect(exec).toHaveBeenCalledWith('/usr/bin/gh', ['auth', 'token', '--hostname', 'github.com', '--no-refresh'],
    expect.objectContaining({ timeout: 10_000, env: expect.objectContaining({ GH_PROMPT_DISABLED: '1' }) }), expect.any(Function));
  expect(exec.mock.calls[0]![2].env).not.toHaveProperty('GEMINI_API_KEY');
});

test.each([true, false])('startup retries transient gh errors only, with closed input and a fixed cap (recovered=%s)', async recovered => {
  vi.stubEnv('GH_TOKEN', '');
  vi.stubEnv('GITHUB_TOKEN', '');
  const end = vi.fn();
  exec.mockReset().mockImplementation((_cmd, _args, options, callback) => {
    expect(options.killSignal).toBe('SIGKILL');
    const success = recovered && exec.mock.calls.length === 3;
    callback(success ? null : { killed: true }, success ? secret : 'untrusted-partial');
    return { stdin: { on: () => ({ end }) } };
  });
  expect(await publishingToken(new AbortController().signal)).toBe(recovered ? secret : undefined);
  expect(exec).toHaveBeenCalledTimes(3);
  expect(end).toHaveBeenCalledTimes(3);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([250, 500]);
});

test('requires credentials, retries reads with backoff, hides raw errors and honors cancellation', async () => {
  const { client, server, controller, log } = setup();
  vi.stubEnv('GH_TOKEN', '');
  vi.stubEnv('GITHUB_TOKEN', '');
  await expect(client().publish('initial')).rejects.toThrow(/unsafe/);
  vi.stubEnv('GITHUB_TOKEN', secret);
  server.fail = 'repo view';
  await expect(client().publish('initial')).rejects.toThrow(/^GitHub transport unavailable$/);
  expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([1000, 2000, 4000, 8000]);
  expect(log.mock.calls).toEqual([1, 2, 3, 4, 5].map(n => [`GitHub transport: gh lookup failed (attempt ${n}/5)`]));
  server.fail = '';
  server.after = command => { if (command === 'repo view') controller.abort(); };
  await expect(client().publish('initial')).rejects.toThrow(/abort/i);
  expect(server.writes).toEqual([]);
});
