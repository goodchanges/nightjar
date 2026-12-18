import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandPath, type LoadedConfig } from '../config.ts';
import { canonicalJson, sha256 } from '../log/hash.ts';
import { minimum, withProcess, type Execution, type ProcessContext } from './process.ts';
import { machineError, reconcile, type PytestResult } from './reportlog.ts';

export type Target = ProcessContext & { repo: string; files: string[]; args: string[]; selector: string };
export type Mode = { seed: number } | { testId: string; count: number } | { pair: readonly [string, string] };
export type Polluter = { polluter: string } | { reason: string };

export function targetFor(
  root: string, config: LoadedConfig, signal: AbortSignal, log: (message: string) => void,
): Target {
  const repo = expandPath(root, config.targetRepoPath);
  const files = config.targetTestPaths;
  const args = [...config.targetPytestArgs, '-o', 'addopts='];
  const selector = `sha256:${sha256(canonicalJson([config.targetWorkdir, files, args]))}`;
  return {
    root, repo, files, args, selector, signal, log,
    python: expandPath(root, config.targetPython), cwd: join(repo, config.targetWorkdir),
  };
}

// Node IDs are relative to pytest's rootdir, not necessarily our working directory.
// Match only against configured files. Never derive test names from JUnit.
function fileFor(target: Target, id: string): string {
  const file = id.split('::', 1)[0]!;
  const matches = target.files.filter(path => `/${path}`.endsWith(`/${file}`) || `/${file}`.endsWith(`/${path}`));
  if (matches.length !== 1) throw new Error('Node ID does not identify one selected file');
  return matches[0]!;
}

function isolation(target: Target, id: string, count: number): string[] {
  const selector = fileFor(target, id) + id.slice(id.indexOf('::'));
  if (count === 1 || !selector.endsWith(']')) return [selector];
  // pytest-repeat appends its own parameter inside the existing brackets.
  return Array.from({ length: count }, (_, i) => `${selector.slice(0, -1)}-${i + 1}-${count}]`);
}

function report(dir: string, file: string): string {
  const path = join(dir, file);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

function selection(target: Target, mode: Mode) {
  if ('seed' in mode) return { flags: ['-p', 'randomly', `--randomly-seed=${mode.seed}`], files: target.files };
  const flags = ['-p', 'no:randomly', `--count=${'pair' in mode ? 1 : mode.count}`];
  const files = 'pair' in mode ? mode.pair.flatMap(id => isolation(target, id, 1)) : isolation(target, mode.testId, mode.count);
  return { flags, files };
}

export async function runPytest(target: Target, mode: Mode, timeoutMs = 900_000): Promise<PytestResult> {
  return withProcess(target, timeoutMs, dir => {
    const { flags, files } = selection(target, mode);
    return ['-m', 'pytest', ...target.args, ...flags, `--junitxml=${join(dir, 'junit.xml')}`,
      `--report-log=${join(dir, 'report.jsonl')}`, ...files];
  }, (run, dir) => {
    const outcome = reconcile(target, run, report(dir, 'junit.xml'), report(dir, 'report.jsonl'));
    if ('infra' in outcome) return outcome;
    if ('pair' in mode && (outcome.results.length !== 2 || mode.pair.some((id, i) => outcome.results[i]?.testId !== id))) {
      return { infra: 'wrong direct pair selection or order' };
    }
    if ('count' in mode && outcome.results.length !== mode.count) {
      return { infra: 'incomplete isolation repeat count' };
    }
    return outcome;
  });
}

export function polluterResult(run: Execution, prefix: string[]): Polluter {
  if (run.timedOut) return { reason: 'timeout' };
  const problem = machineError(run.stdout) ?? machineError(run.stderr);
  if (problem) return { reason: problem };
  if (/expected failure -- but it passed\?/i.test(run.stdout + run.stderr)) return { reason: 'did not reproduce' };
  const id = /^-> the polluting test is: (.+)$/m.exec(run.stdout)?.[1];
  if (run.code !== 0 || !id || !prefix.slice(0, -1).includes(id)) return { reason: 'no confirmed candidate' };
  return { polluter: id };
}

export async function findPolluter(
  target: Target, victim: string, order: string[], timeoutMs = 1_800_000,
): Promise<Polluter> {
  const prefix = order.slice(0, order.indexOf(victim) + 1);
  if (prefix.length < 2) return { reason: 'no preceding tests' };
  return withProcess(target, timeoutMs, dir => {
    const file = join(dir, 'order.txt');
    const files = [...new Set(prefix.map(id => fileFor(target, id)))];
    writeFileSync(file, prefix.join('\n') + '\n', { mode: 0o600 });
    return [fileURLToPath(new URL('./pollution.py', import.meta.url)), JSON.stringify([target.args, files, minimum]),
      '--failing-test', victim, '--testids-file', file];
  }, run => {
    for (const reason of ['free disk', 'available memory']) {
      if (run.stdout.includes(`nightjar: waiting for ${reason}`)) target.log(`polluter search waited for ${reason}`);
    }
    return polluterResult(run, prefix);
  });
}
