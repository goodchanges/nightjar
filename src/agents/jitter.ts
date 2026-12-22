import { randomInt } from 'node:crypto';

/** Millisecond offset below the window, or zero for an empty window. */
export function jitter(windowMs: number) {
  return randomInt(Math.max(1, Math.ceil(windowMs)));
}
