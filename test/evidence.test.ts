import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { buildPrompt } from '../src/agents/prompt.ts';
import { collectEvidence, type DetectiveInput } from '../src/tools/evidence.ts';
import { Sonar } from '../src/tools/sonar.ts';
import { file, project, testId } from './repair-helpers.ts';

const unit = 'tests/unit/conftest.py';
const parent = 'tests/conftest.py';
const polluter = 'tests/other/test_polluter.py';

function evidenceRepo() {
  const { target, git, repo, finding } = project();
  const sonar = new Sonar('fork', { branch: 'main' });
  vi.spyOn(sonar, 'openIssues').mockResolvedValue({ ok: true, value: [] });
  mkdirSync(join(repo, 'tests/other'));
  target.files.push('other/test_polluter.py');
  const write = (name: string, content: string) => writeFileSync(join(repo, name), content);
  const collect = () => {
    git('add', '--', 'tests');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Fixture dependencies');
    const record = { ...finding, commitSha: git('rev-parse', 'HEAD'),
      testId: 'unit/test_order.py::TestSelected::test_victim[case::a]', polluter: 'other/test_polluter.py::test_polluter' };
    return collectEvidence(target, record, [], sonar);
  };
  return { write, collect };
}

test('selects only applicable fixture definitions and imports, including indirect and autouse dependencies, without executing code', async () => {
  const { write, collect } = evidenceRepo();
  write(parent, `import pytest as pt
from pathlib import Path as P
import unrelated_module
raise RuntimeError('must never run')
@pt.fixture
def base(): return P('data')
@pt.fixture
def api(): return 'overridden'
@pt.fixture
def polluter_only(): return 'polluter fixture'
@pt.fixture
def local(): return 'shadowed by test module'
@pt.fixture
def value(): return 'direct parameter only'
@pt.fixture
def indirect(): return 'indirect parameter'
@pt.fixture
def declared(): return 'module usefixtures'
@pt.fixture
def unused(): return '${'x'.repeat(35_000)}'
`);
  write(unit, `from pytest import fixture as provide
@provide(name='api')
async def endpoint(base): return base
@provide(autouse=True)
def clean(request): return request.getfixturevalue('lazy')
@provide
def lazy(): return 'late lookup'
@provide
def explicit(): return 'decorator fixture'
@provide
def polluter_only(): return 'wrong directory'
@provide
def unused(): return 'different test'
`);
  write(file, `import pytest
pytestmark = pytest.mark.usefixtures('declared')
@pytest.fixture
def local(api): return api
class TestOther:
    def test_victim(self, unused): pass
@pytest.mark.usefixtures('explicit')
class TestSelected:
    @pytest.mark.parametrize('value,indirect', [(1,2)], indirect=['indirect'])
    async def test_victim(self, local, value, *, indirect): assert local
`);
  write(polluter, `def test_polluter(polluter_only): assert polluter_only`);
  const evidence = await collect();
  expect(evidence.fixtures.map(row => row.file)).toEqual([parent, unit]);
  const text = evidence.fixtures.map(row => row.source).join('\n');
  for (const fragment of ['import pytest as pt', 'from pathlib import Path as P', 'def base(', 'def polluter_only(',
    'from pytest import fixture as provide', "@provide(name='api')", 'async def endpoint(', 'def clean(', 'def lazy(',
    'def explicit(', 'def declared(', 'def indirect(', 'polluter fixture']) expect(text).toContain(fragment);
  expect(text).not.toMatch(/def value\(|def unused\(|unrelated_module|overridden|wrong directory|shadowed|must never run/);
  expect(evidence.test.source).toContain('class TestOther:');
  expect(evidence.polluter?.source).toContain('def test_polluter(');
});

test('follows a same-name parent fixture once and terminates dependency cycles', async () => {
  const { write, collect } = evidenceRepo();
  write(parent, 'import pytest\n@pytest.fixture\ndef client(): return "parent"');
  write(unit, `import pytest
@pytest.fixture
def client(client, other): return client
@pytest.fixture
def other(client): return client`);
  write(file, 'class TestSelected:\n    def test_victim(self, client): assert client');
  write(polluter, 'def test_polluter(): pass');
  const { fixtures } = await collect();
  expect(fixtures).toHaveLength(2);
  expect(fixtures[0]!.source).toContain('return "parent"');
  expect(fixtures[1]!.source.match(/def client/g)).toHaveLength(1);
});

test.each([13_091, 90_000])('caps the escaped prompt including instructions and correction with a %i-character test', length => {
  const { finding } = project();
  const testSource = `${'x'.repeat(length)}\ndef test_victim(): assert ready`;
  const escape = '\n"\\🔑'.repeat(12_000);
  const evidence: DetectiveInput = {
    finding: { ...finding, evidence: [escape], signatures: [escape] }, test: { file, source: testSource },
    polluter: { file: polluter, source: `${escape}\ndef test_prepare(): return True` },
    fixtures: [parent, unit].map(file => ({ file, source: `def selected():\n    return '${escape}'` })),
    tracebacks: [escape, escape, escape], gitLog: escape,
    sonar: [{ file, issues: { ok: true, value: [
      { key: 'A', rule: 'python:check', message: escape, component: file, issueStatus: 'OPEN' },
    ] } }],
  };
  const instructions = 'system'.repeat(300);
  const { prompt, sizes } = buildPrompt(evidence, instructions, 'Fix fields: evidence, confidence')!;
  expect(instructions.length + prompt.length).toBeLessThanOrEqual(40_000);
  expect(sizes).toContain(`total=${instructions.length + prompt.length}`);
  expect(sizes).toMatch(/^prompt chars: \w+=\d+(?: \w+=\d+)*$/);
  expect(sizes).toContain('fixture2=');
  const data = JSON.parse(prompt);
  expect(data.finding.testId).toBe(testId);
  expect(data.test.source).toContain('def test_victim(');
  if (length === 13_091) expect(data.test.source).toBe(testSource);
  expect(data.polluter.source).toContain('def test_prepare(');
  expect(data.correction).toContain('confidence');
  expect(evidence.gitLog).toBe(escape);
});
