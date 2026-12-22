import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { sha256 } from '../log/hash.ts';
import { boundedText } from '../log/redact.ts';
import { pullBody, pullTitle } from '../report/pull.ts';
import type { Finding } from '../state/scout.ts';
import { missingAnalysis, type Cursor, type Evidence, type Resolution } from '../state/verification.ts';
import { GitHub, GitHubUnavailable, type Pull } from '../tools/github.ts';
import { assertClean, checkedCommit } from '../tools/patch.ts';
import { newIssues, pollGate } from '../tools/sonar.ts';
import { validatedBrief, type FixBrief } from './detective.ts';
import { dispatch, treeFor, turnKey, type Feedback, type Tree } from './fixer.ts';
import type { Scout } from './scout.ts';
import { estimateMs, initialEvidence, trials } from './trials.ts';

type Recheck = { until: number; final: boolean };
type Group = { scout: Scout; tree: Tree; brief: FixBrief; members: Finding[]; project: string; scope: string; check?: Recheck };
type Gate = { passed: boolean; status: string };
type Published = { pull: Pull; gate: Gate; nextCheck?: number };
const unanalysed = 'verified locally; SonarQube never analysed this commit';

function pending(gate: Gate) {
  return missingAnalysis(gate.status);
}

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

async function verifyRound(group: Group, cursor: Cursor) {
  const round = cursor.gate + cursor.verify;
  const { scout, tree, brief, members, scope } = group;
  const { ledger, target } = scout;
  const key = `verification:${scope}:${round}`;
  const saved = ledger.effects.get<Evidence>(key);
  if (saved) return saved;
  ledger.effects.start(key, 'verification');
  note(scout, `${tree.branch}: estimated verification ${estimateMs(scout, members)} ms from survey and solo timings`);
  const proof = initialEvidence(members);
  const session = ledger.repairs.lastRun(turnKey(tree.branch, cursor.last, cursor[cursor.last]))?.sessionId;
  if (session) proof.session = session;
  const policy = { name: 'diff policy', passed: false, runs: 1, seeds: [] };
  proof.stages.push(policy);
  const start = Date.now();
  const commit = await checkedCommit(scout, tree, brief, cursor.parent, round, cursor.last);
  policy.passed = 'sha' in commit;
  ledger.verification.timing(tree.branch, policy, start, 'reason' in commit ? commit.reason : undefined);
  if ('reason' in commit) {
    proof.reason = commit.reason;
    proof.rejection = { stage: policy.name, failingTestIds: members.map(row => row.testId),
      reason: commit.reason, ...commit.verdict };
  } else {
    proof.sha = commit.sha;
    await trials(scout, tree, commit.sha, members, proof);
    await assertClean(scout, tree, commit.sha);
  }
  target.signal.throwIfAborted();
  ledger.effects.finish(key, proof);
  return proof;
}

function remaining({ ledger: { effects } }: Scout, timer: string, ms: number) {
  if (effects.start(timer, 'deadline')) effects.finish(timer, Date.now() + ms);
  return Math.max(0, (effects.get<number>(timer) ?? 0) - Date.now());
}

async function readGate(group: Group, pull: Pull, sha: string, ms: number, once = false): Promise<Gate> {
  const { scout, project, tree } = group;
  const { target } = scout;
  let task;
  try { task = scannerTask(target.root, project, pull.number, sha); }
  catch { return { passed: false, status: 'UNVERIFIED' }; }
  const gate = await pollGate(project, pull.number, sha, target.signal, task, ms, once).catch(() => {
    target.signal.throwIfAborted();
    return { passed: false, status: 'UNAVAILABLE' };
  });
  const suffix = pending(gate) ? ' pending' : gate.passed ? '' : ' failed';
  note(scout, `${tree.branch} ${sha}: PR ${pull.url} gate ${gate.status}${suffix}`);
  return gate;
}

async function recheck(group: Group, sha: string, key: string, previous: Published) {
  const { scout, check } = group;
  const { ledger: { effects, verification } } = scout;
  const { pull, nextCheck } = previous;
  const receipt = `late:${key}`;
  const saved = effects.get<Published>(receipt);
  if (saved) return saved;
  const now = Date.now();
  if (!check?.final && (now < (nextCheck ?? 0) || !verification.claimGateCheck(pull.number, now))) return;
  const ms = check?.final ? remaining(scout, `deadline:${receipt}`, 120_000) : 60_000;
  const gate = await readGate(group, pull, sha, ms, !check?.final);
  if (pending(gate) && !check?.final) return;
  // Reconcile a crash between the result and the guarded GitHub write without polling again.
  effects.start(receipt, 'analysis');
  effects.finish(receipt, { pull, gate });
  return { pull, gate };
}

