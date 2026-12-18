import { execFile } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

export async function commitOf(repo: string, signal: AbortSignal): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(200 * 2 ** attempt, undefined, { signal });
    signal.throwIfAborted();
    try {
      const { stdout } = await promisify(execFile)('git', ['rev-parse', '--verify', 'HEAD'], {
        cwd: repo, timeout: 5000, signal, env: { PATH: '/usr/bin:/bin', GIT_TERMINAL_PROMPT: '0' },
      });
      const sha = stdout.trim();
      if (/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha)) return sha;
    } catch { signal.throwIfAborted(); }
  }
  throw new Error('Cannot read target commit');
}
