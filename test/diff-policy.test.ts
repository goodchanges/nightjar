import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { checkDiff, reviewWorktree, type Reason } from '../src/guardrails/diff-policy.ts';
import { checkout, file } from './repair-helpers.ts';

// Use Git itself for the patch, including real hunk ranges, headers and context.
function sample() {
  const { repo, git, commitSha, python } = checkout();
  const source = readFileSync(join(repo, file), 'utf8');
  const change = (from: string, to: string) => {
    expect(source).toContain(from);
    writeFileSync(join(repo, file), source.replace(from, to));
    return git('diff', '--no-renames', '-U1000', 'HEAD');
  };
  const inspect = (paths: string[]) => reviewWorktree(repo, commitSha, paths, new AbortController().signal, python);
  return { repo, git, change, inspect };
}

const decorators: [string, Reason][] = [
  ['@pytest.mark.skip', 'skip'], ['@pytest.mark.skipif(True, reason="not today")', 'skipif'],
  ['@pytest.mark.xfail(strict=True)', 'xfail'], ['@flaky', 'flaky'], ['@pytest.mark.flaky(reruns=2)', 'flaky'],
  ['@flaky(max_runs=2)', 'flaky'], ['from pytest import mark as p\n@p.xfail', 'xfail'],
];
test.each(decorators)('rejects an added %s, without rejecting existing decorators', async (decorator, reason) => {
  const { change } = sample();
  const diff = change('def test_victim', `${decorator}\ndef test_victim`);
  const verdict = await checkDiff(diff, [file]);
  expect(verdict.reasons).toContain(reason);
  expect(verdict.locations).toContainEqual({ reason, path: file, line: decorator.includes('\n') ? 15 : 14 });
});

test.each(['pytest-rerunfailures>=10', 'addopts = --reruns 3', 'reruns=2', 'retries: 3', '"retries": 4'])(
  'rejects added rerun dependencies and retry configuration: %s', async line => {
    const { repo, inspect } = sample();
    appendFileSync(join(repo, 'tests/unit/pytest.ini'), `\n${line}\n`);
    expect((await inspect(['tests/unit/pytest.ini'])).reasons).toContain('reruns');
  },
);

test('rejects deleted tests even if replaced by another test and no assertion count changed', async () => {
  const { change } = sample();
  const diff = change('def test_victim', 'async def test_other');
  expect(await checkDiff(diff, [file])).toEqual({ ok: false, reasons: ['test-removed'],
    locations: [{ reason: 'test-removed', path: file, line: 14 }] });
});

test('counts asserts per test across multi-line expressions, not strings, comments or a sibling gain', async () => {
  const { change } = sample();
  const diff = change('state.append(1)\n\n\ndef test_victim():\n    assert not state',
    'state.append(1)\n    assert (\n        state\n    )\n\n\ndef test_victim():\n    "assert not state"  # assert state');
  expect(await checkDiff(diff, [file])).toEqual({ ok: false, reasons: ['assertions-reduced'],
    locations: [{ reason: 'assertions-reduced', path: file, line: 15 }] });
});

test('moving an assert to a nested helper does not preserve the original test assertion', async () => {
  const { change } = sample();
  const diff = change('assert not state', 'def helper():\n        assert not state');
  expect((await checkDiff(diff, [file])).reasons).toContain('assertions-reduced');
});

test('an assertion reduction hidden in a partial hunk inside an async class test is rejected', async () => {
  const diff = `diff --git a/test_x.py b/test_x.py
--- a/test_x.py
+++ b/test_x.py
@@ -24,3 +24,2 @@ class TestX:
     async def test_y(self):
-        assert value
         assert other`;
  const verdict = await checkDiff(diff, ['test_x.py']);
  expect(verdict.reasons).toContain('assertions-reduced');
  expect(verdict.locations).toEqual([{ reason: 'assertions-reduced', path: 'test_x.py', line: 25 }]);
});

test.each(['time.sleep(0.5)', 'await asyncio.sleep(0.5)', 'client.get(timeout=0.5)',
  'TIMEOUT_SECONDS = 0.5', 'timeout: float = 0.5', '@pytest.mark.timeout(0.5)'])('rejects only raising %s', async line => {
  const { repo, git } = sample();
  const path = join(repo, file);
  const original = `${line}\nasync def test_wait():\n    assert ready\n`;
  writeFileSync(path, original);
  git('add', '--', file);
  writeFileSync(path, original.replace('0.5', '2') + '# not a fix\n');
  expect((await checkDiff(git('diff'), [file])).reasons).toContain('only-wait-increased');
});

