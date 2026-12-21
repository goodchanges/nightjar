import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

const selector = z.union([
  z.strictObject({ branch: z.string().trim().min(1) }),
  z.strictObject({ pullRequest: z.int().positive() }),
]);
export type SonarSelector = z.infer<typeof selector>;
const paging = z.object({ pageIndex: z.int().positive(), pageSize: z.int().positive(), total: z.int().nonnegative() });
const component = z.object({ path: z.string().optional(), key: z.string().min(1) });
const issue = z.object({
  key: z.string(), component: z.string(), issueStatus: z.literal('OPEN'), rule: z.string(),
  message: z.string(), severity: z.string().optional(), line: z.int().optional(),
});
const gate = z.object({ projectStatus: z.object({ status: z.enum(['OK', 'WARN', 'ERROR', 'NONE']) }) });
export type SonarIssue = z.infer<typeof issue>;
export type GateStatus = z.infer<typeof gate>['projectStatus']['status'];
type Problem = 'not-configured' | 'unavailable' | 'invalid-response' | 'file-not-found' | 'timeout' | 'http';
export type SonarResult<T> = { ok: true; value: T } | { ok: false; reason: Problem; status?: number };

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
      await response.body?.cancel();
      const status = response.status;
      if (attempt === 2 || (status < 500 && status !== 429 && status !== 408)) throw new Failure('http', status);
    } catch (error) {
      if (error instanceof Failure || error instanceof SyntaxError) throw error;
      if (attempt === 2) throw new Failure(timeout.aborted ? 'timeout' : 'unavailable');
    }
  }
}

async function pages<T>(url: URL, field: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T[]> {
  const rows: T[] = [];
  url.searchParams.set('ps', '100');
  for (let page = 1; ; page++) {
    url.searchParams.set('p', String(page));
    const data = await request(new URL(url), signal);
    const { pageIndex, pageSize, total } = z.object({ paging }).parse(data).paging;
    const items = z.array(schema).parse((data as Record<string, unknown>)[field]);
    if (page !== pageIndex || items.length !== Math.min(pageSize, total - rows.length)) {
      throw new Failure('invalid-response');
    }
    rows.push(...items);
    if (rows.length === total) return rows;
  }
}

/** One client per investigation and branch/PR. Component keys need not be file paths. */
export class Sonar {
  readonly #project: string;
  readonly #scope: SonarSelector;
  readonly #signal: AbortSignal;
  #keys?: Map<string | undefined, string>;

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

  openIssues(file: string): Promise<SonarResult<SonarIssue[]>> {
    return read(this.#signal, async signal => {
      if (!this.#keys) {
        const tree = this.#url('/api/components/tree', { component: this.#project });
        const files = await pages(tree, 'components', component, signal);
        this.#keys = new Map(files.map(row => [row.path, row.key]));
      }
      const key = this.#keys.get(file);
      if (!key) throw new Failure('file-not-found');
      const url = this.#url('/api/issues/search', {
        componentKeys: key, onComponentOnly: 'true', issueStatuses: 'OPEN',
      });
      const issues = await pages(url, 'issues', issue, signal);
      if (issues.some(row => row.component !== key)) throw new Failure('invalid-response');
      return issues;
    });
  }
}
