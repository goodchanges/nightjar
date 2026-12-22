import type Database from 'better-sqlite3';
import type { RunLog } from '../log/runlog.ts';
import type { Finding } from './scout.ts';
import { permittedFiles } from '../guardrails/diff-policy.ts';
import { surveyedFile } from '../tools/evidence.ts';
import type { Target } from '../tools/pytest.ts';

export const groupKey = `coalesce(json_extract(notes, '$.groupId'), test_id)`;
type Member = Pick<Finding, 'testId' | 'signatures' | 'commitSha'> & { polluter: string | null; groupId: string | null };

// Connected components, not just neighbours of the first test: B can link A's signature to C's polluter.
function components(rows: Member[]) {
  const parent = new Map<string, string>();
  function root(id: string) {
    let current = id;
    while (parent.has(current)) current = parent.get(current)!;
    if (current !== id) parent.set(id, current);
    return current;
  }
  const owner = new Map<string, string>();
  for (const { testId, signatures, polluter, commitSha } of rows) {
    const file = testId.split('::', 1)[0];
    const keys = signatures.filter(Boolean).map(signature => [commitSha, file, signature]);
    if (polluter) keys.push([commitSha, polluter]);
    for (const key of keys.map(parts => JSON.stringify(parts))) {
      const first = owner.get(key);
      if (!first) owner.set(key, testId);
      else if (root(first) !== root(testId)) parent.set(root(testId), root(first));
    }
  }
  return Map.groupBy(rows, row => root(row.testId)).values();
}

// Patrol may discover a sibling after publication. Recheck the existing patch, never buy another
// diagnosis or open a second PR. Don't retroactively credit a merged or unsuccessful repair.
function extendGroup(db: Database.Database, id: string, ids: string[], target: Target, allowProductEdits: boolean) {
  const prior = db.prepare<[string], { status: string; branch: string | null; url: string | null; notes: string }>(
    `SELECT status, fix_branch AS branch, pr_url AS url, notes FROM flaky_tests WHERE test_id=?`).get(id)!;
  const { brief, briefModel } = JSON.parse(prior.notes);
  // Patrol skips Detective for an existing repair. Rebuild its member scope from the same pinned selection.
  const files = ids.map(testId => surveyedFile(target, testId));
  const reusable = Array.isArray(brief?.filesToTouch) && prior.branch && ['ready-for-human', 'patched', 'gate-pending', 'github-pending'].includes(prior.status);
  if (!reusable || !files.every(file => file !== undefined)) {
    db.prepare(`UPDATE flaky_tests SET status='needs-human', notes=json_set(notes, '$.decisionReason', 'prior group not reusable')
      WHERE ${groupKey}=? AND status='classified'`).run(id);
    return;
  }
  const memberTestFiles = [...new Set(files)];
  const filesToTouch = permittedFiles([...new Set<string>([...brief.filesToTouch, ...memberTestFiles])], allowProductEdits);
  db.prepare(`UPDATE flaky_tests SET status='patched', fix_branch=?, pr_url=?, gate_status=NULL,
    notes=json_patch(notes, ?) WHERE ${groupKey}=?`).run(prior.branch, prior.url,
    JSON.stringify({ brief: { ...brief, testIds: ids, memberTestFiles, filesToTouch }, briefModel, verification: null }), id);
}

export function assignGroups(db: Database.Database, log: RunLog, target: Target, allowProductEdits: boolean) {
  const rows = db.prepare<[], Omit<Member, 'signatures'> & { signatures: string }>(`SELECT test_id AS testId, polluter,
    json_extract(notes, '$.groupId') AS groupId, json_extract(notes, '$.signatures') AS signatures,
    json_extract(notes, '$.commitSha') AS commitSha FROM flaky_tests WHERE kind!='infra' ORDER BY rowid`).all();
  if (!rows.some(row => !row.groupId)) return;
  const groups = components(rows.map(row => ({ ...row, signatures: JSON.parse(row.signatures) })));
  log.transaction(emit => {
    const save = db.prepare(`UPDATE flaky_tests SET notes=json_set(notes, '$.groupId', ?) WHERE test_id=?`);
    for (const members of groups) {
      const added = members.filter(row => !row.groupId);
      if (!added.length) continue;
      const previous = new Set(members.flatMap(row => row.groupId ? [row.groupId] : []));
      const id = previous.values().next().value ?? members[0]!.testId;
      const ids = members.map(row => row.testId);
      for (const item of added) save.run(id, item.testId);
      if (previous.size === 1) extendGroup(db, id, ids, target, allowProductEdits);
      if (previous.size > 1) {
        db.prepare(`UPDATE flaky_tests SET status='needs-human', notes=json_set(notes,'$.decisionReason','ambiguous prior groups')
          WHERE ${groupKey}=? AND status='classified'`).run(id);
      }
      const message = `repair group ${id} (${ids.length} tests): ${ids.join(', ')}`;
      emit({ agent: 'detective', step: 'investigate', event: 'note', data: { message } });
    }
  });
}
