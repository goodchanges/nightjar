import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { sha256 } from '../log/hash.ts';
import { boundedText } from '../log/redact.ts';
import { pullBody } from '../report/pull.ts';
import type { Finding } from '../state/scout.ts';
import type { Evidence, Resolution } from '../state/verification.ts';
import { GitHub, type Pull } from '../tools/github.ts';
import { assertClean, checkedCommit } from '../tools/patch.ts';
import { newIssues, pollGate } from '../tools/sonar.ts';
import { validatedBrief, type FixBrief } from './detective.ts';
import { dispatch, treeFor, turnKey, type Tree } from './fixer.ts';
import type { Scout } from './scout.ts';
import { estimateMs, initialEvidence, trials } from './trials.ts';

type Group = { scout: Scout; tree: Tree; brief: FixBrief; members: Finding[]; project: string; scope: string };
type Gate = { passed: boolean; status: string };
type Published = { pull: Pull; gate: Gate };

function note(scout: Scout, message: string) {
  scout.ledger.observe({ agent: 'verifier', step: 'verify', event: 'note', data: { message } });
}

// Only accept a trusted scanner handoff from private Nightjar state, never from the candidate tree.
function scannerTask(root: string, project: string, pr: number, sha: string) {
  const path = join(root, 'state', `sonar-${sha}.json`);
  if (!existsSync(path)) return;
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.uid !== process.getuid!() || stat.size > 4096 || (stat.mode & 0o022)) {
    throw new Error('Invalid scanner receipt');
  }
  return z.object({ project: z.literal(project), pr: z.literal(pr), sha: z.literal(sha), ceTaskId: z.string().min(1) })
    .parse(JSON.parse(readFileSync(path, 'utf8'))).ceTaskId;
}

async function verifyRound(group: Group, round: number, parent: string) {
  const { scout, tree, brief, members, scope } = group;
  const { ledger, target } = scout;
  const key = `verification:${scope}:${round}`;
  const saved = ledger.effects.get<Evidence>(key);
  if (saved) return saved;
  ledger.effects.start(key, 'verification');
  note(scout, `${tree.branch}: estimated verification ${estimateMs(scout, members)} ms from survey and solo timings`);
  const proof = initialEvidence(members);
  const session = ledger.repairs.lastRun(turnKey(tree.branch, round))?.sessionId;
  if (session) proof.session = session;
  const policy = { name: 'diff policy', passed: false, runs: 1, seeds: [] };
  proof.stages.push(policy);
  const start = Date.now();
  const commit = await checkedCommit(scout, tree, brief, parent, round);
  policy.passed = Boolean(commit.sha);
  ledger.verification.timing(tree.branch, policy, start);
  if (!commit.sha) proof.reason = commit.reason!;
  else {
    proof.sha = commit.sha;
    await trials(scout, tree, commit.sha, members, proof);
    await assertClean(scout, tree, commit.sha);
  }
  target.signal.throwIfAborted();
  ledger.effects.finish(key, proof);
  return proof;
}

async function publish(group: Group, proof: Evidence, round: number): Promise<Published> {
  const { scout, tree, project, members, brief, scope } = group;
  const { ledger, target } = scout;
  const key = `analysis:${scope}:${round}`;
  const previous = ledger.effects.get<Published>(key);
  if (previous) return previous;
  const sha = proof.sha!;
  await assertClean(scout, tree, sha);
  const github = new GitHub(scout, tree.cwd, tree.branch, sha);
  ledger.effects.start(key, 'analysis');
  const pull = await github.publish(pullBody(members, brief, proof));
  const timer = `gate-deadline:${scope}:${round}`;
  if (ledger.effects.start(timer, 'deadline')) ledger.effects.finish(timer, Date.now() + 600_000);
  const remaining = (ledger.effects.get<number>(timer) ?? 0) - Date.now();
  let gate: Gate;
  try {
    const task = scannerTask(target.root, project, pull.number, sha);
    gate = await pollGate(project, pull.number, sha, target.signal, task, remaining);
  } catch {
    target.signal.throwIfAborted();
    // A PR already exists. Keep its link and label it even if the scanner handoff was unusable.
    gate = { passed: false, status: 'UNVERIFIED' };
  }
  note(scout, `${tree.branch} ${sha}: PR ${pull.url} gate ${gate.status}${gate.passed ? '' : ' failed'}`);
  ledger.effects.finish(key, { pull, gate });
  return { pull, gate };
}

