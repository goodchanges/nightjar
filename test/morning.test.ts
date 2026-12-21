import { expect, test } from 'vitest';
import { emptyHead } from '../src/log/events.ts';
import { morningReport } from '../src/report/morning.ts';

test('brief authors are listed per test without leaking credentials or allowing a forged report line', () => {
  const report = morningReport(emptyHead, [
    { testId: 'test_a.py::test_x[token=private]', model: 'gemini-3.8-flash' },
    { testId: 'test_b.py::test_y`\r\n# extra\u2028line', model: 'gemini-3.5-flash-lite' },
  ]);
  expect(report).not.toMatch(/private|\n# extra|\u2028/);
  expect(report.split('\n').slice(-3)).toEqual([
    '## Detective briefs',
    '- `test_a.py::test_x[[REDACTED]` — `gemini-3.8-flash`',
    '- `test_b.py::test_y\\u0060  # extra line` — `gemini-3.5-flash-lite`',
  ]);
});
