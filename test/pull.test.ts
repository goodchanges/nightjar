import { expect, test, vi } from 'vitest';
import { initialEvidence } from '../src/agents/trials.ts';
import { pullBody, pullTitle } from '../src/report/pull.ts';
import { survival } from '../src/report/survival.ts';
import type { Finding } from '../src/state/scout.ts';
import { brief } from './repair-helpers.ts';

const members: Finding[] = Array.from({ length: 8 }, (_, i) => ({
  testId: `tests/unit/test_login_rate_limit_split.py::test_limit_${i}`, failures: 2, runs: 4,
  failingSeeds: [17, 23], signatures: ['AssertionError'], kind: 'order-dependent', commitSha: 'a'.repeat(40),
  lower95: 0, upper95: 1, rate: 0.5,
}));

test('the survival estimate handles missing evidence and extremely long streaks without underflow', () => {
  expect(survival(0.15, 0)).toBe('unknown');
  expect(survival(undefined, 3)).toBe('unknown');
  expect(survival(0.5, 10_000)).toContain('1 in 10^3010.');
  expect(survival(1, 1)).toContain('the one run would be about zero.');
  expect(survival(0.05, 1)).toContain('the one run would be about 95%.');
});

test('PR odds use short cells and a single full example for all group members', () => {
  const rows = members.map(member => ({ ...member, lower95: 0.15 }));
  const proof = initialEvidence(rows);
  for (const count of proof.counts) count.passes = 230;
  const body = pullBody(rows, brief, proof);
  expect(body.match(/\| about 1 in 10\^16 \|/g)).toHaveLength(8);
  expect(body.match(/If the test were still broken/g)).toHaveLength(1);
  expect(body.indexOf('If the test were still broken')).toBeGreaterThan(body.lastIndexOf('| 17, 23 |'));
});

test('the title describes the tests rather than the repair branch, with singular and plural forms', () => {
  expect(pullTitle(members, brief)).toBe('Nightjar: fix 8 flaky tests in test_login_rate_limit_split.py (shared-state)');
  expect(pullTitle(members.slice(0, 1), { ...brief, rootCause: 'ordering' }))
    .toBe('Nightjar: fix 1 flaky test in test_login_rate_limit_split.py (ordering)');
  const long = { ...members[0]!, testId: `tests/${'a'.repeat(300)}.py::test` };
  expect(pullTitle([long], brief)).toMatch(/^Nightjar: fix 1 flaky test in a+… \(shared-state\)$/);
});

test('a diagnosis with Python names renders real Markdown code spans, never JSON escapes', () => {
  const hypothesis = 'Stub `services.channel_login_limit` in the `auth_module` fixture.';
  const proof = initialEvidence(members);
  proof.baseline = ['test.py::test_a[`value`|x]', 'test.py::test_b``', 'token=secret', 'synthetic-secret'];
  vi.stubEnv('GH_TOKEN', 'synthetic-secret');
  try {
    const body = pullBody(members, { ...brief, hypothesis }, proof);
    expect(body).toContain(`Detective hypothesis (shared-state): ${hypothesis}`);
    expect(body).not.toContain('\\u00');
    expect(body).not.toContain('secret');
    expect(body).toContain('``test.py::test_a[`value`\\|x]``');
    expect(body).toContain('``` test.py::test_b`` ```');
    for (const member of members) expect(body).toContain(member.testId);
  } finally { vi.unstubAllEnvs(); }
});

test('untrusted prose cannot insert a new heading, HTML tag or Markdown link', () => {
  const proof = initialEvidence(members);
  const body = pullBody(members, { ...brief, hypothesis: 'bad\n# forged\n<img src=x> [click](example)' }, proof);
  expect(body).not.toMatch(/\n# forged|<img|\[click\]\(example\)/);
});

test('a very noisy survey stays below 60,000 characters and cuts at a complete line', () => {
  const proof = initialEvidence(members);
  proof.stages.push({ name: 'shuffled', passed: true, runs: 20, seeds: [101, 102] });
  proof.baseline = Array.from({ length: 3000 }, (_, i) => `tests/unit/test_server.py::test_${i}`);
  const body = pullBody(members, brief, proof, 'OK');
  expect(body.length).toBeLessThan(60_000);
  expect(body).toContain('shuffled: passed (20; seeds: 101, 102)');
  expect(body).toContain('SonarQube PR gate: `OK`');
  for (const member of members) expect(body).toContain(member.testId);
  expect(body).toMatch(/test_\d+`\n\n_Additional evidence omitted for size\./);
});
