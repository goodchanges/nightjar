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
const gate = z.object({ projectStatus: z.object({ status: z.enum(['OK', 'WARN', 'ERROR', 'NONE']) }) });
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

async function read<T>(signal: AbortSignal, fn: (signal: AbortSignal) => Promise<T>): Promise<SonarResult<T>> {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(90_000)]);
  try {
    return { ok: true, value: await fn(deadline) };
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

async function checkFailure(url: URL, response: Response, attempt: number) {
  const { status } = response;
  const key = url.searchParams.get('componentKeys');
  if (key && url.searchParams.get('p') === '1' && (status === 400 || status === 404)) {
    if (await missingComponent(response, key)) throw new Failure('file-not-found');
    throw new Failure('http', status);
  }
  await response.body?.cancel();
  if (attempt === 2 || (status < 500 && status !== 429 && status !== 408)) throw new Failure('http', status);
}

async function request(url: URL, signal: AbortSignal): Promise<unknown> {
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
      await checkFailure(url, response, attempt);
    } catch (error) {
      if (error instanceof Failure || error instanceof SyntaxError) throw error;
      if (attempt === 2) throw new Failure(timeout.aborted ? 'timeout' : 'unavailable');
    }
  }
}

async function issuePages(url: URL, signal: AbortSignal): Promise<SonarIssue[]> {
  const rows: SonarIssue[] = [];
  url.searchParams.set('ps', '100');
  for (let page = 1; ; page++) {
    url.searchParams.set('p', String(page));
    const data = await request(new URL(url), signal);
    const { paging: { pageIndex, pageSize, total }, issues: items } = z.object({ paging, issues: z.array(issue) }).parse(data);
    if (page !== pageIndex || items.length !== Math.min(pageSize, total - rows.length)) {
      throw new Failure('invalid-response');
    }
    rows.push(...items);
    if (rows.length === total) return rows;
  }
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
    const url = new URL(path, 'https://sonarcloud.io');
    for (const [name, value] of Object.entries({ ...params, ...this.#scope })) url.searchParams.set(name, String(value));
    return url;
  }

  qualityGate(): Promise<SonarResult<{ status: GateStatus; passed: boolean }>> {
    return read(this.#signal, async signal => {
      const url = this.#url('/api/qualitygates/project_status', { projectKey: this.#project });
      const { status } = gate.parse(await request(url, signal)).projectStatus;
      return { status, passed: status === 'OK' };
    });
  }

  async openIssues(file: string): Promise<SonarResult<SonarIssue[]>> {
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
