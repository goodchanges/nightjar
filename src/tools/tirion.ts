import { homedir } from 'node:os';
import { dirname } from 'node:path';
import { CommandSubagentRunner, createShellSubagentProfile, LocalSandbox } from '@future-agi/omega-core';
import { z } from 'zod';
import { boundedText, outputLimit, redact } from '../log/redact.ts';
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
      ...(grant.pause ? ['--resume', grant.pause.sessionId, '--no-resume-picker'] : []),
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
// Only the final session snapshot is cumulative. Turn usage is not an additional charge.
const counter = z.int().nonnegative().optional().catch(undefined);
const sessionCost = z.object({ input_tokens: counter, output_tokens: counter, estimated_usd_micros: counter });
const usage = z.object({ session: sessionCost, session_incomplete: z.null().optional() })
  .transform(({ session }) => ({ session })).optional().catch(undefined);
const aggregate = z.object({
  usage, model_steps: counter,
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

// The runner converts thrown sandbox exceptions into stderr. Do not retain arbitrary exception text.
class TirionSandbox extends LocalSandbox {
  override async run(command: Parameters<LocalSandbox['run']>[0]) {
    try {
      return await super.run(command);
    } catch {
      throw new Error('Tirion launch failed');
    }
  }
}

function withoutPrompt(text: string, prompt: string) {
  if (!prompt) return text;
  // Remove echoed stdin before classification too: the instructions themselves mention sonarqube_ci.
  let clean = text.replaceAll(JSON.stringify(prompt), '[PROMPT]').replaceAll(prompt, '[PROMPT]');
  for (const line of prompt.split('\n')) if (line) clean = clean.replaceAll(line, '[PROMPT]');
  return clean;
}

function tail(text: string) {
  return redact(text).trimEnd().replaceAll('\0', '\\0').slice(-outputLimit)
    .split(/\r\n?|\n|\u2028|\u2029/).slice(-40).join('\n').toWellFormed();
}

function failureCause(status: ReturnType<typeof classification>, run: Execution, stderr: string, result: Parsed) {
  if (run.timedOut) return 'Tirion timed out';
  if (run.cancelled) return 'Tirion cancelled';
  if (status === 'route-mismatch') return 'unexpected provider or model';
  if (status === 'invalid-result') return 'incomplete or invalid result JSON';
  if (status === 'retry') return 'provider connection lost';
  if (status === 'sonar-unavailable') return 'required SonarQube MCP unavailable';
  const detail = stderr.split('\n').at(-1)?.trim() || result.error || result.outcome.reason || 'no diagnostics from Tirion';
  return detail.replaceAll(/[\p{Cc}\u2028\u2029]/gu, ' ').slice(0, 256).toWellFormed();
}

// A generic 429, a rate limit on another resource, and provider outages are not TPM/RPM.
// Google may include a short retry hint even for a daily limit: the daily metric wins.
function quotaError(text: string) {
  if (!/RESOURCE_EXHAUSTED|quota exceeded|limit exceeded|\b429\b/i.test(text)) return;
  if (/per[ _-]?day|daily|\b(?:rpd|tpd)\b|\/(?:day|d)\b/i.test(text)) return { kind: 'day' } as const;
  if (!/(?:input[ _-]?tokens?|requests?)(?:[ _-]?count)?[ _-]?per[ _-]?minute|\b(?:rpm|tpm)\b/i.test(text)) return;
  const hint = /retry(?: in|Delay["']?\s*:)[\s"']*(\d+(?:\.\d+)?)\s*(ms|s|m)/i.exec(text);
  const unit = hint?.[2]?.toLowerCase();
  const ms = hint ? Number(hint[1]) * (unit === 'ms' ? 1 : unit === 'm' ? 60_000 : 1000) : 60_000;
  return { kind: 'minute', delayMs: Math.min(120_000, Math.ceil(ms)) } as const;
}

export function tirionResult(run: Execution, prompt = '', expectedSession?: string) {
  let raw: Record<string, unknown> = {};
  try {
    raw = z.record(z.string(), z.unknown()).parse(JSON.parse(run.stdout, (_, value) =>
      typeof value === 'string' ? withoutPrompt(value, prompt) : value));
  } catch { /* Startup failures can have only stderr. Never echo a JSON parser excerpt. */ }
  const result = aggregate.parse(raw);
  const stderr = withoutPrompt(run.stderr, prompt);
  const status = expectedSession && result.session_id && result.session_id !== expectedSession
    ? 'invalid-result' : classification({ ...run, stderr }, result, raw);
  const quota = status === 'tirion-failed' && run.exitCode === 1
    ? quotaError([stderr, JSON.stringify(raw.error), result.outcome.reason].join('\n')) : undefined;
  const receipt = { status, exitCode: run.exitCode, sessionId: result.session_id || null, result, quota };
  if (status === 'completed') return receipt;
  const stderrTail = tail(stderr);
  return { ...receipt, stderrTail, cause: failureCause(status, run, stderrTail, result) };
}
export type TirionResult = ReturnType<typeof tirionResult>;

export async function runTirion(
  cwd: string, prompt: string, grant: Grant, signal: AbortSignal, tirionPath: string,
): Promise<TirionResult> {
  signal.throwIfAborted();
  const shell = profile(cwd, grant, tirionPath);
  const sandbox = new TirionSandbox({ mode: 'local', root: cwd, inheritEnv: false, timeoutMs: shell.timeoutMs! });
  try {
    const run = await new CommandSubagentRunner().run({
      task: prompt, profile: shell, sandbox, signal, traceValueFree: true, previewChars: 0,
    });
    return tirionResult(run, prompt, grant.pause?.sessionId);
  } finally {
    await sandbox.dispose();
  }
}
