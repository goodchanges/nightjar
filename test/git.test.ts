import { expect, test } from 'vitest';
import { git } from '../src/tools/git.ts';
import { checkout } from './repair-helpers.ts';

test('unattended Git closes stdin, refuses editors and still returns command output', async () => {
  const { repo, commitSha } = checkout();
  const { signal } = new AbortController();
  expect(await git(repo, signal, ['hash-object', '--stdin'])).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391\n');
  expect(await git(repo, signal, ['var', 'GIT_EDITOR'])).toBe('/bin/false\n');
  expect(await git(repo, signal, ['rev-parse', 'HEAD'])).toBe(commitSha + '\n');
  await expect(git(repo, AbortSignal.abort(), ['status'])).rejects.toMatchObject({ name: 'AbortError' });
});
