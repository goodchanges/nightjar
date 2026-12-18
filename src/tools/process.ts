import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../log/hash.ts';

const disk = '/var/tmp';
const supervisor = fileURLToPath(new URL('./group.py', import.meta.url));
const gib = 1024 ** 3;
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
): Promise<void> {
  for (let delay = 1000; ; delay = Math.min(delay * 2, 60_000)) {
    signal.throwIfAborted();
    const { diskBytes, memoryBytes } = measure();
    const reasons = [];
    if (diskBytes < minimum.diskBytes) reasons.push(`free disk ${(diskBytes / gib).toFixed(2)} GiB < 10 GiB`);
    if (memoryBytes < minimum.memoryBytes) reasons.push(`available memory ${(memoryBytes / gib).toFixed(2)} GiB < 1.5 GiB`);
    if (!reasons.length) return;
    log(`waiting for resources: ${reasons.join(', ')}`);
    await sleep(delay, undefined, { signal });
  }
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

// Only while holding this workspace's writer lock. Pipe EOF normally killed these
// groups already. Confirm ownership by private HOME and supervisor, never a stored PID.
export function recoverRuns(root: string): number {
  const key = prefix(root);
  const stale = readdirSync(disk, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name.startsWith(key)).map(d => join(disk, d.name));
  if (!stale.length) return 0;
  const homes = new Set(stale.map(dir => `HOME=${join(dir, 'home')}`));
  for (const pid of readdirSync('/proc').filter(name => /^\d+$/.test(name))) {
    let owned: boolean;
    try {
      if (!readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').includes(supervisor)) continue;
      owned = readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').some(entry => homes.has(entry));
    } catch { continue; } // exited, or belongs to another user
    if (owned) killGroup(Number(pid));
  }
  for (const dir of stale) rmSync(dir, { recursive: true, force: true });
  return stale.length;
}

function execute(
  { python, signal }: ProcessContext, dir: string, timeoutMs: number,
): Promise<Execution> {
  const env = {
    PATH: `${dirname(python)}:/usr/bin:/bin`, HOME: join(dir, 'home'), TMPDIR: join(dir, 'tmp'),
    LANG: 'C.UTF-8', PYTHONDONTWRITEBYTECODE: '1',
  };
  return new Promise(resolve => {
    let timedOut = false;
    const child = execFile(python, ['-I', '-S', '-B', supervisor], {
      cwd: dir, env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    }, (error, stdout, stderr) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      const code = error ? error.code : 0;
      resolve({ code: typeof code === 'number' ? code : null, stdout, stderr, timedOut });
    });
    const stop = () => {
      if (child.pid) killGroup(child.pid);
      child.kill('SIGKILL'); // also covers the short window before setsid()
    };
    const timer = setTimeout(() => { timedOut = true; stop(); }, timeoutMs);
    signal.addEventListener('abort', stop, { once: true });
    child.once('exit', () => { if (child.pid) killGroup(child.pid); });
  });
}

export async function withProcess<T>(
  context: ProcessContext, timeoutMs: number, job: Job,
  read: (result: Execution, dir: string) => T,
): Promise<T> {
  await waitForCapacity(context);
  context.signal.throwIfAborted();
  const dir = mkdtempSync(join(disk, prefix(context.root)));
  try {
    mkdirSync(join(dir, 'home'), { mode: 0o700 });
    mkdirSync(join(dir, 'tmp'), { mode: 0o700 });
    // The configured policy is independent of the job. Stdin carries no data: EOF means we died.
    const { cwd, files, args, maxCount } = context;
    const privateFile = { mode: 0o600, flag: 'wx' };
    writeFileSync(join(dir, 'target.json'), JSON.stringify({ cwd, files, args, maxCount }), privateFile);
    writeFileSync(join(dir, 'request.json'), JSON.stringify({ workspace: dir, job }), privateFile);
    const result = await execute(context, dir, timeoutMs);
    context.signal.throwIfAborted();
    return read(result, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
