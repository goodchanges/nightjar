import type { IterationKey } from '../state/iterations.ts';
import type { Attribution, Trial } from '../state/verification.ts';
import { withBaseTree } from '../tools/base-worktree.ts';
import { diagnose, failed } from '../tools/diagnostics.ts';
import { runPytest, type Mode } from '../tools/pytest.ts';
import type { Scout } from './scout.ts';

export type Priority = (id: string) => number;
export type Context = { base: Scout; patch: Scout; priority: Priority; baseline: Set<string> };

export async function execute(scout: Scout, key: IterationKey, priority: Priority, mode?: Mode): Promise<Trial> {
  const { ledger, target } = scout;
  target.signal.throwIfAborted();
  const work = ledger.beginIteration(key, 'verifier');
  if (!work) throw new Error('Duplicate verification job');
  const result = await runPytest(target, mode ?? { seed: work.seed }).catch(() => ({ infra: 'pytest process failed' }));
  target.signal.throwIfAborted();
  const diagnostic = diagnose(result, mode, priority);
  ledger.verification.record(work.id, result, diagnostic);
  const trial = { ...work, ...(diagnostic && { diagnostic }) };
  return 'infra' in result ? { ...trial, results: [], infra: result.infra } : { ...trial, results: result.results };
}

export function sameOrder(trial: Trial, order: string[]) {
  const ran = trial.results.filter(row => !row.testId.startsWith('collection:'));
  return order.length === ran.length && order.every((id, i) => ran[i]!.testId === id);
}

function comparisonKey(scout: Scout, phase: string, source: Trial, mode: Mode): IterationKey {
  const selector = scout.target.selector;
  return { phase, commitSha: scout.commitSha, iteration: source.id, replaySeed: source.seed,
    testSelector: 'pair' in mode ? JSON.stringify([selector, mode]) : selector };
}

async function checkBase(ctx: Context, source: Trial, mode: Mode, ids: string[]) {
  const { base, patch } = ctx;
  const key = comparisonKey(base, 'base-check', source, mode);
  const saved = base.ledger.verification.previous(key);
  return withBaseTree(base, source.id, patch.commitSha, saved,
    scout => execute(scout, key, id => ids.includes(id) ? 0 : 1, mode));
}

async function confirm(ctx: Context, source: Trial, mode: Mode, pending: string[]) {
  const { patch, priority } = ctx;
  const key = comparisonKey(patch, 'patch-confirm', source, mode);
  // The first three traces on the original run may all have turned out to be pre-existing.
  const rank = (id: string) => pending.includes(id) ? 0 : priority(id) + 1;
  return patch.ledger.verification.previous(key) ?? execute(patch, key, rank, mode);
}

function invalid(trial: Trial, order: string[], ids: string[], baseline: Set<string>) {
  if (trial.infra) return trial.infra;
  if (!sameOrder(trial, order)) return 'selection or order changed';
  if (trial.results.some(row => row.testId.startsWith('collection:') && !baseline.has(row.testId))) return 'collection error';
  const observed = new Set(trial.results.filter(row => row.outcome !== 'skipped').map(row => row.testId));
  if (ids.some(id => !observed.has(id))) return 'comparison test skipped';
}

export type Comparison = { decisions: Attribution[]; confirmation?: Trial; problem?: string };

/** Compare a whole scenario once, not once per unexpected test. A missing observation
 * is never evidence of a pass. Confirmations must exercise the entire group too. */
export async function compare(ctx: Context, source: Trial, mode: Mode | undefined, ids: string[]): Promise<Comparison> {
  const selection = mode ?? { seed: source.seed };
  const order = source.results.filter(row => !row.testId.startsWith('collection:')).map(row => row.testId);
  const base = await checkBase(ctx, source, selection, ids);
  const problem = invalid(base, order, ids, ctx.baseline);
  if (problem) return { decisions: [], problem: `base check: ${problem}` };
  const original = new Map(base.results.map(row => [row.testId, row]));
  const decisions: Attribution[] = [];
  const record = (testId: string, decision: Attribution['decision'], confirmation?: Trial) => {
    const finding = { testId, decision, seed: source.seed };
    ctx.base.ledger.verification.attribute(source, base, confirmation, finding);
    decisions.push(finding);
  };
  const pending = ids.filter(id => original.get(id)?.outcome === 'passed');
  for (const id of ids) if (failed(original.get(id)!)) record(id, 'pre-existing');
  if (!pending.length) return { decisions };
  const confirmation = await confirm(ctx, source, selection, pending);
  const issue = invalid(confirmation, order, pending, ctx.baseline);
  if (issue) return { decisions, problem: `patch confirmation: ${issue}` };
  const again = new Map(confirmation.results.map(row => [row.testId, row]));
  for (const id of pending) record(id, failed(again.get(id)!) ? 'regression' : 'inconclusive', confirmation);
  // A bystander failing only on confirmation already has two patch observations and a base result.
  const newcomers = confirmation.results.filter(row => failed(row) && !ids.includes(row.testId) && ctx.priority(row.testId) === 1);
  for (const { testId } of newcomers) {
    const before = original.get(testId)!;
    if (before.outcome === 'skipped') return { decisions, problem: 'base check: comparison test skipped' };
    record(testId, failed(before) ? 'pre-existing' : 'inconclusive', confirmation);
  }
  return { decisions, confirmation };
}
