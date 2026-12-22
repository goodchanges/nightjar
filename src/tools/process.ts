import { execFile } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../log/hash.ts';
import { isPrivateDirectory, privateDirectory } from './private-directory.ts';

const disk = '/var/tmp';
const supervisor = fileURLToPath(new URL('./group.py', import.meta.url));
const gib = 1024 ** 3;
const groupExitMs = 10_000;
type Infra = { infra: string };
export type Resources = { diskBytes: number; memoryBytes: number };
const minimum: Resources = { diskBytes: 10 * gib, memoryBytes: 1.5 * gib };
export type ProcessContext = {
  root: string; python: string; cwd: string; signal: AbortSignal; log: (message: string) => void;
  files: string[]; args: string[]; maxCount: number;
};
export type PytestJob = { seed: number } | { testId: string; count: number } | { pair: readonly [string, string] };
type Job = PytestJob | { order: string[]; victim: string };
export type Execution = { code: number | null; stdout: string; stderr: string; timedOut: boolean };

function resources(): Resources {
  const fs = statfsSync(disk);
  if (fs.type === 0x01021994) throw new Error('Refusing tmpfs for pytest');
  const available = /^MemAvailable:\s+(\d+) kB/m.exec(readFileSync('/proc/meminfo', 'utf8'));
  if (!available) throw new Error('Cannot measure available memory');
  return { diskBytes: fs.bavail * fs.bsize, memoryBytes: Number(available[1]) * 1024 };
}

export async function waitForCapacity(
  { signal, log }: Pick<ProcessContext, 'signal' | 'log'>, measure = resources,
): Promise<Infra | undefined> {
  // Admission is outside the supervisor's execution timeout. Never strand a night here.
  let remaining = 60_000;
  for (let delay = 1000; ; delay *= 2) {
    signal.throwIfAborted();
    const { diskBytes, memoryBytes } = measure();
    const reasons = [];
    if (diskBytes < minimum.diskBytes) reasons.push(`free disk ${(diskBytes / gib).toFixed(2)} GiB < 10 GiB`);
    if (memoryBytes < minimum.memoryBytes) reasons.push(`available memory ${(memoryBytes / gib).toFixed(2)} GiB < 1.5 GiB`);
    if (!reasons.length) return;
    if (!remaining) {
      const infra = `pytest resource wait expired: ${reasons.join(', ')}`;
      log(infra);
      return { infra };
    }
    log(`waiting for resources: ${reasons.join(', ')}`);
    const wait = Math.min(delay, remaining);
    await sleep(wait, undefined, { signal });
    remaining -= wait;
  }
}

// Keep large pytest outputs on disk, outside the checkout. Other users must not be
// able to rename the private parent out from under a running supervisor.
function pytestDirectory() {
  const volume = lstatSync(disk);
  if (!volume.isDirectory() || volume.uid !== 0 || ((volume.mode & 0o022) && !(volume.mode & 0o1000))) {
    throw new Error('Unsafe pytest scratch volume');
  }
  return privateDirectory(join(disk, `nightjar-pytest-${process.getuid!()}`));
}

function prefix(root: string) {
  return `nightjar-${process.getuid!()}-${sha256(realpathSync(root))}-`;
}

function killGroup(pid: number) {
  try {
    process.kill(-pid, 'SIGKILL');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
  }
}

function pids() {
  return readdirSync('/proc').filter(name => /^\d+$/.test(name)).map(Number);
}

function liveProcess(pid: number) {
  let stat: string;
  try {
    stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code === 'ENOENT' || code === 'ESRCH') return; // exited since readdir
    throw error;
  }
  // The parenthesized command can contain spaces and ')' characters. Fields 3–6
  // are state, parent, process group and session. Reparenting doesn't change the group.
  const [state, , group, session] = stat.slice(stat.lastIndexOf(')') + 2).split(' ', 4);
  if (state !== 'Z') return { group: Number(group), session: Number(session) };
}

async function drainGroup(group: number): Promise<Infra | undefined> {
  const deadline = performance.now() + groupExitMs;
  try {
    killGroup(group);
    while (pids().some(pid => liveProcess(pid)?.group === group)) {
      const remaining = deadline - performance.now();
      if (remaining <= 0) return { infra: 'process group did not exit' };
      killGroup(group);
      await sleep(Math.min(25, remaining));
    }
  } catch {
    return { infra: 'cannot verify process group exit' };
  }
}

