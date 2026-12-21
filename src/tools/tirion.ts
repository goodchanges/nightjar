import { homedir } from 'node:os';
import { dirname } from 'node:path';
import { CommandSubagentRunner, createShellSubagentProfile, LocalSandbox } from '@future-agi/omega-core';
import { z } from 'zod';
import { boundedText } from '../log/redact.ts';
import type { Grant } from '../state/budget.ts';

const provider = 'google';
const model = 'gemini-3.5-flash-lite';
const tools = [
  'read_slice', 'grep', 'glob', 'list_dir', 'definition_search', 'reference_search', 'diff_context',
  'apply_patch', 'write_file', 'mcp__sonarqube_ci__search_sonar_issues_in_projects',
  'mcp__sonarqube_ci__get_project_quality_gate_status',
];

function profile(cwd: string, grant: Grant, tirionPath: string) {
  const { GEMINI_API_KEY, SONARQUBE_TOKEN, TIRION_HOME } = process.env;
  if (!GEMINI_API_KEY || !SONARQUBE_TOKEN || grant.model !== model || !grant.timeoutSec) {
    throw new Error('Fixer is not configured');
  }
  return createShellSubagentProfile({
    command: tirionPath, cwd, timeoutMs: grant.timeoutSec * 1000 + 15_000,
    args: [
      '--prompt', '-', '--format', 'result-json', '--mode', 'build', '-C', cwd,
      '--build-provider-profile', provider, '--build-base-model', model,
      '--prompt-permission-mode', 'fail-on-ask', '--no-memory-auto-save', '--no-subagents',
      '--timeout', String(grant.timeoutSec), '--max-model-requests', String(grant.maxModelRequests),
      ...tools.flatMap(name => ['--allow-tool', name]),
    ],
    env: {
      PATH: `${dirname(tirionPath)}:/usr/local/bin:/usr/bin:/bin`, HOME: homedir(), ...(TIRION_HOME && { TIRION_HOME }),
      GEMINI_API_KEY, SONARQUBE_TOKEN, TIRION_BUILD_PROVIDER_PROFILE: provider, TIRION_BUILD_BASE_MODEL: model,
    },
  });
}

const value = z.string().transform(boundedText).catch('');
const aggregate = z.object({
  session_id: value, provider: value, configured_model: value, effective_model: value, final_text: value, error: value,
  exit_code: z.int().nullable().catch(null), exit_classification: value,
  outcome: z.object({ status: value, reason: value }).catch({ status: '', reason: '' }),
});

type Execution = { exitCode: number; stdout: string; stderr: string; timedOut: boolean; cancelled: boolean };

type Parsed = z.infer<typeof aggregate>;
function classification(run: Execution, result: Parsed, raw: Record<string, unknown>) {
  const diagnostics = [run.stderr, JSON.stringify(raw.error), JSON.stringify(raw.mcp_degraded)].join('\n');
  if (run.exitCode === 1 && !raw.model_steps && /sonarqube_ci|sonarqube[ -]mcp/i.test(diagnostics)) {
    return 'sonar-unavailable';
  }
  if (run.timedOut || run.cancelled) return 'tirion-interrupted';
  if ((result.provider && result.provider !== provider) || (result.configured_model && result.configured_model !== model)
      || (result.effective_model && result.effective_model !== model)) {
    return 'route-mismatch';
  }
  if (run.exitCode === 75) return 'retry';
  if (run.exitCode !== 0) return 'tirion-failed';
  if (result.provider !== provider || result.configured_model !== model) return 'route-mismatch';
  if (!result.session_id || result.exit_code !== 0 || result.exit_classification !== 'success'
      || result.outcome.status !== 'completed') return 'invalid-result';
  return 'completed';
}

export function tirionResult(run: Execution) {
  let raw: Record<string, unknown> = {};
  try {
    raw = z.record(z.string(), z.unknown()).parse(JSON.parse(run.stdout));
  } catch { /* Startup failures can have only stderr. Never echo a JSON parser excerpt. */ }
  const result = aggregate.parse(raw);
  // Omega can turn a launch exception into stderr. Use it for classification only.
  return { status: classification(run, result, raw), exitCode: run.exitCode, sessionId: result.session_id || null, result };
}
export type TirionResult = ReturnType<typeof tirionResult>;

export async function runTirion(
  cwd: string, prompt: string, grant: Grant, signal: AbortSignal, tirionPath: string,
): Promise<TirionResult> {
  signal.throwIfAborted();
  const shell = profile(cwd, grant, tirionPath);
  const sandbox = new LocalSandbox({ mode: 'local', root: cwd, inheritEnv: false, timeoutMs: shell.timeoutMs! });
  try {
    const run = await new CommandSubagentRunner().run({
      task: prompt, profile: shell, sandbox, signal, traceValueFree: true, previewChars: 0,
    });
    return tirionResult(run);
  } finally {
    await sandbox.dispose();
  }
}