async function rework(group: Group, round: number, sha: string, pull: Pull) {
  const { scout, tree, brief, project } = group;
  const { ledger, target } = scout;
  const key = `issues:${tree.branch}:${sha}`;
  let issues = ledger.effects.get<string>(key);
  if (issues === undefined) {
    const open = await newIssues(project, pull.number, target.signal);
    if (!open.length) return 'no new issues to repair';
    issues = boundedText(JSON.stringify(open.map(({ component, rule, line, message }) => ({ component, rule, line, message }))));
    ledger.effects.start(key, 'issues');
    ledger.effects.finish(key, issues);
  }
  note(scout, `${tree.branch}: gate repair round ${round}`);
  return dispatch({ ...scout, commitSha: sha }, tree, brief, project, { round, issues });
}

async function conclude(group: Group, proof: Evidence, { gate, pull }: Published) {
  const { scout, members, brief, tree } = group;
  const ready = gate.passed && gate.status === 'OK' && proof.stages.length === 4 && proof.stages.every(s => s.passed);
  const github = new GitHub(scout, tree.cwd, tree.branch, proof.sha!);
  await github.conclude(pull, pullBody(members, brief, proof, gate.status), ready);
  return ready;
}

// A late patrol sibling may invalidate a proposal that was ready earlier in this night.
// Downgrade that exact already-published commit; never push a rejected patch.
async function withdraw(group: Group, proof: Evidence) {
  if (!proof.sha) return;
  const { scout, tree } = group;
  const prior = scout.ledger.effects.get<Pull>(`publish:${tree.branch}:${proof.sha}`);
  if (!prior) return;
  try {
    await conclude(group, proof, { pull: prior, gate: { passed: false, status: 'not rechecked' } });
  } catch {
    scout.target.signal.throwIfAborted();
    note(scout, `Could not mark ${prior.url} needs-human after rejection`);
  }
}

async function nextRound(group: Group, published: Published, proof: Evidence, round: number) {
  const { gate, pull } = published;
  if (round >= group.scout.config.maxGateRounds) return `gate ${gate.status}: round limit`;
  const status = await rework(group, round + 1, proof.sha!, pull);
  if (status !== 'completed') return `gate ${gate.status}: ${status}`;
  group.scout.ledger.verification.advance(group.brief.testId, round + 1, pull.url, gate.status);
}

async function processGroup(group: Group, start: number) {
  const { scout, members, tree } = group;
  const { ledger, config, target } = scout;
  let parent = start ? ledger.effects.get<string>(`commit:${tree.branch}:${start - 1}`)! : scout.commitSha;
  let proof = initialEvidence(members);
  let published: Published | undefined;
  const finish = (status: Resolution['status'], reason: string, round: number) => {
    ledger.verification.finish(members, proof, { status, reason, round,
      ...(published && { url: published.pull.url, gate: published.gate.status }) });
  };
  let phase = 'verification';
  let round = start;
  try {
    for (;;) {
      target.signal.throwIfAborted();
      phase = 'verification';
      proof = await verifyRound(group, round, parent);
      if (proof.reason || !proof.sha) {
        await withdraw(group, proof);
        return finish('rejected', proof.reason ?? 'no verified commit', round);
      }
      phase = 'fork publication or gate lookup';
      published = await publish(group, proof, round);
      phase = 'PR label or merge';
      if (await conclude(group, proof, published)) {
        return finish(config.autoMerge ? 'merged' : 'ready-for-human', 'verified; gate OK', round);
      }
      phase = 'gate feedback';
      const problem = await nextRound(group, published, proof, round);
      if (problem) return finish('needs-human', problem, round);
      parent = proof.sha;
      round++;
    }
  } catch {
    target.signal.throwIfAborted();
    return finish(phase === 'verification' ? 'rejected' : 'needs-human', `${phase} failed`, round);
  }
}

export async function verify(scout: Scout, nightId: string) {
  const { ledger, config, target } = scout;
  for (const { testId, branch, brief: json, round } of ledger.repairs.patched()) {
    target.signal.throwIfAborted();
    const members = ledger.repairs.members(testId);
    const ids = members.map(member => member.testId);
    const brief = validatedBrief(json, ids);
    const tree = treeFor(target.root, testId, nightId);
    const project = config.targetSonarProjectKey;
    if (!brief || tree.branch !== branch || !project) {
      ledger.verification.finish(members, initialEvidence(members), { status: 'rejected', reason: 'invalid repair handoff' });
      continue;
    }
    const scope = sha256(JSON.stringify([branch, ids]));
    await processGroup({ scout, members, tree, brief, project, scope }, round);
  }
}