async function githubCall<T>(group: Group, sha: string, step: 'publish' | 'update', action: (github: GitHub) => Promise<T>) {
  const { scout, tree, members, brief, scope, check } = group;
  const { target } = scout;
  // Separate from Sonar's poll: a full final poll must still leave time to update the PR.
  const ms = check?.final ? remaining(scout, `github-final:${scope}:${sha}:${step}`, 120_000) : 180_000;
  if (!ms) throw new GitHubUnavailable();
  const deadline = AbortSignal.timeout(ms);
  const signal = AbortSignal.any([target.signal, deadline]);
  const client = new GitHub({ ...scout, target: { ...target, signal } }, tree.cwd, tree.branch, sha, pullTitle(members, brief));
  try { return await action(client); }
  catch (error) {
    target.signal.throwIfAborted();
    throw deadline.aborted ? new GitHubUnavailable() : error;
  }
}

async function publish(group: Group, proof: Evidence, round: number): Promise<Published | undefined> {
  const { scout, tree, members, brief, scope, check } = group;
  const { ledger } = scout;
  const key = `analysis:${scope}:${round}`;
  const previous = ledger.effects.get<Published>(key);
  const sha = proof.sha!;
  if (previous) return check && pending(previous.gate) ? recheck(group, sha, key, previous) : previous;
  await assertClean(scout, tree, sha);
  ledger.effects.start(key, 'analysis');
  const body = pullBody(members, brief, proof, 'pending', ledger.report.pullHistory(tree.branch));
  const pull = await githubCall(group, sha, 'publish', github => github.publish(body));
  const once = Boolean(check && !check.final);
  const timer = `gate-deadline:${scope}:${round}`;
  const wait = check?.final ? 120_000 : once ? 60_000 : 600_000;
  const gate = await readGate(group, pull, sha, Math.min(wait, remaining(scout, timer, wait)), once);
  ledger.effects.finish(key, { pull, gate, nextCheck: Date.now() + 600_000 });
  return { pull, gate };
}

async function gateIssues(group: Group, sha: string, pull: Pull) {
  const { scout, tree, project } = group;
  const { ledger, target } = scout;
  const key = `issues:${tree.branch}:${sha}`;
  let issues = ledger.effects.get<string>(key);
  if (issues === undefined) {
    const open = await newIssues(project, pull.number, target.signal);
    if (!open.length) return;
    issues = boundedText(JSON.stringify(open.map(({ component, rule, line, message }) => ({ component, rule, line, message }))));
    ledger.effects.start(key, 'issues');
    ledger.effects.finish(key, issues);
  }
  return issues;
}

