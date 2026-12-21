import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';

const schema = `
  CREATE TABLE IF NOT EXISTS shift_plan (
    night_id TEXT PRIMARY KEY, commit_sha TEXT NOT NULL, test_selector TEXT NOT NULL,
    planned INTEGER NOT NULL, fingerprint TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS steps (
    night_id TEXT NOT NULL, step_index INTEGER NOT NULL, name TEXT NOT NULL,
    status TEXT NOT NULL, started_at TEXT NOT NULL, finished_at TEXT,
    PRIMARY KEY (night_id, step_index)
  );
  CREATE TABLE IF NOT EXISTS iterations (
    iteration_id INTEGER PRIMARY KEY, night_id TEXT NOT NULL, phase TEXT NOT NULL,
    commit_sha TEXT NOT NULL, test_selector TEXT NOT NULL, iteration INTEGER NOT NULL,
    seed INTEGER NOT NULL CHECK (seed BETWEEN 0 AND 4294967295),
    status TEXT NOT NULL, junit_path TEXT, started_at TEXT NOT NULL, finished_at TEXT,
    UNIQUE (night_id, phase, commit_sha, test_selector, iteration)
  );
  CREATE TABLE IF NOT EXISTS test_results (
    iteration_id INTEGER NOT NULL REFERENCES iterations(iteration_id), test_id TEXT NOT NULL,
    outcome TEXT NOT NULL, duration_ms REAL NOT NULL, error_signature TEXT, position INTEGER,
    PRIMARY KEY (iteration_id, test_id)
  );
  CREATE TABLE IF NOT EXISTS verification_attribution (
    source_id INTEGER NOT NULL REFERENCES iterations(iteration_id),
    test_id TEXT NOT NULL, base_id INTEGER NOT NULL REFERENCES iterations(iteration_id),
    confirmation_id INTEGER REFERENCES iterations(iteration_id),
    decision TEXT NOT NULL CHECK(decision IN ('pre-existing','inconclusive','regression')),
    PRIMARY KEY(source_id, test_id)
  );
  CREATE INDEX IF NOT EXISTS attribution_by_base ON verification_attribution(base_id, test_id);
  CREATE TABLE IF NOT EXISTS flaky_tests (
    night_id TEXT NOT NULL, test_id TEXT NOT NULL, kind TEXT, runs INTEGER NOT NULL,
    failures INTEGER NOT NULL, failing_seeds TEXT NOT NULL, polluter TEXT, status TEXT NOT NULL,
    fix_branch TEXT, pr_url TEXT, gate_status TEXT, notes TEXT,
    PRIMARY KEY (night_id, test_id)
  );
  CREATE TABLE IF NOT EXISTS side_effects (
    idempotency_key TEXT NOT NULL PRIMARY KEY, kind TEXT NOT NULL, status TEXT NOT NULL,
    result_json TEXT, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS events (
    seq INTEGER PRIMARY KEY, ts TEXT NOT NULL, agent TEXT NOT NULL, step TEXT NOT NULL,
    event TEXT NOT NULL, data_json TEXT NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL
  );
`;

function acquireWriter(stateDir: string): Database.Database {
  const lock = new Database(join(stateDir, 'nightjar.lock.db'), { timeout: 0 });
  try {
    lock.pragma('busy_timeout = 0');
    lock.pragma('journal_mode = DELETE');
    lock.exec('BEGIN IMMEDIATE'); // Only one RESERVED writer; concurrent SHARED readers do not block it.
    return lock; // Keep the rollback transaction open. Closing the handle releases it.
  } catch (error) {
    lock.close();
    if (error instanceof Database.SqliteError && error.code === 'SQLITE_BUSY') {
      throw new Error('another Nightjar is running', { cause: error });
    }
    throw error;
  }
}

export function isNightId(nightId: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{0,127}$/i.test(nightId) && nightId.toLowerCase() !== 'nightjar.lock';
}

export function openState(root: string, nightId: string) {
  if (!isNightId(nightId)) throw new Error('Invalid night ID');
  const state = join(root, 'state');
  mkdirSync(state, { recursive: true, mode: 0o700 });
  const lock = acquireWriter(state);
  let db: Database.Database | undefined;
  try {
    db = new Database(join(state, `${nightId}.db`));
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = FULL');
    db.pragma('foreign_keys = ON');
    db.exec(schema);
    if (!db.prepare("SELECT 1 FROM pragma_table_info('test_results') WHERE name = 'position'").get()) {
      db.exec('ALTER TABLE test_results ADD COLUMN position INTEGER');
    }
    if (!db.prepare("SELECT 1 FROM pragma_table_info('test_results') WHERE name = 'traceback'").get()) {
      db.exec('ALTER TABLE test_results ADD COLUMN traceback TEXT');
    }
    if (!db.prepare("SELECT 1 FROM pragma_table_info('iterations') WHERE name = 'infra_attempts'").get()) {
      db.exec('ALTER TABLE iterations ADD COLUMN infra_attempts INTEGER NOT NULL DEFAULT 0');
    }
    return { db, lock };
  } catch (error) {
    db?.close();
    lock.close();
    throw error;
  }
}
