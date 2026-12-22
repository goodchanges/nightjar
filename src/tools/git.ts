import { execFile } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

export async function git(repo: string, signal: AbortSignal, args: string[]): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(200 * 2 ** attempt, undefined, { signal });
    signal.throwIfAborted();
    try {
      const run = promisify(execFile)('/usr/bin/git', ['--literal-pathspecs', ...args], {
        cwd: repo, timeout: 15_000, killSignal: 'SIGKILL', signal, maxBuffer: 8 * 1024 ** 2,
        env: { PATH: '/usr/bin:/bin', GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '/bin/false', GIT_EDITOR: '/bin/false' },
      });
      // No local operation takes input. Even a helper reading stdin must see EOF immediately.
      run.child.stdin?.on('error', () => {}).end();
      return (await run).stdout;
    } catch (error) {
      signal.throwIfAborted();
      // --no-index reports differences with exit 1, even when the patch was read successfully.
      if (args[0] === 'diff' && args.includes('--no-index') && error instanceof Error
          && 'code' in error && error.code === 1 && 'stdout' in error && typeof error.stdout === 'string') {
        return error.stdout;
      }
    }
  }
  throw new Error('Git operation failed');
}

export async function commitOf(repo: string, signal: AbortSignal): Promise<string> {
  const sha = (await git(repo, signal, ['rev-parse', '--verify', 'HEAD']).catch(() => '')).trim();
  signal.throwIfAborted();
  if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha)) throw new Error('Cannot read target commit');
  return sha;
}
