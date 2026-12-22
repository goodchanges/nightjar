import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

const selector = z.union([
  z.strictObject({ branch: z.string().trim().min(1) }),
  z.strictObject({ pullRequest: z.int().positive() }),
]);
export type SonarSelector = z.infer<typeof selector>;
const paging = z.object({ pageIndex: z.int().positive(), pageSize: z.int().positive(), total: z.int().nonnegative() });
const errors = z.object({ errors: z.array(z.object({ msg: z.string() })).min(1) });
const issue = z.object({
  key: z.string(), component: z.string(), issueStatus: z.literal('OPEN'), rule: z.string(),
  message: z.string(), severity: z.string().optional(), line: z.int().optional(),
});
const gateStatus = z.enum(['OK', 'WARN', 'ERROR', 'NONE']);
const gate = z.object({ projectStatus: z.object({ status: gateStatus }) });
export type SonarIssue = z.infer<typeof issue>;
export type GateStatus = z.infer<typeof gate>['projectStatus']['status'];
type Problem = 'not-configured' | 'unavailable' | 'invalid-response' | 'file-not-found' | 'timeout' | 'http';
export type SonarResult<T> = { ok: true; value: T; note?: 'component-not-found' } | { ok: false; reason: Problem; status?: number };

class Failure extends Error {
  readonly reason: Problem;
  readonly status?: number;
  constructor(reason: Problem, status?: number) {
    super(reason);
    this.reason = reason;
    if (status !== undefined) this.status = status;
  }
}

async function read<T>(signal: AbortSignal, fn: (signal: AbortSignal) => Promise<T>, timeoutMs = 90_000): Promise<SonarResult<T>> {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
  try {
    const value = await fn(deadline);
    deadline.throwIfAborted();
    return { ok: true, value };
  } catch (error) {
    signal.throwIfAborted();
    if (deadline.aborted) return { ok: false, reason: 'timeout' };
    if (!(error instanceof Failure)) return { ok: false, reason: 'invalid-response' };
    return { ok: false, reason: error.reason, ...(error.status && { status: error.status }) };
  }
}

// A missing branch, PR, project or endpoint is not evidence of zero file issues. Never echo response text.
async function missingComponent(response: Response, key: string) {
  const body = await response.text();
  const matches = (message: string) => {
    const text = message.trim().replaceAll(key, '<key>');
    return /^component(?: (?:with )?key)?(?: ['"]?<key>['"]?)? (?:not found|does not exist)\.?$/i.test(text);
  };
  if (matches(body)) return true;
  try {
    const parsed = errors.safeParse(JSON.parse(body));
    return parsed.success && parsed.data.errors.every(({ msg }) => matches(msg));
  } catch { return false; }
}

function transient(status: number) {
  return status === 408 || status === 429 || status >= 500;
}

async function checkFailure(url: URL, response: Response, last: boolean) {
  const { status } = response;
  const key = url.searchParams.get('componentKeys');
  if (key && url.searchParams.get('p') === '1' && (status === 400 || status === 404)) {
    if (await missingComponent(response, key)) throw new Failure('file-not-found');
    throw new Failure('http', status);
  }
  await response.body?.cancel();
  if (last || !transient(status)) throw new Failure('http', status);
}

async function request(url: URL, signal: AbortSignal, retries = 2): Promise<unknown> {
  const token = process.env.SONAR_TOKEN;
  if (!token) throw new Failure('not-configured');
  for (let attempt = 0; ; attempt++) {
    if (attempt) await sleep(250 * 2 ** (attempt - 1), undefined, { signal });
    signal.throwIfAborted();
    const timeout = AbortSignal.timeout(15_000);
    try {
      const response = await fetch(url, { signal: AbortSignal.any([signal, timeout]), redirect: 'error',
        headers: { Authorization: `Bearer ${token}` } });
      if (response.ok) return await response.json();
      await checkFailure(url, response, attempt === retries);
    } catch (error) {
      if (error instanceof Failure || error instanceof SyntaxError) throw error;
      signal.throwIfAborted();
      if (attempt === retries) {
        const expired = timeout.aborted || (error instanceof Error && error.name === 'TimeoutError');
        throw new Failure(expired ? 'timeout' : 'unavailable');
      }
    }
  }
}

function api(path: string, params: Record<string, string>) {
  const url = new URL(path, 'https://sonarcloud.io');
  url.search = new URLSearchParams(params).toString();
  return url;
}

async function issuePages(url: URL, signal: AbortSignal, project?: string): Promise<SonarIssue[]> {
  const rows: SonarIssue[] = [];
  const row = project ? issue.extend({ project: z.literal(project) }) : issue;
  url.searchParams.set('ps', '100');
  for (let page = 1; ; page++) {
    url.searchParams.set('p', String(page));
    // File lookups retry the entire validated read once, never another nested retry per page.
    const data = await request(new URL(url), signal, project ? 2 : 0);
    const { paging: { pageIndex, pageSize, total }, issues: items } = z.object({ paging, issues: z.array(row) }).parse(data);
    if (page !== pageIndex || items.length !== Math.min(pageSize, total - rows.length)) {
      throw new Failure('invalid-response');
    }
    rows.push(...items);
    if (rows.length === total) return rows;
  }
}

const projectKey = z.string().regex(/^[\w.:-]+$/);
const pullRequest = z.int().positive();
const revision = z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i);
const taskResult = z.object({ task: z.object({
  id: z.string(), componentKey: z.string(), type: z.literal('REPORT'),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'SUCCESS', 'FAILED', 'CANCELED']),
  analysisId: z.string().trim().min(1).optional(), pullRequest: z.string().optional(),
}) });
const prList = z.object({ pullRequests: z.array(z.looseObject({ key: z.string() })) });
const analysis = z.object({
  analysisDate: z.string().refine(date => Number.isFinite(Date.parse(date))),
  commit: z.object({ sha: revision }), status: z.object({ qualityGateStatus: gateStatus }),
});