async function conclude(group: Group, proof: Evidence, { gate, pull }: Published) {
  const { scout, members, brief, tree } = group;
  const ready = gate.passed && gate.status === 'OK' && proof.stages.length === 4 && proof.stages.every(s => s.passed);
  // GitHub.conclude re-reads the PR identity, headRefOid and remote branch before any edit.
  const status = pending(gate) ? unanalysed : gate.status;
  const body = pullBody(members, brief, proof, status, scout.ledger.report.pullHistory(tree.branch));
  await githubCall(group, proof.sha!, 'update', github => github.conclude(pull, body, ready));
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

async function repair(group: Group, cursor: Cursor, parent: string, feedback: Feedback, published?: Published) {
  const { tree, brief, project, scout } = group;
  const next = { ...cursor, parent, last: feedback.kind, [feedback.kind]: feedback.round };
  const key = turnKey(tree.branch, feedback.kind, feedback.round);
  scout.ledger.verification.schedule(key, tree.branch, next);
  const status = await dispatch({ ...scout, commitSha: parent }, tree, brief, project, feedback);
  if (status !== 'completed') return status;
  scout.ledger.verification.advance(brief.testId, next, published?.pull.url, published?.gate.status);
  return next;
}

async function afterRejection(group: Group, cursor: Cursor, proof: Evidence) {
  await withdraw(group, proof);
  const reason = proof.reason ?? 'no verified commit';
  if (!proof.rejection || cursor.verify >= group.scout.config.maxVerifyRepairRounds) return reason;
  const next = await repair(group, cursor, proof.sha ?? cursor.parent,
    { kind: 'verify', round: cursor.verify + 1, rejection: proof.rejection });
  return typeof next === 'string' ? `${reason}; verify repair: ${next}` : next;
}

async function afterGate(group: Group, cursor: Cursor, sha: string, published: Published) {
  const { gate, pull } = published;
  if (pending(gate)) return unanalysed;
  const planned = `repair:${turnKey(group.tree.branch, 'gate', cursor.gate + 1)}`;
  const tooLate = () => group.check && Date.now() >= group.check.until && !group.scout.ledger.effects.get(planned);
  if (tooLate()) return `gate ${gate.status}: no time for repair before shiftEnd`;
  if (cursor.gate >= group.scout.config.maxGateRounds) return `gate ${gate.status}: round limit`;
  const issues = await gateIssues(group, sha, pull);
  if (tooLate()) return `gate ${gate.status}: no time for repair before shiftEnd`;
  if (!issues) return `gate ${gate.status}: no new issues to repair`;
  const next = await repair(group, cursor, sha, { kind: 'gate', round: cursor.gate + 1, issues }, published);
  return typeof next === 'string' ? `gate ${gate.status}: ${next}` : next;
}

function deferPublication(group: Group, proof: Evidence, error: GitHubUnavailable, published?: Published) {
  const { scout: { ledger }, tree: { branch }, members, check } = group;
  const key = `pr-create:${branch}:main`;
  const pull = published?.pull ?? ledger.effects.get<Pull>(key);
  const uncertain = !error.noPull && ledger.effects.pending(key);
  const final = check?.final;
  let detail = final ? 'no PR was opened' : 'PR not opened yet';
  if (uncertain) detail = 'PR creation unconfirmed; check the head branch before opening one';
  if (pull) detail = 'PR update unconfirmed';
  const reason = `verified locally; GitHub ${final ? 'was ' : ''}unreachable, ${detail}; local branch ${branch}`;
  ledger.verification.finish(members, proof, { status: final ? 'needs-human' : 'github-pending', reason,
    github: pull ? 'update' : uncertain ? 'unconfirmed' : 'unpublished',
    ...(pull && { url: pull.url }), ...(published && { gate: published.gate.status }) });
}

async function processGroup(group: Group) {
  const { scout, members, brief } = group;
  const { ledger, config, target } = scout;
  let cursor = ledger.verification.cursor(brief.testId, scout.commitSha);
  let proof = initialEvidence(members);
  let published: Published | undefined;
  const finish = (status: Resolution['status'], reason: string) => {
    ledger.verification.finish(members, proof, { status, reason,
      ...(published && { url: published.pull.url, gate: published.gate.status }) });
  };
  let phase = 'verification';
  try {
    for (;;) {
      target.signal.throwIfAborted();
      phase = 'verification';
      proof = await verifyRound(group, cursor);
      if (proof.reason || !proof.sha) {
        const next = await afterRejection(group, cursor, proof);
        if (typeof next === 'string') return finish('rejected', next);
        cursor = next;
        continue;
      }
      phase = 'fork publication or gate lookup';
      published = undefined; // A prior gate receipt does not describe a repaired SHA.
      published = await publish(group, proof, cursor.gate + cursor.verify);
      if (!published) return; // Already checked during the last ten minutes.
      if (pending(published.gate) && !group.check?.final) return finish('gate-pending', 'awaiting SonarQube analysis');
      phase = group.check ? 'late PR head check or update' : 'PR label or merge';
      if (await conclude(group, proof, published)) {
        return finish(config.autoMerge ? 'merged' : 'ready-for-human', 'verified; gate OK');
      }
      phase = 'gate feedback';
      const next = await afterGate(group, cursor, proof.sha, published);
      if (typeof next === 'string') return finish('needs-human', next);
      cursor = next;
    }
  } catch (error) {
    target.signal.throwIfAborted();
    if (error instanceof GitHubUnavailable) return deferPublication(group, proof, error, published);
    return finish(phase === 'verification' ? 'rejected' : 'needs-human', `${phase} failed`);
  }
}

export function recheckPending(scout: Scout, nightId: string, check: Recheck) {
  return processGroups(scout, nightId, check);
}

export function verify(scout: Scout, nightId: string) {
  return processGroups(scout, nightId);
}

async function processGroups(scout: Scout, nightId: string, check?: Recheck) {
  const { ledger, config, target } = scout;
  for (const { testId, branch, brief: json, status } of ledger.repairs.patched(Boolean(check))) {
    target.signal.throwIfAborted();
    if (status === 'github-pending' && !check?.final && !ledger.verification.claimPublication(testId, Date.now())) continue;
    const members = ledger.repairs.members(testId);
    const ids = members.map(member => member.testId);
    const brief = validatedBrief(json, ids, config.allowProductEdits);
    const tree = treeFor(target.root, testId, nightId);
    const project = config.targetSonarProjectKey;
    if (!brief?.filesToTouch.length || tree.branch !== branch || !project) {
      ledger.verification.finish(members, initialEvidence(members), { status: 'rejected', reason: 'invalid repair handoff' });
      continue;
    }
    const scope = sha256(JSON.stringify([branch, ids]));
    await processGroup({ scout, members, tree, brief, project, scope, ...(check && { check }) });
  }
}