test('a timeout increase accompanied by a real fix, or a decrease alone, is not an increase-only patch', async () => {
  const { repo, git } = sample();
  const path = join(repo, file);
  const before = 'def test_wait():\n    sleep(5)\n    assert ready\n';
  writeFileSync(path, before);
  git('add', '--', file);
  for (const code of ['wait_for_signal()\n    sleep(6)', 'sleep(1)']) {
    writeFileSync(path, before.replace('sleep(5)', code));
    expect(await checkDiff(git('diff'), [file])).toEqual({ ok: true, reasons: [] });
  }
});

test('evaluates every file, including staged and untracked files; never stages the latter', async () => {
  const { change, git, repo, inspect } = sample();
  const diff = change('state.append(1)', 'state.clear()  # @pytest.mark.skip');
  expect(await checkDiff(diff, ['tests/unit/test_order.py.bak'])).toEqual({ ok: false, reasons: ['outside-allowed-paths'],
    offendingPaths: [file], allowedPaths: ['tests/unit/test_order.py.bak'] });
  git('add', '--', file);
  writeFileSync(join(repo, 'test_new.py'), '@pytest.mark.skip\ndef test_new(): pass\n');
  expect((await inspect([file])).reasons).toContain('outside-allowed-paths');
  expect(await inspect(['allowed.py'])).toEqual({ ok: false, reasons: ['outside-allowed-paths'],
    offendingPaths: [file, 'test_new.py'], allowedPaths: [] });
  expect((await inspect([file, 'test_new.py'])).reasons).toContain('skip');
  expect(git('status', '--porcelain')).toContain('?? test_new.py');
  writeFileSync(join(repo, 'test_new.py'), 'def test_new():\n    assert 1\n');
  expect((await inspect([file, 'test_new.py'])).ok).toBe(true);
});

test('scans a long hostile config key once and still detects dotted and hyphenated wait increases', async () => {
  const hostile = 'x.timeout-sleep.'.repeat(20_000) + 'not-a-setting';
  const diff = `--- a/settings.ini\n+++ b/settings.ini\n@@ -1,2 +1,2 @@\n ${hostile}\n-client.READ_TIMEOUT-sec = 1.5 sleep:2\n+client.READ_TIMEOUT-sec = 2 sleep:3`;
  expect((await checkDiff(diff, ['settings.ini'])).reasons).toEqual(['outside-allowed-paths', 'only-wait-increased']);
  expect(await checkDiff(diff, ['settings.ini'], undefined, undefined, true)).toEqual({ ok: false, reasons: ['only-wait-increased'],
    locations: [{ reason: 'only-wait-increased', path: 'settings.ini', line: 2 }] });
  expect((await checkDiff(diff, ['settings.ini'], undefined, '/missing/python')).reasons).toEqual(['outside-allowed-paths', 'unparseable-diff']);
  expect(await checkDiff(diff, ['settings.ini'], undefined, '/missing/python', true)).toEqual({ ok: false, reasons: ['unparseable-diff'],
    locations: [{ reason: 'unparseable-diff', path: 'settings.ini' }] });
});

test.each(['conftest.py', 'app/conftest.py', 'app/test_api.py', 'app/api_test.py', 'tests/data.json', 'src/tests/helpers.py'])(
  'accepts an in-brief test path %s', async path => {
    const diff = `--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-x = 0\n+x = 1`;
    expect(await checkDiff(diff, [path])).toEqual({ ok: true, reasons: [] });
    expect((await checkDiff(diff, [])).reasons).toContain('outside-allowed-paths');
  },
);

test.each(['src/backend/services/operator_resume_service.py', 'mytests/utils.py', 'tests.py', 'lib/test_a.py.bak', 'src/foo_test.py/bar.py'])(
  'product path %s is denied even when listed, and opting in never bypasses the other rules', async path => {
    const diff = `--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-x = 0\n+x = 1`;
    expect(await checkDiff(diff, [path])).toEqual({ ok: false, reasons: ['outside-allowed-paths'], offendingPaths: [path], allowedPaths: [] });
    expect((await checkDiff(diff, [path], undefined, undefined, true)).ok).toBe(true);
    expect((await checkDiff(diff, [], undefined, undefined, true)).ok).toBe(false);
  },
);

test('a product file cannot enter via an untracked or staged file in a forged allowlist', async () => {
  const { repo, git, inspect } = sample();
  writeFileSync(join(repo, 'service.py'), 'def only_for_tests(): pass\n');
  for (const staged of [false, true]) {
    if (staged) git('add', '--', 'service.py');
    expect(await inspect(['service.py'])).toMatchObject({ ok: false, offendingPaths: ['service.py'], allowedPaths: [] });
  }
});

test('empty, truncated, invalid Python and path traversal patches fail closed', async () => {
  const { change } = sample();
  const diff = change('assert not state', 'assert (');
  for (const invalid of [diff, diff.slice(0, -90), diff.replaceAll(file, '../escape'), '', 'junk']) {
    expect((await checkDiff(invalid, [file])).ok).toBe(false);
  }
});