async function waitFor<T>(signal: AbortSignal, once: boolean, probe: () => Promise<T | undefined>): Promise<T> {
  for (let delay = 2_000; ; delay = Math.min(30_000, delay * 2)) {
    signal.throwIfAborted();
    const value = await probe();
    if (value !== undefined) return value;
    if (once) throw new Failure('timeout');
    await sleep(delay, undefined, { signal });
  }
}

function completedTask(project: string, pr: string, id: string, signal: AbortSignal, once: boolean) {
  const url = api('/api/ce/task', { id });
  return waitFor(signal, once, async () => {
    const { task } = taskResult.parse(await request(url, signal));
    if (task.id !== id || task.componentKey !== project || (task.pullRequest && task.pullRequest !== pr)) {
      throw new Failure('invalid-response');
    }
    return task.status === 'PENDING' || task.status === 'IN_PROGRESS' ? undefined : task;
  });
}

// Cloud lists PRs before their analysis exists. Re-read BOTH views on disagreement:
// a previously captured row may itself have changed while project_status caught up.
async function pendingRead(url: URL, signal: AbortSignal) {
  try {
    return await request(url, signal);
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof Failure) throw error;
    return undefined; // A partial JSON document is not evidence of a completed analysis.
  }
}

function analyzedGate(project: string, pr: string, sha: string, statusUrl: URL, signal: AbortSignal, once: boolean) {
  const url = api('/api/project_pull_requests/list', { project });
  return waitFor(signal, once, async () => {
    const listing = prList.safeParse(await pendingRead(url, signal));
    if (!listing.success) return;
    const matches = listing.data.pullRequests.filter(row => row.key === pr);
    const row = analysis.safeParse(matches[0]);
    if (!row.success || row.data.commit.sha.toLowerCase() !== sha.toLowerCase()) return;
    if (matches.length > 1) throw new Failure('invalid-response');
    const decision = gate.safeParse(await pendingRead(statusUrl, signal));
    if (!decision.success) return;
    const { status } = decision.data.projectStatus;
    return status === row.data.status.qualityGateStatus ? status : undefined;
  });
}

