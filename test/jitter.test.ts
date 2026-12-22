import { randomInt } from 'node:crypto';
import { expect, test, vi } from 'vitest';
import { jitter } from '../src/agents/jitter.ts';

vi.mock('node:crypto', () => ({ randomInt: vi.fn((upper: number) => upper - 1) }));

test.each([[0, 0], [0.5, 0], [1, 0], [10.1, 10], [3000, 2999], [12_000, 11_999]])(
  'a %d ms window uses an exclusive, positive crypto bound and permits an offset of %d ms', (window, last) => {
    expect(jitter(window)).toBe(last);
    expect(randomInt).toHaveBeenLastCalledWith(last + 1);
  },
);
