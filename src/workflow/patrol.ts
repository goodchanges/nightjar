import { investigate } from '../agents/detective.ts';
import { fix } from '../agents/fixer.ts';
import { classify, patrolSeed, type Scout } from '../agents/scout.ts';
import { recheckPending, verify } from '../agents/verifier.ts';
import type { Night } from '../night.ts';
import { git } from '../tools/git.ts';

const minute = 60_000;
const day = 1440 * minute;

/** The first local cutoff on or after the original start minute, never tomorrow on a late restart.
 * A skipped wall time ends at the jump; a repeated one ends on its first occurrence. */
export function deadline(created: string, timeZone: string, end: string): number {
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric',
    day: 'numeric', hour: 'numeric', minute: 'numeric' });
  function wallTime(ms: number) {
    const parts = Object.fromEntries(clock.formatToParts(ms).map(p => [p.type, Number(p.value)]));
    return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!);
  }
  const start = Math.floor(Date.parse(created) / minute) * minute;
  const local = wallTime(start);
  const [hour, mins] = end.split(':').map(Number);
  const today = Math.floor(local / day) * day + (hour! * 60 + mins!) * minute;
  const cutoff = today < local ? today + day : today;
  for (let ms = start; ms <= start + 2 * day; ms += minute) {
    if (wallTime(ms) >= cutoff) return ms;
  }
  throw new Error('Cannot determine shift deadline');
}

async function onBase({ target, config }: Scout) {
  const status = await git(target.repo, target.signal, ['status', '--porcelain=v1', '--branch', '-z']).catch(error => {
    if (!target.signal.aborted) target.log('patrol refused: cannot read Git status after three attempts');
    throw error;
  });
  const [header, ...changes] = status.split('\0');
  return header?.split('...', 1)[0] === `## ${config.baseBranch}` && !changes.some(Boolean);
}

export function shiftCutoff({ config, ledger }: Scout) {
  return config.shiftEnd === null ? 0 : deadline(ledger.shift.progress().created, config.timezone, config.shiftEnd);
}

export async function patrol(scout: Scout & { night: Night; nightId: string }) {
  const { target, config, commitSha, ledger, night, nightId } = scout;
  if (config.shiftEnd === null) return;
  const until = shiftCutoff(scout);
  const last = ledger.scout.lastPatrol(commitSha, target.selector);
  let index = last ?? 1;
  // A crash between committing a seed and completing its handoffs leaves the same cursor.
  // The iteration and each downstream decision are independently replay-safe, even past cutoff.
  if (last && ledger.effects.get<boolean>(`patrol:${last}`)) index++;
  while (index === last || Date.now() < until) {
    target.signal.throwIfAborted();
    if (!await onBase(scout)) {
      target.log('patrol refused: expected a clean base branch');
      return;
    }
    if (Date.now() < until) await recheckPending(scout, nightId, { until, final: false });
    if (index !== last && Date.now() >= until) break;
    const key = `patrol:${index}`;
    ledger.effects.start(key, 'patrol');
    await patrolSeed(scout, index);
    await classify(scout);
    await investigate(night, target);
    await fix(scout, nightId);
    await verify(scout, nightId);
    ledger.effects.finish(key, true);
    index++;
  }
}