function usesWorkspace(pid: number, leader: boolean, stale: Set<string>) {
  try {
    if (leader && !readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').includes(supervisor)) return false;
    const env = readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0');
    const home = env.find(entry => entry.startsWith('HOME='))?.slice(5);
    if (!home || !stale.has(dirname(home))) return false;
    if (leader) return home === join(dirname(home), 'home');
    // After EOF the leader may already be gone. Require both private paths;
    // pollution probes use separate sibling directories in the same workspace.
    const tmp = env.find(entry => entry.startsWith('TMPDIR='))?.slice(7);
    return tmp !== undefined && dirname(tmp) === dirname(home);
  } catch { return false; } // exited, or belongs to another user
}

function staleGroups(stale: Set<string>) {
  const groups = new Set<number>();
  for (const pid of pids()) {
    const member = liveProcess(pid);
    if (!member || member.group <= 1 || member.group !== member.session || groups.has(member.group)) continue;
    const leader = pid === member.group;
    if (!leader && liveProcess(member.group)) continue; // only the supervisor can identify a live session
    if (usesWorkspace(pid, leader, stale)) groups.add(member.group);
  }
  return groups;
}

// Only while holding this workspace's writer lock. Never signal a stored PID.
export async function recoverRuns(root: string, log?: ProcessContext['log']): Promise<number> {
  const key = prefix(root);
  // Older interrupted shifts left their workspaces directly on the volume. Only
  // recognize real, private directories with our complete workspace name in either layout.
  const stale = [pytestDirectory(), disk].flatMap(parent => readdirSync(parent, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name.startsWith(key) && /^[A-Za-z0-9]{6}$/.test(d.name.slice(key.length)))
    .map(d => join(parent, d.name)).filter(isPrivateDirectory));
  if (!stale.length) return 0;
  const groups = staleGroups(new Set(stale));
  const failures = await Promise.all([...groups].map(drainGroup));
  const failure = failures.find(result => result !== undefined);
  if (failure) {
    log?.(failure.infra);
    throw new Error(failure.infra);
  }
  for (const dir of stale) rmSync(dir, { recursive: true, force: true });
  return stale.length;
}

async function execute(
  { python, signal }: ProcessContext, dir: string, timeoutMs: number,
): Promise<Execution | Infra | 'not-started'> {
  const env = {
    PATH: `${dirname(python)}:/usr/bin:/bin`, HOME: join(dir, 'home'), TMPDIR: join(dir, 'tmp'),
    LANG: 'C.UTF-8', PYTHONDONTWRITEBYTECODE: '1',
  };
  let timedOut = false;
  const ending = Promise.withResolvers<void>();
  const output = Promise.withResolvers<Execution | undefined>();
  let transient = false;
  const child = execFile(python, ['-I', '-S', '-B', supervisor], {
    cwd: dir, env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  }, (error, stdout, stderr) => {
    const code = error ? error.code : 0;
    transient = code === 'EAGAIN' || code === 'ENOMEM';
    output.resolve({ code: typeof code === 'number' ? code : null, stdout, stderr, timedOut });
    ending.resolve(); // spawn errors need not emit exit
  });
  const stop = () => {
    child.kill('SIGKILL'); // also covers the short window before setsid()
    ending.resolve();
  };
  const timer = setTimeout(() => { timedOut = true; stop(); }, timeoutMs);
  signal.addEventListener('abort', stop, { once: true });
  child.once('exit', () => ending.resolve());
  await ending.promise;
  clearTimeout(timer);
  signal.removeEventListener('abort', stop);

  if (transient && child.pid === undefined) return 'not-started';

  // A descendant can keep execFile's pipes open after exit. Start cleanup now,
  // bounding the wait for output concurrently, even on cancellation.
  const pipeTimer = setTimeout(() => output.resolve(undefined), groupExitMs);
  try {
    const failure = child.pid === undefined ? undefined : await drainGroup(child.pid);
    if (!failure) {
      const result = await output.promise;
      if (result) return result;
    }
    child.stdin?.destroy();
    child.stdout?.destroy();
    child.stderr?.destroy();
    child.unref();
    return failure ?? { infra: 'supervisor output did not close' };
  } finally {
    clearTimeout(pipeTimer);
  }
}

export async function withProcess<T>(
  context: ProcessContext, timeoutMs: number, job: Job,
  read: (result: Execution, dir: string) => T,
): Promise<T | Infra> {
  const unavailable = await waitForCapacity(context);
  if (unavailable) return unavailable;
  context.signal.throwIfAborted();
  const dir = mkdtempSync(join(pytestDirectory(), prefix(context.root)));
  let remove = true;
  try {
    mkdirSync(join(dir, 'home'), { mode: 0o700 });
    mkdirSync(join(dir, 'tmp'), { mode: 0o700 });
    // The configured policy is independent of the job. Stdin carries no data: EOF means we died.
    const { cwd, files, args, maxCount } = context;
    const privateFile = { mode: 0o600, flag: 'wx' };
    writeFileSync(join(dir, 'target.json'), JSON.stringify({ cwd, files, args, maxCount }), privateFile);
    writeFileSync(join(dir, 'request.json'), JSON.stringify({ workspace: dir, job }), privateFile);
    let result = await execute(context, dir, timeoutMs);
    if (result === 'not-started') {
      // Safe even during verification: no supervisor PID, so no test could have run.
      context.log('pytest supervisor could not start; retry in 250 ms');
      await sleep(250, undefined, { signal: context.signal });
      const blocked = await waitForCapacity(context);
      if (blocked) return blocked;
      context.signal.throwIfAborted();
      result = await execute(context, dir, timeoutMs);
      if (result === 'not-started') return { infra: 'pytest supervisor launch failed twice' };
    }
    if ('infra' in result) {
      remove = false; // A survivor may still be using this workspace. Leave it for recovery.
      context.log(result.infra);
      return result;
    }
    context.signal.throwIfAborted();
    return read(result, dir);
  } finally {
    if (remove) rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
