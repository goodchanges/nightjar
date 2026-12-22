import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expandPath, type LoadedConfig } from '../config.ts';
import { canonicalJson, sha256 } from '../log/hash.ts';
import { outputLimit, redact } from '../log/redact.ts';
import { withProcess, type Execution, type ProcessContext, type PytestJob } from './process.ts';
import { machineError, pytestSummary, reconcile, repeatPrefix, type PytestResult } from './reportlog.ts';
import { failed, failureReports, type Run } from './diagnostics.ts';

export type Target = ProcessContext & { repo: string; selector: string; verification?: boolean };
export type Mode = PytestJob;
export type Polluter = ({ polluter: string } | { reason: string } | { infra: string }) & { output?: string; exitCode?: number | null };

export function targetFor(
  root: string, config: LoadedConfig, signal: AbortSignal, log: (message: string) => void,
): Target {
  const repo = expandPath(root, config.targetRepoPath);
  const files = config.targetTestPaths;
  const args = [...config.targetPytestArgs, '-o', 'addopts='];
  const selector = `sha256:${sha256(canonicalJson([config.targetWorkdir, files, args]))}`;
  return {
    root, repo, files, args, selector, signal, log, maxCount: config.isolationRepeats,
    python: expandPath(root, config.targetPython), cwd: join(repo, config.targetWorkdir),
  };
}

function report(dir: string, file: string): string {
  const path = join(dir, file);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

function pytestReport(target: Target, mode: Mode, run: Execution, dir: string, log: string): PytestResult {
  if (run.code === 64) return { infra: 'supervisor refused an invalid pytest request' };
  const outcome = reconcile(target, run, report(dir, 'junit.xml'), log);
  if ('infra' in outcome) return outcome;
  if ('pair' in mode && (outcome.results.length !== 2 || mode.pair.some((id, i) => outcome.results[i]?.testId !== id))) {
    return { infra: 'wrong direct pair selection or order' };
  }
  if ('count' in mode && outcome.results.length !== mode.count) return { infra: 'incomplete isolation repeat count' };
  return outcome;
}

// Polluter search is a separate command without a machine-readable failure report.
function pytestTail(text: string, lineLimit: number) {
  const clean = redact(text).trimEnd().replaceAll('\0', '\\0').replaceAll(/\r\n?|\u2028|\u2029/g, '\n');
  const lines: string[] = [];
  let end = clean.length;
  while (end > 0 && lines.length < 40) {
    const start = clean.lastIndexOf('\n', end - 1) + 1;
    lines.push(clean.slice(Math.max(start, end - lineLimit), end).toWellFormed());
    end = start - 1;
  }
  return lines.toReversed().join('\n');
}

export async function runPytest(target: Target, mode: Mode, timeoutMs = 900_000): Promise<Run> {
  return withProcess(target, timeoutMs, mode, (run, dir) => {
    const log = report(dir, 'report.jsonl');
    const outcome = pytestReport(target, mode, run, dir, log);
    if (!target.verification || ('results' in outcome && !outcome.results.some(failed))) return outcome;
    const interrupted = 'infra' in outcome && 'count' in mode && mode.count > 1;
    return { ...outcome, summary: pytestSummary(run.stdout), reports: failureReports(log),
      ...(interrupted && { repeats: repeatPrefix(log, mode.testId, mode.count) }) };
  });
}

function interpret(run: Execution, prefix: string[]): Polluter {
  if (run.code === 64) return { reason: 'supervisor refused an invalid polluter request' };
  if (run.timedOut) return { reason: 'timeout' };
  const problem = machineError(run.stdout) ?? machineError(run.stderr);
  if (problem) return { reason: problem };
  if (/expected failure -- but it passed\?/i.test(run.stdout + run.stderr)) return { reason: 'did not reproduce' };
  const id = /^-> the polluting test is: (.+)$/m.exec(run.stdout)?.[1];
  if (run.code !== 0 || !id || !prefix.slice(0, -1).includes(id)) return { reason: 'no confirmed candidate' };
  return { polluter: id };
}

export function polluterResult(run: Execution, prefix: string[]): Polluter {
  // The supervisor merges the search streams in order. Its own diagnostics go to stderr.
  const output = pytestTail([run.stdout, run.stderr].filter(Boolean).join('\n'), outputLimit).slice(-outputLimit).toWellFormed();
  return { ...interpret(run, prefix), output, exitCode: run.code };
}

export async function findPolluter(
  target: Target, victim: string, order: string[], timeoutMs = 1_800_000,
): Promise<Polluter> {
  const prefix = order.slice(0, order.indexOf(victim) + 1);
  if (prefix.length < 2) return { reason: 'no preceding tests' };
  return withProcess(target, timeoutMs, { victim, order: prefix }, run => {
    for (const reason of ['free disk', 'available memory']) {
      if (run.stdout.includes(`nightjar: waiting for ${reason}`)) target.log(`polluter search waited for ${reason}`);
    }
    return polluterResult(run, prefix);
  });
}
