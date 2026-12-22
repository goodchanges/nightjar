import { lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';

export function isPrivateDirectory(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  return stat?.isDirectory() === true && stat.uid === process.getuid!()
    && (stat.mode & 0o7777) === 0o700 && realpathSync(path) === resolve(path);
}

/** Create one directory, never repair permissions on an existing or redirected path. */
export function privateDirectory(path: string) {
  const dir = resolve(path);
  try {
    mkdirSync(dir, { mode: 0o700 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  if (!isPrivateDirectory(dir)) throw new Error('Expected a private directory owned by this user with mode 0700');
  return dir;
}