/** Supply a CE task ID only from the scanner receipt for this PR and SHA, never from latest activity. */
export async function pollGate(project: string, pr: number, sha: string, signal: AbortSignal,
  ceTaskId?: string, timeoutMs = 600_000, once = false): Promise<{ passed: boolean; status: string }> {
  signal.throwIfAborted();
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
    return { passed: false, status: 'TIMEOUT' };
  }
  const result = await read(signal, async deadline => {
    const key = projectKey.parse(project);
    const number = String(pullRequest.parse(pr));
    revision.parse(sha);
    let params: Record<string, string> = { projectKey: key, pullRequest: number };
    if (ceTaskId !== undefined) {
      const task = await completedTask(key, number, z.string().trim().min(1).parse(ceTaskId), deadline, once);
      if (task.status !== 'SUCCESS') return `CE_${task.status}`;
      if (!task.analysisId) throw new Failure('invalid-response');
      params = { analysisId: task.analysisId };
    }
    return analyzedGate(key, number, sha, api('/api/qualitygates/project_status', params), deadline, once);
  }, timeoutMs);
  if (result.ok) return { passed: result.value === 'OK', status: result.value };
  const status = result.status ? `HTTP_${result.status}` : result.reason.toUpperCase().replaceAll('-', '_');
  return { passed: false, status };
}

/** Cloud PR analysis already limits results to issues introduced by the PR. */
export async function newIssues(project: string, pr: number, signal: AbortSignal): Promise<SonarIssue[]> {
  const result = await read(signal, async deadline => {
    const key = projectKey.parse(project);
    const url = api('/api/issues/search', {
      componentKeys: key, pullRequest: String(pullRequest.parse(pr)), issueStatuses: 'OPEN',
    });
    const rows = await issuePages(url, deadline, key);
    if (rows.some(row => row.component !== key && !row.component.startsWith(`${key}:`))) {
      throw new Failure('invalid-response');
    }
    return rows;
  });
  if (!result.ok) throw new Failure(result.reason, result.status);
  return result.value;
}

type LookupError = Extract<SonarResult<never>, { ok: false }>;

export function lookupReason(error: LookupError) {
  if (error.status) return `HTTP ${error.status}`;
  if (error.reason === 'unavailable') return 'network error';
  return error.reason.replaceAll('-', ' ');
}

/** One client per investigation and branch/PR. Trinity file keys use project:repo-relative-path. */
export class Sonar {
  readonly #project: string;
  readonly #scope: SonarSelector;
  readonly #signal: AbortSignal;

  constructor(project: string, scope: SonarSelector, signal = new AbortController().signal) {
    this.#project = z.string().trim().min(1).parse(project);
    this.#scope = selector.parse(scope);
    this.#signal = signal;
  }

  #url(path: string, params: Record<string, string>) {
    const url = api(path, params);
    for (const [name, value] of Object.entries(this.#scope)) url.searchParams.set(name, String(value));
    return url;
  }

  qualityGate(): Promise<SonarResult<{ status: GateStatus; passed: boolean }>> {
    return read(this.#signal, async signal => {
      const url = this.#url('/api/qualitygates/project_status', { projectKey: this.#project });
      const { status } = gate.parse(await request(url, signal)).projectStatus;
      return { status, passed: status === 'OK' };
    });
  }

  async openIssues(file: string, retry?: (reason: string) => void): Promise<SonarResult<SonarIssue[]>> {
    const first = await this.#fileIssues(file);
    if (first.ok || first.reason === 'not-configured' || (first.status && !transient(first.status))) return first;
    retry?.(lookupReason(first));
    await sleep(250, undefined, { signal: this.#signal });
    this.#signal.throwIfAborted();
    return this.#fileIssues(file);
  }

  async #fileIssues(file: string): Promise<SonarResult<SonarIssue[]>> {
    const result = await read(this.#signal, async signal => {
      const key = `${this.#project}:${file}`;
      const url = this.#url('/api/issues/search', { componentKeys: key, issueStatuses: 'OPEN' });
      const issues = await issuePages(url, signal);
      if (issues.some(row => row.component !== key)) throw new Failure('invalid-response');
      return issues;
    });
    if (!result.ok && result.reason === 'file-not-found') return { ok: true, value: [], note: 'component-not-found' };
    return result;
  }
}
