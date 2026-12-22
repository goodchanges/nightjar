import { execFile } from 'node:child_process';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { boundedText, redact } from '../log/redact.ts';
import { selfPollutionMarker, unrepeatableMarker, type Finding } from '../state/scout.ts';
import { git } from './git.ts';
import type { Target } from './pytest.ts';
import { lookupReason, type Sonar, type SonarIssue, type SonarResult } from './sonar.ts';

export function safeFile(path: string): boolean {
  return !/[\\:\r\n\0]/.test(path) && !path.startsWith('-')
    && path.split('/').every(part => Boolean(part) && part !== '.' && part !== '..' && part.toLowerCase() !== '.git');
}

// Reportlog IDs are relative to pytest's rootdir, not necessarily the launch directory.
export function surveyedFile(target: Target, id: string): string | undefined {
  const suffix = id.split('::', 1)[0]!;
  const matches = target.files.map(name => relative(target.repo, join(target.cwd, name)))
    .filter(name => name === suffix || name.endsWith(`/${suffix}`));
  const file = matches[0];
  if (matches.length === 1 && file && safeFile(file) && file.endsWith('.py')) return file;
}

function resolveTest(target: Target, id: string) {
  const file = surveyedFile(target, id);
  if (!file) throw new Error('Unknown test source');
  return file;
}

function conftests(file: string) {
  const paths: string[] = [];
  for (let dir = dirname(file); dir !== '.'; dir = dirname(dir)) paths.push(join(dir, 'conftest.py'));
  return [...paths, 'conftest.py']; // nearest definition wins
}

const helper = fileURLToPath(new URL('./fixtures.py', import.meta.url));

async function selectFixtures(target: Target, sources: Map<string, string>, tests: { file: string; id: string }[]) {
  const input = {
    sources: Object.fromEntries(sources),
    tests: tests.map(test => ({ ...test, parents: conftests(test.file).filter(file => sources.has(file)) })),
  };
  const response = await new Promise<string>((resolve, reject) => {
    const child = execFile(target.python, ['-I', '-S', '-B', helper], {
      signal: target.signal, timeout: 10_000, killSignal: 'SIGKILL', maxBuffer: 8 * 1024 ** 2, env: { PATH: '/usr/bin:/bin' },
    }, (error, stdout) => error ? reject(new Error('Fixture selection failed')) : resolve(stdout));
    child.stdin!.on('error', reject).end(JSON.stringify(input));
  });
  return z.record(z.string(), z.string()).parse(JSON.parse(response));
}

export function excerpt(text: string, id: string, limit: number) {
  if (text.length <= limit) return text;
  const name = id.split('[', 1)[0]?.split('::').at(-1);
  const offset = name ? text.indexOf(`def ${name}(`) : 0;
  const start = Math.min(text.length - limit, Math.max(0, offset - Math.floor(limit / 4)));
  return `${start ? '…\n' : ''}${text.slice(start, start + limit).toWellFormed()}\n…`;
}

export function isolationAdvice(members: Finding[]) {
  const ids = members.filter(row => row.evidence?.[0] === unrepeatableMarker).map(row => row.testId);
  return ids.length ? `Not rerunnable in one process on the unpatched base: ${JSON.stringify(ids)}. `
    + 'This is a separate property even without the flake. Fix the cause of the failing suite orders, not same-process repetition.' : '';
}

export type DetectiveInput = {
  selfPollution?: string;
  unrepeatable?: string;
  group?: { testId: string; file: string; failures: number; runs: number; polluter?: string; source?: string }[];
  finding: Finding; test: { file: string; source: string }; fixtures: { file: string; source: string }[];
  polluter?: { file: string; source: string }; tracebacks: string[]; gitLog: string;
  sonar: { file: string; issues: SonarResult<SonarIssue[]> }[];
};

export async function collectEvidence(
  target: Target, finding: Finding, traces: string[], sonar: Sonar, members: Finding[] = [finding],
): Promise<DetectiveInput> {
  const sha = finding.commitSha;
  if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha)) throw new Error('Invalid survey commit');
  const test = resolveTest(target, finding.testId);
  const polluter = finding.polluter && resolveTest(target, finding.polluter);
  const ids = new Set(members.flatMap(member => member.polluter ? [member.testId, member.polluter] : [member.testId]));
  const tests = [...ids].map(id => ({ file: resolveTest(target, id), id }));
  const files = new Set(tests.map(item => item.file));
  const candidates = new Set([...files].flatMap(conftests));
  const run = (args: string[]) => git(target.repo, target.signal, args);
  const tree = await run(['ls-tree', '-z', '--name-only', sha, '--', ...candidates]);
  const fixtures = tree.split('\0').filter(file => candidates.has(file));
  for (const file of fixtures) files.add(file);
  const sources = new Map<string, string>();
  const issues: DetectiveInput['sonar'] = [];
  for (const file of files) {
    sources.set(file, await run(['show', `${sha}:${file}`]));
    const result = await sonar.openIssues(file, reason => target.log(`Sonar issues for ${file}: ${reason}; retry in 250 ms`));
    if (!result.ok) target.log(`Sonar issues unavailable for ${file}: ${lookupReason(result)}`);
    else if (result.note === 'component-not-found') target.log(`Sonar component not found for ${file}: 0 open issues`);
    issues.push({ file, issues: result });
  }
  const selected = fixtures.length ? await selectFixtures(target, sources, tests) : {};
  const gitLog = await run(['log', '-n', '10', '--format=%h %s', sha, '--', ...files]);
  const group = members.map(({ testId, failures, runs, polluter }) => {
    const file = resolveTest(target, testId);
    return { testId, file, failures, runs, ...(polluter && { polluter }),
      ...(file !== test && { source: excerpt(redact(sources.get(file)!), testId, 2000) }) };
  });
  const unrepeatable = isolationAdvice(members);
  const leaking = members.filter(row => row.evidence?.[0] === selfPollutionMarker);
  const victims = leaking.map(row => row.testId).join(', ');
  const selfPollution = `Self-pollution in ${victims}: the first fresh run passes but later in-process repeats fail, so look for state to reset in setup or teardown, not just an earlier polluter.`;
  return {
    ...(leaking.length && { selfPollution }), ...(unrepeatable && { unrepeatable }),
    ...(group.length > 1 && { group }), finding, test: { file: test, source: redact(sources.get(test)!) },
    fixtures: fixtures.flatMap(file => selected[file] ? [{ file, source: redact(selected[file]) }] : []),
    ...(polluter && { polluter: { file: polluter, source: excerpt(redact(sources.get(polluter)!), finding.polluter!, 8000) } }),
    tracebacks: [...new Set(traces.map(boundedText))].slice(0, 3), gitLog: boundedText(gitLog), sonar: issues,
  };
}
