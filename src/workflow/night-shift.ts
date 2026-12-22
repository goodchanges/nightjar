import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AgentWorkflowRunner, defineWorkflow, OmegaRuntime, tool, ToolRegistry, toolStep,
  type AgentWorkflowCheckpoint,
} from '@future-agi/omega-core';
import { investigate } from '../agents/detective.ts';
import { fix } from '../agents/fixer.ts';
import { renderReport, report } from '../agents/reporter.ts';
import { classify, survey, type Scout } from '../agents/scout.ts';
import { recheckPending, verify } from '../agents/verifier.ts';
import { patrol, shiftCutoff } from './patrol.ts';
import { canonicalJson, sha256 } from '../log/hash.ts';
import { Night } from '../night.ts';
import { describe, steps, type Step } from '../state/shift.ts';
import { commitOf } from '../tools/git.ts';
import { recoverGitHubHomes } from '../tools/github.ts';
import { recoverRuns } from '../tools/process.ts';
import { targetFor } from '../tools/pytest.ts';

function restore(path: string, nightId: string): AgentWorkflowCheckpoint | undefined {
  if (!existsSync(path)) return;
  const checkpoint: AgentWorkflowCheckpoint = JSON.parse(readFileSync(path, 'utf8'));
  if (checkpoint.state.input !== nightId) throw new Error('Wrong night in checkpoint');
  return checkpoint;
}

function resumeIndex(checkpoint?: AgentWorkflowCheckpoint) {
  if (!checkpoint) return 1;
  const pending = steps.findIndex(name => !checkpoint.completedNodeIds.includes(name));
  return pending < 0 ? steps.length : pending + 1;
}

type Shift = Scout & { night: Night; nightId: string };

async function perform(name: Step, scout: Shift) {
  const { ledger, target } = scout;
  target.signal.throwIfAborted();
  ledger.shift.step(name, 'running');
  if (name === 'survey') await survey(scout);
  else if (name === 'classify') await classify(scout);
  else if (name === 'investigate') await investigate(scout.night, target);
  else if (name === 'fix') await fix(scout, scout.nightId);
  else if (name === 'verify') await verify(scout, scout.nightId);
  else if (name === 'patrol') await patrol(scout);
  else {
    await recheckPending(scout, scout.nightId, { until: shiftCutoff(scout), final: true });
    await report(scout.night, scout.nightId, target.signal);
  }
  target.signal.throwIfAborted();
  ledger.shift.step(name, 'done');
  return 'done';
}

async function workflow(scout: Shift, path: string, nightId: string, checkpoint?: AgentWorkflowCheckpoint) {
  const graph = defineWorkflow({
    name: 'Night Shift', steps: steps.map(name => toolStep(name, tool({
      name, description: `Nightjar ${name}`, inputSchema: { type: 'object' },
      execute: async () => {
        try { return await perform(name, scout); }
        catch { throw new Error(`${name} interrupted`); } // never snapshot target output or raw exceptions
      },
    }), { arguments: {} })),
  });
  const tools = new ToolRegistry();
  for (const definition of graph.tools) tools.register(definition);
  const runner = new AgentWorkflowRunner({
    runtime: new OmegaRuntime({ tools }), journal: false,
    onEvent(event) {
      if (event.kind !== 'workflow.checkpointed' || !event.checkpoint) return;
      writeFileSync(`${path}.tmp`, JSON.stringify(event.checkpoint), { mode: 0o600, flush: true });
      renameSync(`${path}.tmp`, path);
    },
  });
  const result = checkpoint
    ? await runner.resume(graph.workflow, { input: checkpoint.state.input! }, { checkpoint })
    : await runner.run(graph.workflow, { input: nightId });
  return result.status === 'succeeded';
}

export async function nightShift(root: string, nightId: string, signal: AbortSignal, print: (message: string) => void) {
  const night = new Night(root, nightId);
  const { ledger, config } = night;
  const log = (message: string) => ledger.observe({ agent: 'nightjar', step: 'shift', event: 'note', data: { message } });
  let started = false;
  try {
    recoverGitHubHomes(root);
    const recovered = await recoverRuns(root, log);
    if (recovered) log(`removed ${recovered} interrupted pytest workspaces`);
    const path = join(root, 'state', `${nightId}.checkpoint.json`);
    const checkpoint = restore(path, nightId);
    const target = targetFor(root, config, signal, log);
    const commitSha = await commitOf(target.repo, signal).catch(error => {
      if (!signal.aborted) log('cannot read target commit after three attempts');
      throw error;
    });
    const fingerprint = sha256(canonicalJson([commitSha, target.repo, target.python, target.selector,
      config.surveyIterations, config.isolationRepeats, config.verifyRepeats, config.verifyFreshRuns,
      config.verifyUnrepeatableFreshRuns, config.verifyShuffledSuites,
      config.shiftEnd, config.timezone, config.maxGateRounds, config.maxVerifyRepairRounds, config.autoMerge, config.forkRemote,
      config.baseBranch, config.targetSonarProjectKey ?? null, config.allowProductEdits]));
    started = ledger.shift.start({ commitSha, selector: target.selector, planned: config.surveyIterations, fingerprint },
      resumeIndex(checkpoint));
    if (!started && !checkpoint) throw new Error('Missing completed checkpoint');
    print(`Night ${nightId}: ${commitSha}`);
    const succeeded = await workflow({ ledger, config, target, commitSha, night, nightId }, path, nightId, checkpoint);
    if (!succeeded || signal.aborted) throw new Error('Shift interrupted');
    if (started) ledger.shift.finish(true);
    started = false;
    const progress = ledger.shift.progress();
    print(describe(progress));
    night.finish(summary => {
      renderReport(night, nightId); // Include shift.ended and any final witness failure in the files.
      print(summary);
    });
    return progress.done ? 0 : 1;
  } catch (error) {
    if (started) {
      if (!signal.aborted) log('workflow interrupted; resume from the last checkpoint');
      ledger.shift.finish(false);
    }
    throw error;
  } finally {
    await night.stop();
  }
}
