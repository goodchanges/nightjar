# Nightjar preflight — 2026-12-16 UTC (Dec 17 IST)

**Not ready for an unattended shift.** Both pinned Gemini models answered through Omega. Headless Tirion called SonarQube without an approval prompt and received `NONE` (not a pass). The one-request cap stopped the turn before a final answer, so Tirion exited **1**. The workflow resume probe and Python tool checks passed; the full Fixer run and passing gates remain unverified.

**VERIFIED** means the named command, declaration or service documentation supports the specific claim. **DIFFERENT/MISSING** marks a mismatch, failure or missing live evidence. A CLI help entry is not proof of a remote operation. **PENDING** means the live check or end-to-end result remains unverified for the reason given below. Local package probes used a temporary directory outside both repositories, not an official run. No project scaffold, target changes or run logs were created.

## 1. Omega

**VERIFIED — installed and imported.** Node `v22.24.0`, npm `10.9.9`. In a fresh temporary prefix (`$PROBE`):

```sh
npm install --prefix "$PROBE" --no-save --no-package-lock --no-audit --no-fund \
  --ignore-scripts --fetch-retries=2 --fetch-timeout=30000 \
  @future-agi/omega-core @future-agi/omega-sdk @future-agi/omega-memory
```

| Public package | Installed | Root runtime exports | Package entry points, including `.` |
|---|---:|---:|---:|
| `@future-agi/omega-core` | 1.4.2 | 6,680 | 82 |
| `@future-agi/omega-sdk` | 1.4.2 | 34 | 3 |
| `@future-agi/omega-memory` | 1.4.2 | 1,468 | 25 |

The [full inventory](#appendix-installed-omega-export-inventory) comes from `Object.keys(await import(name)).sort()` under `node --input-type=module` and `Object.keys(pkg.exports).sort()` on each installed `package.json`. These are runtime values, not type-only declarations or an assumption that subpaths have the same exports. The SDK also brought in `@future-agi/omega-studio-protocol` as a dependency.

### Import and call contracts

Paths below are relative to `node_modules/@future-agi/omega-core/dist/`. All 17 **VERIFIED** names below were functions or classes in the core ESM namespace. Of those names, the SDK re-exported **only** `agent` and `tool` (same objects by `===`); memory exported none of them.

| Status | Name and observed contract | Installed evidence |
|---|---|---|
| VERIFIED | `defineWorkflow({name, steps, …})` returns an `OmegaWorkflow` wrapper containing `workflow`, `agents`, `tools`. Pass **`.workflow`**, not the wrapper, to the runner. Without explicit edges the steps connect in order. | `framework.d.ts:730–760,1931` |
| VERIFIED | `inputStep(id?, options?)`, `toolStep(id, toolNameOrDefinition, options?)`, `agentStep(id, agentLike, options?)`, `outputStep(id?, options?)` | `framework.d.ts:1943–1949` |
| VERIFIED | `agent({name, instructions, model, …})` returns an `OmegaAgent` with `.spec`. `tool(definition)` returns a `ToolDefinition`. | `framework.d.ts:144–161,294,1832,1887–1892` |
| VERIFIED | `new OmegaRuntime({providers, tools, spendBudget, …})`; `new ProviderRegistry().register(provider)` and `new ToolRegistry().register(toolDefinition)`. | `runtime.d.ts:605–615,970,1122`; `models.d.ts:156`; `tools.d.ts:138–151` |
| VERIFIED | `new AgentWorkflowRunner(options?)`, `run` and `resume` as below. | `workflow.d.ts:423–530,671–700` |
| VERIFIED | `new FileDurableRunStore(filePath)`, `new DurableRunController({runtime, store, …})`, `new DurableRunWorker({controller, …})`; worker `runOnce()` or `run()`. The controller defaults to an **in-memory** store. These are agent-run dispatch primitives, not automatic workflow snapshot storage. | `runs.d.ts:151–159,238–256,333–374,445–457` |
| VERIFIED | `createShellSubagentProfile({command, args?, cwd?, env?, timeoutMs?, …})`; `new CommandSubagentRunner(options?).run({task, profile, sandbox, …})`; `new SubagentSupervisor(options?)` has `start`, `get`, `list`, `wait`, `cancel`, `dispose`. `sandbox` is required; stdin defaults to `task`. | `subagents.d.ts:36–59,338–385`; `subagents.js:619` |
| DIFFERENT/MISSING | No root export called `spendBudget` in any package. It is an **option** on `OmegaRuntime`, of type `OmegaSpendBudgetPolicy` (`maxRunTokens`, `maxRunUsd`, `reserveOutputTokens`, `priceTable`, `mode: "block"` or `"warn"`, all optional). Core exports `createSpendBudgetLedger`, `createSpendBudgetedModelProvider` and `evaluateSpendBudget`. A token/USD limit is **not** a nightly request counter. | ESM namespace check; `runtime.d.ts:970,1232–1233`; `spend-budget.d.ts:79–105` |

### Checkpoints and resume

**VERIFIED — constructor.** `AgentWorkflowRunnerOptions` has these optional keys: `runtime`, `journal`, `runStoreJournal`, `nodeCache`, `agents` (an array of `AgentSpec`), `maxSupersteps` (64), `superstepBudget` (`"cumulative"` by default or `"per-invocation"`), `onEvent`, `durability`, `childCheckpoints`, `childCheckpointsRunId`, `onCheckpoint`, `subgraphs`, `maxConcurrency`, `maxSendItems`, `breakpoints`, `stepHooks`, `now`. Register tools on the runtime; `tools` is not a runner option.

**VERIFIED — event.** `onEvent(event: AgentWorkflowStreamEvent): void | Promise<void>` is awaited. The discriminator is `event.kind`, not `type`. The general event type makes `checkpoint` optional: handle `event.kind === "workflow.checkpointed" && event.checkpoint`. The probe observed:

```text
kind = "workflow.checkpointed"; timestamp, workflowId, workflowRunId, traceId: strings
path = []; superstep: number; nextNodeIds: string[]
checkpoint: { id, phase, superstep, createdAt, completedNodeIds, scheduledNodeIds,
              matchedEdgeIds, nextNodeIds, state, graphFingerprint }
```

`phase` is `after_superstep | waiting | failed | finished`; `graphFingerprint` is optional in the declarations. Persist the complete checkpoint including `state`, not the event summary. Nested snapshots use `workflow.subgraph.checkpointed` with `subgraphs` enabled (default). Alternatively `onCheckpoint(checkpoint, {workflowId, workflowRunId, traceId})` receives snapshots; its `durability` is `sync` by default (`async` and `exit` also exist). Keep different runs' snapshots separate. Evidence: `workflow.d.ts:339–359,385–421,461–501,792–809`.

**VERIFIED — exact call** (`workflow.d.ts:222–250,532–549,685–700,799–810`):

```ts
resume(workflow: AgentWorkflow, input: AgentWorkflowRunInput,
       options: AgentWorkflowResumeOptions): Promise<AgentWorkflowRunOutput>
```

`input` contains a required `input` value. The third argument requires `checkpoint`; optional keys are `previousSteps`, `previousCheckpoints`, `pauseAtStart`, `runId`, `allowGraphChange`, `allowUnfingerprintedCheckpoint`. In a Node ESM probe, `defineWorkflow({name: 'contract probe', steps: [inputStep('in'), outputStep('out')]})` ran with `{input: 'probe'}`. The first checkpoint was `after_superstep`, round `0`, next `['out']`. After a JSON round-trip, a **new** runner's `resume(workflow, input, {checkpoint})` started only `out`, returned `succeeded` and produced `probe` again. There were also an `after_superstep` and a `finished` snapshot for round 1.

**DIFFERENT/MISSING — exactly-once work.** This did not simulate a process kill or prove atomic persistence. A snapshot covers a superstep, not every pytest iteration or external effect. The optional tool journal can replay successes or refuse unsafe in-flight calls (`workflow.d.ts:426–437`); do not assume unconditional replay. Keep the iteration ledger, reconciliation of external effects and separate crash rehearsal.

### Gemini in Omega

**VERIFIED — live inference.** `tirion providers show google --json` listed the exact IDs below. For each, `@future-agi/omega-core` 1.4.2 used `createProviderFromModel` with `GEMINI_API_KEY` parsed from `.env`, `retry: false` and `totalTimeoutMs: 45000`. Each `provider.generate` call sent `Reply with exactly OK.` with no tools. A fetch guard checked the outgoing model ID and allowed only one POST per model, with no redirects.

| Google model ID | Omega provider ID | Requests | HTTP | Reply |
|---|---|---:|---:|---|
| `gemini-3.8-flash` | `google:gemini-3.8-flash` | 1 | 200 | `OK` |
| `gemini-3.5-flash-lite` | `google:gemini-3.5-flash-lite` | 1 | 200 | `OK` |

**VERIFIED — routing.** The direct Google route uses `https://generativelanguage.googleapis.com/v1beta/openai`. The full `google:` ID selects the provider; only the bare model ID goes on the wire (`models.js:5504–5505,5540–5565`, `models.d.ts:1737–1787,1808–1815`, `types.d.ts:309–323,638–639`). For an explicit runtime, the registration pattern is:

```ts
const model = "google:gemini-3.8-flash"; // Detective
const providers = new ProviderRegistry().register(createProviderFromModel(model));
const runtime = new OmegaRuntime({ providers, tools: new ToolRegistry() });
// Use the same model string in agent({ name, instructions, model }).
```

The earlier offline probe used `{env: {}}` and checked `runtime.providers.get(spec.model) === provider`. The live checks above exercised the providers directly, not the entire agent workflow.

### Cookbook cross-check

**VERIFIED — source references, not execution of the recipes.** I checked the [upstream cookbook index](https://github.com/future-agi/omega/blob/main/examples/cookbook/README.md) and the following `index.mjs` sources at **v1.0.1**. These illustrate patterns; the installed **1.4.2** declarations and probes above determine what to import. Replace workspace imports such as `@omega/core` with `@future-agi/omega-core`.

| Recipe | What the source demonstrates | Nightjar implication |
|---|---|---|
| [39 — crash-safe workflow](https://github.com/future-agi/omega/blob/v1.0.1/examples/cookbook/39-crash-safe-workflow/index.mjs) | `checkpointSaver` writes `{workflowRunId, checkpoint}` to a temporary file, then renames it. `resumeFromDisk` uses `runner.resume(graph, {input: checkpoint.state.input}, {checkpoint})`. | Reuse the snapshot pattern. Its optional live Gemini path uses Vertex AI; it does not establish direct Google API key access. |
| [41 — nightly scheduled agent](https://github.com/future-agi/omega/blob/v1.0.1/examples/cookbook/41-nightly-scheduled-agent/index.mjs) | Cron drives CLI `durable-task due-run` then `worker`; `drain` advances caller-owned `lastRunAt` only on success. | Persist the night identity and schedule cursor. This is not a ready-made TypeScript scheduler or proof of Gemini execution. |
| [46 — planner, solver, verifier](https://github.com/future-agi/omega/blob/v1.0.1/examples/cookbook/46-planner-solver-verifier-team/index.mjs) | `defineTeam` with `handoff: "previous"`, role-specific tools and a separate verifier calculation. The model is scripted. | Keep evidence handoffs explicit; the Verifier must recompute results, not echo the Fixer. |
| [52 — supervise CLI subagents](https://github.com/future-agi/omega/blob/v1.0.1/examples/cookbook/52-supervise-cli-subagents/index.mjs) | A command receives a task on stdin. The example separates a single runner, supervised sessions and recovery of delegated work. | Pass the non-secret Google route explicitly. Do not rely on inherited credentials or assume session storage alone deduplicates PRs. |

**VERIFIED — installed subagent probe.** With `new LocalSandbox({root: process.cwd(), inheritEnv: false, timeoutMs: 5000})` in the temporary prefix, `CommandSubagentRunner.run` ran `cat` with a 4,000 ms profile timeout and returned the exact task on stdout, exit 0. `SubagentSupervisor.start` / `wait` ran `printenv` for only the two explicit non-secret Build variables below, exit 0; both matched. `subagents.js:315–320,613–620` shows the supervisor defaults to in-memory sessions and the runner merges profile and invocation environments. `sandbox.d.ts:219–229,303–306` documents environment filtering and command isolation limits. This did not run a second Tirion process or test durable session recovery.

## 2. Tirion

**VERIFIED — installed CLI.** `tirion --version` → `0.5.0.983+a793bae22837`. `tirion --help` and the bundled guides for this revision (`docs/external/automate/headless.md`, `cli/exit-codes.md`, `cli/overview-details.md`) establish the following. These are documented exit contracts, not induced faults for every code.

| Status | Flag | Meaning in this build |
|---|---|---|
| VERIFIED | `--prompt -` | Read one prompt from stdin (UTF-8 or BOM-marked UTF-16). |
| VERIFIED | `--format result-json` | One final aggregate JSON object on stdout, **not** JSONL. Keep stderr separate. |
| VERIFIED | `--mode build`, `-C <DIR>` | Start Build, using that directory for workspace and settings discovery. |
| VERIFIED | `--prompt-permission-mode fail-on-ask` | Deny required approvals and fail instead of prompting. Late background asks discovered only after success are denied without changing that exit code. The default is not this policy. |
| VERIFIED | `--timeout <SECONDS>` | Wall-clock bound including background work; `1800` is 30 minutes. Omega profile `timeoutMs` uses milliseconds; leave time for the CLI to finish writing its result. |
| VERIFIED | `--max-model-requests <N>` | Per **turn**, unlimited by default. Not a whole-night quota. |

| Status | Exit | Interpretation |
|---|---:|---|
| VERIFIED | 0 | Success. For a prompt also inspect the final outcome and classification. |
| VERIFIED | 1 | Failed or incomplete, including a terminal provider refusal. |
| VERIFIED | 2 | Usage error, e.g. invalid flags or arguments. |
| VERIFIED | 3 | Named resource not found, e.g. unknown session. |
| VERIFIED | 75 | Provider connection lost after retries. Inspect `exit_classification` (`connection_lost`, or even `cancelled` for a cancelled run) and reconcile completed work before retrying. |
| VERIFIED | 130 / 143 | SIGINT / SIGTERM respectively; run timeout or update termination also gives 143. |

### Vortex

**Unavailable.** The Tirion maintainer confirmed in `tirioncode/tirion` discussion #4 that Vortex is a paid add-on. The earlier `tirion vortex status` check exited **1** (disabled, no connection). **Use Vortex** stays off; set no `TIRION_VORTEX_*` variables. Guide, Verify and Solve did not run. The independent SonarQube PR gate remains mandatory.

### Headless Google request — SonarQube gate

**VERIFIED — selection.** `tirion config show model_profiles.gemini-night.provider_profile` and `.base_model` resolved to `google` and `gemini-3.5-flash-lite` (Gemini 3.5 Flash Lite). `gemini-night` is the model profile, not the provider name. The earlier routing check found `routing.enabled` stayed `on` with `TIRION_BUILD_PROVIDER_PROFILE` and `TIRION_BUILD_BASE_MODEL` alone; the matching CLI flags turned it `off`.

The probe supplied `GEMINI_API_KEY` and `SONARQUBE_TOKEN` from `.env` to the child process. It used the user-level MCP server, **without `--allow-network` or `--mcp-config`**. Per `tirion --help` and the bundled `automate/headless-details.md`, `--allow-tool` limits tool visibility; it does not grant permission.

```sh
tirion --prompt 'Call get_project_quality_gate_status for project goodchanges_nightjar and report the status.' \
  --mode build --build-provider-profile google --build-base-model gemini-3.5-flash-lite \
  --prompt-permission-mode fail-on-ask --max-model-requests 1 --timeout 90 \
  --format jsonl --verbose --ephemeral --no-memory-auto-save --no-subagents \
  --allow-tool mcp__sonarqube_ci__get_project_quality_gate_status
```

**VERIFIED — tool call.** The JSONL header confirmed `google` / `gemini-3.5-flash-lite` and `fail-on-ask`. `tool_call_started` named `goodchanges_nightjar`; `tool_call_completed` reported `Success` from `sonarqube_ci` **without an approval prompt**. The gate returned **`NONE`**, not a pass.

**DIFFERENT/MISSING — final answer.** Tirion exited **1** (`run_outcome: incomplete`). The CLI reported the model-request limit after the tool returned. There was no second model request to summarize the result and no final answer. This differs from the earlier `gemini-4-neon` greeting, which exited 1 before any tool call because Google returned `RESOURCE_EXHAUSTED` (zero free-tier quota).

## 3. Python tooling

**VERIFIED — fresh environment.** `python3 -m venv "$PROBE/venv"` (Python 3.12.3, pip 24.0), then `"$PROBE/venv/bin/python" -m pip install --disable-pip-version-check --no-input --timeout 30 --retries 2 pytest pytest-randomly pytest-repeat detect-test-pollution`. `python -m pip check` reported no broken requirements. Commands below used the activated venv and three independent passing assertions in a temporary `test_contract.py`, never the target suite.

| Status | Installed tool and command (pytest runs used `python -m pytest -q`) | Observed |
|---|---|---|
| VERIFIED | pytest 9.2.0; pytest-randomly 5.1.0 `--randomly-seed=17 --junitxml=seed-17.xml` and a second run with the same seed | Both orders `test_three → test_one → test_two`. `--randomly-seed=42` gave `test_two → test_one → test_three`. |
| VERIFIED | `-p no:randomly --junitxml=ordered.xml` | Source order `test_one → test_two → test_three`; `python -m pytest -p no:randomly --help` exposed no `--randomly-*` options. Do not combine a seed flag with the disabled plugin. |
| VERIFIED | pytest-repeat 0.9.4 `-p no:randomly --count=200 test_contract.py::test_two --junitxml=repeat.xml` | 200 distinct passing cases, `test_two[1-200]` through `test_two[200-200]`. These are repetitions within one pytest invocation, **not** 200 fresh processes or evidence of a fix. |
| VERIFIED | `--junitxml=PATH` (alias `--junit-xml=PATH`) | Parsed with `xml.etree.ElementTree`: `testsuites / testsuite / testcase`, suite counters `tests`, `failures`, `errors`, `skipped`; case attributes `classname`, `name`, `time`. All five pytest processes exited 0. |

**DIFFERENT/MISSING — exact replay identity.** The default `xunit2` cases did not contain file, line or original pytest node ID. `_pytest/junitxml.py:159–186,424–429,462–466,648–658` filters attributes and distinguishes call failures, setup/teardown errors and skips. Capture ordered node IDs separately, keyed to commit, seed and environment. Do not reconstruct IDs by splitting dotted names or blindly removing parametrization. Missing XML or collection errors are not passes.

**VERIFIED — detect-test-pollution 1.2.0.** `detect-test-pollution --help` and `python -m detect_test_pollution --help` give exactly one choice from each group:

```text
detect-test-pollution (--fuzz | --failing-test NODEID) (--tests PATH | --testids-file FILE)
```

`--testids-file` accepts one node ID per line. `--failing-test test_contract.py::test_two` with `--tests test_contract.py` and separately `--testids-file /dev/stdin` (the recorded IDs) both discovered three tests, verified the victim alone and exited **1** with `expected failure -- but it passed?` on the passing control. That is evidence of non-reproduction, not a successful bisection.

**DIFFERENT/MISSING — bounded runs and order.** Installed `detect_test_pollution.py:20–25,110–145,149–195,198–246,249–291` disables `randomly` internally, removes the victim and appends it after the candidate list. Pass the observed prefix **including** the victim, not later tests. There is no CLI seed, iteration bound or timeout; `--fuzz` loops until failure. Bound the process externally. Its printed fuzz suggestion can say `--testids-filename`; the parser actually accepts `--testids-file`. No polluter was fabricated or identified and no unbounded fuzz run was started.

## 4. SonarQube Cloud

### SonarQube MCP

**VERIFIED — user-level configuration.** In Tirion's `user-settings.toml`, `[mcp.servers.sonarqube_ci]` is enabled and required (`required = true`). It uses HTTP transport at `https://api.sonarcloud.io/mcp`, header `SONARQUBE_ORG: goodchanges` and `bearer_token_env_var = "SONARQUBE_TOKEN"`. This binding is separate from `SONAR_TOKEN` used for the earlier Web API checks.

| `enabled_tools` | Matching `[permissions]` allow rule |
|---|---|
| `get_project_quality_gate_status` | `MCP(mcp__sonarqube_ci__get_project_quality_gate_status)` |
| `search_sonar_issues_in_projects` | `MCP(mcp__sonarqube_ci__search_sonar_issues_in_projects)` |

Only these two read tools are enabled. `change_*` tools are deliberately not enabled. The headless check in §2 exercised only the gate tool, not issue search.

### Live checks — organization `goodchanges`

**VERIFIED — read-only requests** to `https://sonarcloud.io` with `SONAR_TOKEN` parsed locally from `.env` (not exported in the initial shell). Node `fetch` used a Bearer header, no redirects and 15-second deadlines. No token values, source snippets or issue messages are included. For each project I checked [branches](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apiproject_branches/api_project_branches_list) via `GET /api/project_branches/list?project=<key>` (`main` was `isMain: true`), [history](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apiproject_analyses/api_project_analyses_search) via `/api/project_analyses/search?project=<key>&branch=main&ps=1`, and the gate, measures, tree and OPEN issue queries below. All returned HTTP 200.

| Project | Analyses on `main` | Live `projectStatus` | Components / open issues |
|---|---|---|---|
| `goodchanges_nightjar` | 1, 2026-12-16 19:11:11 UTC | `NONE`, zero conditions | 0 / 0 |
| `goodchanges_clickhouse-connect` | 1, 2026-12-16 19:11:13 UTC | `NONE`, zero conditions | 480 / 123 |

**DIFFERENT/MISSING — no passing gate yet.** Both projects have an analysis, so `NONE` is an observed response, not a missing analysis or a pass. The live objects had `status`, `conditions`, `periods`, **not** `ignoredConditions`; the two gate metrics returned no measures for either project. A usable gate decision is **PENDING** for each. Verify the next CI analysis against the existing gate.

**VERIFIED — file filter on `goodchanges_clickhouse-connect`, `main`.** `tests/__init__.py` returned zero open issues. Using the component key for `.github/scripts/qualify_core_wheel.py` returned `paging: {pageIndex: 1, pageSize: 100, total: 3}`; all three issues matched both the file key and `issueStatus: OPEN`. Live top-level keys: `total`, `p`, `ps`, `paging`, `effortTotal`, `debtTotal`, `issues`, `components`, `organizations`, `facets`. Do not require the example's optional `rules` or `users`. Nightjar has no file component to query yet.

**PENDING — live PR gate.** [GET `/api/project_pull_requests/list?project=<key>`](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apiproject_pull_requests/api_project_pull_requests_list) returned HTTP 200 and `pullRequests: []` for both projects. No invented PR number was used. Only the contract is verified for that selector.

### CI scanner and pull request constraints

**VERIFIED — yes, turn off automatic analysis on each project that uses a CI scanner.** SonarSource's [CI overview](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/ci-based-analysis/overview-of-integrated-cis) says running SonarScanner while automatic analysis is enabled on the same project fails the pipeline. Use the project's [Automatic analysis](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/automatic-analysis) setting under Administration → Analysis Method. This is independent of quality gate settings. I did not change either setting or verify current switch positions.

**VERIFIED — plan constraint.** [Free-plan feedback](https://docs.sonarsource.com/sonarqube-cloud/administering-sonarcloud/managing-subscription/changing-plan) is limited to the main branch and [PRs targeting main](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/pull-request-analysis). Keep the base on the fork's `main`; verify the actual pre-merge check with its first PR. The account's subscription and branch protection were not inferred from the API results.

### Endpoint contracts

**VERIFIED — API contract, not project results.** Checked SonarSource's [Cloud Web API](https://docs.sonarsource.com/sonarqube-cloud/appendices/web-api), [service catalog](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apiwebservices) and [response example API](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apiwebservices/api_webservices_response_example). Public, read-only GETs against `https://sonarcloud.io` returned **200** for `/api/webservices/list` and `/api/webservices/response_example?controller=api%2Fqualitygates&action=project_status` plus controller/action pairs `api/issues` + `search`, `api/components` + `tree`, `api/ce` + `task`. The latter endpoint returns `{format, example}`; the **example string** was JSON-decoded to inspect the fields below. These are service-supplied examples, not Nightjar analyses.

For project calls use the organization's regional host and `Authorization: Bearer <value of SONAR_TOKEN>` in the request header only. Encode each query value; use one branch **or** PR selector. Gate reads require Browse or Administer, issue reads Browse. Never put credentials in URLs, logs or reports.

| Status | Read | GET path and parameters |
|---|---|---|
| VERIFIED | Branch gate | `/api/qualitygates/project_status?projectKey=<key>&branch=<branch>` |
| VERIFIED | PR gate | `/api/qualitygates/project_status?projectKey=<key>&pullRequest=<PR-number>` |
| VERIFIED | Open issues for one file | `/api/issues/search?componentKeys=<file-component-key>&onComponentOnly=true&issueStatuses=OPEN&branch=<branch>&p=1&ps=100` (replace `branch` with `pullRequest` for a PR) |

**VERIFIED — [gate response](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apiqualitygates/api_qualitygates_project_status).** Both selectors return a `projectStatus` object. Read `projectStatus.status` (`OK`, `WARN`, `ERROR`, `NONE`); **only `OK` passes**. `NONE` means no associated gate, not success. The example also has `ignoredConditions` (boolean), `conditions[]` and `periods[]`. Condition fields included `status`, `metricKey`, `comparator`, `errorThreshold`, `actualValue` (strings) and `periodIndex` (integer). Do not assume every optional field exists. A missing analysis can return 404. Never substitute a green main result for a missing PR result.

**DIFFERENT/MISSING — deprecation and freshness.** Cloud lists `project_status` as deprecated since **16 September 2025**, though still documented. `projectId` does not support the two selectors; use `projectKey`. Latest-by-branch or PR alone does not prove the checked SHA. Prefer the CI task for the intended commit: `GET /api/ce/task?id=<task-id>` (Execute Analysis permission), verify `task.componentKey` and successful processing, then query `/api/qualitygates/project_status?analysisId=<task.analysisId>` for that exact analysis. Treat errors, stale results and timeouts as non-passing. Do not change the gate.

**VERIFIED — alternate metric contract.** `GET /api/metrics/search?ps=500` returned all 174 metrics, including `alert_status` (LEVEL) and `quality_gate_details` (DATA). [Measures](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apimeasures/api_measures_component) accepts `/api/measures/component?component=<key>&metricKeys=alert_status,quality_gate_details` plus `branch` or `pullRequest`. Look in `component.measures[]` by `metric`, not `projectStatus`. This is a candidate for a current-status read, not proof of a particular analysis. Test it against the actual project before switching. A gate **definition** is not a gate **decision**.

**VERIFIED — [issue response](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apiissues/api_issues_search).** Locate the component by matching `components[].path` to the repo-relative file and using its `key` from `/api/components/tree?component=<key>` in the same branch/PR context. Do not assume the path alone is a key. Paginate `paging.{pageIndex,pageSize,total}` (1-based, `ps` ≤ 500). `issues[]` includes `key`, `component`, `project`, `rule`, `issueStatus`, `status`, `severity`, `message` and can include `line`, `textRange`, `impacts`, `flows`; the example also has `components[]`, `rules[]`, `users[]`. Use `issueStatuses=OPEN` for exactly open, `resolved=false` for the broader unresolved set. The older `statuses` filter is deprecated.

## 5. GitHub CLI

**VERIFIED — read-only fork checks.** `gh repo view goodchanges/clickhouse-connect --json nameWithOwner,isFork,parent,defaultBranchRef,viewerPermission` confirmed `isFork: true`, default `main`, and `ADMIN` access. `gh repo view goodchanges/clickhouse-connect --json parent` confirmed `ClickHouse/clickhouse-connect` via `parent.owner.login` and `parent.name`, not `parent.nameWithOwner`.

| Status | Fork-qualified command (`-R goodchanges/clickhouse-connect`) | Result |
|---|---|---|
| VERIFIED | `gh pr list --head main --base main --state all --json number,url,state,headRefName,headRefOid,headRepositoryOwner,baseRefName` | Exit 0, `[]`. `gh pr list --state all --limit 1 --json number,headRefName,baseRefName,state` without branch filters also returned `[]`. |
| VERIFIED | `gh pr view main --json number,url,state,headRefName,headRefOid,headRepositoryOwner,baseRefName,statusCheckRollup` | Exit 1, `no pull requests found for branch "main"`. This is not a successful empty JSON object. |
| DIFFERENT/MISSING | `gh pr create -R goodchanges/clickhouse-connect --help` | Syntax only. **PENDING**: a successful JSON view and actual PR creation. The fork has no PRs and the check was read-only. No dry run, push, PR, or upstream operation. |

**VERIFIED — CLI contract and sign-in.** `gh --version` → `2.107.0`. `gh auth status --active --hostname github.com --no-refresh --json hosts --jq '.hosts["github.com"][] | {active,state}'` returned `active: true, state: success`. `gh repo view --help`, `gh pr create --help`, `gh pr list --help` and `gh pr view --help` confirm the fields and forms below. These are command templates, not a record of publication.

```sh
gh repo view "$FORK" --json nameWithOwner,isFork,parent,defaultBranchRef,viewerPermission
gh pr list -R "$FORK" --head "$BRANCH" --base "$BASE" --state all \
  --json number,url,state,headRefName,headRefOid,headRepositoryOwner,baseRefName
gh pr view "$NUMBER" -R "$FORK" \
  --json number,url,state,headRefName,headRefOid,headRepositoryOwner,baseRefName,statusCheckRollup
gh pr create -R "$FORK" --base "$BASE" --head "$BRANCH" --title "$TITLE" --body-file -
```

**VERIFIED — important distinctions.** Pin `-R` to the confirmed fork, verify the expected owner, parent and main branch, and reject upstream targets. `list --head` takes a bare branch, **not** `owner:branch`. It defaults to open PRs and 30 results; check all states and match owner, base and head SHA before creating or retrying. `list --json` returns a list; `view --json` needs explicit fields and identifies a single PR. `create` prints the URL on success; supply stdin for `--body-file -`. Explicit `--head` skips implicit pushing/forking. `--dry-run` alone **may still push** per help. A real create belongs behind the ledger and a verified already-pushed branch.

## Milestone 1 — integration contracts

- **VERIFIED — CI configuration, not a scan.** The [official action](https://github.com/SonarSource/sonarqube-scan-action) and [v8.5.1 manifest](https://github.com/SonarSource/sonarqube-scan-action/blob/v8.5.1/action.yml) support scanner arguments and `SONAR_TOKEN`. The [Cloud parameters](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/analysis-parameters/parameters-not-settable-in-ui) require `sonar.projectKey` and `sonar.organization` (values from §4); the [JS/TS coverage guide](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/test-coverage/javascript-typescript-test-coverage) uses full history and `sonar.javascript.lcov.reportPaths` after coverage generation. See also [setup-node v6](https://github.com/actions/setup-node/blob/v6/README.md). A live CI run, repository secret availability, automatic-analysis switch and gate are still unverified.
- **VERIFIED — Discord contract only.** [Execute Webhook](https://docs.discord.com/developers/resources/webhook) takes a message, so send the head JSON as `content`, with `wait=true` for delivery confirmation in the background. A webhook token also authorizes message edits and deletes. This is additional evidence, never proof. No live webhook was called.

### Milestone 1 — local evidence

- **VERIFIED — Node v22.24.0, npm 10.9.9 on Linux x64.** The package runs erasable TypeScript directly with Node; `npm run build` is the strict, no-emit TypeScript 6.0.3 check. ESLint 10.17.0 and Vitest 5.1.2 ran on the lockfile install. Zod 4.6.7 was exercised for strict configuration validation and event field stripping.
- **VERIFIED — native binding.** The first clean offline install attempted an implicit `node-gyp rebuild` and failed because `make` was absent. The npm manifest for `better-sqlite3` 13.2.0 specifies `gypfile: false`, absent from the lockfile entry. The project `.npmrc` disables automatic install scripts; no locked Linux package declares one. `npm ci --offline --no-audit --no-fund` then installed 144 packages. An in-memory query returned SQLite 3.54.1 and the loaded module was `better-sqlite3/prebuilds/linux-x64.node`. Recheck this policy if adding dependencies that require install scripts.
- **VERIFIED — local checks after milestone 1 review.** The new regression tests failed before the fixes. `npm run build && npm run lint && npm test && npm run test:coverage` then passed, **104 tests in eight files** in each Vitest run. V8: **96.98% statements, 92.74% branches, 100% functions, 98.75% lines**. `coverage/lcov.info` lists all 14 source files. `git check-ignore -v` confirmed that `state/night-1.db` and `coverage/lcov.info` are ignored. Workflow YAML and scanner arguments were checked locally during preflight, not executed on GitHub.
- **VERIFIED — crash recovery.** In temporary workspaces, `test/crash.test.ts` kills a real Node writer with SIGKILL after start, between result inserts, before COMMIT, after COMMIT but before export, and after export. After each kill the test compares SQLite rows, done events and results, then restarts the writer. Only iterations 2, 4 and 6 were retried, with their original IDs and seeds; iteration 8 needed a mirror rebuild, not a rerun. All 12 finished once and `verify-log` passed. Separate tests cover writer contention, injected throws and mocked Discord delivery. This is not a target-suite, provider or overnight rehearsal.
- **VERIFIED — events.** The agent is supplied to `beginIteration` and `completeIteration`. `iteration.retried` records an interrupted attempt, and `iteration.done` includes passed, failed, error and skipped counts. Timestamps carry the configured zone's local date, time, milliseconds and numeric offset, including `+00:00` for UTC. Node's `Intl.DateTimeFormat` with `longOffset` and `formatToParts` was checked for fractional offsets and daylight saving time. Verification requires the numeric offset; old `Z` events are not silently rewritten.
- **Use:** `npm start -- verify-log <nightId> [--expect-count N --expect-hash H]` also accepts `runs/<nightId>`. The CLI applies the `openState` ID rule and selects an exact directory entry under `<cwd>/runs`. Absolute paths, traversal, unknown nights and symbolic links (including the log files) exit **2**. Verification is read-only: it checks canonical `run.jsonl`, reconstructs the exact `run.log` bytes from each event and checks `HEAD.json`. A mismatch exits **1** at the first bad sequence; success exits **0**. Keep an independent count and hash: replacing all three files consistently is not detectable from those files alone.
- **VERIFIED — redaction.** The gitignored `state/` database retains exact rerun IDs, selectors, commit SHAs and model work keys, even for long or token-shaped parameters. An identity containing a literal secret from the environment is hashed instead. Display text and model results still go through redaction, including GitHub `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_` and SonarQube `squ_`, `sqp_`, `sqa_` tokens. Nonempty secret values shorter than eight characters are ignored as literal filters; startup logs each affected variable name once per night, not its value.

### Milestone 1 — request limits and replay

`Night` reads `nightjar.config.json` with target paths, fork remote, base branch, timezone and `budgets`. The following is the **budgets object**, not environment variables. `tirionTimeoutSec` (positive integer) is required; the value below is an example. `tirionMaxModelRequests` (integer ≥ 2) now defaults to 40. Other entries show defaults. `maxAttemptsPerWorkKey` is an optional hard ceiling. If omitted, Fixer and Reporter retain three attempts each; Detective gets up to two Flash and two Flash Lite attempts plus one delayed overload-only probe. Models are pinned; pool ceilings may be lowered, including to zero, but not raised. The old `maxGeminiRequestsPerNight` key is rejected.

```json
{
  "models": {
    "detective": "gemini-3.8-flash",
    "detectiveFallback": "gemini-3.5-flash-lite",
    "fixer": "gemini-3.5-flash-lite",
    "reporter": "gemini-3.5-flash-lite"
  },
  "pools": { "gemini-3.8-flash": 15, "gemini-3.5-flash-lite": 450 },
  "tirionMaxModelRequests": 40,
  "tirionTimeoutSec": 1800
}
```

- **VERIFIED locally:** `reserveModel(role, workKey, budgets)` records a charge in the night's `side_effects` by role, text work key (e.g. test ID plus gate round) and attempt. `steps` is for workflow progress only. A `granted` result carries the attempt and caps. Detective and Reporter reserve one request per call. Fixer reserves its **full** turn or returns `budget-reached`; Reporter can still use a smaller remainder. Survey and patrol use neither pool.
- `settleModel(role, workKey, attempt, outcome)` records `done` with a JSON result or `failed`. On restart or `Night.finish()`, unsettled reservations become `interrupted` without refund. The next attempt incurs a new charge. `attempts-exhausted` is distinct from `budget-reached`; a stored `done` result takes precedence over both. Stale settlements cannot overwrite it. Each outcome is audited without logging model output. `Night.runStep` handles synchronous and asynchronous callbacks, settles failures before propagating them, and reuses successes without dispatch.

### Milestone 1b — follow-up verification

- **VERIFIED — local checks.** `npm run build`, `npm run lint` and `npm run test:coverage` passed in that order. V8 reported **97.04% statements, 93.43% branches, 100% functions, 98.84% lines**; `coverage/lcov.info` lists all 14 source files. Then **0 of 20 consecutive `npm test` runs failed**. Each passed all 115 tests in eight files (2,300 test executions). All 520 synchronized writer races in those runs had exactly one owner.
- **VERIFIED — writer lock.** With a SHARED reader held in the first race, `BEGIN EXCLUSIVE` refused both writers. With `BEGIN IMMEDIATE`, the lock database still uses the DELETE rollback journal and zero busy timeout. The test waits for each contender's ready signal, kills the previous owner with SIGKILL and requires exactly one owner in each of 25 two-process races and one four-process race. No sleeps or retries.
- **VERIFIED — canonical order and CLI.** The original sort preserved the expected bytes but failed the explicit comparator assertion. The UTF-16 comparison preserves the pre-change SHA-256 for mixed keys (`B`, `_`, `a`, `é`, `🌙`, `\ue000`) and the pinned seeds. The old CLI failed the bare-ID, traversal, symlink and usage tests. The new tests cover both accepted forms, all three exit codes, and links at the runs directory, night directory and evidence files.
- **VERIFIED — model accounting.** Before the fixes, invalid results left reservations active and late settlement hit a closed database. Synchronous and asynchronous results that cannot be encoded now commit `budget.failed` before propagating the error. A new attempt can run without a restart. `finish()` commits `budget.interrupted` before the end witness and report. Late success and rejection both resolve as `interrupted` without changing the final head, including while a mocked Discord post is pending.
- **Live baseline, not a scan of these changes.** SonarQube MCP `list_branches`, `get_project_quality_gate_status`, `search_sonar_issues_in_projects` and `show_rule` were checked for `goodchanges_nightjar` on `main` (analysis 2026-12-17 11:42:34 UTC). The gate was **ERROR**: new reliability **4** and new security **3**, each requiring **1**. Three open findings: `typescript:S2871` at `src/log/hash.ts:18` and `tssecurity:S8707` at `src/log/verify.ts:21,33`. **PENDING:** only a new analysis after a push can confirm the gate for these fixes.

## Milestone 2 — Trinity and Scout contracts

- **VERIFIED locally:** `origin` is `goodchanges/trinity`, default branch `main`, checkout `57bc6c1a3f4fe6af78af1c9f32bc2e0bf235ff09`. All 47 selectors are tracked under `tests/`. Comparing with `tests/lint_sys_modules_baseline.txt` gives 44 matches and three additions (`test_ent15_import_intents.py`, `test_ent844_expired_approval_outcome.py`, `test_ent901_withdraw_ask.py`). The Dec 17 timings and 11 replays in the README are supplied measurements, not a new full-suite run.
- **VERIFIED on the Nightjar fixture with the external interpreter:** Python 3.13.18, pytest 9.2.0, randomly 5.1.0, repeat 0.9.4, timeout 2.4.0, reportlog 1.0.0, detect-test-pollution 1.2.0 (installed metadata). With `addopts = -n 4` and no override, xdist interleaved the reports and the victim passed. With Trinity's arguments, `-o addopts= -p randomly --randomly-seed=17 --junitxml=… --report-log=….jsonl unit/test_order.py` twice produced the same three selected IDs in order: `test_order.py::test_polluter`, `test_order.py::test_victim` (failed), `test_order.py::test_environment[a.b::c]`. The fourth item was deselected. `tests/unit/pytest.ini` makes `unit` pytest's root here, as distinct from the launch directory `tests`.
- **DIFFERENT:** reportlog writes `SessionStart`, `CollectReport`, `TestReport` **per phase** (`setup`, `call`, `teardown`, with `nodeid`), and `SessionFinish` with `exitstatus`, not one line per test. Use serial phase order and cross-check outcomes against XML, collection and terminal summary. No dotted-name reconstruction. With `-o addopts= -p no:randomly --count=3` the victim passed as `[1-3]` through `[3-3]`. A previously parametrized selector passed verbatim to repeat exited 4 (no match); repeat adds another parameter. See `pytest_repeat.py:55–73`.
- **VERIFIED:** `detect_test_pollution.py:20–25,77–81,100–131,197–246,249–291` uses `PYTEST_OPTIONS`, `_common_testpath` and `main(argv)`; the CLI's success line is `-> the polluting test is: <nodeid>` (exit 0), a non-reproduction is `-> expected failure -- but it passed?` (exit 1). No internal timeout. Node 22's `execFile` implementation does not forward `detached` to `spawn`.
- **VERIFIED:** installed `@future-agi/omega-core` 1.4.2 (`framework.d.ts:730–760,1124–1135,1945`, `types.d.ts:1861–1929`, `tools.d.ts:138–150`, `workflow.d.ts:423–467,670–700`). A local ESM probe registered `defineWorkflow(...).tools` via `ToolRegistry.register`, used `new OmegaRuntime({tools})` with `new AgentWorkflowRunner({runtime, journal: false, onEvent})`, and ran `.workflow` with `{input}`. Sequential `toolStep` nodes get automatic input/final boundaries. The first `after_superstep` checkpoint scheduled survey. `resume(graph.workflow, {input: checkpoint.state.input}, {checkpoint})` after JSON round-trip ran both probe tools from that snapshot, none from `finished`; both succeeded. The SQLite ledger, not an Omega tool journal, owns iteration replay.

### Milestone 2 — local execution evidence

- **VERIFIED — replay and target scope:** a guarded one-file probe of `unit/test_claude_code_session_id_parser.py` initially exposed 16 config `WarningMessage` records **before** `SessionStart`. After handling these, two seed-17 runs agreed on all 15 exact IDs in order and outcomes. A separate seed-17 smoke check of the **47 listed files** collected 1,067 items; 1,054 passed, 12 failed and 1 skipped in 207.09 s. There were 1,067 JUnit cases and complete reportlog phases (one setup skip without a call). The parser accepted 1,067 results. This ran with sandbox networking restricted; it is a plumbing check, **not** evidence that any of the 12 failures is flaky. The fork was still clean at the same HEAD. No official run was started.
- **VERIFIED — fixture:** seed 1 passed all three selected cases. Seed 17 failed the victim and reproduced its order twice. The repeated parametrized ID `test_order.py::test_environment[a.b::c]` was selected with the repeat parameter appended inside the brackets (`[a.b::c-1-3]` through `[a.b::c-3-3]`). With the exact observed prefix and `--failing-test` / `--testids-file`, real detect-test-pollution identified `test_order.py::test_polluter`. The 1.2.0 adapter wraps `_run_pytest(path, *args)` (called at lines 122–126) to pass the selected files rather than a rootdir-relative directory and give each probe new HOME and TMPDIR. The outer process group enforces the deadline.
- **VERIFIED — Omega/recovery:** a failed tool checkpoint had `nextNodeIds: []`, `scheduledNodeIds: ['input', 'survey']`, `completedNodeIds: ['input']`; resume retried the failed node successfully. In Nightjar's disposable real-CLI fixture, SIGKILL after one commit with four pytest processes blocked at a barrier led to **nine launches for five iterations**, one per completed seed and two per interrupted seed. The suite verifies original IDs, seeds, result counts, cleanup, restart events, SQLite progress and log integrity. A separate SIGTERM test checks clean shutdown. This is not the official six-hour run, a remote SonarQube analysis or proof of the later agents.

- **VERIFIED — final local checks:** `npm run build && npm run lint && npm test && npm run test:coverage` passed. Both Vitest runs passed 150 tests in 13 files. TypeScript V8 coverage was 96.54% statements, 92.04% branches, 99.52% functions and 98.76% lines. The Python helpers are exercised by integration tests, not counted by V8.

### Milestone 2 — supervisor and quality gate follow-up

- **Analyzed baseline, not a scan of the local fixes:** SonarQube Cloud MCP `list_branches`, `get_project_quality_gate_status`, `search_sonar_issues_in_projects` and `show_rule` for `goodchanges_nightjar` on `main` (2026-12-18 14:04:23 UTC) reported new reliability **3 (C)** and security **4 (D)**, both requiring **1 (A)**. Seven open findings: `typescript:S9383`, `pythonsecurity:S8705`, `python:S5443` and four `typescript:S8786`. No gate, scanner or issue-status changes. A new branch analysis is required for a verdict on the fixes.
- **S8705 — fixed jobs instead of forwarding argv.** `execFile` starts only the isolated `group.py` supervisor, with **no job arguments**. Node writes `target.json` (the configured workdir, file allowlist, repeat limit and pytest options) separately from `request.json` (the workspace and exactly one seed, isolation, pair or polluter-prefix job). Both files are exclusive, owner-only files in a fresh private run directory. An observed node ID cannot add a file or an option to the policy. The supervisor rejects extra fields and argv, checks selected regular files and unambiguous rootdir-relative IDs including parameterized IDs, and constructs only `-m pytest` with known options or its sibling `pollution.py`. The `--` separator ends pytest options. Report and order paths have fixed names inside the run directory, never supplied by the job. Validation failures exit 64 with a bounded diagnostic, not the rejected data. This limits arguments, not the privileges of the selected Python tests themselves.
- **S5443 — private probe directories.** Both Python entry points require the request workspace to match the launch directory, check real directories, current UID and mode `0700`, and reject pre-existing output paths. `pollution.py` rechecks the workspace before each probe and allocates fresh HOME and TMPDIR there, not from inherited `TMPDIR`. The installed detect-test-pollution 1.2.0 adapter still uses `--failing-test` and `--testids-file`. A real fixture bisection verified distinct per-probe paths and cleanup. Tests also rejected arbitrary CLI arguments, unselected IDs, invalid flags and numbers, mismatched workspaces, unsafe modes and linked outputs.
- **Process lifetime:** a request file leaves stdin exclusively for parent liveness. The supervisor still calls `setsid()`, checks EOF before launching and while waiting, and sends `SIGKILL` to its whole group on parent loss. The timeout/grandchild and stale-workspace tests now run a selected pytest fixture rather than allowing an arbitrary probe script through the supervisor. Both survey and classification SIGKILL rehearsals and the clean SIGTERM test passed locally.

- **S9383 and S8786 — local checks:** witness shutdown and settlement tests cover rejection, immediate reporting, late failures and writer release. Trace and summary parsing matched the previous rules in a local differential check of 20,000 short traces and 20,000 summaries (6,659 accepted, 13,341 rejected). The regression suite also exercises hostile digit, whitespace and dotted-name runs up to 250,000 characters. A dedicated crash test killed only the Nightjar CLI and confirmed the supervisor, pytest and its sleeping descendant stopped **before** restart or cleanup.
- **Final local verification:** `npm run build && npm run lint && npm test && npm run test:coverage` passed, 175 tests across 15 files in each suite. V8 TypeScript coverage: 96.86% statements, 92.81% branches, 99.56% functions and 98.87% lines. V8 does not measure the Python helpers; the fixture tests execute them.

### Process-group cleanup after the CI failure at `918e892`

- **Verified read-only CI commands:** checked `tirion ci --help`, `tirion ci status --help` and `tirion ci failures --help`. `tirion ci status --json` and `tirion ci failures --json` confirmed GitHub Actions run `50322823025` failed in `SonarQube Cloud / analyze` at `npm run test:coverage`, before the scan. The log showed PID 3034 still running in group 3033 at the immediate post-timeout assertion.
- **Local verification:** `npm run build`, `npm run lint`, `npm test` and `npm run test:coverage` passed (179 tests in 16 files in each suite). A fake `/proc` reader and clock exercised the ten-second deadline and preservation of a busy workspace. `taskset -c 0 npx vitest run test/pytest.test.ts` passed 20 consecutive times (120 tests, no failures or skips). No new remote analysis was run.

## Milestone 3 — integration contracts

- **Target and Web API.** The read-only `search_my_sonarqube_projects` MCP lookup for `trinity` returned exactly `goodchanges_trinity`. Nightjar's project is different. Rechecked the service contracts and examples recorded in §4: resolve `components[].path` to `key` in the same scope, page `/api/issues/search` with `onComponentOnly=true` and `issueStatuses=OPEN`, and read `/api/qualitygates/project_status` with `projectKey` plus **one** of `branch` or `pullRequest`. Tests use simulated HTTP responses, not a passing gate or a claim about a particular SHA.
- **Detective.** Checked the installed `@future-agi/omega-core` 1.4.2 `models.d.ts:1737–1787`, `runtime.d.ts:605–615,739–747,1280–1288`, `types.d.ts:1350–1359,1494–1500` and the §1 agent factory. Offline `agent(...).spec` + `OmegaRuntime.run` probes with a custom `fetch` confirmed that the default route streams, `streaming: 'off'` uses a single non-streaming generation, the answer is `content`, and a refused HTTP 429 exposes numeric `error.status`. The initial 45 s limit and retry settings were insufficient in the first live shift; the follow-up below supersedes them.
- **Fixer.** Checked installed `subagents.d.ts:36–59,70–90,361–385`, `subagents.js:613–620,674–700`, `sandbox.d.ts:219–229,295–311` and `types.d.ts:1225–1235`. `createShellSubagentProfile` + `CommandSubagentRunner.run` + `LocalSandbox` with `mode: 'local'`, `inheritEnv: false` ran offline `printenv` and `cat` probes. Both non-secret Build settings arrived, and an absolute sandbox cwd received the exact task on stdin. The profile timeout is in milliseconds; the CLI has an additional 15 s to report its own timeout. A local sandbox is not host isolation.
- **Tirion.** Rechecked `tirion --version` (`0.5.0.983+a793bae22837`) and `--help` against §2, including both Build route flags, fail-on-ask, repeatable `--allow-tool`, `--no-subagents` and `--no-memory-auto-save`. Bundled `automate/headless-internals.md` and `automate/headless-details.md` at this revision describe `session_id`, `provider`, `configured_model`, `effective_model`, `outcome.status`, `exit_classification`, `exit_code`, `final_text`, startup failures and reconciliation after exit 75. The `sonarqube_ci` issue-search MCP tool schema accepts `projectKeys`, `branch`, `files` (component keys) and `issueStatuses` including `OPEN`. No MCP or permission settings were changed. Live issue search inside a Fixer turn, a full model-written patch and a passing target PR gate remain unverified.

- **Local execution.** `npm run build && npm run lint && npm test && npm run test:coverage` passed. Both Vitest runs passed 242 tests in 21 files. V8: 96.16% statements, 92.27% branches, 99.05% functions, 98.45% lines; `coverage/lcov.info` was nonempty. The suite used disposable Git worktrees and actual Omega workflow execution with mocked remote responses and Tirion command results, including exit 75 and replay after settlement. Python helpers were exercised but not counted by V8. No official shift was run.

### Milestone 3 — first live shift follow-up

- **Reported Trinity reproduction, not a second live call:** the 84,980-character prompt included two large conftest excerpts. The 219.8 s answer exceeded the original 45 s deadline and enclosed otherwise valid JSON in a Markdown fence. The isolated `-I -S -B` AST selector now consumes Git blobs on stdin, not imports. Size checks count the serialized evidence, correction and Omega's actual system instructions (including the appended schema) against 40,000 characters.
- **VERIFIED offline — Google supports native structured output in Omega 1.4.2.** Checked installed `models.d.ts:1737–1787`, `types.d.ts:2414–2420`, `framework.d.ts:144–155,1918–1919` and `runtime.d.ts:687–694`. `agent({ output: structuredOutput(fixBriefSchema), ... })` with `createProviderFromModel('google:gemini-3.8-flash', { nativeStructuredOutput: true, ... })` emitted `response_format.type=json_schema` with `strict: true`, seven required properties and `additionalProperties: false` on the injected transport. `OmegaRuntime.run` returned fenced `content` unchanged. Enabling native output explicitly disables format fallback on 400/422. This confirms the local Google adapter's request, not live acceptance by Gemini.
- **VERIFIED offline — two independent retry layers.** With only provider `retry: false` and `maxModelCalls: 1`, a simulated 503 produced three fetches before a five-second probe deadline. With runtime `modelRetry: false` as well, one grant produced one fetch for 503 and 429, exposing the numeric `status`. `model-call-deadline.js:132–140,174–182` and an abort probe confirmed `totalTimeoutMs` and `TimeoutError`. The new 300,000 ms limit is per grant. Fake clocks cover a 219.8 s fenced success and two full timeouts. The durable reservation limit includes failed and interrupted attempts and honors a lower configured cap.
- **Startup and shared charging.** Checked Node 22 `process.loadEnvFile(path)` (`@types/node/process.d.ts:1485–1498`) with isolated CLI tests: `.env` fills missing names, does not replace existing exports, and missing credentials stop startup before a ledger is opened. Real SQLite reservations verified 11 × 40 requests for Fixer (including failure and interruption) leave 10 single Reporter grants from 450. Reusing a completed turn costs nothing. No target API key or live model request was needed.
- **Final local checks.** `npm run build`, `npm run lint`, `npm test` and `npm run test:coverage` passed. Both Vitest runs passed 274 tests in 23 files. V8 TypeScript coverage: 96.39% statements, 92.48% branches, 99.12% functions and 98.53% lines. The Python helpers ran in tests but are not included in the V8 percentages. No new live shift or remote quality gate analysis was run.

### Milestone 3 — second live shift follow-up

- **Reported Trinity run:** Flash returned HTTP 503 and consumed all three configured Flash requests. A separate plain Flash Lite request succeeded. This does not establish live acceptance of a structured brief.
- **VERIFIED offline — both Google routes use the same schema.** Checked installed `@future-agi/omega-core` 1.4.2 `dist/models.d.ts:1737–1787,1808–1815`, `framework.d.ts:144–155,1918–1919`, `types.d.ts:2414–2420` and `runtime.d.ts:687–694,739–747,1280–1288`. `createProviderFromModel` takes a `vendor:model` string; `nativeStructuredOutput: true` forces the Google Chat Completions format without a schema-less retry. A local `OmegaRuntime.run` probe with `structuredOutput(fixBriefSchema)`, `totalTimeoutMs: 300000`, both retries off and injected `fetch` captured one POST per route (`google:gemini-3.8-flash`, `google:gemini-3.5-flash-lite`). The two `response_format` objects were identical: `json_schema`, `strict: true`, seven required fields, `additionalProperties: false`.
- **VERIFIED offline — retry hints and deadlines.** Checked the installed root exports `ModelProviderHttpError` and `ModelProviderOperationDeadlineError` (`dist/index.d.ts:43,358`, `models.d.ts:30–46`). `dist/model-provider-http-error.d.ts:21–25,61–65` and `.js:119–146` expose `status` and optional `retryAfterMs` from response headers. On both routes a simulated 429 with `Retry-After: 7` surfaced `retryAfterMs: 7000`. No live request was sent.
- **Local checks.** `npm run build && npm run lint && npm test && npm run test:coverage` passed; both Vitest runs passed 286 tests in 24 files, and `coverage/lcov.info` was nonempty. V8 TypeScript coverage: 96.50% statements, 92.63% branches, 99.15% functions, 98.58% lines. Injected providers exercised two 503s followed by a strict Lite brief, abortable backoff, per-route 300-second deadlines, the 15-minute circuit across tests and restart, and charging both pools without repeating a completed request. The offline Omega workflow handed briefs from both models to the simulated Fixer and retained attribution after patching and resume. A live structured Lite request on Trinity and remote quality gate results remain unverified.

### Milestone 3 — third live shift follow-up

- **Tirion startup.** Rechecked `~/.local/bin/tirion --version` (`0.5.0.983+a793bae22837`) and `--help` directly. The existing Build route, stdin `--prompt -`, `result-json`, tool allowlist, request and timeout caps and noninteractive flags remain unchanged. Checked Omega 1.4.2 `dist/subagents.d.ts:36–90,361–385`, `subagents.js:613–620,674–700,740–760` and `sandbox.d.ts:295–311`: the runner forwards the command, arguments, stdin and environment, and can turn a thrown launch exception into stderr. `inheritEnv: false` alone does not exclude PATH; Nightjar now supplies it explicitly.

- **Direct issue search.** Rechecked [SonarQube Cloud `GET /api/issues/search`](https://api-docs.sonarsource.com/content/cloud/v1/openapi/apiissues/api_issues_search): `componentKeys` accepts a file, `issueStatuses` includes `OPEN`, `branch` and `pullRequest` are separate selectors, and `p`/`ps` paginate the response. The reported Trinity request confirmed `goodchanges_trinity:<repo-relative path>` works without enumerating 4,396 components. This supersedes the tree lookup in §4 for Nightjar. Offline tests cover exact component and status validation, and treat only explicit missing-component diagnostics on the first issue page as a noted empty result. A generic 404, unavailable branch/PR, partial page or failed gate remains an error. No authenticated Sonar request was made in this follow-up.

- **Detective contract.** The third run reportedly produced five usable Lite briefs but also incorrect test IDs. Both routes now use the same `structuredOutput` contract checked above, with `testId` omitted from the model schema. Injected requests verify six required properties and `additionalProperties: false`; a model-supplied ID is rejected. Nightjar supplies the exact surveyed ID and revalidates the full seven-field brief before handoff. The 300-second deadlines, prompt cap and both disabled Omega retry layers are unchanged.
- **Offline recovery.** Tested an executable fixture with a minimal, Windows-contaminated parent PATH through the actual Omega runner, rejected missing and non-executable paths before ledger startup, and checked redaction of echoed stdin and failure diagnostics. SQLite tests cover the no-budget/no-worktree path, interrupted Lite reservations, a single delayed pass after all initial investigations, remaining wait after restart, and recovery after both successful and failed probes. The reported hand-run success was not a new live Fixer invocation here.

- **Failure evidence.** Omega 1.4.2 `dist/sandbox-output-capture.js:15–27` retains the head and tail when a stream exceeds its capture limit. Nightjar removes echoed prompts and redacts diagnostics before retaining the last 40 lines, capped at 4,096 characters, for non-completed turns. The run log records one bounded cause, not the tail.
- **Local checks.** Build and lint passed. Both the normal and coverage runs passed 305 tests in 24 files; LCOV was nonempty (98.78% lines, 92.98% branches in the Vitest summary). These checks used fixtures, not another Trinity shift.

## Milestone 4 — verification, patrol and reporting

- **Baseline, not a new analysis.** SonarQube Cloud MCP `list_branches` on `goodchanges_nightjar` showed `main` at **OK**, analyzed 2026-12-21 11:49:54 UTC. `search_sonar_issues_in_projects` with `branch=main`, `issueStatuses=[OPEN]` returned exactly two issues. `show_rule` confirmed `typescript:S6671` (reject with an Error) and `python:S8786` (non-linear regex backtracking). The local inspector wraps the process error; the config scanner walks maximal keys once, including a hostile 320,000-character test prefix. No status, gate, or scanner setting was changed. A new remote analysis is needed to confirm resolution.
- **Local tooling.** Rechecked installed Omega 1.4.2 `dist/framework.d.ts:1931,1945`, `workflow.d.ts:622,700`, `runtime.d.ts:1122` and `types.d.ts:411–454,1520`. The workflow uses the existing `defineWorkflow`, `toolStep` and `AgentWorkflowRunner.resume` contracts. Run `usage.totalTokens` and `usage.costUsd` are optional. Rechecked `tirion --help` (0.5.0.983+a793bae22837), its bundled `automate/headless.md` and `models/cost-and-usage.md`: `result-json` has a cumulative `usage.session` (do not add `turn` again); reject incomplete usage, count input plus output, and convert `estimated_usd_micros` from millionths of a dollar. Missing telemetry is unknown. No new live provider call was made.
- **Verification.** The configured external Python's `-m pytest --help` confirmed `--count`, `--randomly-seed` and `--continue-on-collection-errors`. Installed `_pytest/junitxml.py:254–257,689–696` emits `error` with message `collection failure` for a failed collector. In a disposable target the surviving tests ran and the error matched the reportlog node, XML and terminal totals; no tests running was still infrastructure. A separate disposable Git checkout exercised real seeded replay, direct pair, pytest-repeat and fresh shuffles on the committed patch. The eight related Trinity login tests and their live fix are supplied observations, not results of this check.
- **Fork-only publication.** Rechecked `gh` 2.107.0 help for `repo view`, `pr list/create/edit/merge`, `label list/create` and `auth git-credential`. The PR list JSON fields include `isCrossRepository`, head owner/ref/SHA, base ref, state, URL, labels and body. `--head` is bare; `--state all` includes closed results. `--body-file -`, `--add-label`, `--remove-label` and `--match-head-commit` are supported. Tests model lost responses and retry reconciliation; no live push, PR, label or merge was attempted.
- **Gate correlation.** The Web API contracts in §4 and §5's GitHub identity checks are distinct. Only a private receipt for the exact project, PR and SHA can supply a CE task ID. Check the task identity, component, successful status and analysis ID before accepting an `analysisId` gate. Without a receipt select `projectKey` plus `pullRequest`, never `branch`. The client also requires the matching PR analysis record with `analysisDate`, full `commit.sha` and a consistent `status.qualityGateStatus`. Tests cover stale revisions, disagreement, task failure, missing data, deadlines and 404s. **Pending live confirmation:** §4's PR lists were empty; the populated response shape and a real matching Trinity analysis were not verified in this run. The CE documentation refresh timed out. Unrecognized or missing data cannot pass.
- **Delivery.** Checked the [Discord webhook reference](https://docs.discord.com/developers/resources/webhook) for `wait`, mention controls and multipart `payload_json` / `files[n]`. Offline tests inspect the redacted Markdown attachment after both local files exist, confirmed throttling, ambiguous outcomes and restart. No live webhook was called. `systemd-analyze --user verify docs/nightjar.service` passed with systemd 255; the service was not installed or started.

- **Final local checks.** `npm run build`, `npm run lint`, `npm test` and `npm run test:coverage` passed. Both suites passed **431 tests in 28 files**. V8 TypeScript coverage: 96.77% statements, 93.57% branches, 99.33% functions, 98.62% lines. Intersecting `coverage/lcov.info` with added lines relative to the local `origin/main` plus all untracked source modules gave **856/870 lines (98.39%)** and **680/723 branches (94.05%)**. These are local TypeScript measurements, not the SonarQube new-code metric or Python coverage. The workflow, recovery, scanner, GitHub and delivery tests used disposable workspaces and simulated remote responses, not an official shift.

### Milestone 4 — first live Trinity run follow-up

- **Supplied observation vs. independent check.** The first four-iteration shift grouped eight login tests and two tests apiece in ent844 and ent901. The login PR received `INVALID_RESPONSE` at 19:39:33, before automatic analysis finished at 19:39:48. The two other proposals failed replay. Using SonarQube Cloud MCP `list_pull_requests` for `goodchanges_trinity`, I found PR key `1` with a branch-slug title. `get_project_quality_gate_status` with `pullRequest: "1"` returned **OK** for all five reported conditions. That read does not by itself prove a revision or reproduce the historical race. I did not change the PR, trigger analysis or alter any gate setting.
- **Polling and file lookups.** Reused the Web API selectors checked in §4. A fake Cloud server in `test/sonar.test.ts` went from no row → listed without analysis fields → older revision → exact full SHA with `OK` on both views. The result was `OK`. Missing fields, incomplete JSON, and conflicting views cannot pass early; permanent incompleteness or disagreement reaches `TIMEOUT`. Tests retain CE-task identity, component, status and analysis-ID checks. File-specific requests retry once after 250 ms for transient HTTP, timeout, transport or malformed response failures, without nesting page retries. Explicit missing components remain distinct from missing branches. No live Web API payload was captured for this change.
- **Tools and startup.** `gh` 2.107.0 at `/usr/bin/gh`: `gh auth token --help` confirms `--hostname github.com` and `--no-refresh`; `gh pr list --help` exposes `title` and `gh pr create/edit --help` confirm `--title` and `--body-file -`. Startup tests covered environment precedence, noninteractive fallback, malformed or absent credentials and refusal before opening state. The token command itself was simulated; no real credential was printed or saved. Rechecked `tirion --version` (0.5.0.983+a793bae22837) and `--help` for `result-json`, request cap, timeout and permission mode. The configured interpreter's `python -B -m pytest --help` confirmed `--count` and `--randomly-seed`. The existing Omega handoff and diff-policy rules were not changed.
- **Verification cost.** `test/trials.test.ts` used eight members that fail alone, one common failing survey seed, no polluter pairs, 200 in-process repeats, 20 extra fresh solos per member, 20 shuffled suites and concurrency four. It measured **189 process launches** (1 + 8 + 160 + 20), **peak 4**, **241 passes per member**, and no extra launch on replay of completed work. Fake survey/solo timings exercise the estimate, not a Trinity runtime guarantee. The failure case stops admitting work while slower peers finish. A real disposable pytest fixture also exercised replay, pair, repeat and shuffle. No new live Trinity shift was run.
- **Recovery and evidence.** `test/verifier.test.ts` covers rejected diffs including the Fixer precheck, all three pytest stages, pre-dispatch reservation, an insufficient pool, independent gate and verification limits and full checks on the repaired SHA. Reopening after the failed iteration, the settled Tirion turn or the saved cursor produced one repair, no lost diagnostic and no repeated completed turn. A long, credential-bearing synthetic output verified that only the last 40 redacted lines reach the repair prompt. The tests check separate Markdown/HTML totals for members with and without fresh runs. PR tests cover real Markdown backticks, singular/plural titles, updating a stale title, and the strict 60,000-character ceiling.
- **Local results.** Before fixes, build, lint and **431/431 tests** passed, then the outstanding milestone was committed through `8137772`. After fixes `npm run build`, `npm run lint`, `npm test` and `npm run test:coverage` passed; both full suites ran **470/470 tests across 30 files**, none skipped. V8: 96.83% statements, 93.56% branches, 98.93% functions and 98.70% lines. Intersecting `coverage/lcov.info` with added source lines since `8137772` gave **264/265 lines (99.62%)** and **246/264 branches (93.18%)**. This is local coverage, not a fresh SonarQube analysis of Nightjar.

### Milestone 4 — second live Trinity run follow-up

- **Supplied observations, not a rerun.** The four-iteration survey missed ent844. A new failure during the login group's shuffles triggered an unrelated repair. The ent901 isolation run passed once and failed 199 subsequent repeats, while the saved console tails showed warnings and report paths. The live concurrency timings, kill/restart and `verify-log` result are the operator's observations. The checks below used local fixtures, not a new Trinity shift.
- **Attribution and recovery.** `test/attribution.test.ts` uses scripted pytest results, real disposable Git worktrees and SQLite. It checks the pinned detached HEAD, clean status, exact selection, seed and order, removal without switching the source checkout, and refusal of unowned or linked directories. It exercises all three outcomes: failure reproduced on base, regression reproduced only on the patch, and an inconclusive failure followed by an extra shuffle. Reopening during the base run, confirmation and extra suite retried only unfinished work with its recorded seed. Replaying completed comparisons did not repeat the calls or log decisions twice. Separate tests cover a later seed finishing first, a member and bystanders failing together, and a regression behind three pre-existing failures.
- **Failure evidence.** Checked the configured interpreter's `pytest_reportlog/plugin.py` and `_pytest/reports.py`: failed phases carry `longrepr`, including structured `reprtraceback.reprentries[].data.lines` and `reprcrash` or plain text. The real pytest pair fixture in `test/pytest.test.ts` returned the failing assertion. `test/diagnostics.test.ts` checks setup, call, teardown, collection, partial reports, redaction, the three-test / 60-line / 4,096-character limits and the final summary. A partial repeat sequence is diagnostic only. `test/trials.test.ts` verified zero diagnostic rows for 189 passing jobs; all 241 observations per member remained available.
- **Handoffs.** `test/verifier.test.ts` checks that a 199/200 isolation failure reaches the simulated repair, initial and final PR bodies and both morning report views with the same redacted traces, repeat interpretation and summary. A reproduced base failure or a single inconclusive bystander did not trigger another Tirion turn. A confirmed regression still rejected the candidate. `test/attribution.test.ts` checks the new base sample and Scout classification; the morning report can show it before patrol runs. `test/detective.test.ts` checks the one-sentence self-pollution note for a grouped sibling and its absence without that evidence. No change to the diff policy, fork guard, quality gate or scanner configuration. No live model, PR or remote analysis was required.
- **Local results.** `npm run build` and `npm run lint` passed. The first default-parallel `npm test` hit three timeouts and a subsequent mock-call mismatch. With file concurrency limited to four, `npm test -- --maxWorkers=4` and `npm run test:coverage -- --maxWorkers=4` each passed **498/498 tests in 32 files**, none skipped, without changing timeouts. V8 TypeScript coverage: 96.80% statements, 93.16% branches, 99.03% functions, 98.73% lines. Intersecting `coverage/lcov.info` with added source lines since `8d3e577` gave **286/288 executable lines (99.31%)** and **259/289 branches (89.62%)**. These are local measurements, not a SonarQube new-code verdict.

### Milestone 4 — third live Trinity run follow-up

- **Operator evidence, not a new live shift.** In night `2026-12-21T17-47-45.634Z` the login proposal passed verification and became ready for human review on Trinity PR #2. The ent844 Fixer hit Google's 250,000 input tokens/minute quota with a 59.7 s hint. The tests below replay that error with a fake executable, not a live Google call.
- **CLI contract checked before implementation.** `tirion --help` and `tirion --resume --help` on `0.5.0.983+a793bae22837` (same version at `~/.local/bin/tirion`) list `--resume <ID>` and `--no-resume-picker`. Both launches keep `--prompt - --format result-json --mode build -C <worktree> --build-provider-profile google --build-base-model gemini-3.5-flash-lite --prompt-permission-mode fail-on-ask --no-memory-auto-save --no-subagents --timeout <seconds> --max-model-requests <N>` and the same repeated `--allow-tool` list. No `--continue` or `--ephemeral`. The bundled `automate/headless.md` and `automate/headless-internals.md` for this version document a follow-up via `--resume <session_id> --prompt` and `model_steps` as provider steps including continuations. Help defines the cap **per turn**: each new prompt must get only the remaining requests, not another 40.
- **Local quota checks.** `test/quota.test.ts` exercised the Omega command runner with a fake executable, preserved a partial edit, and checked the exact continuation arguments and original 40-request ledger charge. Simulated restart during a pause waited only the remaining delay and reduced the CLI caps from 40 to 32 to 29. Tests cover a 120 s clamp, six-pause limit, missing session/counters, an exhausted allowance, daily stop across reopen and unaffected Reporter funding. This checks argument construction and state transitions, not live acceptance of a resumed Gemini session.

- **Report and PR evidence.** Fixture checks exclude ordinary failed survey and solo observations from the incident list, count replayed iterations on restart, group provider problems, and keep later crashes, rejections and Tirion causes under the 25-line limit. A two-in-four survey followed by 230 clean observations rendered the same 15% lower-bound / `1 in 10^16` sentence in both PR updates and the Markdown and HTML reports. Branch history tests retain earlier member failures and confirmed regressions, with baseline IDs but no bystander traces in the PR. The underlying report diagnostics remain available locally.
- **Test contention.** The 189-launch counting test already used a fake pytest executor. Each job still made real SQLite commits (`synchronous=FULL`) and flushed a replacement log head at start and finish. Even a single-worker verifier check timed out on the disk-backed temp filesystem. Moving five affected scenarios to `/dev/shm` ran them in 3.53 s total with three file workers. The test helper now prefers suitable Linux tmpfs with a normal temp fallback; Vitest bounds concurrent files at three. Real Git, Python, process recovery, database and log assertions remain in place. The eight-victim test took 1.020, 1.018 and 1.048 s in the three coverage runs, with the original 20 s limit.
- **Official schedule.** The checked-in selection is 100 iterations at concurrency four (25 × 6.9 minutes ≈ 2.9 hours at the reported pace). `src/workflow/night-shift.ts` awaits verification before patrol and reporting. Only `src/workflow/patrol.ts` enforces the cutoff for admitting new patrol work. A workflow test moved the clock from 06:59 to 07:15 IST during verification: no cancellation, no new patrol seed and both reports written. Existing tests cover unfinished patrol handoffs after cutoff. No deadline behavior was changed.
- **Final local checks.** `npm run build`, `npm run lint` and `npm test` passed. Three consecutive default `npm run test:coverage` runs passed in **73.03 s, 76.11 s and 85.82 s**. All four suites passed **513/513 tests in 33 files**, none skipped. No timeout, retry or CLI worker overrides. V8 TypeScript: 96.77% statements, 92.95% branches, 99.06% functions, 98.76% lines. Intersecting `coverage/lcov.info` with added source lines since `3b6193f` gave 192/193 executable lines (99.48%) and 209/226 branches (92.48%). No new Trinity run, live model request or remote SonarQube analysis was performed.

### Milestone 4 — final live-check follow-up

- **Operator evidence, not a new run.** In `2026-12-22T03-07-23.189Z` a real Gemini Tirion session retained context through `--resume`. Trinity PR #3 passed local verification but had no analysis during the reported SonarQube Cloud incident. The ent844 repair lacked the names of the files it needed to restore. The following checks were local; no live PR or scanner was changed.
- **Gate recovery.** Reused the existing Web API and GitHub contracts recorded in §4 and the milestone 4 gate correlation and publication notes. No new endpoint or CLI flag. A patrol probe reads the same exact-revision records as initial verification and never substitutes a branch. `test/sonar.test.ts` checks missing and stale records, and `test/github.test.ts` checks changed `headRefOid` and remote identity before edits and merge. `test/verifier.test.ts` checks a ten-minute per-PR throttle across reopen, late approval, late ERROR with and without repair time, a missing analysis at handoff, refusal of an unsafe update, and replay of an already-recorded late decision. A simulated interruption 85 seconds into the final check left 35 seconds, not another two minutes. Patrol and workflow tests cover the between-seed checks and final check without patrol.
- **Diff feedback.** The same rules run against the fixed `filesToTouch` list. `test/diff-policy.test.ts` exercises Git hunk offsets, marker additions, removed tests, reduced assertions, wait increases, staged and untracked paths and invalid input. `test/verifier.test.ts` checks the named paths in the rejection, log and repair prompt and verifies that restoring the forbidden file does not expand the brief.
- **Morning handoff.** `test/reporter.test.ts` checks that eight related tests give one review action, one evidence row and eight per-test records in collapsed details. It also covers distinct groups without PRs, a recovered crash, unsafe model replies, literal code spans, short incident labels, the sibling Markdown evidence file and its links, delivery order and log verification. `test/pull.test.ts` checks short odds in every PR row and just one full example. Reporter still uses the same Omega call; it never sends the ledger to the model.
- **Final local checks.** `npm run build` and `npm run lint` passed. `npm test` (77.31 s) and `npm run test:coverage` (77.14 s) each passed **526/526 tests across 33 files**, none skipped, with project defaults. V8 coverage: 96.81% statements, 92.85% branches, 99.11% functions, 98.80% lines. Intersecting `coverage/lcov.info` with added TypeScript source lines since `a110651` gave 176/176 executable lines and 187/206 branches (90.78%). The Python inspector was exercised by Vitest against disposable Git diffs, not measured by V8. No official shift, live publication or remote analysis was started.

### Main-branch security findings — local follow-up

- **Remote baseline.** Before editing, `sonarqube_ci` returned two open issues for `goodchanges_nightjar` on `main`: `typescript:S5443` (GitHub temporary home) and `typescript:S2245` (Fixer jitter). The only failing gate condition was `new_security_rating` at 4 (D), required 1 (A); new coverage was 89.3%. Checked both rule descriptions using the SonarQube rule lookup. No settings or issue statuses were changed.
- **Isolation.** `test/github.test.ts` ran Git 2.43.0 inside the disposable publication home. Without the ceiling Git found the enclosing fixture repository; with the actual publication environment it exited 128, not a Git repository. Tests refused wrong ownership, insecure modes, files and symbolic links. `test/shift-crash.test.ts` exercised startup cleanup after a real writer SIGKILL, preserving live owners, links, unrelated names and files. The source scan also found pytest's disk workspaces. They now use a validated private per-user parent on the original volume. `test/supervisor.test.ts` checked the parent and real isolated probes; `test/process.test.ts` checked rejection of a non-sticky public volume.
- **Jitter.** Checked the installed Node declarations for synchronous `crypto.randomInt` (exclusive upper bound). Fixer and both Detective backoffs share the helper. Tests cover the delay endpoints, fractional windows, and the combined 120 s Fixer cap. No `Math.random` calls remain in `src`.
- **Local checks.** Build and lint passed. `npm test` and `npm run test:coverage` each passed **544/544 tests in 34 files** with no skips or timeout changes. LCOV on added source lines since `12836c7`: 42/42 executable lines and 30/33 branches. These are local results; a new branch analysis is needed to confirm the remote rating.

### Pre-run reliability and rehearsal follow-up

- **Remote baseline, before editing.** `sonarqube_ci` returned one open `typescript:S6959` issue on `goodchanges_nightjar` main (`src/report/summary.ts:84`). The failing condition was `new_reliability_rating` 3 (C), required 1 (A). The other five returned conditions passed. This was a read, not a rescan. Nothing changed the gate or the issue status.
- **Local prevention.** The empty-group regression checks for no fabricated measurements. ESLint runs SonarJS 4.2.3 recommended rules with the TypeScript project on `src` and `test`. The five requested style rules and two individual negative-fixture exceptions (HTTP webhook and password redaction) are documented in `eslint.config.js`. This does not replace Cloud analysis.
- **Repair scope and handoff.** Local Detective, Fixer, diff-policy and Verifier tests cover surveyed files beyond the leader, product path removal and refusal, the explicit opt-in, and rejection independent of the model's file list. Reporter tests cover multiple members of a single unanalysed repair, incomplete local proof and an actual red gate. Only the locally verified, gate-OK proposals reduce the outstanding test count. The rehearsal reports below predate these changes.

### Disposable systemd user service (not the fork rehearsal)

- `systemd-analyze --user verify docs/nightjar.service` passed on systemd 255.4. Tested a runtime-linked copy as `nightjar-probe-i9y78tav@probe-1.service`. Kept the template's command, PATH, 30 s restart delay and kill mode. Used a private copy, a Git fixture with no remotes, `.venv-test`, fake Tirion (`/bin/false`), zero model pools, no patrol or webhooks, no target Sonar project and `RestrictAddressFamilies=AF_UNIX`. No live Tirion execution or network publication. `loginctl` reported `Linger=no`.
- An `ExecStartPre` PATH probe in the user unit found `~/.local/bin/tirion`, `/usr/local/bin/node`, `/usr/bin/git` and `/usr/bin/gh`. With relevant inherited names removed and no `.env`, `journalctl --user -u` showed the missing `GEMINI_API_KEY`, `SONAR_TOKEN`, `SONARQUBE_TOKEN` check and exit 1 before state creation. Supplying only a synthetic `.env` started the fixture. Earlier probe setup mistakes (too short a dummy GH token, counting the separate writer lock as a night) were corrected and the entire test repeated.
- SIGKILL to **only** the main process (862525) during survey caused systemd to start PID 863198, `NRestarts=1`, same `probe-1` plan and target commit. The fixture independently recorded seeds `2119267977, 470210164, 470210164`; SQLite showed `done(1), retried(2), done(2)`. Survey 2/2 finished with zero infra, `verify-log` printed `OK`, and the successful unit remained inactive 33 s later with no further launch. All temporary units were stopped and unlinked; manager reload and `LoadState=not-found` confirmed removal. This does not test sleep, reboot, logout or live provider availability. See [operations](OPERATIONS.md).

### Unattended external-call audit

Reviewed the launch sites and their callers, including failure settlement. Limits below are **per attempt** unless noted. Backoff is bounded by attempt counts, deadlines or both. Terminal validation/permission failures and ambiguous writes are not invitations to repeat a side effect. A crash can still interrupt an in-flight request; the ledger cannot guarantee that an external service did not bill or receive it.

| Boundary | Deadline, retry policy and evidence |
|---|---|
| Gemini via Omega | Installed `@future-agi/omega-core` 1.4.2: `dist/model-call-deadline.d.ts` covers body reads; `dist/model-retry.d.ts` and a runtime export check confirm `isTransientModelError`. `detective.ts` uses 300 s, `reporter.ts` 30 s. Nonstreaming, no model tools, redirects refused, provider and runtime retries off. One POST per ledger grant. Detective normally gets at most two Flash and two Lite attempts, backoff on transient transport/HTTP failures, deadlines and malformed replies, a circuit breaker and at most one delayed overload pass subject to budget. Reporter has at most three tries then a fixed greeting. Failed grants remain charged, with safe notes and needs-human/fallback outcomes. Tested using simulated failures including a reset, timeout, bad schema and rate limit. |
| Tirion including its MCP calls | Checked the installed Linux `tirion --help` and Omega `dist/subagents.d.ts` and `dist/sandbox.d.ts`. Headless `--prompt -`, `--prompt-permission-mode fail-on-ask`, tool allowlist, no subagents, explicit route and request cap. Whole CLI turn bounded by `budgets.tirionTimeoutSec` (1,800 s here), Omega command timeout 15 s later. Exit 75 gets exponential backoff within the attempt budget (default three); per-minute quota pauses at most six times, each at most 120 s, with a recorded session and remaining allowance. No resume picker. Other errors, route mismatches, timeouts and ambiguous interrupted turns are not silently replayed. Redacted receipts and a human decision on exhaustion. Offline runner, quota and crash tests; no new live turn. |
| Local Git and Python readers | Git 2.43.0: checked its manual for `GIT_TERMINAL_PROMPT`, `GIT_ASKPASS`, `GIT_EDITOR`. `/usr/bin/git`, closed stdin, no prompt/editor, 15 s and three attempts with backoff. Startup, survey, evidence, worktree, verification and patrol stop or downgrade on failure. Python fixture and diff readers get data and EOF, isolated imports, a 10 s hard kill and fail closed on bad input or failure, not repeated speculation. Tested with real disposable Git, actual stdin EOF, missing checkouts, AST and diff fixtures. |
| GitHub transport | Checked `gh` 2.107.0 `auth token --help` and `help environment`. Startup prefers environment credentials, else `/usr/bin/gh auth token --hostname github.com --no-refresh` (10 s, up to three tries for timeout/transient spawn errors, no retry of invalid credentials); pre-ledger errors go to CLI/journal. Publication uses a restricted PATH, disabled prompts, closed stdin or a single PR body, and isolated credentialed HOME. 30 s per command; publication lookups now get up to five attempts with 1/2/4/8 s backoff. Ledger claims and postcondition reads around writes: up to three sends for reconcilable updates, at most one create per pass after checking the head branch and exact SHA, never resend a merge. Failed reads and unconfirmed writes logged without argv, URLs or output. Mock server tests cover lost replies and changed heads; no live writes. |
| SonarQube REST | Rechecked `sonar.ts` and `verifier.ts` against the Web API contracts recorded above. No new endpoint. Requests use 15 s aborts, no redirect, transient backoff (up to three HTTP attempts); general reads bounded at 90 s. File issues retry one complete read instead of stacking page retries. Record unavailable evidence separately from zero issues. Exact PR revision plus matching gate required. Initial poll up to 600 s, one patrol probe up to 60 s per ten-minute slot, final check up to 120 s. Persisted deadlines for initial/final waits; pending or unverified is not approval. Fixture tests cover stale, mismatched, unavailable and late analysis. |
| Discord | Three-second abort per POST, up to three attempts with backoff for explicit 429, also 5xx for witnesses. No blind report retry after a transport error or 5xx. Reserve the slot before sending, settle failed/unconfirmed delivery and keep local reports. Witness callbacks and logs never print the webhook. Mock tests cover stalls, rejected requests, invalid destinations, shutdown and lost acknowledgements. |
| pytest and polluter search | Per-launch resource admission now backs off for at most 60 s before recording infra. No test stdin: the supervisor uses its own pipe only to notice parent death. 15 min per pytest job, 30 min per polluter search including its child probes, group kill and bounded 10 s drain. One pre-start retry for transient OS resource failures **only without a PID**. Scout records up to three infra attempts per iteration on the same seed; bisection can try one more failing order. Verification records incomplete observations as infrastructure, never reruns a failed assertion until green. Checked via real fixture processes, independent child/descendant kill tests and simulated exhaustion. |

These checks do not establish provider uptime, a guaranteed finish time or the behavior of arbitrary untrusted target code. In particular, patrol cutoff does not cancel an ongoing verification or repair.

### Preserved fork rehearsal and final local checks

- **Rehearsal, not the official run.** The operator reported three deliberate SIGKILLs (survey, Tirion, gate poll) against the real fork on `3cfa5f9`. The supplied [night](../runs/2026-12-22T04-42-35.248Z/) covers 10:12:37–11:41:10 IST on Dec 22, 2026 (about 1.5 h). Events 8/202/280 record stops; 10/204/282 resume steps 1/4/5. Only IDs 1–4 had `iteration.retried` events. All 109 `iteration.done` IDs were unique, with no later start, retry or completion of a committed ID. The log records recovery, not the external signal sender. The historical report still says “No fixes tonight”; its eight-member PR had local evidence but `TIMEOUT`, not a gate pass. The other group was rejected.
- **Byte preservation.** Checked the six regular files in the source directory at `/mnt/e/nightshift/rehearsal/2026-12-22T04-42-35.248Z`, then compared each copied file and staged Git blob to that source. `runs/** -text` was effective on all six. No database or kill script log. `node src/cli.ts verify-log runs/2026-12-22T04-42-35.248Z` printed `OK`, including when given the expected 328 events and head `dcb366587984eb308261716cd1aad41344c19c75a75b3c50c7cb2b4aa4a23a46`.
- **Local release checks.** `npm run build && npm run lint && npm test && npm run test:coverage` passed on the final source using `.venv-test` and normal project settings. Both Vitest runs passed **577/577 tests across 35 files**, none skipped. V8: 96.91% statements, 93.08% branches, 99.01% functions, 98.96% lines. LCOV intersection with added lines in all 19 changed production TypeScript files since `3cfa5f9`: **127/127 executable lines, 141/150 branches**. This is not a Cloud coverage calculation. V8 does not measure Python. No fresh Cloud scan, live model or publishing test, fresh Trinity installation or official night was run for this check.

### Follow-up to the live check of `df39ba2` (local verification only)

- **GitHub outage.** The fake transport in `test/github.test.ts` exhausted each lookup, recovered on attempt five, distinguished a lost acknowledgement from an undelivered create, stopped on identity drift and never resent a merge. `test/verifier.test.ts` exercised the SQLite-backed patrol cooldown and final pass for both publication and post-gate updates, including restart during a retry. No additional pytest or Tirion work for the same proof. A final outage names the branch and leaves the group `needs-human`; both reports separate missing publication, unconfirmed updates and missing analysis. A successful empty lookup does not eliminate races. If delivery remains uncertain, inspect the fork before creating anything. Ordinary command failures can include persistent GitHub CLI errors; retries cannot guarantee delivery.
- **Isolation.** Scout needs five completed fresh passes and the full ordered repeat sequence on the base SHA: pass first, then only failures/errors, no infrastructure signature. The exception is per member, never inferred from patch output or model advice. `test/classification.test.ts` ran the real disposable pytest fixture: the wrong change failed replay, fixing the polluter passed replay, direct pair, three replacement solos and two shuffles. `test/verifier.test.ts` used simulated jobs at the default 60 replacement solos, checked 65 actual observations (two replays, a pair, 60 solos, two shuffles), mixed groups, early failure, incomplete evidence, intermittent patterns and patch-induced repeat failures. The strict cases still ran the 200-repeat check. The estimate includes process startup cost; timing is not guaranteed. This does not prove a test will always fail on its second run or that a patch made it rerunnable.
- **Budget.** `test/budget.test.ts` reserved three initial turns and two local repairs per group using the checked-in limits: 360/450 Lite requests. With no other spending two more full turns fit; after restart the ledger refused a third and still allowed a Reporter request. No change to the cap or the 40-request reservation. Gate repairs, failed or interrupted attempts and fallback can consume the remaining allowance.
- **Final source `ff327a9`.** `npm run build && npm run lint && npm test && npm run test:coverage` passed. Both runs passed 607/607 tests in 35 files. V8 coverage: 96.98% statements, 93.25% branches, 99.04% functions, 98.98% lines. No new live shift, GitHub publication or Cloud analysis. The green main gate reported by the operator was for `df39ba2`, not these changes.

## Repository checks (preflight)

**npm test: N/A until Prompt 1 scaffold**

`npm run lint` is also N/A until Prompt 1. This is expected for Prompt 0: the repository has no `package.json` yet. The attempted `npm run lint && npm test` stopped at lint; `npm test` was also attempted separately. Both commands returned 254 (`ENOENT`) before any lint or test script could run. No scaffold was added. The isolated probes are not a repository test pass.

## Pending checks and reasons

| Status | What still needs proof | Why it is not verified in Prompt 0 |
|---|---|---|
| PENDING | A complete Gemini-only Tirion turn and an end-to-end Fixer run | The gate tool succeeded, but the one-request cap prevented a final answer. No fix was attempted. |
| PENDING | Induced Tirion timeout, signal, permission and connection-loss behavior | The exit contract was checked in the installed help and guides. An allowed MCP call does not test a forced approval failure. |
| PENDING | Durable recovery of a full shift with external effects | Prompt 0 exercised JSON checkpoint resume and in-memory supervision. Milestone 1 verified local ledger recovery and budgeting above, not a real provider call, end-to-end workflow or full shift. Those still need a separate rehearsal. |
| PENDING | Target-suite replay, actual polluter isolation and fix stability | The fresh venv used passing controls only. No target flake or fix was supplied, and unbounded fuzzing was not started. |
| PENDING | Passing main gates, exact-analysis CI correlation and populated gate metrics | Both projects had one analysis but returned `NONE` and no gate measures. No scanner job was run. Nightjar had no file component for a file-level query. |
| PENDING | Current automatic-analysis switches, subscription and branch protection | The documentation establishes requirements, not the current configuration. Only the specified project and fork reads were performed. |
| PENDING | PR creation, a successful `gh pr view --json` and a live PR gate | The fork has no PRs, both Sonar PR lists were empty, and the user restricted GitHub checks to reads. No push or PR creation was attempted. |

## Plan decisions

- **Holds:** Omega's workflow/checkpoint and CLI subagent patterns, the pytest flags, file-scoped Sonar issues and fork-scoped PR discovery. Keep them; persist ordered test IDs and a separate idempotency ledger.
- **Different:** `spendBudget` is a runtime option, and Tirion caps requests per turn. Track a separate persistent nightly request budget. Reconcile prior work even after exit 75.
- **Pending:** Both main gates read `NONE`, and there is no PR. Keep the existing gate, use one analysis method per project and require `OK` for the intended revision before considering a merge. Verify PR creation and a positive JSON view only on a real fix.

### Model decision

Pin each role to its listed model. Only Detective may switch, and only to its pinned Flash Lite fallback on the same provider.

| Role | Model | Pinned route | RPM | TPM | RPD |
|---|---|---|---:|---:|---:|
| Fixer (Tirion) | Gemini 3.5 Flash Lite | `gemini-night` → `google` / `gemini-3.5-flash-lite` | 15 | 250K | 500 |
| Detective (Omega) | Gemini 3.8 Flash | `google:gemini-3.8-flash` | 5 | 250K | 20 |
| Detective fallback (Omega) | Gemini 3.5 Flash Lite | `google:gemini-3.5-flash-lite` | 15 | 250K | 500 |
| Reporter (Omega) | Gemini 3.5 Flash Lite | `google:gemini-3.5-flash-lite` | 15 | 250K | 500 |

Daily request limits reset at **midnight Pacific (1:30 PM IST during the December shift)**. RPM and TPM are per-minute limits. These are planning limits, not measurements from the single-request checks. Nightjar's separate nightly ceilings are **15** for Detective's Flash pool and **450 total** for the Flash Lite pool shared by Detective fallback, Fixer and Reporter, not 450 per role.

## Appendix: installed Omega export inventory

<details>
<summary>@future-agi/omega-core 1.4.2 — 6680 root runtime names, 82 package entry points</summary>

**Package entry points** (`package.json` → `exports` keys; `.` is the root):

```text
. ./a2a-client ./agent-communication ./agent-contract ./agent-mailbox ./agent-orchestration
./agent-society-session ./architecture-graph-proposal-queue ./builder ./capability-packs
./communication-trace-summary ./connector-catalog ./connectors ./contexts ./evolution ./framework
./harness-os-agent-browser ./harness-os-agent-definition ./harness-os-artifact-fs
./harness-os-contracts ./harness-os-deck ./harness-os-deliverables ./harness-os-forge
./harness-os-managed-agents ./harness-os-managed-sandbox ./harness-os-memory-eval
./harness-os-memory-event-log ./harness-os-memory-graph ./harness-os-memory-guards
./harness-os-memory-mgmt ./harness-os-memory-read ./harness-os-memory-service
./harness-os-memory-strategy ./harness-os-model-planner ./harness-os-process-kernel
./harness-os-process-queue ./harness-os-promotion-kernel ./harness-os-reality-harness
./harness-os-realtime-rooms ./harness-os-runtime ./harness-os-sandbox
./harness-os-sandbox-conformance ./harness-os-sandbox-docker ./harness-os-sandbox-secrets
./harness-os-sdk ./harness-os-society-scheduler ./learning ./live-proof-suite
./native-runtime-session ./online-eval-worker ./online-evals ./oss-telemetry ./permissions
./personal-process ./personal-tools ./portable-trace-replay ./prompts ./proof-receipt-store
./proof-receipts ./prototype-readiness ./realtime ./realtime-replay ./realtime-turn-signals
./releases ./run-output-files ./runtime-adapters ./runtime-session-communication-evals ./schema
./schema-versioning ./sdk-bindings ./sdk-codegen ./subagents ./testing ./transport-common ./workflow
./workflow-communication-policies ./workflow-dispatch-policy-receipt-store
./workflow-dispatch-policy-receipts ./workflow-evals ./workflow-optimization ./workflow-runs
./workflow-validation
```

**Root ESM value exports** (sorted, whitespace-separated):

```text
A2AClientError A2AHttpClient ACTION_EPISODE_TAG ACTION_LESSON_MAX_BYTES ACTION_LESSON_MAX_STEPS
ACTION_LESSON_TAG ADVERSARIAL_VERIFY_FLAW_PLACEHOLDER ADVERSARIAL_VERIFY_VERDICT_LEGEND
AGENT_BROWSER_STATE_FILE AGENT_DEFINITION_NAME_PATTERN AGENT_PROCESS_LIFECYCLE
AGENT_PROCESS_SNAPSHOT_VERSION AGENT_SPEC_MISSING_TOOLS_WARNING AGENT_STATUS_ACTIVE
AGENT_STATUS_COMPLETED AGENT_STATUS_HEAVY_BURST AGENT_STATUS_IDLE AGENT_STATUS_QUARANTINED
AIRTABLE_API_BASE_URL AIRTABLE_DEFAULT_MAX_RESULTS AIRTABLE_DEFAULT_TIMEOUT_MS AIRTABLE_MAX_RECORDS
ALL_CONFORMANCE_SCENARIOS ALWAYS_ASK_ACTION_CLASSES ANTHROPIC_MESSAGES_VERSION
ANTHROPIC_MESSAGE_BATCH_DISCOUNT ANTHROPIC_MESSAGE_BATCH_LIMITS ASANA_DEFAULT_TIMEOUT_MS
ASANA_MAX_RESULTS ASK_AGENT_DEFAULT_LIMITS ASK_AGENT_MAX_TIMEOUT_MS ASK_AGENT_RESULT_TOOL_NAME
ASK_AGENT_TOOL_NAME ASSEMBLY_ONLY_KEYS ASSIGNMENT_TRANSITIONS ATOMIC_RECORD_VERSION
ATTIO_DEFAULT_TIMEOUT_MS ATTIO_MAX_RESULTS ATTIO_MAX_RESULT_BYTES AUCTION_SWARM_MAX_PLAN_CHARS
AUTONOMY_ORDER AWS_EMPTY_PAYLOAD_SHA256 AZURE_OPENAI_API_KEY_ENV AZURE_OPENAI_API_VERSION_ENV
AZURE_OPENAI_DEFAULT_API_VERSION AZURE_OPENAI_DEFAULT_EMBEDDING_DIM AZURE_OPENAI_ENDPOINT_ENV
ActionEpisodeLedger AdversarialVerificationExhaustedError AgentBrowserError
AgentContractNotReadyError AgentDefinitionError AgentExperienceStore AgentLoopAwaitingApproval
AgentMailboxGuardError AgentNotDeployedError AgentOptimizer AgentProcessError
AgentProcessNotFoundError AgentProcessTransitionError AgentReleasePromotionRefusedError
AgentTeamBuilderError AgentWorkflowRunner AirtableToolError AmdahlTopologyCompiler
AnswerEvaluatorError AnthropicFiles AnthropicFilesError AnthropicMessageBatchError
AnthropicMessageBatches AnthropicMessagesProvider AntiOverloadBackpressure ArtifactFsError
ArtifactService AsanaToolError AskAgentApprovalPending AttioToolError AuctionSwarmError
AutoMergingRetrieverError AzureAISearchMemoryStore AzureOpenAIProvider BAGGAGE_MAX_BYTES
BAGGAGE_MAX_MEMBERS BAMBOOHR_DEFAULT_TIMEOUT_MS BAMBOOHR_MAX_RESULTS BEDROCK_EMBEDDING_DEFAULT_MODEL
BEHAVIOR_EMBEDDING_DIM BITBUCKET_DEFAULT_TIMEOUT_MS BITBUCKET_MAX_BODY_CHARS
BITBUCKET_MAX_FILE_BYTES BITBUCKET_MAX_QUERY_CHARS BITBUCKET_MAX_RESULTS BITBUCKET_MAX_RESULT_BYTES
BLOCKING_DISSENT_SEVERITIES BM25_B BM25_K1 BOLT_MAGIC BOLT_REQUEST BOLT_RESPONSE
BOX_DEFAULT_MAX_PAGES BOX_DEFAULT_MAX_RESULTS BOX_DEFAULT_TIMEOUT_MS BOX_MAX_RESULTS
BOX_MAX_RESULT_BYTES BOX_MAX_TEXT_BYTES BROWSER_APPROVAL_DENIED_NO_APPROVER
BROWSER_INJECTION_ESCALATION_REASON BROWSER_UNAVAILABLE_MESSAGE BUILTIN_API_KEY_ENV
BUILTIN_ENDPOINTS BUILTIN_MODELS BUILTIN_PROVIDERS BUILT_IN_PROMOTION_RULES BambooHrToolError
BayesianSourcePopulation BedrockConverseProvider BetaBinomialSpeculator BitbucketToolError
Bm25MemoryBackend BoltChunkReader BoxToolError BrainMemoryBackend CALENDLY_DEFAULT_TIMEOUT_MS
CALENDLY_MAX_RESULTS CALENDLY_MAX_RESULT_BYTES CAPABILITY_PUBLISH_AUTHORITY CATALOG_FIELDS
CHUNK_HEADER_MAX_CHARS CITED_RECHECK_PROMPT CLAIM_JACCARD_THRESHOLD CLICKUP_DEFAULT_TIMEOUT_MS
CLICKUP_MAX_RESULTS CLOUDFLARE_EMBEDDING_DEFAULT_BASE_URL CLOUDFLARE_EMBEDDING_DEFAULT_MODEL
CLOUD_METADATA_HOSTNAMES CLTH_FUSION_DEFAULTS CODA_API_BASE_URL CODA_DEFAULT_TIMEOUT_MS
CODA_MAX_RESULTS CODA_MAX_RESULT_BYTES CODEX_MODEL_ALLOWLIST CODE_ACT_LIMITS CODE_ACT_TOOL_NAME
CODE_INTERPRETER_MAX_ARTIFACTS CODE_INTERPRETER_MAX_ARTIFACT_BYTES CODE_INTERPRETER_MAX_CODE_CHARS
CODE_READING_INTERPRETER_PROGRAMS COHERE_API_KEY_ENV COHERE_DEFAULT_BASE_URL
COHERE_EMBEDDING_DEFAULT_MODEL COHERE_EMBEDDING_MAX_BATCH COHERE_SDK_API_KEY_ENV
COMMAND_OUTPUT_DEFAULT_CHARS COMMAND_OUTPUT_SANDBOX_KEEP_BYTES COMMAND_OUTPUT_SAVE_MAX_BYTES
COMMAND_OUTPUT_SPILL_DIR COMMAND_OUTPUT_SPILL_MAX_BYTES COMMAND_OUTPUT_SPILL_MAX_FILES
COMMAND_STDERR_DEFAULT_CHARS COMPLETION_AUDIT_DEFERRED_KEY COMPLETION_AUDIT_EVENT_KEYS
COMPLETION_AUDIT_ONE_ACTION_NOTE COMPLETION_AUDIT_PLAN_RESULT COMPOSE_TOOL_NAME COMPOUND_FILE_FORMAT
CONFLICTS_WITH_RELATION CONFLUENCE_DEFAULT_TIMEOUT_MS CONFLUENCE_MAX_RESULTS CONNECTIVE_VERB_TOKENS
CONSOLIDATED_FROM_KEY CONSOLIDATION_CYCLE_KEY CONTAINER_WORKSPACE_MOUNT CONTEXTUAL_CHUNK_TEMPLATE
CONTEXT_ROT_KINDS_ALL CONTEXT_ROT_KINDS_V0 CONVERSATION_JUDGE_RUBRICS CONVERSATION_RAW_VERSION
CORE_CONFORMANCE_CASES CQL_OPCODE CREW_TASK_LIMITS CURIOSITY_DEFAULT_FRONTIER_BAND
CURIOSITY_DEFAULT_MAX_GOALS CURIOSITY_DEFAULT_MIN_INFORMATION_GAIN CURIOSITY_GAP_KINDS_ALL
CalendlyToolError CallLimitExceededError CapabilityPlaneFileError CassandraMemoryStore
CausalMemoryCreditEngine ChatCompletionsCompatibleProvider ChromaMemoryStore CitationBindingError
ClickUpToolError CodaToolError CodeActError CodeInterpreterError CogneeCompat CohereChatProvider
CohereRerankError ColVisionStage1Adapter CommandSubagentRunner CompositeTraceSink
ConfluenceToolError ConsoleTraceSink ContainerSandboxError ContainerSandboxProvider
ContainerServiceManager ContextAdmissionGate ContextEffectExecutor ContextWindowExceededError
ContextualChunkError ContinualLearningEngine ContinueFromStateError CorruptStoreFileError
CqlFrameParser CqlServerError CrewTaskError DATABRICKS_RECORD_COLUMNS DATABRICKS_VECTOR_COLUMNS
DATADOG_DEFAULT_TIMEOUT_MS DATADOG_MAX_RESULTS DATADOG_MAX_RESULT_BYTES DECK_EXPORT_FORMATS
DECK_PALETTE_PRESETS DECK_SPEC_VERSION DECLINED_WRITE_NEXT_STEP DECLINED_WRITE_REFUSAL_PREFIX
DECLINED_WRITE_REVIEWER DEFAULT_ACCESS_BOOST_WEIGHT DEFAULT_ACTIVE_POLICY_STATUS
DEFAULT_AGENT_PROCESS_MAX_RETRIES DEFAULT_AGE_UP_MS DEFAULT_BOILERPLATE_MIN_CHARS
DEFAULT_BOILERPLATE_MIN_PAGES DEFAULT_BOILERPLATE_THRESHOLD DEFAULT_CITATION_BOOST
DEFAULT_CONFORMANCE_OUTPUT_CAP_BYTES DEFAULT_CONFORMANCE_TIMEOUT_KILL_MS
DEFAULT_CONSOLIDATION_SIMILARITY DEFAULT_CONTAINER_BINARY DEFAULT_CONTAINER_IMAGE
DEFAULT_CONTEXT_WINDOW_TOKENS DEFAULT_COVERAGE_POOL DEFAULT_COVERAGE_WEIGHT DEFAULT_CRAWL_DELAY_MS
DEFAULT_CRAWL_MAX_DEPTH DEFAULT_CRAWL_MAX_PAGES DEFAULT_CRAWL_USER_AGENT DEFAULT_CROWDING_PENALTY
DEFAULT_DECK_PRESET DEFAULT_DREAM_COST_PER_1K_TOKENS_USD DEFAULT_DREAM_CRON
DEFAULT_DREAM_IDLE_AFTER_MS DEFAULT_DREAM_LOCK_TTL_MS DEFAULT_DREAM_MAX_COST_USD
DEFAULT_DREAM_MAX_TOKENS DEFAULT_DUAL_PROCESS_POLICY DEFAULT_DURABLE_HALF_LIFE_MS
DEFAULT_EMBEDDING_WEIGHT DEFAULT_EVIDENCE_WEIGHTS DEFAULT_EXCLUDED_DIRECTORY_NAMES
DEFAULT_FAN_OUT_POLICY DEFAULT_FEED_MAX_DOCUMENTS DEFAULT_FUSION_TIES DEFAULT_GEMINI_EMBEDDING_MODEL
DEFAULT_GEMINI_MULTIMODAL_MODEL DEFAULT_GEMINI_VISUAL_RERANK_MODEL DEFAULT_GRAPH_DEPTH
DEFAULT_GRAPH_HOP_DECAY DEFAULT_GRAPH_MAX_ENTITY_SHARE DEFAULT_GRAPH_MIN_ENTITY_SUPPORT
DEFAULT_GRAPH_WEIGHT DEFAULT_IDLE_HALF_LIFE_MS DEFAULT_IMPROVEMENT_THRESHOLD
DEFAULT_INGEST_IMPORTANCE DEFAULT_JACCARD_THRESHOLD DEFAULT_LEASE_VISIBILITY_MS
DEFAULT_LEXICAL_WEIGHT DEFAULT_LIVING_BRIEF_MAX_TOKENS DEFAULT_MANAGED_AGENT_TENANCY
DEFAULT_MANAGED_SANDBOX_TENANT_ID DEFAULT_MAX_ATTEMPTS DEFAULT_MAX_ENTITIES_PER_EVENT
DEFAULT_MAX_ROW_CHARS DEFAULT_MAX_TOKENS DEFAULT_MAX_TRANSCRIPT_CHARS DEFAULT_MAX_UNUSED_DAYS
DEFAULT_MAX_VECTOR_ENTRIES DEFAULT_MCP_MAX_CONTENT_BYTES DEFAULT_MCP_MAX_HTTP_BODY_BYTES
DEFAULT_MEDIA_MAX_BYTES DEFAULT_MEMORY_ANSWER_TIME_SELECTION DEFAULT_MEMORY_ASSOCIATION_ANCHORS
DEFAULT_MEMORY_ASSOCIATION_PERIOD DEFAULT_MEMORY_EMBEDDING_LEG DEFAULT_MEMORY_GIST_ANCHORS
DEFAULT_MEMORY_GIST_CUTOFF DEFAULT_MEMORY_GIST_MARGIN DEFAULT_MEMORY_GIST_RESCUE
DEFAULT_MEMORY_JOIN_ANCHORS DEFAULT_MEMORY_JOIN_COMPLETION DEFAULT_MEMORY_JOIN_COMPLETIONS
DEFAULT_MEMORY_JOIN_POOL DEFAULT_MEMORY_LEG_INTERLEAVE DEFAULT_MEMORY_LEXICAL_ASSOCIATION
DEFAULT_MEMORY_LEXICAL_LEG DEFAULT_MEMORY_MAINTENANCE_EVICTION_LIMIT
DEFAULT_MEMORY_MAINTENANCE_INTERVAL_MS DEFAULT_MEMORY_ONTOLOGY_SPEC DEFAULT_MEMORY_ONTOLOGY_VERSION
DEFAULT_MEMORY_RANK_FUSION DEFAULT_MEMORY_RANK_RESOLUTION DEFAULT_MEMORY_REPLY_ANCHORS
DEFAULT_MEMORY_REPLY_PROMOTION DEFAULT_MEMORY_REPLY_SPEAKER_CHANGE DEFAULT_MEMORY_RETRIEVAL_STRATEGY
DEFAULT_MEMORY_SELECTION_MAX_OUTPUT_TOKENS DEFAULT_MEMORY_SELECTION_POOL
DEFAULT_MEMORY_SELECTION_TIMEOUT_MS DEFAULT_MEMORY_TERM_SPECIFICITY
DEFAULT_MEMORY_TOMBSTONE_RETENTION_MS DEFAULT_METACOGNITION_TIMEOUT_MS DEFAULT_METACOGNITION_TRIGGER
DEFAULT_MIN_OBSERVED_INVOCATIONS DEFAULT_MODEL_FIRST_BYTE_TIMEOUT_MS
DEFAULT_MODEL_HTTP_IDLE_TIMEOUT_MS DEFAULT_MODEL_MAX_RETRY_AFTER_MS DEFAULT_MODEL_REQUEST_TIMEOUT_MS
DEFAULT_MODEL_STREAM_IDLE_TIMEOUT_MS DEFAULT_MODEL_TRANSPORT_RETRY_POLICY
DEFAULT_MULTIHOP_CANDIDATE_LIMIT DEFAULT_MULTIHOP_RESOLVE_TIMEOUT_MS
DEFAULT_NODE_REGISTRY_SQLITE_TIMEOUT_MS DEFAULT_ONE_KEY_GATEWAY_URL
DEFAULT_OPENROUTER_MULTIMODAL_MODEL DEFAULT_OPENROUTER_VISUAL_RERANK_MODEL DEFAULT_ORPHANED_AFTER_MS
DEFAULT_OTEL_EXCLUDED_KINDS DEFAULT_OTEL_SERVICE_NAME DEFAULT_OUTPUT_RESERVE_TOKENS
DEFAULT_OUTPUT_TRUNCATION_BYTES DEFAULT_OVERLAP_TOKENS DEFAULT_PARALLEL_THRESHOLD_W_EFF
DEFAULT_REALTIME_LATENCY_SLO_MS DEFAULT_RECALL_TOKEN_BUDGET DEFAULT_RELIABILITY_DISPOSITION
DEFAULT_RETENTION_BASE DEFAULT_ROBUST_PROMOTION_THRESHOLD DEFAULT_ROLE_PROPOSAL_TIMEOUT_MS
DEFAULT_RRF_K DEFAULT_RUNTIME_MODEL_RETRY_BASE_DELAY_MS DEFAULT_RUNTIME_MODEL_RETRY_MAX_DELAY_MS
DEFAULT_RUNTIME_MODEL_RETRY_MAX_RETRIES DEFAULT_SANDBOX_EGRESS_ALLOWED_PORTS
DEFAULT_SANDBOX_MAX_OUTPUT_BYTES DEFAULT_SEARCH_PROVIDER_ID DEFAULT_SEED_HARNESS_CONFIG
DEFAULT_SELECTION_CACHE_ENTRIES DEFAULT_SERVICE_MAX_LOG_BYTES DEFAULT_SERVICE_READINESS_TIMEOUT_MS
DEFAULT_SOCIETY_ASK_REPLY_TIMEOUT_MS DEFAULT_SOCIETY_MAX_ASKS_PER_SUBTASK
DEFAULT_SOCIETY_WORKER_MAX_WALL_CLOCK_MS DEFAULT_TARGET_TOKENS DEFAULT_TENANT_KEY
DEFAULT_TENANT_LEASE_RENEW_MS DEFAULT_TENANT_LEASE_SQLITE_TIMEOUT_MS DEFAULT_TENANT_LEASE_TTL_MS
DEFAULT_TERMINAL_FILESYSTEM_EVIDENCE_LIMITS DEFAULT_THROTTLE_RETRY_MS DEFAULT_TRACE_SINK_MAX_EVENTS
DEFAULT_UNVERIFIED_HALF_LIFE_MS DEFAULT_VERIFIED_QUORUM DEFAULT_VERTEX_EMBEDDING_DIM
DEFAULT_VERTEX_EMBEDDING_LOCATION DEFAULT_VERTEX_EMBEDDING_MODEL DEFAULT_VERTEX_EMBEDDING_TASK_TYPES
DEFAULT_WILSON_Z DEFAULT_WORKFLOW_RUN_CLAIM_LEASE_MS DEFAULT_WORKSPACE_ARTIFACTS_PER_RUN
DEFAULT_WORKSPACE_ARTIFACT_MAX_FILE_BYTES DEFAULT_WORKSPACE_IO_MAX_TOTAL_BYTES
DEFAULT_WORKSPACE_SCAN_DEADLINE_MS DEFAULT_WORKSPACE_SCAN_ENTRIES
DELEGATE_SOCIETY_ADMISSION_MAX_CHILDREN DELEGATE_SOCIETY_ADMISSION_MAX_DEPTH
DELEGATE_SOCIETY_ADMISSION_MAX_PROPOSAL_CHILDREN DELEGATE_SOCIETY_MAX_AGENTS
DELEGATE_SOCIETY_MAX_DEPTH DELEGATE_SOCIETY_MAX_ROLES DELEGATE_SOCIETY_MAX_TASK_CHARS
DELEGATE_SOCIETY_TOOL_NAME DELEGATE_SOCIETY_TRACE_RESULT_KIND DELIVERABLE_COMPARE_DEFAULT_CHANGES
DELIVERABLE_COMPARE_MAX_CHANGES DELIVERABLE_COMPARE_MAX_OUTPUT_BYTES
DELIVERABLE_COMPARE_MAX_SPEC_BYTES DELIVERABLE_DIFF_PROTOCOL_VERSION DELIVERABLE_KINDS
DELIVERABLE_LINEAGE_MAX_DEPTH DELIVERABLE_LINEAGE_PROTOCOL_VERSION DELIVERABLE_PROTOCOL_VERSION
DELIVERABLE_VERSION_LIST_MAX DEPENDENCY_CONTEXT_BUDGET_CHARS DEPLOYMENT_IDENTITY_ATTRIBUTES
DEPLOYMENT_IDENTITY_ENV DERIVED_NOTES_HEADER DERIVED_NOTES_MAX_LINES DESKTOP_CONTROL_DOCKER_REFUSAL
DESKTOP_CONTROL_HOST_PROTOCOL DESKTOP_CONTROL_REASONS DESKTOP_CONTROL_TOOL_NAMES DETERMINERS
DETERMINISTIC_CONTENT_SCREEN DETERMINISTIC_VENDOR_BRIDGE_EVENT_KINDS DIRECTORY_LOADER_LIMITS
DISCORD_API_BASE DISCORD_DEFAULT_TIMEOUT_MS DISCORD_MAX_RESULTS DISCORD_MAX_RESULT_BYTES
DISCOVERY_LOOP_DEFAULT_BASELINE_MARGIN DISCOVERY_LOOP_DEFAULT_ENABLED
DISCOVERY_LOOP_DEFAULT_MAX_CONJECTURES DOCUMENT_PARSER_MEDIA_TYPES DOCUSIGN_DEFAULT_TIMEOUT_MS
DOCUSIGN_MAX_RESULTS DROPBOX_API_BASE_URL DROPBOX_CONTENT_BASE_URL DROPBOX_DEFAULT_MAX_RESULTS
DROPBOX_DEFAULT_TIMEOUT_MS DROPBOX_MAX_DOWNLOAD_BYTES DROPBOX_MAX_RESULTS DROPBOX_MAX_UPLOAD_BYTES
DURABLE_RUN_CALLER_ABORT_ACTOR DURABLE_RUN_DUE_TASK_DEFAULT_MAX_ATTEMPTS
DURABLE_RUN_MAX_DURATION_KEY DURABLE_RUN_OPERATOR_ACTOR DatabricksVectorSearchMemoryStore
DatadogToolError DatasetEvaluationError DatasetParseError DeckError DeliverableError
DeniedToolUnavailableError DeployedAgentFleet DeterministicVendorRoomBridge
DevNullEmbodiedLearningSink DirectoryLoaderError DiscordToolError DistributedDualAscentVcgMarket
DockerSandbox DocuSignToolError DocumentLoaderError DocumentParseError DreamCycleLockedError
DreamScheduler DreamingEngine DreamingError DropboxToolError DuplexRealtimeRoom DurableRunClaimError
DurableRunController DurableRunDueTaskScheduler DurableRunRecoveryActionScheduler DurableRunWorker
DynamoDbStoreError DynamoDbThreadStore DynamoDbWorkflowRunStore ECHO_MODEL_RESPONSE_PREFIX
EFFICACY_PERSIST_THRESHOLD EFFICACY_REPEATED_FAILURE_COLLAPSE_THRESHOLD EFFICACY_STOP_THRESHOLD
EFFICACY_ZERO_PROGRESS_EPSILON EGRESS_DECISION_LIMIT EGRESS_PROXY_BYPASS_VARIABLES
EMBODIED_PRIVATE_SCOPE EMBODIED_SHARED_SCOPE EMPTY_OMEGA_PLUGIN_REGISTRY EMPTY_SANDBOX_KERNEL_RULES
ENTRYPOINT_STREAM_BUFFER_LIMIT EXECUTION_CLAIM_PATTERNS EXECUTION_DEMAND_PATTERNS
EXTRACT_PDF_MAX_BYTES EXTRACT_SYSTEM EchoModelProvider EchoOmegaTrainer ElasticComputerMultiplexer
ElasticMemoryStore EmbeddingSendRefusal EmbodiedLayeredMemory EmbodiedLearningLoop
EmbodiedMemoryLoop EmbodiedMemoryLoopError EnumValueError EpistemicLedger EvalRunner
EventWorkflowError EvolutionaryModelPool ExplorationController FACT_RESOLVE_PROTOCOL
FAILURE_LESSON_IMPORTANCE FAILURE_TAXONOMY_BUCKETS FAISS_OPTIONAL_DEPENDENCY
FAN_OUT_POLICY_CONTRACT_VERSION FEED_ID_SEPARATOR FIGMA_API_BASE_URL FIGMA_DEFAULT_MAX_RESULTS
FIGMA_DEFAULT_TIMEOUT_MS FIGMA_MAX_IDS FIGMA_MAX_NODES FIGMA_MAX_RESULTS
FILE_READ_DEFAULT_LINE_LIMIT FILE_READ_HARD_CHAR_CAP FILE_READ_MAX_BYTES
FINGERPRINT_JACCARD_THRESHOLD FIXED_SOCIETY_ROLES FOCUSED_BASELINE FOREST_ROUTER_MAX_AGENTS
FORGED_TOOL_NAME_MAX FORGE_EMBEDDING_DIM FORGE_TOOL_NAME FRESHDESK_DEFAULT_TIMEOUT_MS
FRESHDESK_MAX_RESULTS FRONT_DEFAULT_TIMEOUT_MS FRONT_MAX_RESULTS FUTURE_AGI_DEFAULT_BASE_URL
FUTURE_AGI_PROJECT_TYPE FUTURE_AGI_TRACES_PATH FaissMemoryStore FaissSidecarCorruptError
FalkorDbMemoryStore FetchUrlRefusedError FfmpegVideoDecomposer FigmaToolError
FileA2AAgentCardTrustProviderRotationAlertDispatchStore FileAgentMailboxStore
FileAgentReleaseA2ATrustRemediationRecoveryStore FileAgentReleaseA2ATrustRepairQualityPolicyStore
FileAgentReleaseDeploymentDriftAlertDispatchStore FileAgentReleaseOnlineEvalWorkerRunStore
FileAgentReleaseRegistry FileAgentReleaseScorecardAlertDispatchStore
FileAppProofBundleDriftAlertDispatchStore FileAppProofBundleDriftWorkerRunStore
FileArchitectureGraphProposalQueueStore FileCapabilityPackInstallStore
FileCapabilityPackMutationJournal FileContextRepairPolicyStore FileContextVersionRegistry
FileContextVersionRepairPolicyApplicationStore FileDreamReceiptStore FileDurableRunStore
FileEvalRegistry FileForgedToolStore FileFormatLoaderError FileLearningArtifactReviewStore
FileLearningReleaseChecklistStore FileLearningRunbookStore FileLearningSkillStore FileLearningStore
FileMcpToolBridgeActivationReceiptStore FileMcpToolBridgeIntakeStore
FileMemoryConsolidationReceiptStore FileMemoryConsolidationRollbackApplyStore FileMemoryStore
FileModelRoutePolicyDriftWorkerRunStore FileModelRoutePolicyStore FileNamedTeamStore
FileOmegaAuditLogStore FileOmegaDelegatedWorkArtifactStore FileOmegaDelegatedWorkerAdapterStore
FileOmegaDurableTaskJournalStore FileOmegaNegativeLearningStore FileOmegaProofReceiptStore
FileOmegaRuntimeAdapterRegistry FileOmegaWorkerRecoverySessionStore
FileOmegaWorkerRuntimeAdmissionStore FilePermissionStore FilePersonalAgentProcessStore
FilePromptRegistry FileRegressionPackStore FileSharedMemoryPlanePersistence FileSubagentSessionStore
FileSwarmActiveAgentStore FileSystemMediaVault FileTemporalDecisionStore FileThreadStore
FileToolHealthStore FileTraceSink FileVerifiedTreeMemory FileWeakTaskDatasetStore
FileWorkflowChildCheckpointStore FileWorkflowCommunicationPolicyStore
FileWorkflowDispatchPolicyPromotionReceiptStore FileWorkflowRunStore FirestoreStoreError
FirestoreThreadStore FirestoreWorkflowRunStore ForestRouterError ForgeCodegenUnparseableError
ForgeNoTestsError ForgedToolCallError FractalSocietyKernel FreshdeskToolError FrontToolError
FunctionalInterruptError FutureAgiTraceExporter FutureAgiTraceSink GAIA_QUESTION_SCORER_ID
GATEWAY_CLIENT_DEFAULT_BASE_URL GATEWAY_CLIENT_DEFAULT_TIMEOUT_MS GBRAIN_IMPORT_TAG GBrainCompat
GEMINI_EMBEDDING_DEFAULT_BASE_URL GEMINI_EMBEDDING_DEFAULT_MODEL GITHUB_MAX_PAGE
GITHUB_TOKEN_SECRET_KEY GITLAB_DEFAULT_TIMEOUT_MS GITLAB_MAX_RESULTS GONG_API_BASE_URL
GONG_DEFAULT_MAX_PAGES GONG_DEFAULT_MAX_RESULTS GONG_DEFAULT_TIMEOUT_MS GONG_MAX_CALL_IDS
GONG_MAX_PAGES_LIMIT GONG_MAX_RESULTS_LIMIT GONG_MAX_RETRY_AFTER_MS GONG_MAX_TRANSCRIPT_CHARS
GOOGLE_CALENDAR_TOOL_NAMES GOOGLE_DOCS_DEFAULT_MAX_DOCUMENT_CHARS
GOOGLE_DOCS_TASKS_DEFAULT_MAX_RESULTS GOOGLE_DOCS_TASKS_DEFAULT_TIMEOUT_MS
GOOGLE_DOCS_TASKS_MAX_RESULTS GOOGLE_WORKSPACE_TOOL_NAMES GRAPH_QUESTION_MAX_STATEMENT_CHARS
GREENHOUSE_DEFAULT_TIMEOUT_MS GREENHOUSE_MAX_RESULTS GREP_DEFAULT_MAX_COLUMNS GatewayClientError
GitHubApiError GitLabToolError GoalStack GoalStackSnapshotError GongToolError GoogleCalendarError
GoogleDocsTasksError GoogleWorkspaceError GraphQuestionError GreenhouseToolError
GroupChatAllBidsFailedError GroupChatSelectionError GuardrailCheckRegistry HARNESS_OS_PLANES
HEADLESS_INTERACTIVE_CONFIRMATION_TOOLS HEAVY_SWARM_DEFAULT_ROLES HEAVY_SWARM_LIMITS
HELP_SCOUT_DEFAULT_TIMEOUT_MS HELP_SCOUT_MAX_RESULTS HIERARCHICAL_SWARM_LIMITS HOUSE_DEFAULT_POLICY
HOUSE_DEFAULT_SELECTION HUBSPOT_DEFAULT_TIMEOUT_MS HUBSPOT_MAX_RESULTS
HUGGINGFACE_EMBEDDING_DEFAULT_MAX_BATCH HUGGINGFACE_EMBEDDING_DEFAULT_MODEL
HUGGINGFACE_INFERENCE_DEFAULT_BASE_URL HYDE_TEMPLATE HarnessOsError HarnessSdkError
HeadlessChildProcessReaper HeavySwarmError HelpScoutToolError HierarchicalSwarmError
HostedRerankError HubSpotToolError HuggingFaceEmbeddingError HumanActionLog IBM_CLOUD_IAM_TOKEN_URL
IMAGINATION_DEFAULT_MAX_CONJECTURES IMAGINATION_DEFAULT_MIN_INTERESTINGNESS
IMAGINATION_STRUCTURES_ALL IMPROVE_TOOL_NAME INFERRED_MANAGED_TASK_OWNER_ORIGINS
INGESTION_PIPELINE_LIMITS INSTITUTIONAL_IMPORTANCE INTERCOM_API_BASE_URLS INTERCOM_API_VERSION
INTERCOM_CONTACT_SEARCH_FIELDS INTERCOM_CONVERSATION_SEARCH_FIELDS INTERCOM_DEFAULT_MAX_RESULTS
INTERCOM_DEFAULT_TIMEOUT_MS INTERCOM_MAX_RESULTS INTERCOM_SEARCH_OPERATORS ImmutableAnchorSuite
InMemoryA2AAgentCardTrustProviderRotationAlertDispatchStore InMemoryAgentMailboxStore
InMemoryAgentReleaseA2ATrustRemediationRecoveryStore
InMemoryAgentReleaseA2ATrustRepairQualityPolicyStore
InMemoryAgentReleaseDeploymentDriftAlertDispatchStore InMemoryAgentReleaseDeploymentDriftReportStore
InMemoryAgentReleaseOnlineEvalWorkerRunStore InMemoryAgentReleaseRegistry
InMemoryAgentReleaseScorecardAlertDispatchStore InMemoryAppProofBundleDriftAlertDispatchStore
InMemoryAppProofBundleDriftWorkerRunStore InMemoryArchitectureGraphProposalQueueStore
InMemoryAskAgentHandleStore InMemoryByteStore InMemoryCapabilityPackInstallStore
InMemoryContextRepairPolicyStore InMemoryContextVersionRegistry
InMemoryContextVersionRepairPolicyApplicationStore InMemoryDreamReceiptStore
InMemoryDurableRunLeaseStore InMemoryDurableRunStore InMemoryEmbeddingCacheStore
InMemoryEmbodiedLearningSink InMemoryEvalRegistry InMemoryForgedToolStore InMemoryIngestionCache
InMemoryKnowledgeGraphStore InMemoryLearningArtifactReviewStore
InMemoryLearningReleaseChecklistStore InMemoryLearningRunbookStore InMemoryLearningSkillStore
InMemoryLearningStore InMemoryMcpToolBridgeActivationReceiptStore InMemoryMcpToolBridgeIntakeStore
InMemoryMediaVault InMemoryMemoryConsolidationReceiptStore
InMemoryMemoryConsolidationRollbackApplyStore InMemoryMemoryStore InMemoryModelResponseCache
InMemoryModelRoutePolicyDriftWorkerRunStore InMemoryModelRoutePolicyStore InMemoryNamedTeamStore
InMemoryOmegaAuditLogStore InMemoryOmegaDelegatedWorkArtifactStore
InMemoryOmegaDelegatedWorkerAdapterStore InMemoryOmegaDurableTaskJournalStore
InMemoryOmegaDurableTaskMemoryRollbackBundleStore InMemoryOmegaDurableTaskRecoveryActionStore
InMemoryOmegaNegativeLearningStore InMemoryOmegaProofReceiptStore
InMemoryOmegaRuntimeAdapterRegistry InMemoryOmegaWorkerRecoverySessionStore
InMemoryOmegaWorkerRuntimeAdmissionStore InMemoryOrganRegistry InMemoryParentDocStore
InMemoryPermissionStore InMemoryPersonalAgentProcessStore InMemoryPromptRegistry
InMemoryRealtimeEventSink InMemoryRealtimeRoomProvider InMemoryRecordManager
InMemoryRegressionPackStore InMemoryRoomTransport InMemoryScopedSessionStateStore
InMemorySemanticResponseCache InMemorySharedMemoryPlanePersistence InMemorySkillArtifactStore
InMemorySpecialistRegistry InMemorySubagentSessionStore InMemoryTemporalDecisionStore
InMemoryThreadStore InMemoryToolHealthStore InMemoryTraceSink InMemoryVectorStore
InMemoryVerifiedTreeMemory InMemoryWeakTaskDatasetStore InMemoryWorkflowChildCheckpointStore
InMemoryWorkflowCommunicationPolicyStore InMemoryWorkflowDispatchPolicyPromotionReceiptStore
InMemoryWorkflowNodeCache InMemoryWorkflowRunStore InMemoryWorkflowStore IngestionPipelineError
IntercomToolError IntrinsicCuriosityEngine InvalidConversationScoreError InvalidRunCurrentDateError
IslandSlotCapacityError JINA_EMBEDDING_DEFAULT_BASE_URL JINA_EMBEDDING_DEFAULT_MAX_BATCH
JINA_EMBEDDING_DEFAULT_MODEL JSON_QUERY_LIMITS JiraToolError JsonQueryError
JudgeCouncilAllFailedError KEYLESS_SEARCH_DID_NOT_RUN KEYLESS_SEARCH_DID_NOT_RUN_FIRST_SENTENCE
KLAVIYO_DEFAULT_TIMEOUT_MS KLAVIYO_MAX_RESULTS KLAVIYO_MAX_RESULT_BYTES KNOWN_SECRET_ENV_MIN_LENGTH
KNOWN_SECRET_MIN_LENGTH KUZU_OPTIONAL_DEPENDENCY KV_DEFAULT_MAX_VALUE_BYTES KV_MAX_KEYS_PER_CALL
KV_MAX_KEY_LENGTH KV_MAX_LISTED_KEYS KeyValueStoreError KlaviyoToolError KnowledgeGraphError
KuzuLocalMemoryStore KuzuMemoryStore LANCEDB_OPTIONAL_DEPENDENCY LATEST_SAID_AT_SENTENCE
LEDGER_ORCHESTRATOR_LIMITS LINKEDIN_DEFAULT_TIMEOUT_MS LINKEDIN_DEFAULT_VERSION LINKEDIN_MAX_RESULTS
LINKEDIN_MAX_RESULT_BYTES LINUX_EGRESS_BRIDGE_PORT LINUX_EGRESS_BRIDGE_SOURCE
LINUX_EGRESS_CHANNEL_BUFFER_LIMIT_MESSAGE LINUX_EGRESS_CHANNEL_FRAMES
LINUX_EGRESS_CHANNEL_MAX_BUFFERED_BYTES LINUX_EGRESS_CHANNEL_MAX_CONNECTIONS
LINUX_EGRESS_DROP_CAPABILITIES LINUX_EGRESS_LOOPBACK_CAPABILITIES LIVE_NARRATION_CAP_CHARS
LIVE_TAIL_CAP_BYTES LLM_EXTRACTOR_PROMPT LLM_FILTER_PROMPT LLM_NO_OUTPUT LOCAL_DECISIVE_MARGIN
LOCAL_DECISIVE_MIN_SCORE LONG_HORIZON_MODEL_IDLE_TIMEOUT_MS LSH_BAND_ROWS LanceDbMemoryStore
LateInteractionVisualIndex LayeredMemory LedgerOrchestratorError LinearToolError LinkedInToolError
LiveNarrationRegistry LiveStepOutputRegistry LiveToolRegistry LivingAgentService LivingTenantError
LlmCompressionError LlmSpeakerSelect LocalFileStore LocalSandbox LocalSandboxProvider
LocalServiceManager LoopbackRealtimeTransport MACHINE_EXEC_ISOLATION_SUMMARY
MACHINE_EXEC_PIDFILE_DIR MACHINE_EXEC_PROVIDER_KIND MACHINE_EXEC_WORKSPACES_ROOT
MACHINE_REGISTRY_FILE MACOS_SEATBELT_EXECUTABLE MAILCHIMP_DEFAULT_TIMEOUT_MS MAILCHIMP_MAX_RESULTS
MALT_SWARM_LIMITS MANAGED_AGENT_INSTRUCTIONS_MAX_BYTES MANAGED_AGENT_ORG_ID_MAX_BYTES
MANAGED_AGENT_WORKSPACE_ID_MAX_BYTES MANAGED_APPROVAL_REVIEW_MAX_CHARS MANAGED_DECLARED_DIVERGENCES
MANAGED_OBSERVATION_BULK_KINDS MANAGED_OBSERVATION_DEFAULT_MAX_BULK_EVENTS
MANAGED_OBSERVATION_DEFAULT_MAX_DATA_BYTES MANAGED_OBSERVATION_DEFAULT_MAX_EVENTS
MANAGED_OBSERVATION_DEFAULT_MAX_QUEUED MANAGED_OBSERVATION_SENSITIVE_KINDS
MANAGED_OBSERVATION_SHOW_DEGRADED_KINDS MANAGED_OBSERVATION_SHOW_KINDS MANAGED_SANDBOX_METER_FILE
MANAGED_SANDBOX_REGISTRY_FILE MANAGED_SANDBOX_SERVICE_INTENT_FILE MANAGED_TASK_OWNER_METADATA_KEY
MANAGED_TASK_OWNER_ORIGIN_METADATA_KEY MANAGED_WORK_SUBJECT_KIND MAX_CANDIDATE_TOKENS
MAX_CONVERSATION_FACTS MAX_CONVERSATION_FACT_TURNS MAX_DECK_SLIDES MAX_DERIVED_OUTPUT_RESERVE_TOKENS
MAX_DURABLE_RUN_RETRY_AFTER_MS MAX_FACT_RESOLVE_HOPS MAX_FACT_RESOLVE_TIMEOUT_MS
MAX_FINDING_MESSAGE_CHARS MAX_FINDING_STEPS MAX_FINDING_STEP_CHARS MAX_GOAL_ROLES
MAX_MEMORY_SELECTION_POOL MAX_MULTIHOP_CANDIDATE_LIMIT MAX_MULTIHOP_RESOLVE_TIMEOUT_MS
MAX_NODE_CACHED_TEMPLATES MAX_NODE_TIMEOUT_MS MAX_RELATION_GAP MAX_SELECTION_REPLY
MAX_SENTENCE_WINDOW_DOCUMENT_CHARS MAX_SIMULATION_USER_MESSAGE_LENGTH MAX_SIMULATION_USER_TURNS
MAX_SOCIETY_MEMBERS MAX_TENANT_LEASE_ID_BYTES MAX_WORKFLOW_LOOP_PASSES MCP_MAX_LIST_PAGES
MCP_SERVER_CATALOG MEDIA_TYPE_BY_FORMAT MEDIA_VAULT_REF_PREFIX MEMORY_ALLOWED_ORACLE_KINDS
MEMORY_CHAIN_REANCHOR_OP MEMORY_DECAY_EVICTION_REASON MEMORY_ERASED_DERIVED_COPY_REASON
MEMORY_ERASED_KEYED_COPY_REASON MEMORY_ERASED_RECORD_PLACES MEMORY_ERASURE_ANCHOR_TAG
MEMORY_EXPLAIN_ARITHMETIC_EPSILON MEMORY_FILES_INPUT_SCHEMA MEMORY_FILE_KEY_ENV
MEMORY_FILE_LOCK_HEARTBEAT_MS MEMORY_FILE_LOCK_STALE_MS MEMORY_FILE_LOCK_TIMEOUT_MS
MEMORY_GIST_FUNCTION_WORDS MEMORY_GRAPH_UNGATED MEMORY_GUARD_METADATA_KEY
MEMORY_HELD_OPERATION_ACTOR_WARNING MEMORY_HELD_TENANT_ID_FIELDS MEMORY_HELD_TENANT_ID_WARNING
MEMORY_IMPORT_MODE_RESTORE MEMORY_INGEST_SEQ_METADATA_KEY MEMORY_LINK_METADATA_ID_POSITIONS
MEMORY_OPERATION_CHAIN_VERSION MEMORY_OPERATION_KINDS MEMORY_QUARANTINE_MAX_IMPORTANCE
MEMORY_QUARANTINE_METADATA_KEY MEMORY_QUARANTINE_TAG MEMORY_READ_LOG_ANONYMOUS
MEMORY_READ_LOG_DEFAULT_MAX_ENTRIES MEMORY_READ_LOG_MAX_IDS MEMORY_RECORD_METADATA_ID_POSITIONS
MEMORY_RESTORE_PLACES_KEY MEMORY_RESTORE_RELANDED_KEY MEMORY_RETENTION_CLASS_METADATA_KEY
MEMORY_RETRIEVAL_STRATEGIES MEMORY_RIGHTS MEMORY_SCOPE_NODE_KINDS MEMORY_SCOPE_NODE_RANK
MEMORY_SELECTION_PROMPT_VERSION MEMORY_SELECTOR_BUDGET_CAP_REACHED MEMORY_SELECTOR_BUDGET_ERROR
MEMORY_SELECTOR_BUDGET_UNCHECKABLE MEMORY_STORE_KEEP_PERSONAL_DATA MEMORY_SUPERSEDES_METADATA_KEY
MEMORY_TEMPORAL_METADATA_KEY MEMORY_TOMBSTONE_AUDIT_ENTRY_IDS MEMORY_TOMBSTONE_SIDECAR_SUFFIX
MEMORY_UNREADABLE_RECORD_WARNING MEMORY_USAGE_METADATA_KEY MESSAGE_UTILITY_MAX_LIST_ENTRIES
MESSAGE_UTILITY_MAX_MESSAGES MESSAGE_UTILITY_MAX_PARTS METACOGNITION_EVIDENCE_SLOTS
METACOGNITION_PAYLOAD_MAX_CHARS METADATA_EXTRACTOR_PROMPTS METADATA_FILTER_LIMITS
META_WOPS_OPERATORS MICROSOFT_365_TOOL_NAMES MIDDLEWARE_TOOLS_MAX_PER_MIDDLEWARE
MIDDLEWARE_TOOLS_MAX_TOTAL MINHASH_PERMUTATIONS MIN_CANDIDATE_TOKENS MIN_DECK_SLIDES
MIN_FUZZY_ENTROPY MIN_FUZZY_LENGTH MIN_GOAL_ROLES MIN_LEGIBLE_RATIO MIN_MULTIHOP_RESOLVE_TIMEOUT_MS
MIN_SHARED_CLAIM_TOKENS MIN_SHARED_TOKENS MIN_SOCIETY_MEMBERS MIRO_DEFAULT_TIMEOUT_MS
MIRO_MAX_ID_LENGTH MIRO_MAX_PAGES MIRO_MAX_RESULTS MIRO_MAX_RESULT_BYTES
MISTRAL_EMBEDDING_DEFAULT_BASE_URL MISTRAL_EMBEDDING_DEFAULT_MAX_BATCH
MISTRAL_EMBEDDING_DEFAULT_MODEL MIXPANEL_DEFAULT_TIMEOUT_MS MIXPANEL_MAX_RESULTS
MIXTURE_OF_AGENTS_MAX_ANSWER_CHARS MIXTURE_OF_AGENTS_MAX_TASK_CHARS MIXTURE_OF_AGENTS_MAX_TIMEOUT_MS
MOCHOW_MAX_STRING_BYTES MODALITY_BY_FORMAT MODELS_DEV_KEY_ENV_ALIASES MODELS_DEV_NPM_PROTOCOLS
MODELS_DEV_PROVIDERS MODELS_DEV_PROVIDERS_GENERATED_AT MODELS_DEV_REFUSED_PROVIDERS
MODELS_DEV_RESERVED_PREFIXES MODEL_CAPABILITY_KEYS MODEL_FAMILY_WINDOWS MODEL_FIRST_BYTE_TIMEOUT_ENV
MODEL_HARD_GATE_CAPABILITIES MODEL_PLANNER_PROTOCOL MODEL_PLAN_FROM_TEXT_METADATA_KEY
MODEL_PROVIDER_OPERATION_DEADLINE_ERROR_CODE MODEL_PROVIDER_STREAM_INTEGRITY_WIRES
MODEL_REQUEST_SHAPING_CAPABILITIES MODEL_ROLES MODEL_STREAM_IDLE_TIMEOUT_ENV
MODEL_STREAM_INTERRUPTED_ERROR_CODE MODEL_STREAM_STALLED_ERROR_CODE MODEL_STREAM_STALL_RETRY_STATUS
MODEL_STRING_ONLY_VENDOR_IDS MODEL_TRANSPORT_FINAL_KEY MODERATION_DEFAULT_BASE_URL
MODERATION_DEFAULT_CATEGORIES MODERATION_DEFAULT_MODEL MODERATION_MODEL_PROMPT MONDAY_API_VERSION
MONDAY_DEFAULT_TIMEOUT_MS MONDAY_MAX_RESULTS MONGO_THREAD_INDEXES MONGO_WORKFLOW_RUN_INDEXES
MULTIMODAL_IMAGE_MEDIA_TYPES MULTIMODAL_LIMITS MULTI_STEP_QUERY_ENGINE_LIMITS MachineError
MailchimpToolError MaltSwarmError ManagedAgentError ManagedMemoryError
ManagedNestedRuntimeQuarantinedError ManagedRuntimeSandboxFilesystemUnsupportedError
ManagedSandboxCredentialInjectionRefusedError ManagedSandboxError MapElitesSkillArchive
MartingaleRsiGate McpAutoClient McpHttpClient McpSamplingError McpServerNotAllowedError McpSseClient
McpStdioClient McpTenantForbiddenError MemgraphMemoryStore MemoryBackendVectorStore
MemoryChainReanchorStoreError MemoryConsolidationRollbackRefusedError MemoryConsolidationStaleError
MemoryDeleteScopeError MemoryDocumentFormatError MemoryEventLogError MemoryExtractError
MemoryFileCipher MemoryFileKeyError MemoryFileLockError MemoryGistCache MemoryGraphError
MemoryIdentityRequiredError MemoryIngestError MemoryLifecycle MemoryMgmtError MemoryOntologyError
MemoryOperationChainError MemoryPromotionRefusedError MemoryPromotionStateError
MemoryPromotionTenancyError MemoryQueryValidationError MemoryReadError MemoryReadLogEraseError
MemoryReadLogRing MemoryReadLogSidecar MemoryRestCycleRunner MemoryReviewAuthorityError
MemoryReviewIdentityError MemoryReviewUnauthenticatedError MemoryScopeError
MemorySnapshotBundleStore MemorySnapshotFingerprintError MemorySnapshotOrgRehomeError
MemorySnapshotRestoreConflictError MemorySnapshotRestoreUnfencedError
MemoryStoreOptionalDependencyError MemoryTemporalError MemoryTenantScopeError
MemoryTombstoneErasedError MemoryTombstoneParkedConflictError MemoryTombstoneRestorePartialError
MemoryTombstoneUnsupportedError MemoryWriteBlockedError MessageUtilityError
MetaWopsEvolutionController MetaWopsOperatorPolicy MetadataExtractionError MetadataFilterError
Microsoft365Error MiddlewareToolsError MilvusMemoryStore MiroToolError MixpanelToolError
MixtureOfAgentsError MochowMemoryStore ModelFallbackError ModelImageOutputError ModelPlannerError
ModelProviderHttpError ModelProviderOperationDeadlineError ModelRegistry ModelRequestTooLargeError
ModelStreamInterruptedError ModelStreamStalledError ModelTokenCountUnsupportedError ModerationError
MondayToolError MongoDbMemoryStore MongoFrameParser MongoThreadStore MongoThreadStoreError
MongoWorkflowRunStore MongoWorkflowRunStoreError MultiStepQueryEngineError MultimodalMediaError
MultimodalRetrievalError MultimodalVectorIndex MySqlMemoryStore MySqlPacketParser
NATIVE_PROTOCOL_VENDORS NATIVE_PROTOCOL_VENDOR_INFO NEPTUNE_ANALYTICS_STATEMENTS NEPTUNE_STATEMENTS
NETWORK_NONE_CASE NEUTRAL_CONFIDENCE NOMIC_EMBEDDING_DEFAULT_BASE_URL NOMIC_EMBEDDING_DEFAULT_MODEL
NO_EXECUTION_NOTE NO_TOOLS_MEMBER_INSTRUCTION NO_TOOLS_ROLE_CONTEXT NamedTeamConflictError
NamedTeamNotFoundError NamedTeamRevisionConflictError Neo4jMemoryStore NeptuneAnalyticsMemoryStore
NeptuneMemoryStore NonRetryable NoopSandbox NotionApiError OBJECTIVE_DUPLICATE_THRESHOLD
OCTET_STREAM OKTA_DEFAULT_TIMEOUT_MS OKTA_MAX_RESULTS OLLAMA_DEFAULT_BASE_URL
OLLAMA_EMBEDDING_DEFAULT_MODEL OMEGA_ADAPTATION_MODE_LADDER OMEGA_ADAPTATION_PROMOTION_GATE_PROTOCOL
OMEGA_ADAPTATION_SELECTOR_DEFAULT_BAKE_EVIDENCE
OMEGA_ADAPTATION_SELECTOR_HIGH_RISK_EVIDENCE_MULTIPLIER OMEGA_ADAPTATION_SELECTOR_PROTOCOL
OMEGA_ADVERSARIAL_VERIFY_PROTOCOL OMEGA_AGENT_BROWSER_EVENT_PROTOCOL
OMEGA_AGENT_BROWSER_PROVIDER_PROTOCOL OMEGA_AGENT_BROWSER_STATE_RECORD_PROTOCOL
OMEGA_AGENT_CONTRACT_POLICIES OMEGA_AGENT_DEFINITION_PROTOCOL OMEGA_AGENT_IMPROVEMENT_CYCLE_PROTOCOL
OMEGA_AGENT_MAILBOX_DELIVERY_PROTOCOL OMEGA_AGENT_MAILBOX_SESSION_PROTOCOL
OMEGA_AGENT_MAILBOX_SNAPSHOT_PROTOCOL OMEGA_AGENT_ORCHESTRATION_PLAN_PROTOCOL
OMEGA_AGENT_ORCHESTRATION_RECEIPT_PROTOCOL OMEGA_AGENT_ORCHESTRATION_SCHEDULER_PROTOCOL
OMEGA_AGENT_PROCESS_EVENT_PROTOCOL OMEGA_AGENT_PROCESS_KERNEL_SNAPSHOT_PROTOCOL
OMEGA_AGENT_PROCESS_REF_PROTOCOL OMEGA_AGENT_RELEASE_POLICIES OMEGA_AGENT_ROOM_PROTOCOL
OMEGA_AGENT_RUNTIME_UTILS_PROTOCOL OMEGA_AGENT_SELF_MODIFICATION_PROTOCOL
OMEGA_AGENT_SOCIETY_RESOLUTION_RECEIPT_PROTOCOL OMEGA_AGENT_SOCIETY_SESSION_PROTOCOL
OMEGA_AGENT_TASK_PROTOCOL OMEGA_AGENT_VERSION_PROMOTION_PROTOCOL OMEGA_ALLOW_INTRINSIC_MUTATION_ENV
OMEGA_ANTHROPIC_MESSAGES_PROVIDER_PROTOCOL OMEGA_ANTI_THRASH_PROTOCOL
OMEGA_ARCHITECTURE_GRAPH_EDIT_APPLY_RECEIPT_PROTOCOL OMEGA_ARCHITECTURE_GRAPH_EDIT_PROTOCOL
OMEGA_ARCHITECTURE_GRAPH_EDIT_REVIEW_PROTOCOL OMEGA_ARCHITECTURE_GRAPH_PROPOSAL_QUEUE_PROTOCOL
OMEGA_ARTIFACT_ATTESTATION_GENESIS OMEGA_ARTIFACT_ATTESTATION_PROTOCOL OMEGA_ARTIFACT_FS_PROTOCOL
OMEGA_ARTIFACT_REF_PROTOCOL OMEGA_ARTIFACT_SHARE_PROTOCOL OMEGA_ASK_AGENT_SUSPENSION_PROTOCOL
OMEGA_AUDIT_CHAIN_ANCHOR_VERSION OMEGA_AUDIT_CHAIN_BREAK_NO_ENTRY OMEGA_AUDIT_CHAIN_BREAK_REASONS
OMEGA_AUDIT_CHAIN_WITNESS_VERSION OMEGA_BIAS_GUARD_PROTOCOL OMEGA_BODY_CYCLE_PROTOCOL
OMEGA_BRAIN_MEMORY_PROTOCOL OMEGA_BROWSER_CONTENT_SCREEN_VERSION OMEGA_BUILDER_TEMPLATES
OMEGA_BUILDER_VISUAL_PROOF_RECEIPT_PROTOCOL OMEGA_BUILD_LOOP_PROTOCOL OMEGA_BUILTIN_PERSONAL_TOOLS
OMEGA_CALIBRATION_LEDGER_PROTOCOL OMEGA_CANONICAL_AGENT_CONTROLLER_DEFAULT_ORGAN_PROFILE_ID
OMEGA_CANONICAL_AGENT_CONTROLLER_PROTOCOL OMEGA_CANONICAL_AGENT_CONTROLLER_RUNTIME_ENGINE
OMEGA_CANONICAL_AGENT_CONTROLLER_RUNTIME_VERSION OMEGA_CANONICAL_AGENT_CONTROLLER_TOOL_POLICY
OMEGA_CANONICAL_AGENT_CONTROLLER_TURN_POLICY OMEGA_CANONICAL_AGENT_CONTROLLER_UNBOUNDED_BUDGET_MODE
OMEGA_CANONICAL_AGENT_CONTROLLER_VERSION OMEGA_CAPABILITY_RUNTIME_MESH_PLAN_PROTOCOL
OMEGA_CAUSAL_ATTRIBUTION_PROTOCOL OMEGA_CITATION_BINDING_PROTOCOL OMEGA_CODE_AGENT_SESSION_PROTOCOL
OMEGA_CODE_MERGE_BACK_PROTOCOL OMEGA_CODE_MERGE_BACK_REPAIR_PROTOCOL
OMEGA_CODE_REVIEW_RECEIPT_PROTOCOL OMEGA_CODE_WORKER_PATCH_RELEASE_GATE_PROTOCOL
OMEGA_CODE_WORKER_PROTOTYPE_PROOF_PROTOCOL OMEGA_CODE_WORKER_REPL_SESSION_PROTOCOL
OMEGA_COGNEE_COMPAT_PROTOCOL OMEGA_COLLECTION_UTILS_PROTOCOL OMEGA_COLLECTIVE_KNOWLEDGE_PROTOCOL
OMEGA_COMMITMENT_RECEIPT_PROTOCOL OMEGA_COMPILED_PAGES_PROTOCOL OMEGA_COMPLETION_CONTRACT_PROTOCOL
OMEGA_COMPOSE_TOOL_PROTOCOL OMEGA_COMPUTED_RESULT_FIDELITY_PROTOCOL OMEGA_CONNECTOR_CATALOG
OMEGA_CONTAINER_SANDBOX_PROVIDER_PROTOCOL OMEGA_CONTEXT_ADMISSION_PROTOCOL
OMEGA_CONTEXT_EFFECT_EXECUTOR_PROTOCOL OMEGA_CONTEXT_MANAGER_PROTOCOL OMEGA_CONTEXT_PORTS_PROTOCOL
OMEGA_CONTEXT_ROT_PROTOCOL OMEGA_CORE_DOCKER_EXECUTED_VERIFIER_IMPLEMENTATION
OMEGA_CURIOSITY_PROTOCOL OMEGA_DATASET_EXPERIMENT_PROTOCOL OMEGA_DEEP_VOICE_PIPELINE_PROTOCOL
OMEGA_DEFAULT_BUILDER_MODEL OMEGA_DEFAULT_PERSONAL_CONNECTOR_IDS
OMEGA_DELEGATED_WORKER_ADAPTER_MANIFEST_PROTOCOL
OMEGA_DELEGATED_WORKER_SUPERVISOR_POOL_EVAL_PROTOCOL OMEGA_DELEGATED_WORKER_SUPERVISOR_POOL_PROTOCOL
OMEGA_DELEGATED_WORK_ARTIFACT_KINDS OMEGA_DELEGATED_WORK_DISPATCH_PLAN_PROTOCOL
OMEGA_DELEGATED_WORK_DISPATCH_RUN_EVAL_PROTOCOL OMEGA_DELEGATED_WORK_DISPATCH_RUN_PROTOCOL
OMEGA_DELEGATED_WORK_ORDER_PROTOCOL OMEGA_DELEGATED_WORK_SESSION_PROTOCOL
OMEGA_DELEGATED_WORK_TEAM_OPTIMIZATION_PROTOCOL OMEGA_DELEGATE_SOCIETY_FAN_OUT_ADMISSION_PROTOCOL
OMEGA_DELEGATE_SOCIETY_PROTOCOL OMEGA_DEVICE_PROTOCOL OMEGA_DISCOVERY_LOOP_PROTOCOL
OMEGA_DISPATCH_POLICY_PROMOTION_RECEIPT_PROTOCOL OMEGA_DISSENT_RECORD_PROTOCOL
OMEGA_DISTRIBUTED_RSI_PROTOCOL OMEGA_DISTRIBUTED_SOCIETY_PROTOCOL OMEGA_DUAL_PROCESS_PROTOCOL
OMEGA_DURABLE_RUN_RECOVERED_BOUNDARY_KEY OMEGA_DURABLE_TASK_COMPENSATION_PROTOCOL
OMEGA_DURABLE_TASK_EPOCH_PROTOCOL OMEGA_DURABLE_TASK_JOURNAL_RECORD_PROTOCOL
OMEGA_DURABLE_TASK_MEMORY_ROLLBACK_PROTOCOL OMEGA_DURABLE_TASK_MEMORY_WRITE_PROTOCOL
OMEGA_DURABLE_TASK_RECOVERY_DEFAULT_STALE_AFTER_MS OMEGA_DURABLE_TASK_RECOVERY_EXECUTION_PROTOCOL
OMEGA_DURABLE_TASK_RECOVERY_PLAN_PROTOCOL OMEGA_DURABLE_TASK_RECOVERY_RUN_BINDING_PROTOCOL
OMEGA_DURABLE_TASK_SCHEDULE_PROTOCOL OMEGA_DURABLE_TASK_SCHEDULE_RUN_BINDING_PROTOCOL
OMEGA_DURABLE_TASK_SCHEDULE_RUN_PROTOCOL OMEGA_DURABLE_TASK_STEP_PROTOCOL OMEGA_ECHO_TRAINER_ID
OMEGA_EFFICACY_PROTOCOL OMEGA_ELASTIC_SOCIETY_PROTOCOL OMEGA_EMBODIED_CURIOSITY_LOOP_PROTOCOL
OMEGA_EMBODIED_FAILURE_MEMORY_PROTOCOL OMEGA_EMBODIED_LAYERED_MEMORY_PROTOCOL
OMEGA_EMBODIED_LEARNING_LOOP_PROTOCOL OMEGA_EMBODIED_MEMORY_LOOP_PROTOCOL
OMEGA_EMBODIED_TOOL_LOOP_PROTOCOL OMEGA_EMBODIMENT_PROFILE_PROTOCOL
OMEGA_ENCODED_PORTABLE_PAYLOAD_PROTOCOL OMEGA_ENCODING_CODEC_PROTOCOL OMEGA_ENTROPY_PROTOCOL
OMEGA_EVIDENCE_INTEGRITY_ALGORITHM OMEGA_EVIDENCE_LEDGER_PROTOCOL
OMEGA_EVIDENCE_PROOF_RECEIPT_PROTOCOL OMEGA_EVOLUTIONARY_BRANCH_POPULATION_PROTOCOL
OMEGA_EXECUTED_SPEC_VERIFIER_AGENT_ID OMEGA_EXECUTED_SPEC_VERIFIER_ISOLATION_CANARY_COMMAND
OMEGA_EXECUTED_VERIFIER_IMPLEMENTATION_UNAVAILABLE
OMEGA_EXECUTED_VERIFIER_IMPLEMENTATION_UNIDENTIFIED OMEGA_EXECUTION_COMPOSITION_ATTESTATION_PROTOCOL
OMEGA_EXECUTION_COMPOSITION_OBSERVATION_STAGE OMEGA_EXPAND_TOOL_NAME OMEGA_EXPERIMENT_PROTOCOL
OMEGA_EXPIRED_PURGE_PROTOCOL OMEGA_FAILURE_CASE_DISTILLER_PROTOCOL OMEGA_FAN_OUT_DEFAULT_CONCURRENCY
OMEGA_FAN_OUT_MAX_ADMITTED_CHILDREN OMEGA_FAN_OUT_MAX_CONCURRENCY
OMEGA_FORGED_TOOL_PERSISTENCE_PROTOCOL OMEGA_FORGED_TOOL_VERSIONING_PROTOCOL
OMEGA_FORGE_SANDBOX_RUNTIME_PROTOCOL OMEGA_FORGE_TOOL_PROTOCOL OMEGA_FRESH_START_PROTOCOL
OMEGA_GATEWAY_CHANNEL_CONNECTOR_IDS OMEGA_GBRAIN_COMPAT_PROTOCOL OMEGA_GIT_BRANCH_STORE_PROTOCOL
OMEGA_GLOB_MATCH_PROTOCOL OMEGA_GOAL_STACK_PROTOCOL OMEGA_GOAL_STACK_SNAPSHOT_PROTOCOL
OMEGA_GROUND_TRUTH_CONTRACT_PROTOCOL OMEGA_GROUND_TRUTH_RECEIPT_PROTOCOL
OMEGA_HANDOFF_RECEIPT_PROTOCOL OMEGA_HANDOFF_TOOL_NAME OMEGA_HIERARCHICAL_GOAL_RSI_PROTOCOL
OMEGA_IMAGINATION_PROTOCOL OMEGA_INTERACTION_ROOM_PROTOCOL
OMEGA_INTERACTIVE_WORKER_RESPONDER_POLICY_OPTIMIZATION_PROTOCOL
OMEGA_INTERACTIVE_WORKER_SESSION_EVAL_PROTOCOL OMEGA_INTERACTIVE_WORKER_SESSION_PROTOCOL
OMEGA_INTERACTIVE_WORKER_TRANSCRIPT_COMPACTION_PROTOCOL OMEGA_INTERACTIVE_WORKER_TURN_PROTOCOL
OMEGA_INTERPRETATION_DIVERSITY_PROTOCOL OMEGA_INTRINSIC_CURIOSITY_PROTOCOL
OMEGA_KEEP_BEST_RATCHET_PROTOCOL OMEGA_KNOWN_MODEL_PRICES OMEGA_LEARNING_GENEALOGY_PROTOCOL
OMEGA_LIFELONG_RETENTION_PROTOCOL OMEGA_LIFETIMES_PROTOCOL OMEGA_LIVE_CONVERSATION_PROTOCOL
OMEGA_LIVE_PROOF_SUITE_PROTOCOL OMEGA_LIVING_ACTION_LEDGER_PROTOCOL OMEGA_LIVING_BRIEF_PROTOCOL
OMEGA_LIVING_OUTCOME_FEEDBACK_PROTOCOL OMEGA_LIVING_SKILL_DISTILLER_PROTOCOL OMEGA_MACHINE_PROTOCOL
OMEGA_MACHINE_PROVISIONER_PROTOCOL OMEGA_MAIN_WORKER_NEGOTIATION_DEFAULT_MAX_MESSAGE_BYTES
OMEGA_MAIN_WORKER_NEGOTIATION_PROTOCOL OMEGA_MANAGED_AGENT_PROTOCOL
OMEGA_MANAGED_AGENT_RUN_ISOLATION_RECEIPT_PROTOCOL
OMEGA_MANAGED_CONTAINER_EXECUTED_VERIFIER_IMPLEMENTATION OMEGA_MANAGED_MEMORY_PROTOCOL
OMEGA_MANAGED_MODEL_ROUTING_RECEIPT_PROTOCOL OMEGA_MANAGED_NESTED_RUNTIME_CAPABILITIES_PROTOCOL
OMEGA_MANAGED_NESTED_RUN_OBSERVATION_PROTOCOL OMEGA_MANAGED_OBSERVATION_OVERFLOW_PROTOCOL
OMEGA_MANAGED_ORGAN_ACTIVATION_RECEIPT_PROTOCOL OMEGA_MANAGED_RUNTIME_OBSERVATION_PROTOCOL
OMEGA_MANAGED_SANDBOX_PROTOCOL OMEGA_MANAGED_SANDBOX_SERVICE_PROTOCOL
OMEGA_MANAGED_SANDBOX_SNAPSHOT_PROTOCOL OMEGA_MANAGED_TASK_ISOLATION_RECEIPT_PROTOCOL
OMEGA_MANAGED_TASK_LINEAGE_PROTOCOL OMEGA_MCP_PROTOCOL_VERSION OMEGA_MCP_REGISTRY_PROTOCOL
OMEGA_MCP_TOOLS OMEGA_MEMORY_ADMIN_OP_PROTOCOL OMEGA_MEMORY_BACKEND_PROTOCOL
OMEGA_MEMORY_CONSOLIDATION_APPLY_PROTOCOL OMEGA_MEMORY_CONTEXT_VIEW_PROTOCOL
OMEGA_MEMORY_CONTRADICTION_REVIEW_PROTOCOL OMEGA_MEMORY_DELETION_PROTOCOL
OMEGA_MEMORY_DREAMING_PROTOCOL OMEGA_MEMORY_EVENT_GENESIS_HASH OMEGA_MEMORY_EVENT_PROTOCOL
OMEGA_MEMORY_EXPLAIN_PROTOCOL OMEGA_MEMORY_EXPORT_FORMAT_VERSION OMEGA_MEMORY_EXTRACT_PROTOCOL
OMEGA_MEMORY_GRAPH_PROTOCOL OMEGA_MEMORY_GUARD_PROTOCOL OMEGA_MEMORY_INGEST_PROTOCOL
OMEGA_MEMORY_LAYERS_PROTOCOL OMEGA_MEMORY_LIFECYCLE_PROTOCOL OMEGA_MEMORY_MCP_SERVER_INFO
OMEGA_MEMORY_ONTOLOGY_PROTOCOL OMEGA_MEMORY_PACK_PROTOCOL OMEGA_MEMORY_PROMOTION_PROTOCOL
OMEGA_MEMORY_PROMOTION_QUEUE_STATE_PROTOCOL OMEGA_MEMORY_PROVENANCE_PROTOCOL
OMEGA_MEMORY_RECONCILIATION_PROTOCOL OMEGA_MEMORY_REST_CYCLE_RUNNER_PROTOCOL
OMEGA_MEMORY_REST_CYCLE_SCHEDULER_PROTOCOL OMEGA_MEMORY_REVIEW_GENESIS_HASH
OMEGA_MEMORY_REVIEW_PROTOCOL OMEGA_MEMORY_ROUTER_PROXY_PROTOCOL OMEGA_MEMORY_SCOPE_REF_PROTOCOL
OMEGA_MEMORY_STRATEGY_PROTOCOL OMEGA_MEMORY_TEMPORAL_PROTOCOL OMEGA_MENTORSHIP_PROTOCOL
OMEGA_MERGE_BACK_DEFAULT_MAX_REPAIR_TURNS OMEGA_MERGE_RECONCILIATION_RECEIPT_PROTOCOL
OMEGA_MODEL_EVOLUTION_PROTOCOL OMEGA_MODEL_GRADED_EVALUATOR_PROTOCOL OMEGA_MODEL_LIST_PRICES
OMEGA_MODEL_PROVIDER_CONFORMANCE_KIT_PROTOCOL OMEGA_MODEL_PROVIDER_CONFORMANCE_REPORT_PROTOCOL
OMEGA_MODEL_PROVIDER_PHYSICAL_MAP OMEGA_MODEL_PROVIDER_SERVER_TOOL_ROUTE
OMEGA_MODEL_PROVIDER_SMOKE_PROTOCOL OMEGA_MODEL_PROVIDER_SPEND_BINDING OMEGA_MODEL_RETRY_PROTOCOL
OMEGA_MULTI_GOAL_RSI_PROTOCOL OMEGA_NATIVE_RUNTIME_SESSION_PROTOCOL
OMEGA_NEGATIVE_LEARNING_STORE_VERSION OMEGA_NESTED_MEMBER_FINDING_PROTOCOL
OMEGA_NESTED_MODEL_PROVIDER_METADATA_KEY OMEGA_NODE_REGISTRY_PROTOCOL
OMEGA_NO_UI_ARTIFACT_PRODUCER_PLAN_PROTOCOL OMEGA_NO_UI_PROTOTYPE_READINESS_PROTOCOL
OMEGA_OPENAI_FINETUNE_TRAINER_ID OMEGA_OPERATIONAL_LESSON_PROTOCOL
OMEGA_OPERATION_AUTHORIZATION_PROTOCOL OMEGA_OPTIMIZER_PROMOTION_RELEASE_POLICY
OMEGA_ORGAN_SPEC_PROTOCOL OMEGA_OTEL_EXPORT_PROTOCOL OMEGA_PLAN_ACTION_TOOL_NAME
OMEGA_PLAN_ALIGNMENT_PROTOCOL OMEGA_PLUGIN_MANIFEST_FILE OMEGA_PLUGIN_MANIFEST_PROTOCOL
OMEGA_PLUGIN_REGISTRY_FILE OMEGA_PLUGIN_REGISTRY_PROTOCOL OMEGA_PLUGIN_SUPPORTED_CONTRIBUTIONS
OMEGA_PORTABLE_CONFORMANCE_MATRIX_PROTOCOL OMEGA_PORTABLE_INTERACTION_HANDSHAKE_PROTOCOL
OMEGA_PORTABLE_MEMORY_GENESIS_HASH OMEGA_PORTABLE_MEMORY_PROTOCOL OMEGA_PORTABLE_MEMORY_PROTOCOL_V2
OMEGA_PORTABLE_TRACE_REPLAY_PROTOCOL OMEGA_PRE_ACTION_AUTHORIZATION_PROTOCOL
OMEGA_PROCESS_CLAIM_PROTOCOL OMEGA_PROMOTED_CANDIDATE_ROUTE_SEAM_PROTOCOL
OMEGA_PROMOTION_DECISION_PROTOCOL OMEGA_PROMOTION_POLICY_PROTOCOL OMEGA_PROOF_PACK_PROTOCOL
OMEGA_PUBLISHED_CORE_PACKAGE OMEGA_PUBLISHED_DOCS_URL OMEGA_QUALITY_GATED_EVALUATOR_PROTOCOL
OMEGA_REALITY_HARNESS_PROTOCOL OMEGA_REALTIME_MEDIA_QUALITY_PROTOCOL
OMEGA_REALTIME_ROOM_BACKCHANNEL_RECEIPT_PROTOCOL OMEGA_REALTIME_ROOM_ENDPOINT_RECEIPT_PROTOCOL
OMEGA_REALTIME_ROOM_EVAL_PROTOCOL OMEGA_REALTIME_ROOM_INTERRUPTION_RECEIPT_PROTOCOL
OMEGA_REALTIME_ROOM_PROVIDER_PROTOCOL OMEGA_REALTIME_ROOM_SPECULATION_RECEIPT_PROTOCOL
OMEGA_REALTIME_ROOM_STATE_RECORD_PROTOCOL OMEGA_REALTIME_SESSION_REF_PROTOCOL
OMEGA_REALTIME_TRANSPORT_PROTOCOL OMEGA_REALTIME_TURN_COORDINATOR_PROTOCOL
OMEGA_REALTIME_WEBRTC_TRANSPORT_PROTOCOL OMEGA_RECONCILIATION_RECEIPT_PROTOCOL
OMEGA_RELEVANCE_PROTOCOL OMEGA_RELIABILITY_POLICY_PROTOCOL OMEGA_REMOTE_CAPABILITY_PLANE_PROTOCOL
OMEGA_REMOTE_CAPABILITY_PROTOCOL OMEGA_REMOTE_CONTROL_PROTOCOL OMEGA_REMOTE_LEDGER_PROTOCOL
OMEGA_REMOTE_MEMORY_PROTOCOL OMEGA_REMOTE_MODEL_POOL_PROTOCOL
OMEGA_REST_CYCLE_CONSOLIDATION_PROTOCOL OMEGA_ROLLBACK_PROPOSAL_PROTOCOL
OMEGA_ROUTE_FAILOVER_PROTOCOL OMEGA_RUNTIME_ADAPTER_BRIDGE_PROTOCOL
OMEGA_RUNTIME_BODY_CYCLE_PROTOCOL OMEGA_RUNTIME_CONTEXT_MANAGER_PROTOCOL
OMEGA_RUNTIME_CURIOSITY_PROTOCOL OMEGA_RUNTIME_FORAGING_PROTOCOL
OMEGA_RUNTIME_SESSION_COMMUNICATION_EVAL_PROTOCOL OMEGA_RUNTIME_SOCIETY_PROTOCOL
OMEGA_RUNTIME_TOOL_FORGE_PROTOCOL OMEGA_RUNTIME_TOOL_JOURNAL_STEP_PROTOCOL
OMEGA_RUNTIME_TOOL_SKILL_PROTOCOL OMEGA_SANDBOX_EXECUTED_VERIFICATION_INCONCLUSIVE
OMEGA_SANDBOX_OCI_EXEC_LIFECYCLE_PROTOCOL OMEGA_SANDBOX_PROVIDER_PROTOCOL
OMEGA_SANDBOX_SERVICE_PROTOCOL OMEGA_SCHEMA_ARTIFACTS OMEGA_SCHEMA_ARTIFACT_KIND_METADATA_KEY
OMEGA_SCHEMA_VERSION OMEGA_SCHEMA_VERSION_METADATA_KEY OMEGA_SDK_BINDING_LANGUAGES
OMEGA_SDK_CONFORMANCE_FIXTURE_MANIFEST_FILE OMEGA_SDK_CONFORMANCE_RESULTS_PROTOCOL
OMEGA_SECRET_BROKER_PROTOCOL OMEGA_SELF_IMPROVEMENT_LEDGER_PROTOCOL
OMEGA_SELF_IMPROVE_RECEIPT_GENESIS_HASH OMEGA_SELF_IMPROVE_RECEIPT_PROTOCOL
OMEGA_SELF_IMPROVING_AGENT_PROTOCOL OMEGA_SELF_LEARNING_LOOP_DEFAULT_HOLDOUT_RATIO
OMEGA_SELF_LEARNING_LOOP_PROTOCOL OMEGA_SELF_LEARNING_REPLAY_GATE_PROTOCOL
OMEGA_SEMANTIC_MEDIA_PROTOCOL OMEGA_SHARED_MEMORY_LEASE_LEARNING_PROOF_PROTOCOL
OMEGA_SHARED_MEMORY_PLANE_PROTOCOL OMEGA_SHELL_NETWORK_ISOLATION_PROTOCOL
OMEGA_SHIP_COCKPIT_ROUTE_DISPATCH_OPTIMIZATION_PROTOCOL OMEGA_SHIP_COCKPIT_ROUTE_DISPATCH_PROTOCOL
OMEGA_SHIP_COCKPIT_ROUTE_DISPATCH_REGRESSION_PROTOCOL OMEGA_SKILL_ADAPTER_PROTOCOL
OMEGA_SKILL_ARTIFACT_PROTOCOL OMEGA_SKILL_LIBRARY_PROTOCOL OMEGA_SKILL_SIGNING_PROTOCOL
OMEGA_SKILL_TRAJECTORY_PROTOCOL OMEGA_SLEEP_DAEMON_PROTOCOL OMEGA_SOCIAL_LEARNING_PROTOCOL
OMEGA_SOCIETY_ANSWER_QUALIFICATION_PROTOCOL OMEGA_SOCIETY_CAPABILITY_CODE_PROTOCOL
OMEGA_SOCIETY_CAPABILITY_PLANE_PROTOCOL OMEGA_SOCIETY_CRITERION_VERIFICATION_PROTOCOL
OMEGA_SOCIETY_EMERGENCE_PROTOCOL OMEGA_SOCIETY_EVENT_PROTOCOL OMEGA_SOCIETY_EVOLUTION_PROTOCOL
OMEGA_SOCIETY_FAN_OUT_CONCURRENCY_ENV OMEGA_SOCIETY_LLM_EMERGENCE_PROTOCOL
OMEGA_SOCIETY_MEMBER_ASK_PROTOCOL OMEGA_SOCIETY_MESH_BUS_PROTOCOL
OMEGA_SOCIETY_OPTIMIZATION_PROTOCOL OMEGA_SOCIETY_RECEIPT_CARRY_PROTOCOL
OMEGA_SOCIETY_RUNTIME_PROTOCOL OMEGA_SOCIETY_SCALING_PROTOCOL OMEGA_SOCIETY_TREE_EVENT_PROTOCOL
OMEGA_SOCIETY_TREE_PROTOCOL OMEGA_SPECIALIST_RECORD_PROTOCOL OMEGA_SPEC_GROUNDED_VERIFY_PROTOCOL
OMEGA_SPEND_BUDGET_LEDGER_PROTOCOL OMEGA_SPEND_BUDGET_PROTOCOL OMEGA_SPEND_LEDGER_ID_METADATA_KEY
OMEGA_STRICT_SECCOMP_DENIED_SYSCALLS OMEGA_SUBAGENT_SESSION_REPLAY_COMPARISON_PROTOCOL
OMEGA_SUBAGENT_SESSION_REPLAY_PROTOCOL OMEGA_SUBGOAL_TOOL_NAME OMEGA_SUPERMEMORY_COMPAT_PROTOCOL
OMEGA_SURFACE_ORGAN_POSTURE_ENV OMEGA_SURFACE_ORGAN_POSTURE_FLAG OMEGA_SURFACE_PARITY_PROTOCOL
OMEGA_SURVIVAL_PRESSURE_PROTOCOL OMEGA_SYNTHESIS_RECEIPT_PROTOCOL OMEGA_SYSCALL_CAPABILITY_ROLE
OMEGA_SYSCALL_PROTOCOL OMEGA_TB_ADAPTIVE_CONTINUATION_PROTOCOL OMEGA_TB_AGENT_TELEMETRY_PROTOCOL
OMEGA_TB_DIAGNOSIS_PROTOCOL OMEGA_TB_FAILURE_CLASSIFIER_PROTOCOL OMEGA_TB_REFLECTION_PROTOCOL
OMEGA_TB_TASK_DECOMPOSITION_PROTOCOL OMEGA_TEMPORAL_DECISION_STORE_PROTOCOL
OMEGA_TENANT_LEASE_PROTOCOL OMEGA_TERMINAL_BENCH_OFFICIAL_GRADER_RELEASE_AUTHORITY
OMEGA_TERMINAL_BROWSER_EVIDENCE_PROTOCOL OMEGA_TERMINAL_FILESYSTEM_EVIDENCE_PROTOCOL
OMEGA_TOOL_COMPOSITION_PROTOCOL OMEGA_TOOL_EXECUTION_ORDER_METADATA_KEY
OMEGA_TOOL_EXECUTION_ORDER_SERIAL OMEGA_TOOL_FORGE_LOOP_PROTOCOL OMEGA_TOOL_FORGE_PROTOCOL
OMEGA_TOOL_HEALTH_PROTOCOL OMEGA_TOOL_MEDIA_MAX_ENCODED_BYTES_PER_RUN
OMEGA_TOOL_MEDIA_MAX_PARTS_PER_RUN OMEGA_TOOL_REPETITION_PROTOCOL OMEGA_TOOL_SEARCH_PROTOCOL
OMEGA_TOOL_SELF_EXTENSION_PROTOCOL OMEGA_TOOL_SKILL_PROTOCOL OMEGA_TOOL_USE_EVAL_PROTOCOL
OMEGA_TRAINER_PROTOCOL OMEGA_TRANSCRIPT_COMPACTION_DEFAULT_KEEP_RECENT
OMEGA_TRANSCRIPT_COMPACTION_DEFAULT_MAX_SUMMARY_BYTES OMEGA_TRANSFERABLE_ACTION_LESSON_PROTOCOL
OMEGA_TRANSPORT_BINDING_PROTOCOL OMEGA_TRANSPORT_CONFORMANCE_PROTOCOL
OMEGA_TRANSPORT_READINESS_GATE_PROTOCOL OMEGA_TRANSPORT_SLO_PROTOCOL OMEGA_TREE_CERTIFIER_PROTOCOL
OMEGA_UNDERSTAND_FIRST_PROTOCOL OMEGA_UNDERSTAND_PROBE_CMD OMEGA_UNIFIED_MIND_PROTOCOL
OMEGA_VERIFICATION_GATE_PROTOCOL OMEGA_VERIFIED_HANDOFF_PROTOCOL OMEGA_WAR_PRESSURE_PROTOCOL
OMEGA_WEAK_TASK_COHORT_DEFAULT_MIN_CAPABILITIES_READY
OMEGA_WEAK_TASK_COHORT_DEFAULT_MIN_ROWS_PER_CAPABILITY OMEGA_WEAK_TASK_COHORT_DEFAULT_MIN_TOTAL_ROWS
OMEGA_WEAK_TASK_DATASET_ROW_PROTOCOL OMEGA_WEAK_TASK_TRAINING_COHORT_PROTOCOL
OMEGA_WEB_FETCH_ARTIFACT_PROTOCOL OMEGA_WEB_RESEARCH_PROTOCOL OMEGA_WIDE_RESEARCH_MAX_ITEMS
OMEGA_WIDE_RESEARCH_WORKER_AGENT_ID OMEGA_WIRE_CONTRACT_PROTOCOL
OMEGA_WORKER_COMMAND_APPROVAL_DEFAULT_MAX_COMMAND_BYTES OMEGA_WORKER_COMMAND_APPROVAL_PROTOCOL
OMEGA_WORKER_CONTROL_CHANNEL_PROTOCOL OMEGA_WORKER_PATCH_CAPTURE_DEFAULT_MAX_DIFF_BYTES
OMEGA_WORKER_PATCH_CAPTURE_DEFAULT_MAX_FILES OMEGA_WORKER_PATCH_CAPTURE_PROTOCOL
OMEGA_WORKER_PATCH_COMPARISON_PROTOCOL OMEGA_WORKER_PATCH_POLICY_DEFAULT_THRESHOLDS
OMEGA_WORKER_PATCH_POLICY_EVAL_PROTOCOL OMEGA_WORKER_RECOVERY_DEFAULT_STALE_AFTER_MS
OMEGA_WORKER_RECOVERY_EXECUTION_PROTOCOL OMEGA_WORKER_RECOVERY_PLAN_PROTOCOL
OMEGA_WORKER_RUNTIME_ADMISSION_PROTOCOL OMEGA_WORKER_RUNTIME_CONTRACT_PROTOCOL
OMEGA_WORKER_RUNTIME_EVENT_PROTOCOL OMEGA_WORKER_RUNTIME_SESSION_EVAL_PROTOCOL
OMEGA_WORKER_RUNTIME_SESSION_PROTOCOL OMEGA_WORKFLOW_ROOM_PROOF_LINK_PROTOCOL
OMEGA_WORKFLOW_ROOM_PROOF_LINK_REGRESSION_PROTOCOL
OMEGA_WORKFLOW_ROOM_PROOF_REPAIR_EXECUTION_PROTOCOL OMEGA_WORKING_MEMORY_PROTOCOL
OMEGA_WORKTREE_LEASE_CONFLICT_EVAL_PROTOCOL OMEGA_WORKTREE_LEASE_PROTOCOL
OMEGA_WORKTREE_SCOPE_HANDOFF_EVAL_PROTOCOL OMEGA_WORK_QUEUE_EVENT_PROTOCOL ONE_KEY_AUTH_REASONS
ONE_KEY_ENV ONE_KEY_ERROR_CODES ONE_KEY_GATEWAY_URL_ENV ONE_KEY_MESSAGES ONE_KEY_REFUSAL_CODES
ONE_KEY_REQUEST_BODY_LIMIT_BYTES ONTOLOGY_ANY_TYPE ONTOLOGY_CUE_WINDOW ONTOLOGY_EVIDENCE_CONFIDENCE
OOXML_MAX_COMPRESSION_RATIO OOXML_MAX_ENTRY_UNCOMPRESSED_BYTES OOXML_MAX_SOURCE_BYTES
OOXML_MAX_TOTAL_UNCOMPRESSED_BYTES OOXML_MAX_ZIP_ENTRIES OPENAI_API_MODE_ENV
OPENAI_EMBEDDING_DEFAULT_BASE_URL OPENAI_EMBEDDING_DEFAULT_MODEL OPENAI_PROMPT_CACHE_KEY_ENV
OPERATIONAL_LESSON_CONTENT_PREFIX OPERATIONAL_LESSON_IMPORTANCE_CEILING
OPERATIONAL_LESSON_IMPORTANCE_FACTOR OPERATIONAL_LESSON_SCOPE OPERATIONAL_LESSON_TAG
OPERATIONAL_LESSON_TTL_MS ORGANIZED_COMPACTION_DEFAULT_KEEP_RECENT
ORGANIZED_COMPACTION_PINNED_METADATA_KEY ORGANIZED_COMPACTION_SUMMARY_HEADER
ORGAN_ADMISSION_ALLOWED_ORACLE_KINDS ORGAN_CHECK_VERIFIER_ID ORGAN_HOOK_CONTRACT_VERSION
ORG_KNOWLEDGE_PROTOCOL_VERSION OTEL_RUN_TERMINAL_KINDS OTEL_SPAN_ATTRIBUTE_ALLOWLIST OTLP_SPAN_KIND
OTLP_STATUS_CODE OUTPUT_TRUNCATION_ENV ObjectStorageLoaderError OktaToolError OllamaChatProvider
OllamaEmbedError OmegaAgentFlowError OmegaApp OmegaAuthorizationError
OmegaCodeWorkerPatchReleaseGateTransitionError OmegaDurableTaskEpochTenancyError
OmegaFinalResponseRequiredError OmegaGuardrailBlockedError OmegaGuardrailUnenforcedError
OmegaMajorityVotingAllFailedError OmegaMemoryMcpServer OmegaModelRefusalError
OmegaModelSelectionError OmegaPauseTurnLimitError OmegaRealtimeSession OmegaRemoteCapabilityPlane
OmegaRemoteCapabilityRegistry OmegaRemoteLedger OmegaRemoteMemoryBackend OmegaRemoteModelPool
OmegaRunLimitExceededError OmegaRuntime OmegaRuntimeAdapterAdmissionRequirementError OmegaSession
OmegaSpendBudgetExceededError OmegaSpendBudgetLedger OmegaStreamingTranscriptionSession
OmegaStructuredOutputError OmegaSubagentModelError OmegaToolUseBehaviorError OnTaskFocusGuard
OneKeyGatewayOutcomeUnknownError OpenAIResponsesAdaptiveProvider
OpenAIResponsesMcpApprovalRequiredError OpenAiFineTuneTrainer OpenApiHttpError OpenSearchMemoryStore
OrgKnowledgeHierarchy OtelEgressSink OutputParserError OutputParserSchemaError
PAGERDUTY_DEFAULT_TIMEOUT_MS PAGERDUTY_MAX_RESULTS PAIRWISE_EVALUATOR_LIMITS PCAE_PROTOCOL_VERSION
PC_MODE_DEDICATED PC_MODE_SHARED PDF_DOCUMENT_MAX_EXTRACTED_CHARS PDF_DOCUMENT_MAX_SOURCE_BYTES
PDF_PAGE_MAX_FONT_RESOURCES PIPEDRIVE_DEFAULT_MAX_RESULTS PIPEDRIVE_DEFAULT_TIMEOUT_MS
PIPEDRIVE_MAX_RESULTS PLAYBOOK_SKILL_MAX_BODY_CHARS POISON_DETECTOR POSTHOG_DEFAULT_TIMEOUT_MS
POSTHOG_MAX_RESULTS PREDICATE_PATTERNS PREFERENCE_CONTRACT_LINE PROBE_TTL_MS PROCEDURAL_PLAYBOOK_TAG
PROCESS_PREEMPTED_METADATA_KEY PROJECT_CAPABILITIES_FILENAME PROJECT_CAPABILITIES_PROTOCOL
PROMOTION_BLAST_RADIUS_SCOPES PROMOTION_DECISION_KINDS PROMOTION_LEDGER_GENESIS_HASH
PROMOTION_RISK_TIERS PROMOTION_ROLLBACK_METADATA_KEY PROOF_PACK_DEFAULT_EMBED_MAX_BYTES
PROVIDER_CREDENTIAL_ENV_PREFIXES PROVIDER_FILE_ID_NOT_ALLOWED_CODE
PROVIDER_FILE_ID_NOT_ALLOWED_MESSAGE PROXY_VARIABLES_IGNORED_WARNING_CODE PagerDutyToolError
PairwiseEvaluatorError PcaeEnforcer PcaeInvariantEngine PcaeProofIssuer PermissionController
PersistentResponseCacheError PersonalAgentProcessController PgVectorMemoryStore PgVectorStore
PgVectorStoreError PidBudgetController PineconeMemoryStore PipedriveToolError PostHogToolError
PostgresRecordManager PostgresRecordManagerError PostgresThreadStore PostgresThreadStoreError
PostgresWorkflowRunStore PostgresWorkflowRunStoreError PostgresWorkflowStore
PostgresWorkflowStoreError ProcessClaimBusyError PromotionKernelError
PromotionLedgerPostgresStoreError PromotionLedgerSqliteStoreError PromotionRollbackError
ProviderFileIdNotAllowedError ProviderFileReferenceError ProviderRegistry QUERY_ENGINE_LIMITS
QUERY_FUSION_MODES QUERY_FUSION_TEMPLATE QUERY_ROUTER_MAX_DESCRIPTION_LENGTH
QUERY_ROUTER_MAX_NAME_LENGTH QUERY_ROUTER_MAX_REASON_LENGTH QUERY_ROUTER_MAX_ROUTES
QUICKBOOKS_DEFAULT_TIMEOUT_MS QUICKBOOKS_MAX_RESULTS QUICKBOOKS_MINOR_VERSION QdrantMemoryStore
QdrantVectorStore QdrantVectorStoreError QueryEngineError QueryFusionError QueryRouterError
QueryTransformError QuickBooksToolError RAPTOR_SUMMARY_PROMPT REACT_DEFAULT_MAX_PARSE_RETRIES
REACT_MAX_ACTION_INPUT_CHARS REACT_MAX_OBSERVATION_CHARS REACT_MAX_RESPONSE_CHARS
REALTIME_LATENCY_GOVERNOR_PROTOCOL_VERSION REALTIME_MINUTE_MS REALTIME_ROOM_STATE_FILE
REASON_OVER_MEMORIES_LINE RECURSIVE_RETRIEVER_LIMITS REDACTED_PLACEHOLDER REDDIT_API_BASE_URL
REDDIT_DEFAULT_COMMENT_LIMIT REDDIT_DEFAULT_MAX_RESULTS REDDIT_DEFAULT_TIMEOUT_MS REDDIT_MAX_RESULTS
REGION_MATCH_WEIGHT RELATIONAL_GRAPH_DEPTH RELATIONAL_GRAPH_WEIGHT RELATION_LOOKAHEAD
RELEASE_ALLOWED_ORACLE_KINDS REMOTE_ANTI_LEAK_FIELDS REMOTE_COMMAND_APPROVAL_FIELDS
REMOTE_CONTROL_ENROLLMENT_TTL_MS REMOTE_CONTROL_MAX_COMMAND_BATCH
REMOTE_CONTROL_MAX_FRAME_BASE64_BYTES REMOTE_CONTROL_MAX_SESSION_MS REMOTE_CONTROL_SCHEMA_VERSION
REMOTE_CONTROL_SIGNATURE_SKEW_MS REMOTE_LOCAL_ONLY_POLICY_FIELDS REQUESTS_TOOLKIT_MAX_BODY_BYTES
REQUESTS_TOOLKIT_MAX_RESPONSE_BYTES REQUIRED_TENANT_HEADERS RESERVED_BUILT_IN_TOOL_NAMES
RESPONSES_TEXT_VERBOSITIES RESPONSE_SYNTHESIS_MAX_CALLS RESPONSE_SYNTHESIS_MAX_INPUT_TOKENS
RESPONSE_SYNTHESIS_PROMPTS RETRIEVER_METRIC_NAMES REWRITE_TEMPLATE ROOM_SHARED_STATE_TOPIC
ROUTER_QUERY_ENGINE_LIMITS RSI_OS_PROTOCOL_VERSION RUNTIME_DEFAULT_RECALL RUN_CONTROL_ACTIONS
RUN_CONTROL_ACTOR_KINDS RUN_CONTROL_DISPLAY_LIMIT RUN_CONTROL_EVENT RUN_CONTROL_EVENT_ALIASES
RUN_CONTROL_EVENT_NAMES RUN_CONTROL_REASON_LIMIT RUN_CONTROL_REFUSALS RUN_CONTROL_SCHEMA
RUN_CONTROL_SCOPES RUN_INJECTION_ESCALATION_PREFIX RUN_RECORD_STATUSES RUN_RECORD_STOP_REASONS
RUN_SHELL_JOBS RagEvaluatorError RaptorTreeError ReActParseError RealityHarnessError
RealtimeDataChannelBridge RealtimeRoomDataChannelAdapter RealtimeRoomError RealtimeTransportBinding
RealtimeWebRtcTransport ReconciliationError RecursiveRetrieverError RedditToolError RedisByteStore
RedisMemoryStore RedisModelResponseCache RedisSemanticCacheStore RedisStoreError RedisThreadStore
RedisVectorStore RedisVectorStoreError RedisWorkflowRunStore RefusalError RemoteCapabilityError
RemoteSandbox RequestsToolError ReservedSessionIdError RespReplyParser ResponseSynthesisError
RestCyclePlanMismatchError RetrievalChatEngineError RetrieverEvaluationError Retryable
ReversibleToolRegistry RoundRobinPolicy RoundRobinSwarmTurnError RouteController
RouterQueryEngineError RuntimeAdapterDispatchRefusedError RuntimeContextManager RuntimeCuriosity
RuntimeForaging RuntimePressure RuntimeSociety RuntimeToolForge RuntimeToolJournalSequencer
RuntimeToolSkill S3VectorsMemoryStore S3_VECTORS_EXACT_BLOB_KEY S3_VECTORS_RECORD_BLOB_KEY
SALESFORCE_DEFAULT_API_VERSION SALESFORCE_DEFAULT_TIMEOUT_MS SALESFORCE_MAX_RECORDS
SANDBOX_BACKGROUND_RUN SANDBOX_CONFINEMENT_PROTOCOL SANDBOX_DEFAULT_HOME_SECRET_PATHS
SANDBOX_DOCKER_ROOTLESS_REASON SANDBOX_DOCKER_USERNS_REMAP_REASON SANDBOX_MAX_OUTPUT_BYTES_LIMIT
SANDBOX_MOUNT_NAMESPACE_SOCKET_SCOPE_NOTE SANDBOX_MOUNT_NAMESPACE_UNAVAILABLE_WARNING
SANDBOX_NETWORK_NONE_DOCKER_IMAGE SANDBOX_NETWORK_NONE_HOST_PROTOCOL
SANDBOX_READ_ONLY_COPY_LIMIT_BYTES SANDBOX_SENSITIVE_VALUE_REDACTION
SANDBOX_SHELL_HOME_SECRETS_READABLE_WARNING SANDBOX_SHELL_READS_UNCONFINED_WARNING
SANDBOX_SHELL_TEXT_GUARD_ONLY_WARNING SANDBOX_SHELL_WRITES_UNCONFINED_WARNING
SANDBOX_TEMP_DIRECTORY_PREFIX SANDBOX_TEMP_DIRECTORY_VARIABLES SANDBOX_TEMP_LITERAL_PATHS_WARNING
SANDBOX_TEMP_NOT_A_BOUNDARY_WARNING SANDBOX_TEMP_RUNTIME_DIRECTORY_WARNING
SANDBOX_TEMP_SHARED_WARNING SAP_AI_CORE_DEFAULT_RESOURCE_GROUP SAP_AI_CORE_RESOURCE_GROUP_ENV
SAP_AI_CORE_SERVICE_KEY_ENV SCOPED_SESSION_STATE_MAX_VALUE_BYTES SCOPE_IDENTITY_FIELDS
SCRIPTED_PLAN_ROLE_REASON SEARCH_PROVIDERS SEARCH_PROVIDER_AUTO_ORDER SECRET_AND_PII_DETECTORS
SECRET_TEXT_REDACTION_RULES SECRET_VALUE_PATTERNS SECURE_MESH_PROTOCOL_VERSION SEGMENT_SEPARATOR
SELECTION_PRECEDENCE SELF_CORRECTING_QUERY_ENGINE_LIMITS SELF_IMPROVE_NO_REGRESSION_EPSILON
SENDGRID_API_BASE SENDGRID_DEFAULT_TIMEOUT_MS SENDGRID_EU_API_BASE SENDGRID_MAX_RESULTS
SENDGRID_MAX_RESULT_BYTES SENSITIVE_FIELD_NAMES SENTRY_DEFAULT_TIMEOUT_MS SENTRY_MAX_QUERY_LENGTH
SENTRY_MAX_RESULTS SENTRY_MAX_RESULT_BYTES SERVICENOW_DEFAULT_TIMEOUT_MS SERVICENOW_MAX_RESULTS
SERVICE_CONFORMANCE_CASES SERVICE_LOOPBACK_HOST SESSION_ID_ATTRIBUTE SHELL_EVALUATING_TOOL_NAMES
SHELL_JOB_SANDBOX_CAPTURE_BYTES SHELL_NETWORK_ISOLATION_SIGNATURES SHELL_SESSION_LIMITS SHINGLE_SIZE
SHOPIFY_DEFAULT_API_VERSION SHOPIFY_DEFAULT_TIMEOUT_MS SHOPIFY_MAX_RESULTS
SKILL_ADMISSION_ALLOWED_ORACLE_KINDS SKILL_HELDOUT_VERIFIER_ID SLACK_API_BASE_URL
SLACK_MESSAGE_TEXT_MAX SLACK_PAGE_LIMIT_MAX SLACK_RESULT_TEXT_MAX SLACK_SEARCH_COUNT_MAX
SMARTSHEET_DEFAULT_TIMEOUT_MS SMARTSHEET_MAX_RESULTS SNAPSHOT_MAX_FILES SOCIETY_ASK_MEMBER_TOOL
SOCIETY_CANNOT_ASK_NOTE_PREFIX SOCIETY_CAPABILITY_MARKER SOCIETY_CAPABILITY_MAX_PER_ARTIFACT
SOCIETY_CAPABILITY_MAX_TESTS SOCIETY_CAPABILITY_NAME_PATTERN SOCIETY_CHILD_HANDOFF_MAX_CHARS
SOCIETY_CRITERION_EVIDENCE_MAX_BINDINGS SOCIETY_DELEGATE_TO_MEMBER_TOOL
SOCIETY_FAILURE_ARTIFACT_MARKERS SOCIETY_FRACTAL_PROTOCOL_VERSION SOCIETY_GOAL_PLANNER_AGENT_ID
SOCIETY_INTEGRATOR_MODE_DEFAULT SOCIETY_SCHEDULER_SCHEMA_VERSION SOCIETY_TRACE_MAX_BYTES
SOCIETY_WORK_KIND SPECIALIST_ADMISSION_ALLOWED_ORACLE_KINDS SPECIALIST_DUTY_VERIFIER_ID
SPREADSHEET_SWARM_MAX_CELLS STAGE_BASE_CONFIDENCE STEP_BACK_TEMPLATE STEP_DECOMPOSE_NO_STOP_PROMPT
STEP_DECOMPOSE_PROMPT STRIPE_API_BASE_URL STRIPE_API_VERSION STRIPE_DEFAULT_LIST_LIMIT
STRIPE_DEFAULT_TIMEOUT_MS STRIPE_MAX_LIST_LIMIT SUBAGENT_CONCURRENCY_LIMIT_CODE
SUBAGENT_DEPTH_LIMIT_CODE SUBTASK_ROLES SUB_QUESTION_ENGINE_LIMITS SUB_QUESTION_ENGINE_PROMPT
SUCCESS_LESSON_IMPORTANCE SUMMARIZE_HISTORY_INPUT_CHARS SUPABASE_DEFAULT_TIMEOUT_MS
SUPABASE_MAX_RESULTS SUPERMEMORY_CONTAINER_TAG_PREFIX SUPERSEDED_POLICY_STATUS
SUPPORTED_SNAPSHOT_VERSIONS SURFACE_PARITY_COMPARED_FACTS SYNTHETIC_QA_PROMPTS
SaasDocumentLoaderError SalesforceToolError SandboxEgressProxy SandboxError
SandboxExecutedVerificationInconclusiveError SandboxOutputCapture SandboxProtectedPathMutationError
SandboxTempDirectory SapAiCoreChatProvider ScopedSessionState ScopedSessionStateError
SecretBrokerError SecureAgentMesh SelfCorrectingQueryEngineError SelfImprovementLedger
SemanticResponseCacheError SendGridToolError SentenceWindowError SentryToolError SerpSearchError
ServiceNowToolError SessionWorkspaceError ShardedCapabilityLeaseRegistry SharedMemoryPlane
SharedMemoryPlaneError ShellJobError ShellSessionError ShopifyToolError SimulationRunner
SimulationUserMessageTooLongError SkillArtifactSnapshotError SkillLibrary SkillRegistry
SlackApiError SmartsheetToolError SocietyCapabilityPlane SocietyDispatchError SocietyLedger
SocietyPlanRejectedError SocietyPostgresStoreError SocietySchedulerError
SocietySkillGossipPropagator SocietySqliteStoreError SpecExecVmCoordinator
SpeculativeDependencyGraph SqlConnectorError SqlQuestionError SqlTableRetrievalError
SqliteAgentReleaseOnlineEvalWorkerRunStore SqliteAgentReleaseRegistry
SqliteAppProofBundleDriftWorkerRunStore SqliteBrainMemoryBackend SqliteByteStore
SqliteContextRepairPolicyStore SqliteDurableRunStore SqliteEvalRegistry SqliteLearningStore
SqliteMemoryStore SqliteModelResponseCache SqliteModelRoutePolicyDriftWorkerRunStore
SqliteOmegaAuditLogStore SqliteOmegaDelegatedWorkArtifactStore SqliteOmegaDurableTaskJournalStore
SqliteOmegaProofReceiptStore SqliteRecordManager SqliteRecordManagerError SqliteSemanticCacheStore
SqliteSwarmActiveAgentStore SqliteThreadStore SqliteThreadStoreError SqliteVectorMemoryStore
SqliteWorkflowChildCheckpointStore SqliteWorkflowRunStore SqliteWorkflowStore StripeToolError
StructuredResponsesProvider SubQuestionEngineError SubagentSupervisor SummaryBufferThreadStore
SummaryBufferThreadStoreError SupabaseToolError SupermemoryCompat SwarmActiveAgentConflictError
SwarmRouterError SyntheticQaError SyscallDenied SyscallError TASK_LIFECYCLE_CONTRACT_VERSION
TASK_LIFECYCLE_POINTS TB_COMPONENTS TB_COMPONENT_ORDER TB_FAILURE_MODES TB_SYMPTOM_COMPONENTS
TEMPLATE_LOCALITY_WEIGHT TEMPORAL_SYSTEM_PRINCIPAL TEST_FETCH_WARNING_CODE TODOIST_API_BASE_URL
TODOIST_DEFAULT_TIMEOUT_MS TODOIST_MAX_RESULTS TODOIST_MAX_RESULT_BYTES TODO_ITEM_MAX_CONTENT_CHARS
TODO_LIST_MAX_ITEMS TOOL_ADMISSION_ALLOWED_ORACLE_KINDS TOOL_ADMISSION_VERIFIER_ID
TOOL_ERROR_TRACE_MAX_CHARS TOOL_OUTPUT_DRIVE_CAP_BYTES TOOL_OUTPUT_STEP_CAP_BYTES
TOOL_REPETITION_ADVISE_AT TOOL_REPETITION_ARTIFACT_LIMIT TOOL_REPETITION_EXACT_CALL_LIMIT
TOOL_REPETITION_EXACT_CALL_STAGNATION_AT TOOL_REPETITION_FINALIZE_AT
TOOL_REPETITION_RESOURCE_ADVISE_AT TOOL_REPETITION_SEARCH_BACKLOG_ADVISE_AT TOOL_REPETITION_WINDOW
TRACESTATE_MAX_MEMBERS TRACE_FLAG_SAMPLED TRAJECTDB_CAPSULE_VERSION TRAJECTDB_EVAL_CASE_VERSION
TRAJECTDB_PCAE_CHAIN_GENESIS TRAJECTDB_SCHEMA_VERSION TRANSPORT_CAPABILITIES TRANSPORT_DESCRIPTORS
TRELLO_DEFAULT_TIMEOUT_MS TRELLO_MAX_RESULTS TRELLO_MAX_RESULT_BYTES TRELLO_MAX_TEXT_CHARS
TURBOPUFFER_MAX_ID_BYTES TWILIO_DEFAULT_MAX_PAGES TWILIO_DEFAULT_MAX_RESULTS
TWILIO_DEFAULT_TIMEOUT_MS TWILIO_MAX_BODY_CHARS TWILIO_MAX_RESULTS TWILIO_MAX_RESULT_BYTES
TYPED_RELATION_PREDICATES TYPEFORM_DEFAULT_MAX_PAGES TYPEFORM_DEFAULT_MAX_RESULTS
TYPEFORM_DEFAULT_TIMEOUT_MS TYPEFORM_MAX_RESULTS TYPEFORM_MAX_RESULT_BYTES
TemporalEnvelopeStaleError TenantLeaseError TodoistToolError ToolFormatUnsupportedError
ToolHealthLedger ToolOutputCaptureBudget ToolPermissionRequiredError ToolRegistry ToolSuspension
TrajectClient TrajectDB TrajectDBTraceSink TrajectHttpError TrajectVcrTape TranscriptLoaderError
TrelloToolError TurbopufferMemoryStore TwilioToolError TypeformToolError UNDECLARED_TENANCY_REFUSAL
UNKNOWN_LIMIT_FLOOR UNTESTED_FORGE_STUB_CODE UNTRUSTED_TOOL_RESULT_NOTE
UNTRUSTED_TOOL_RESULT_SCREEN_MAX_SCAN_CHARS UNTRUSTED_TOOL_RESULT_SCREEN_VERSION
UnannotatedToolRefusedError UnderstandingNoOutputError UpstashVectorMemoryStore VARCHAR_MAX
VERCEL_DEFAULT_TIMEOUT_MS VERCEL_MAX_RESULTS VERIFY_GATE_NUDGE_TEXT VERSION_GATE_RECEIPT_STRING_KEYS
VERTEX_ANTHROPIC_DEFAULT_LOCATION VERTEX_ANTHROPIC_LOCATION_ENV VERTEX_ANTHROPIC_PROJECT_ENV
VERTEX_ANTHROPIC_VERSION VERTEX_CREDENTIAL_ENV_KEYS VERTEX_REGION_PLACEHOLDER VIEW_IMAGE_MAX_BYTES
VISION_OCR_PROMPT VOICE_TURN_STAGES VOYAGE_EMBEDDING_DEFAULT_BASE_URL
VOYAGE_EMBEDDING_DEFAULT_MAX_BATCH VOYAGE_EMBEDDING_DEFAULT_MODEL VcgComputeClearingAllocator
VectorMemoryBackend VercelToolError VersionedFileForgedToolStore VersionedForgedToolLog
VertexVectorSearchMemoryStore VertexVectorSearchRequestError VoICrossFamilyEscalator
WATSONX_API_KEY_ENV WATSONX_DEFAULT_API_VERSION WATSONX_DEFAULT_BASE_URL
WATSONX_EMBEDDING_DEFAULT_API_VERSION WATSONX_EMBEDDING_DEFAULT_MODEL WATSONX_PROJECT_ID_ENV
WATSONX_URL_ENV WEBFLOW_DEFAULT_TIMEOUT_MS WEBFLOW_MAX_RESULTS WEBFLOW_MAX_RESULT_BYTES
WEB_FETCH_ARTIFACT_MAX_BYTES WEB_FETCH_ARTIFACT_MAX_UNIQUE WEB_FETCH_ARTIFACT_TOTAL_MAX_BYTES
WEB_FETCH_BATCH_CONCURRENCY WEB_FETCH_BATCH_MAX_REQUESTS WEB_FETCH_MAX_REDIRECTS
WEB_FETCH_PDF_MAX_BYTES WEB_FETCH_RESPONSE_MAX_BYTES WEB_REQUEST_TIMEOUT_MS WEB_TOOL_DEADLINE_MS
WIKIPEDIA_ARXIV_LIMITS WORDPRESS_DEFAULT_TIMEOUT_MS WORDPRESS_MAX_RESULTS WORDPRESS_MAX_RESULT_BYTES
WORKFLOW_CHECKPOINT_ENCRYPTION_LIMITS WORKFLOW_CHECKPOINT_RUNNING_METADATA_KEY
WORKFLOW_EVAL_RESULT_RESPONSE_KEY WORKFLOW_FORK_CONTROL_KEYS WORKFLOW_REJECT_REASON_REQUIRED
WORKFLOW_RUN_CLAIM_METADATA_KEY WORKFLOW_RUN_LINEAGE_METADATA_KEY WORKFLOW_STATE_UPDATE_METADATA_KEY
WORKSPACE_ARTIFACT_MANIFEST_PROTOCOL WORKSPACE_ARTIFACT_MANIFEST_RELATIVE
WORKSPACE_ARTIFACT_REFUSALS_PROTOCOL WORKSPACE_ARTIFACT_STEP WORKSPACE_HARVEST_SOURCE
WORK_CATEGORIES WORK_CATEGORY_IDS WORK_PRIORITY_RANK WatsonxChatProvider WeaviateMemoryStore
WebSiteLoaderError WebSocketRealtimeTransport WebflowToolError WikipediaArxivError
WordPressToolError WorkAgentError WorkQueueError WorkQueueLeaseExpiredError WorkQueueStaleLeaseError
WorkQueueUnknownLeaseError WorkflowBreakpointError WorkflowCheckpointEncryptionError
WorkflowChildPersistenceError WorkflowDecisionError WorkflowEvalRunner WorkflowForkError
WorkflowForkStateError WorkflowGraphChangedError WorkflowInterruptError WorkflowNodeTimeoutError
WorkflowOptimizer WorkflowRunClaimError WorkflowSendLimitError WorkflowStepHookError
WorkflowStepLimitError WorkflowThreadBusyError WorkflowThreadLifecycleUnsupportedError
WorkspaceTransactionManager XERO_DEFAULT_TIMEOUT_MS XERO_MAX_QUERY_LENGTH XERO_MAX_RESULTS
XERO_MAX_RESULT_BYTES XToolError X_API_BASE_URL X_DEFAULT_MAX_RESULTS X_DEFAULT_TIMEOUT_MS
X_MAX_RESULTS XeroToolError YOUTUBE_API_BASE_URL YOUTUBE_DEFAULT_TIMEOUT_MS YOUTUBE_MAX_RESULTS
YouTubeToolError ZENDESK_DEFAULT_MAX_RESULTS ZENDESK_DEFAULT_TIMEOUT_MS ZENDESK_MAX_RESULTS
ZERO_SPEND ZOHO_CRM_DEFAULT_MAX_RESULTS ZOHO_CRM_DEFAULT_TIMEOUT_MS ZOHO_CRM_MAX_RESULTS
ZOHO_CRM_MAX_RESULT_BYTES ZOOM_API_BASE_URL ZOOM_DEFAULT_MAX_RESULTS ZOOM_DEFAULT_TIMEOUT_MS
ZOOM_MAX_RESULTS ZendeskToolError ZohoCrmToolError ZoomToolError __artifactS3TestInternals
a2aAgentCardUrl a2aLegacyAgentCardUrl acceptanceFeedback accrueSpend acknowledgeAgentMailboxDelivery
acquire acquireProcessClaim acronymOf actionLessonMemoryAppend activeOmegaWorktreeLeaseRecords
addChunkHeaders addSubSociety adjudicateTemporalWrite admissionKey admissionProbePasses
admitForgedToolGoverned admitGrownSpecialist admitOmegaRuntimeAdapterAdmission admitOrgan
admitProposedEntities admitProposedTypes admitSkillFromTrajectory admitSpecialist admitToWorkingSet
admitToolByEmpowerment admittedMemoryRecords advanceCodeWorkerPatchReleaseGate advanceGoalsOneEpoch
advanceRepairLoopState adversarialVerificationAbstentionClaim adversarialVerificationExhaustedReason
adversarialVerificationReceiptToJson adversarialVerificationRefutedClaim
adversarialVerifyRefutationIsPlaceholder adversarialVerifyResponseWithheldJudgement agent
agentAnswerClaimsStateChange agentAnswerRefusesTask agentAnswerRequestsUserInput
agentBuilderFirstRunEvidencePacketToJson agentBuilderFirstRunReceiptEvidenceToJson
agentBuilderFirstRunReceiptRefs agentBuilderFirstRunReceiptSetFromJsonObject agentCommitmentToJson
agentContractReadinessFromContract agentDeliberationContributionToJson agentEndpointToJson
agentEvalFingerprint agentInteractionEventToJson agentMailboxClaimHolderId
agentMailboxDeliveryInteractionEventToJson agentMailboxDeliveryToInteractionEvent
agentMailboxDeliveryToJson agentMailboxSessionToJson agentMailboxSnapshotToJson agentMessageToJson
agentNegotiationMoveToJson agentNodeSolver agentOrchestrationPlanToJson
agentOrchestrationReceiptToJson agentReference
agentReleaseA2ATrustRemediationRecoveryRehearsalToEvidence
agentReleaseA2ATrustRemediationRecoveryToEvidence
agentReleaseA2ATrustRepairQualityPolicyApplicationToEvidence
agentReleaseA2ATrustRepairQualityPolicyRollbackToEvidence
agentReleaseAgentOrchestrationReceiptToEvidence agentReleaseDelegatedWorkArtifactRecordToEvidence
agentReleaseDelegatedWorkArtifactToEvidence agentReleaseDeploymentTargetsFromEvidence
agentReleaseEvidenceFromLiveProofSuite
agentReleaseLaunchEvidenceCommandCenterEvidenceFromProofReceipt
agentReleaseModelProviderSmokeEvidenceFromProofReceipt
agentReleasePortableConformanceEvidenceFromProofReceipt
agentReleaseRealtimeProviderConformanceEvidenceFromProofReceipt agentReleaseRecordToJson
agentReleaseRoboticsProviderConformanceEvidenceFromProofReceipt
agentReleaseShipCockpitRouteDispatchFromProofReceipt agentReleaseShipCockpitRouteDispatchToEvidence
agentReleaseShipCockpitRouteDispatchToProofReceipt agentReleaseSubagentReplayComparisonToEvidence
agentReleaseWorkflowRoomProofRepairExecutionFromProofReceipt
agentReleaseWorkflowRoomProofRepairExecutionToEvidence
agentReleaseWorkflowRoomProofRepairExecutionToProofReceipt
agentReleaseWorkflowRuntimeProviderConformanceEvidenceFromProofReceipt agentSocietyDecisionToJson
agentSocietyToJson agentStep agentTaskToJson agentWithMiddlewareTools agentWorkflowStreamEventToJson
aggregateByQuorum aggregateTbDiagnoses alignPlan allHostedLiveStoreSpecs allProofs
analyzeTbTrajectory and annotateBitemporalText annotationsToJson answerSideOn apiTools appGenerator
appProofBundleDriftWorkerDueState appProofBundleFingerprint appProofBundleRecordToJson
appendCompletionInstructions appendJsonlSync appendMemoryReviewReceipt
applyAgentMailboxClaimTakeover applyAgentReleaseA2ATrustRemediationRecoveryRollback
applyAgentReleaseA2ATrustRepairQualityPolicyPlan applyAgentSpecModification
applyCapabilityPackInstall applyCausalQuarantineToRecord applyConsolidation
applyContextRepairPolicyRollback applyContextVersionRepairPolicy
applyConversationFactValidityPreference applyCountermeasure applyEnvelopeToMetadata applyFileEdits
applyFileEditsForReview applyFileMemoryConsolidationBatch applyLearningArtifactReview
applyLearningArtifactReviewById applyMemoryConsolidationReceipt applyMemoryConsolidationRollback
applyMemoryContradictionResolution applyModelRoutePolicyRollback
applyOmegaDurableTaskMemoryWriteStep applyOmegaDurableTaskRecoveryPlan applyOmegaWorkerRecoveryPlan
applyPlaybookLifecycleTransitions applyPromptVersionToAgentSpec applyReleaseRemediationPolicy
applyRetentionPolicy applySandboxShellConfinement applyVendorRoomSignal applyWorkflowOutputPatch
approvalActionHash approvalActionSummary approvalReviewCommand approvalStep approvalToolSource
approvalWriteTargets approximateTokenizer architectureGraphProposalQueueRecordToJson
asEvalJudgeResult asMember asRetriever askAgentAdmission askAgentCaller askAgentHandleScopesMatch
askAgentRootFrame askAgentToolLimitsOf askOutcome askPolicyContact askResultLines askTraceLines
assembleChunks assembleContextPack assembleOrganizedContext assembleRepairedContextPack
assembleReplaySet assembleRunContextPack assembleSegmentText assembleTurnContext
assembleTurnContextAsync assertActionClassFloor assertAgentBlueprint assertAgentContractPolicy
assertAgentContractReadiness assertAgentContractReady assertAgentContractRunnable
assertAgentInteractionProtocolDocument assertAgentMailboxAcknowledgementAuthorized
assertAgentMailboxSessionAcceptsDeliveries assertAgentReleaseReady assertAgentSpec
assertAgentWorkflow assertAllCategories assertAllowedEnumValue assertAllowedEnumValues
assertAppProofBundleEvidence assertApprovalMatchesReceipt assertAuditRecordedAt
assertCapabilityHandlerOptions assertCategoryTierMeetsFloor assertEvalSuite
assertFrameworkBundleManifest assertGraderIsIndependent assertGraphChangeSwitches
assertHumanReviewAuthority assertIngestableDocument assertKuzuIdentifier
assertLearningArtifactMaterialization assertLearningArtifactPlan
assertLiveOmegaExecutionCompositionAttestation assertManagedRuntimeSandboxBinding
assertMemoryPromotionQueueState assertMemoryQuery assertMemorySnapshotBundleIntact
assertMemorySnapshotMigrationApplicable assertMemorySnapshotRestoreAllowed
assertMemorySnapshotRestoreExpectedState assertNoProviderFileReference
assertOmegaExecutionCompositionAttestation assertOmegaOperationAuthorized
assertOmegaRuntimeAdapterAdmissionRequirements assertOmegaRuntimeAdapterDocument
assertOmegaRuntimeAdapterManifestEnums assertOmegaSchemaMigrationReady assertOpenSearchDistribution
assertPersistableMemoryBlock assertPersistableMemoryLink assertPersistableMemoryRecord
assertReadOnlyTrajectQuery assertRecordedHumanReviewer assertReferenceIsolated
assertRemoteSandboxCommandAllowed assertRuntimeAdapterDispatchAllowed assertSandboxPolicyForSpec
assertSimulationScenario assertToolPermissionGrant assertUserSimulationScenario
assertValidBackendItem assertValidPort assertValueFreeReceiptBody assertVerificationNotBareOpinion
assertWorkflowBreakpoints assertWorkflowDecisionReason assertWorkflowEvalSuite
assertWorkflowGraphUnchanged assessKnowledgeDisorder assessPressure assessSolvability assessSurvival
associateRanking attachFutureAgiTracing attachedToolAnnotations attestOmegaSurface attributeRun
audioGenerator audioPart auditChainAnchorPath auditChainExtendsAnchor auditChainOffsiteWitnessPath
authoredObjectiveText authorizeOmegaOperation authorizeSyscallOrThrow authorizeToolCall
autonomyToApprovalPolicy awsAmzDate awsCanonicalQuery awsCanonicalRequest
awsCredentialsFromEnvironment awsDateStamp awsSharedConfigPaths awsSigningKey awsStringToSign
awsUriEncode azureBlobObjectStorageClient azureDocumentIntelligenceParser azureSearchDecodeKeyToken
azureSearchIndexPrefix azureSearchKeyToken azureSearchVectorDocKey backgroundRunnerFor batchGenerate
batchGenerateAsCompleted batchJudgeToolUse bedrockEmbeddingDimensions beginSpeculation
behaviorEmbeddingFor benchmarkOutcomeToLearningExperience benchmarkOutcomesToLearningExperiences
betaPosteriorFromCounts biasScore bindCitations bindConstraintPrompt
bindContainerWorkspaceRemovalTarget bindContextRepairPolicy bindMachineToTenant bindPayload
bindRealtimeTransport bindWorkflowStore bm25Tokenize boilerplateKey boltFailureMessage
boltVersionProposal braceDefinitions browserContainerName browserSummaryAssertions
buildAdversarialVerifyPrompt buildAgentTeam buildArtifactShareAttestation buildArtifactShareReceipt
buildBarMemEntityHubs buildBarMemPostingIndex buildBitemporalChronologyTable
buildBrowserCloseReceipt buildBrowserContainerRunArgs buildCalibrationRecord buildCalibrationState
buildCandidatePrompt buildCitation buildCitationGraph buildCliEnv buildClthFusionSkepticPrompt
buildContextPack buildContractRepairPrompt buildDefaultForgeProbePlan buildDeliverableGemini
buildDerivedNotes buildExtractionPrompt buildFactResolvePrompt buildFreshStartBrief
buildGapFeedbackPrompt buildGrepArgs buildInterpretationExtractionPrompt buildLearningGenealogy
buildLivingProfile buildMacosSeatbeltProfile buildMemberPrompt buildMemoryContradictionQueue
buildMemoryEmbeddingIndex buildMemoryPromotionSubject buildMemorySelectionPrompt
buildMemoryTermSpecificity buildMetacognitionPayload buildParticipantProfileSchema
buildPcaeCanonicalSigningString buildPlannerPrompt buildPreferenceProfile
buildPromotedCandidateRouteProposal buildProofPack buildRaptorTree buildRealtimeReplay
buildReconciliationPrompt buildRefuterAuthoringPrompt buildRelationPrompt
buildReleasePromotionSubject buildReleaseReceipts buildRunArgs buildServiceRunArgs buildSkillAdapter
buildStrictSeccompProfile buildStrictSeccompProfileJson buildSynthesisReceipt
buildToolPromotionSubject buildTypingPrompt buildUnderstandingPrompt buildVerifiedBitemporalTable
buildVerifierAuthoringPrompt buildVisualSupersessionGraph builtInPersonalToolManifest
builtInToolCallName builtInToolIdentity builtinModelRegistry bumpVersion cacheRateAdjustmentUsd
cacheWrite1hRate cachingSha2Scramble calibrationAdjust callLimitStoreFromByteStore
canImportPortableState canonicalApprovalJson canonicalDefinitionDigest canonicalDirection
canonicalFactGroupPart canonicalJson canonicalMemoryJson canonicalRedactedJson canonicalSha256
canonicalSurfaceSandboxRestrictions canonicalizeA2AAgentCardForSignature canonicalizeDoc
canonicalizeFilePattern canonicalizeForPolicy capOutputText capSandboxCommandResult
capabilitiesFromAllowedTools capabilityHandlerToFetch capabilityPackJournalAnchorPath
capabilityPackJournalHeightState capabilityPackJournalWitnessPath capabilityPlaneHandlerToFetch
capabilityRequestAuthorized capabilityRoutePath capabilitySet capabilitySetToGrants
captureConsolidationBatchPlan captureLearningFromEvalRunRecord captureLearningFromSimulationResult
captureLearningFromTraceEvents captureLearningFromTraceLearningTrend
captureLearningFromWorkflowEvalRunRecord captureMemoryRecallProbes captureSnapshot
captureTerminalFilesystemEvidence captureToolOutput carryForward carryModelProviderDefaults
carryProviderMessageMask carryProviderRequestMask catalogServerIds chainCacheWriteTtl
chatCompletionsModel chatCompletionsTransportFlags chatPromptRunnable chatPromptTemplate
checkAgentDeploymentTarget checkAskAgentHandleStore checkFrameworkBundleFiles checkMcpInputResponse
checkMemoryDurability checkMemoryHeldTenantIdRewrite checkOmegaRuntimeAdapterAdmissionRequirements
checkPortableMemoryKeyedSeal checkReadOnlyCypher checkReadOnlySql checkedWorkflowPruneKeep
checkpointApprovalBindings checkpointChildLinks checkpointDurableRunRecord childLevel
childRowsToDelete chooseEgressAddress chunk chunkBoltMessage chunkCodeDocument chunkContentHash
chunkJsonDocument chunkJsonLinesDocument chunkMemoryDocument chunkMemoryDocumentDetailed
chunkMemorySegments chunkProseDocument chunkTabularDocument chunkerFixtureKey citationRunResult
citeMemoryUsage citedRecheck claimAgentMailboxDelivery claimWaitingWorkflowRun
clampMemorySelectionPool clampMemorySelectionTimeout clampQuarantinedImportance clampTargetCount
classifyBarMemIntentDeterministic classifyBrowserActRisk classifyBrowserNavigateRisk
classifyEvidence classifyFactResolutionIntent classifyFailureTaxonomy classifyHardenedCommandRisk
classifyManagedObservationKind classifyMemoryDialogueSurface classifyMemoryQueryShape
classifyModelsDevApi classifyModelsDevProvider classifyOmegaCommandRisk classifyProtectedPath
classifyProviderRejection classifyStepRisk classifyTBFailure classifyTbRun
classifyTbRunFromDiagnosisOnly classifyTemporalRelationship classifyToolMessageReceiptEvidence
cleanMcpApprovalReason clearDamagedSidecars clearToolResultsMiddleware clearTranscriptCheckpoint
clipArtifactWithMarker clipForMonitor cloneFollowUpMemoryQuery closeDefaultTraceEgress
closeFutureAgiTracing cloudflareEmbeddingDimensions codeActAgent codeActInstructions
codexResponsesTransportFlags cohereEmbeddingDimensions collaborationDigest
collapseTerminalProgressAndRepeats collectModelStream commaSeparatedListParser commandOutputDirOf
commandPlanFromJson commandProof commitCapabilityPackJournalHeight commitSnapshotManifest
commitTurnEvidence commitWorkflowStateUpdate commitmentFromOmegaMainWorkerNegotiation
compactLowValueMemories compactOmegaInteractiveWorkerSession compareAgentReleaseRecords
compareAgentReleaseScorecards compareAppProofBundles compareContextVersionRepair
compareMemoryRecordTie compareMemoryTie compareMerit compareModelRoutePolicyProductionEvidence
compareOmegaSchemaVersions compareOmegaWorkerPatchCaptures comparePatchContentDigests
compareSkillVersions compareSubagentSessionReplays compareWorkflowEvalRuns compareWorkflowRunKeys
compensateOmegaDurableTaskEpoch compile compileAgentBlueprint compileAgentDefinition
compileEntityPage compileEntityPages compileFilterPredicate compileForgedToolDefinition
compileImplementation compileMemoryOntology completionAuditPendingNote
completionAuditPlanActionSchema completionContractReceiptToJson complexityScore composeCheck
composePreActionAuthorizers composeProperty composeProviderText composeSecretSources
composeSkillAdapters composeSkillSetPreActionAuthorizer composeTool composeWorkflowAgentRunOptions
composeWorkspaceCwd computeDeliverableId computeDomOrScreenHash computeEFEWeights
computeEpisodeFingerprint computeFeelingOfKnowing computeFeelingOfKnowingWithPort
computeLifelongRetention computeMaxSim computeMemoryReviewReceiptHash
computeOrgKnowledgeReportDigest computePcaeActionDigest computePcaeStateRootHash
computePlaybookFingerprint computeRealtimeMinutesAccrual computeRecordsStateSha256
computeRetrieverMetrics computeRsiReportDigest computeSelfImproveReceiptHash
computeSocietyReportDigest computeSpeculativeOpDigest computeTrajectActionDigest
computeTrajectStateDigest computeTransportMetrics computeTreeHash computeWilsonLowerBound
computedResultFidelityGate computedResultFidelityGateReceipt
computedResultFidelityRevisionInstruction computedResultFidelityUnresolvedReceipt
computerUseProviderLoaded configuredModels conformanceFrame conjectureToExperimentVariant
connectAndRegisterMcpServer connectOmegaMcpServers connectorProvenance consensus
consolidationChainingReport consolidationPlanMismatches constraintsToModelCapabilities
consultMetacognition containerWorkdir containsSecretPattern contentKeyOfEvent contentParts
contentStems contextLeaseToJson contextPackRowText contextPackVersionToJson
contextRepairPolicyAdmitsRun contextRepairPolicyNotice contextRepairPolicyQuarantineReason
contextRepairPolicyRecordIndexes contextRepairPolicyRecordToJson contextRepairPolicyRecordToPatch
contextRepairPolicyRepromoteCommand contextRepairPolicyRollbackApplicationToJson
contextRepairPolicyRollbackRehearsalToJson contextRotHalts contextVersionRecordDiffToJson
contextVersionRecordToJson contextVersionRepairComparisonToJson
contextVersionRepairOptimizationPlanToJson contextVersionRepairPolicyApplicationToJson
contextVersionRepairRehearsalToJson contextualizeChunks continueWorkflowRunRecord contract
conversationFactPrompt conversationFactScreenCounts conversationFactTimeout conversationFactWindow
conversationFactWriterFromProvider conversationSource copyReadOnlyPath cosineSimilarity
countCrossShardWriteConflicts countModelInputTokens countTokensApproximately countsAsReadOnlyTool
coverageRerank crawlPuller crawlSite crawlWebSite createA2AAgentCardAuthProfile
createA2AAgentCardJwsSigningInput createA2AAgentCardTrustProviderRotationAlertDeliveryPlan
createA2AAgentCardTrustProviderRotationHistory createA2AAgentCardTrustProviderRotationSnapshot
createAdaptiveWorkflowCommunicationOptimizationProfile createAgentBlueprintFromSpec
createAgentBrowserJsonlStateStore createAgentBuilderFirstRunEvalSuite
createAgentBuilderFirstRunProof createAgentBuilderFirstRunReceiptEvidence
createAgentBuilderFirstRunSimulationScenario createAgentBuilderPlanFromBrief createAgentCommitment
createAgentComputerPool createAgentContract createAgentContractVersion
createAgentDeliberationContribution createAgentDeploymentAdapterReadiness createAgentEndpoint
createAgentEndpointFromA2aAgentCard createAgentEndpointFromRealtimeTransport
createAgentEndpointFromRuntimeAdapter createAgentFlow createAgentInteractionEvent
createAgentLoopExecutor createAgentMailboxDelivery createAgentMailboxSession
createAgentMailboxSnapshot createAgentMessage createAgentMessageFromA2aMessage
createAgentMessageFromRealtimeEvent createAgentMessagesFromRuntimeAdapterInvocation
createAgentNegotiationMove createAgentOnlineEvalObservationFromDurableRun
createAgentOnlineEvalObservationsFromEvalSuiteResult createAgentOrchestrationPlan
createAgentOrchestrationProgressEvents createAgentOrchestrationReceipt
createAgentOrchestrationScheduler createAgentOrchestrationTrace createAgentProcessKernel
createAgentProcessKernelPostgresSnapshotStore createAgentProcessKernelSqliteSnapshotStore
createAgentProcessRef createAgentReleaseA2ATrustRemediationPlan
createAgentReleaseA2ATrustRemediationRecovery createAgentReleaseA2ATrustRepairQualityPolicyPlan
createAgentReleaseA2ATrustRepairQualityTrend createAgentReleaseAppProofPromotionDelta
createAgentReleaseContextDriftRemediationPlan createAgentReleaseDeploymentDriftAlertDeliveryPlan
createAgentReleaseDeploymentDriftHistory createAgentReleaseDeploymentDriftReport
createAgentReleaseOperationalTradeoffRemediationPlan createAgentReleaseRecord
createAgentReleaseRecordWithAppProofPromotionDelta createAgentReleaseRecordWithModelRoutePolicies
createAgentReleaseRecordWithOnlineEvalWindow
createAgentReleaseRecordWithWorkflowCommunicationPolicies createAgentReleaseScorecard
createAgentReleaseScorecardAlertDeliveryPlan createAgentReleaseScorecardHistory
createAgentReleaseSharedMemoryLeaseRemediationPlan createAgentReleaseShipCockpitRouteDispatch
createAgentReleaseShipCockpitRouteDispatchRemediationPlan
createAgentReleaseSocietyGovernanceRemediationPlan createAgentReleaseTeamProtocolRemediationPlan
createAgentReleaseWorkflowRoomProofLinkEvidence createAgentReleaseWorkflowRoomProofRepairExecution
createAgentRoom createAgentSociety createAgentSocietyDecision createAgentSocietySessionPlan
createAgentSocietySessionReceipt createAgentSocietySessionReceiptsFromTrace
createAgentSpecFromBuilderBrief createAgentSpecFromBuilderTemplate createAgentTask
createAgentTaskFromA2aTask createAgentTaskFromRuntimeAdapterInvocation createAgentTool
createAgentWorkflowFromSpec createAirtableTools createAnswerRelevancyScorer createAnthropicFiles
createAnthropicMessageBatches createAntiThrashGuard createAppProofBundleDriftAlertDeliveryPlan
createAppProofBundleDriftHistory createAppProofBundleRecord
createArchitectureGraphProposalQueueRecord createArtifactFs createArtifactRef createArxivTools
createAsanaTools createAskAgentTools createAttioTools createAuctionSwarm createAutoMergingRetriever
createAzureOpenAIEmbedder createAzureOpenAIProvider createAzureSearchFetchClient createBM25Retriever
createBambooHrTools createBaselineBashTools createBedrockEmbedder createBedrockProvider
createBiasGuard createBitbucketTools createBitemporalEnvelope createBm25Index createBoltQueryClient
createBoundedManagedNestedAgentRuntime createBoundedSelectionCache createBoxTools
createBraveSearchPort createBriefSynthesizerFromProvider createBriefSynthesizerMock
createBrowserRealtimeMediaCapture createBrowserRealtimeMediaTrackSource
createBrowserWebRtcRealtimeTransportDescriptor createBuiltinModelRegistry createCalendlyTools
createCallbackOmegaSecretProvider createCandidatePass createCanonicalAgentController
createCanonicalOmegaExecutionCompositionAttestation createCapabilityPackInstallPlan
createCapabilityPackInstallRecord createCapabilityPackProvenanceAttestation
createCapabilityPlaneHttpHandler createCapabilityRegistryHttpHandler createCapabilityScorerProvider
createCassandraCqlClient createChildCheckpointTables createChromaFetchClient
createChunkerFromProvider createChunkerMock createCitationOracle createClickUpTools
createCloudflareEmbedder createClthFusionProvider createClusterIndexVectorSource createCodaTools
createCodeActTool createCodeInterpreterTool createCohereChatProvider createCohereEmbedder
createCohereProviderFromModelSpec createCohereReranker createColVisionStage1Adapter
createCollectiveKnowledgeLedger createCommandMachineDriver createCommandOracle
createCommandPlanExecutor createCommitmentReceipt createComposeTool createComposedToolFromProposal
createCompressorPipeline createComputedResultFidelityLedger createConfluenceTools
createConnectorMcpBundle createConsciousnessSchema createContainerSandboxProvider createContextLease
createContextPackVersion createContextPrecisionScorer createContextRecallScorer
createContextRepairPolicyRecord createContextRepairPolicyStoreAdapter createContextRotDetector
createContextVersionRecord createContextVersionRepairOptimizationPlan
createContextualCompressionRetriever createConversationFactWriter createConversationTurnExecutor
createCoreAgentToolkit createCorePersonalTools createCorrectnessScorer createCustomRealtimeTransport
createCypherTemplateRetriever createDaemonState createDatabricksVectorSearchFetchClient
createDatadogTools createDebate createDeclinedWriteLedger createDeepVoicePipeline
createDefaultBidder createDefaultDenyPreActionAuthorizer createDefaultWebSearchTool
createDelegateSocietyTool createDelegatedWorkSession createDelegatedWorkSessionEvents
createDelegatedWorkSessionFromSubagentSession createDelegatedWorkerAdapterSubagentProfile
createDeliverableRegistry createDeliverableStore createDeploymentAdapterReadinessFromRuntimeAdapter
createDesktopControlUnavailableTools createDeterministicGraphExtractor
createDeterministicLateInteractionEncoder createDeterministicMultimodalEmbedder
createDeterministicPrng createDeterministicVendorRoomBridge createDeterministicVisualListwiseScorer
createDeviceRegistry createDiagnoseFromProvider createDiscordTools createDissentRegister
createDistributedSocietyRuntime createDocuSignTools createDocumentContextRepairPolicyStore
createDropboxTools createDualProcessRouter createDuckDuckGoSearchPort createDurableProcessKernel
createDurableRunRecord createDurableSociety createEchoAdapterTrainer createEd25519SkillSigner
createEd25519SkillVerifier createElasticFetchClient createEmbeddingsFilter
createEmbodiedLayeredMemory createEmbodiedLearningLoop createEmbodiedToolLoop
createEmbodimentProfile createEncoderBackedStore createEnsembleRetriever
createEnvironmentOmegaSecretProvider createEvalRunRecord createEvalSuiteRecord createEventWorkflow
createEvidenceLedger createEvolutionaryModelPool createExaSearchPort
createExecutedAdversarialVerifier createExecutedRealityOracle createExplainableMemoryStore
createFaithfulnessScorer createFakeBiddingModel createFaultInjectingWire createFetchLedger
createFigmaTools createFileCapabilityPlane createFileDeliverableIndex
createFileProcessKernelSnapshotStore createFirecrawlClient createFirecrawlSearchPort
createForestRouter createForgeEmbedder createForgeGovernedAdmission createForgeTool
createFrameworkBundle createFrameworkBundleManifest createFrameworkReleaseCommandPlanStatus
createFreshdeskTools createFrontTools createFullAccessAgentToolkit createFutureAgiTraceSinkFromEnv
createGatewayClient createGeminiEmbedder createGeminiMultimodalAdapters
createGeminiMultimodalEmbedder createGeminiVisualListwiseScorer createGitBranchStore
createGitHubAppProvider createGitHubPullRequestPort createGitHubTools createGitLabTools
createGongTools createGoogleCalendarTools createGoogleDocsTools createGoogleSearchPort
createGoogleTasksTools createGoogleWorkspaceTools createGovernedToolAdmission
createGraphQuestionAnswerer createGreenhouseTools createGroundTruthContract createGroundTruthReceipt
createGroupChat createGuidelineScorer createHandoffReceipt createHarnessOs
createHarnessOsPromotionApi createHeavySwarm createHelpScoutTools createHierarchicalSocietyTopology
createHierarchicalSwarm createHistoryAwareRetriever createHmacSkillSigner createHmacSkillVerifier
createHttpLateInteractionEncoder createHttpOmegaSecretProvider createHttpWebFetchPort
createHubSpotTools createHuggingFaceInferenceEmbedder createHydeRetriever createId
createIdleLifecycle createImproveTool createInMemoryBranchStore createInMemoryBrowserArtifactSink
createInMemoryCapabilityPlane createInMemoryCapabilityRegistry createInMemoryDeliverableIndex
createInMemoryDocumentLookup createInMemoryElitePool createInMemorySelectionCache
createInProcessReconciliationExecutor createIndexNode createIngestionPipeline
createInitialRepairLoopState createInteractionRoom createInteractionTraceFromA2aExchange
createInteractionTraceFromA2aTask createInteractionTraceFromRealtimeEvents
createInteractionTraceFromRuntimeAdapterInvocation createIntercomTools
createInternalReviewModelProvider createIntrinsicCuriosityEngine createIterativeCodegenFromProvider
createJinaEmbedder createJinaReranker createJiraTools createJsonQuestionAnswerer createJudgeCouncil
createKeepBestRatchet createKeyValueContextRepairPolicyStore createKeywordOverlapMatcher
createKlaviyoTools createKnowledgeGraphIndex createKnowledgeGraphRetriever createKuzuFetchClient
createLayeredMemory createLearningArtifactPlan
createLearningArtifactPlanFromCommunicationTraceReview
createLearningArtifactPlanFromSharedMemoryLeaseRemediationPlan
createLearningArtifactPlanFromTraceTrendRemediationPlan
createLearningArtifactPlanFromWorkflowCommunicationPolicyPromotion
createLearningArtifactPlanFromWorkflowCommunicationProtocolEvolution createLearningBoard
createLearningExperiencesFromEvalRunRecord createLearningExperiencesFromSimulationResult
createLearningExperiencesFromTraceEvents createLearningExperiencesFromTraceLearningTrend
createLearningExperiencesFromWorkflowEvalRunRecord createLearningItem
createLearningSignalsFromExperience createLedgerHttpHandler createLedgerOrchestrator
createLengthBasedExampleSelector createLineageDag createLinearTools createLinkedInTools
createLiveConversation createLlmAsJudge createLlmChainExtractor createLlmChainFilter
createLlmListwiseReranker createLocalMergeBackEnvironment createLocalSandboxProvider
createLocalUnifiedMind createLoopbackRealtimeTransportPair createMachineExecSandboxProvider
createMachineJsonlStore createMachineReconciler createMailchimpTools createMajorityVoting
createMaltSwarm createManagedAgentSpec createManagedEffectiveModelRouting
createManagedMcpInputRounds createManagedMemoryGate createManagedMemoryService
createManagedMemoryStore createManagedModelRoutingReceipt createManagedObservationTrace
createManagedOrganActivationReceipt createManagedRuntimeSandbox createManagedSandbox
createManagedSandboxMeterStore createManagedSandboxRegistry createManagedSandboxSqliteStateStore
createManagedServiceIntentRegistry createManagedSocietyWorker createManagedSurfaceDeclaration
createMcpClientBridgeExecutor createMcpRemoteClient createMcpToolBridgeActivationPlan
createMcpToolBridgeActivationReceipt createMcpToolBridgeIntakeRecord createMcpToolBridgePlan
createMcpToolBridgeRuntimeTools createMcpToolServer createMemoryAcl createMemoryBackendHttpHandler
createMemoryBackendVectorStore createMemoryBlock createMemoryConflictPolicyReview
createMemoryConflictReview createMemoryConsolidationCycleDueState
createMemoryConsolidationPlanForRecordWrite createMemoryConsolidationPlanFromBundle
createMemoryConsolidationReceipt createMemoryConsolidationRollbackApplyProofReceipt
createMemoryEventLog createMemoryGraphIndex createMemoryGraphRecall createMemoryLexicalRecall
createMemoryLink createMemoryLogIndexes createMemoryPostgresEventStore createMemoryProjection
createMemoryPromotionQueue createMemoryRecord createMemoryRestCyclePressureFromBundle
createMemoryRouterProxy createMemoryScopeRef createMemoryScopeTree createMemorySnapshotBundle
createMemorySnapshotMigrationReview createMemorySqliteEventStore createMemoryTranslator
createMemoryVectorIndex createMemoryVectorJsonlStore createMemoryVectorStore
createMemoryVersionSnapshot createMemoryWriteGate createMetacognitionFromProvider
createMetacognitionMock createMicrosoft365Tools createMilvusFetchClient createMiroTools
createMistralEmbedder createMixpanelTools createMixtureOfAgents createMochowFetchClient
createMockDecompositionProvider createModelAdversarialVerifier createModelBidderProvider
createModelCascadePasses createModelExtractionStage createModelFactResolveExtractor
createModelGradedEvaluator createModelHttpFetch createModelMemorySelector createModelPlanExecutor
createModelPlanner createModelPoolHttpHandler createModelPreWriteAuthorizer createModelRateLimiter
createModelRouteOptimizationRecommendation createModelRoutePolicyDriftAlertDeliveryPlan
createModelRoutePolicyRecord createModelSupportJudge createModelWideResearchWorker createMondayTools
createMongoWireClient createMultiQueryRetriever createMultiStepQueryEngine
createMultiVectorRetriever createMultimodalIndex createMultimodalQueryEngine createMySqlClient
createNativeProtocolProviderFromModelSpec createNeo4jQueryClient createNeptuneAnalyticsFetchClient
createNeptuneFetchClient createNestedFindingObserver createNestedRunObservationObserver
createNodeRegistryPostgresStore createNodeRegistrySqliteStore createNomicEmbedder
createNonCanonicalOmegaExecutionCompositionAttestation createNotionTools createOktaTools
createOllamaChatProvider createOllamaEmbedder createOmega createOmegaAdaptationPromotionGate
createOmegaAppFromBrief createOmegaAppProofReleaseEvidence
createOmegaBufferedStreamingSpeechProvider createOmegaBuiltInEncodingCodecDescriptors
createOmegaBuiltInEncodingCodecs createOmegaCapabilityRuntimeMeshPlan createOmegaCodeAgentSession
createOmegaCodeReviewReceipt createOmegaCodeWorkerPrototypeProof createOmegaCodeWorkerReplSession
createOmegaDelegatedWorkArtifactRecord createOmegaDelegatedWorkDispatchPlan
createOmegaDelegatedWorkDispatchRunReceipt createOmegaDelegatedWorkOrder
createOmegaDelegatedWorkTeamOptimizationProfile createOmegaDelegatedWorkerAdapterManifest
createOmegaDelegatedWorkerAdapterRecord createOmegaDelegatedWorkerSupervisorPoolReceipt
createOmegaDurableTaskJournalRecord createOmegaDurableTaskMemoryWriteCompensator
createOmegaDurableTaskMemoryWriteStep createOmegaDurableTaskRecoveryPlan
createOmegaEncodingCodecDescriptor createOmegaEvidenceProofReceipt createOmegaGoogleSpeechProvider
createOmegaInteractiveWorkerResponderPolicyOptimizationProfile
createOmegaInteractiveWorkerSessionFromMailboxSnapshot
createOmegaInteractiveWorkerTranscriptCompaction createOmegaLiveProofSuite
createOmegaMainWorkerNegotiation createOmegaMergeReconciliationReceipt
createOmegaNativeRuntimeSessionRecord createOmegaNoUiPrototypeReadiness
createOmegaNoUiPrototypeReadinessFromArtifacts createOmegaOpenAISpeechProvider
createOmegaPortableConformanceMatrix createOmegaPortableConformanceProofReceipt
createOmegaPortableTraceEqualityProofReceipt createOmegaPortableTraceReplayCase
createOmegaPortableTraceReplayCaseFromLiveRealtimeEvents
createOmegaPortableTraceReplayCaseFromLiveRuntimeAdapterInvocation
createOmegaPortableTraceReplayCaseFromRealtimeDriver
createOmegaPortableTraceReplayCaseFromRealtimeEvents
createOmegaPortableTraceReplayCaseFromRuntimeAdapterDispatch
createOmegaPortableTraceReplayCaseFromRuntimeAdapterInvocation
createOmegaPortableTraceReplayCasesFromArtifactSpec createOmegaProofReceiptRecord
createOmegaRestCycleConsolidation createOmegaRuntimeAdapterInvocation
createOmegaRuntimeAdapterInvocationRecord createOmegaRuntimeAdapterInvocationStatusUpdate
createOmegaRuntimeAdapterLifecycle createOmegaRuntimeAdapterLifecycleRecord
createOmegaRuntimeAdapterManifest createOmegaRuntimeAdapterManifestRecord
createOmegaRuntimeAdapterReadiness createOmegaRuntimeAdapterReadinessRecord
createOmegaSdkBindingPlan createOmegaSdkClientConformanceFixtures createOmegaSdkCodegenPlan
createOmegaSdkConformanceReport createOmegaSdkEnumDescriptors createOmegaSdkModelDescriptors
createOmegaSdkRouteDescriptorsFromOpenApi createOmegaSelfLearningLoopEchoEvaluator
createOmegaSpeechTextSegmenter createOmegaStreamingTranscriptionSession createOmegaTransportBinding
createOmegaTransportBindingFromRealtimeDescriptor createOmegaTransportBindingFromRoboticsDescriptor
createOmegaTransportBindingFromRuntimeAdapterManifest createOmegaUtteranceBuffer
createOmegaVisualProofReceipt createOmegaWeakTaskTrainingCohort createOmegaWireContract
createOmegaWorkerCommandApproval createOmegaWorkerPatchCapture createOmegaWorkerPatchCaptureFromGit
createOmegaWorkerRecoveryPlan createOmegaWorkerRecoveryPlanFromSessions
createOmegaWorkerRuntimeAdmission createOmegaWorkerRuntimeAdmissionRecord
createOmegaWorkerRuntimeContract createOmegaWorkerRuntimeEventStreamParser createOmegaWorktreeLease
createOpenAIAdaptiveProvider createOpenAIEmbedder createOpenRouterMultimodalAdapters
createOpenRouterVisualListwiseScorer createOpenSearchFetchClient createOsStateSources
createPagerDutyTools createPairwiseScorer createParallelSearchPort createParentDocumentRetriever
createPassthroughGenerator createPermissionApprovalHandler createPermissionGuardedTool
createPermissionGuardedTools createPerplexitySearchPort createPersonalAgentKit
createPineconeFetchClient createPineconeReranker createPipedriveTools
createPolicyCompletenessVerifier createPooledContainerSandboxProvider createPortableMemoryKeyedSeal
createPostHogTools createPreemptionController createProcessStopSignals
createPromotedAgentReleaseRecord createPromotionDecision createPromotionLedger
createPromotionLedgerPostgresStore createPromotionLedgerSqliteStore createPromptVersion
createPromptVersionFromAgentSpec createProofOracle createProtectedAuthoredCheckExecutor
createProvenanceStampingMemoryStore createProviderFailover createProviderFromModel createPsqlBridge
createQdrantFetchClient createQualityGatedEvaluator createQueryEngine createQueryFusionRetriever
createQuickBooksTools createRaptorRetriever createRealityHarness createRealityOracle
createRealtimeDataChannelBridge createRealtimeDuplexRoom createRealtimeLatencyGovernor
createRealtimeLoopbackChannelPair createRealtimeMediaFrameFanout
createRealtimeRoomBackchannelReceipt createRealtimeRoomDataChannelAdapter
createRealtimeRoomEndpointReceipt createRealtimeRoomInterruptionReceipt
createRealtimeRoomJsonlStateStore createRealtimeRoomSpeculationReceipt
createRealtimeRoomSqliteStateStore createRealtimeRoomTransportDescriptor createRealtimeSessionRef
createRealtimeTransportBinding createRealtimeTransportBindingFromAdapterObjects
createRealtimeTurnCoordinator createRealtimeTurnRecorder createReconciliationOracle
createRecordedWorkerProvider createRecordingBrowserSessionProvider createRecursiveRetriever
createRedactingOutputObserver createRedditTools createRedisRespClient createRedundantFilter
createRefutationOracle createRegressionSuiteFromEvalResult createRegressionSuiteFromTraceEvents
createRelationPass createReleasePromotionGate createRelevanceJudgeFromProvider
createRelevanceJudgeMock createRemoteSandbox createRequestsToolkit createRerankCompressor
createRetrievalChatEngine createRetrieverEvaluator createRetryingModelProvider
createReversibleToolRegistry createRewriteRetriever createRingBuffer
createRolledBackAgentReleaseRecord createRoundRobinSwarm createRouterQueryEngine
createRouterRetriever createRunCappedModelProvider createRunShellJobs
createRuntimeSessionCommunicationEvalProofReceipt createS3ArtifactFs createS3VectorsFetchClient
createSalesforceTools createSandbox createSandboxAntiLeakViolationCollector
createSandboxCapabilityRunner createSapAiCoreChatProvider createSapAiCoreProviderFromModelSpec
createSearxngSearchPort createSecretBroker createSecretPatternSkillScan
createSelfCorrectingQueryEngine createSelfImprovementLedger createSelfQueryRetriever
createSemanticDistillerFromProvider createSemanticDistillerMock createSemanticMediaPlane
createSemanticSimilarityExampleSelector createSemanticSimilarityScorer createSendGridTools
createSentenceWindowRetriever createSentryTools createSerializedQueue createSerpApiSearchPort
createSerperSearchPort createServiceAccountTokenSource createServiceNowTools createSharedMemoryPlane
createShellJobTools createShellSessionTool createShellSubagentProfile
createShipCockpitRouteDispatchCommunicationOptimizationProfile createShopifyTools
createSimulationScenarioRecord createSkillArtifactAuthorizer createSkillCapabilityAuthorizer
createSkillLibrary createSkillSetAuthorizer createSlackTools createSleepDaemon createSmartsheetTools
createSocietyBudgetGovernor createSocietyBudgetPressure createSocietyCapabilityPlane
createSocietyCollaborationHub createSocietyCriterionReceipt createSocietyDispatch
createSocietyDispatchPlane createSocietyDissentRecorder createSocietyEvent
createSocietyExecutorAskTools createSocietyMeshBus createSocietyPhaseTiming
createSocietyPostgresStore createSocietyRateGovernor createSocietyReceiptCarryLedger
createSocietyScheduler createSocietySqliteStore createSocietyTopicRouter
createSocietyWorkDirectoryCopy createSpecGroundedOracle createSpendBudgetLedger
createSpendBudgetedModelProvider createSpreadsheetSwarm createSqlContextRepairPolicyStore
createSqlQuestionAnswerer createSqlTableIndex createSqlTableRetrieverQueryEngine createSqlTools
createSqliteSideEffectLedger createStallTriggeredDecomposer createStaticOmegaSecretProvider
createStepBackRetriever createStreamingSecretRedactor createStripeTools createSubQuestionEngine
createSubagentResultTool createSubagentSessionReplay createSubagentSessionTools
createSubagentSpawnTool createSubagentTools createSupabaseTools createSurfaceParityAttestation
createSwarm createSwarmRouter createSwarmSession createSyscallSandboxBroker createSyscallTable
createTableQuestionAnswerer createTaskLifecycleRunner createTavilySearchPort
createTbComponentEventSink createTeiEmbedder createTenantAdmission createTenantLeaseManager
createTenantLeasePostgresStore createTenantLeaseSqliteStore createTenantRouter
createTenantScopedMemoryStore createTextToCypherRetriever createTimeWeightedRetriever
createTodoListTool createTodoistTools createToolLibrary createToolMediaAdmissionBudget
createToolPermissionApprovalRequest createToolPermissionPrompt createToolRepetitionTracker
createToolSearchTool createToolSkillRecord createTraceLearningTrend createTraceTrendRemediationPlan
createTrajectClientFromEnv createTrajectDB createTrajectDBTraceSink createTreeCertifier
createTrelloTools createTurbopufferFetchClient createTwilioTools createTypeformTools
createTypingPass createUnavailableBrowserSessionProvider createUpstashVectorFetchClient
createVectorContextRetriever createVercelTools createVerifiedMemoryPromotion
createVerifiedReleasePromotion createVerifiedSocietySolver createVertexAnthropicProvider
createVertexAnthropicProviderFromModelSpec createVertexEmbedder createVertexGeminiProvider
createVertexGeminiStreamingProvider createVertexImagenProvider createVertexMultimodalEmbedder
createVertexPlannerModel createVertexTtsProvider createVertexVectorSearchFetchTransport
createVertexVeoProvider createVoyageEmbedder createVoyageReranker createWarmMachinePool
createWatsonxChatProvider createWatsonxEmbedder createWatsonxProviderFromModelSpec
createWeaviateFetchClient createWebFetchManyTool createWebFetchTool createWebRtcRealtimeTransport
createWebSearchTool createWebSocketDuplexChannel createWebflowTools createWideResearchTool
createWikipediaArxivTools createWikipediaTools createWordPressTools createWorkQueue
createWorkQueuePostgresEventStore createWorkQueueSqliteEventStore createWorkStealingTaskPool
createWorkerIsolatedQualityGatedEvaluator createWorkflowCheckpointer
createWorkflowCommunicationPolicyRecord createWorkflowDispatchPolicyPromotionReceipt
createWorkflowEvalRunRecord createWorkflowEvalSuiteRecord
createWorkflowRegressionSuiteFromTraceEvents createWorkspaceArtifactHarvest
createWorkspaceSnapshotTool createXTools createXeroTools createYouSearchPort createYouTubeTools
createZendeskTools createZohoCrmTools createZoomTools criticalReleaseRemediationActions
curiosityGoalsToWeakTaskSeeds currentAsOf currentGeneratedArtifactSchemaVersion
currentMemoryFileLockKey currentModelStreamForward currentStreamWriterScope
custodyRefusalPublicOutcome cypherKnowledgeGraphStore damagedSidecarsPresent databaseConnector
databasePuller databaseSourceUri databricksVectorId datasetArtifactRef
datasetExamplesFromWeakTaskRows datetimeParser decideAcceptance decideAdaptiveContinuation
decideAfterCertify decideArchitectureGraphProposalQueueRecord decideBrowserApproval
decideContextAction decideFanOut decideGrowth decidePromotion decidePublication decideRestCycle
decideRollback decideTemporalRetention decideVersionRollback decisionStep deckGenerator
deckInputFromOptions deckSystemPrompt deckToPptx deckUserPrompt declineReasonForModel
declinedWriteRefusalReason decodeBaggageValue decodeBoltMessage decodeBsonDocument
decodeCqlAuthenticateBody decodeCqlResult decodeDatabricksFields decodeDatabricksValue
decodeEntities decodeOmegaPcmWav decodeOmegaPortablePayload decodePdfLiteral decodePdfStream
decodeRealtimeDataChannelCommand decodeRealtimeDataChannelOutgoingMessage decomposeNextStep
decomposeSocietyGoal decomposeTbTask dedupeSubtasksByObjective deepClone deepEqual deepMerge
defaultBuildAgentSpec defaultConjectureTextGenerator defaultContextRotDisposition defaultEntropyOf
defaultInitialTenantNode defaultLexicalRetriever defaultMemoryConnectors
defaultMemoryEmbedderSourceInstalled defaultMemoryOntology defaultMemorySelectorSourceInstalled
defaultMemoryWriteConflictPolicy defaultMentorshipDistiller defaultModelFetch defaultNormalize
defaultPatternDistiller defaultRequirementMatch defaultRuntimeSessionCommunicationProfile
defaultSynthesisContract defaultToolJournalIsSet defaultToolSkillEmbedder defineAgentProcess
defineCrew defineHarness defineMemoryView defineSkill defineSkillAdapterSpec defineSkillArtifact
defineSociety defineTeam defineTool defineWorkAgent defineWorkflow delegateDown
delegatedWorkArtifactToJson delegatedWorkerAdapterEnvironment delegatedWorkerAdapterManifestToJson
deleteChildCheckpointRows deleteWorkflowThread deliverableContextFor deployAgent deployedAgentToSpec
deploymentAdapterReadinessToJson deploymentHealthCheckResultToJson
deploymentHealthCheckResultWithAdapterReadiness deploymentIdentityAttributes
deploymentServiceVersion deploymentTargetWithAdapterReadiness deploymentTargetWithHealthCheck
deriveAgentSpecModificationSignalsFromTrace deriveMemoryGistTrace deriveOutputReserveTokens
deriveProviderMessage deriveProviderTextMessage deriveResponsesEndpointUrl deriveSandboxKernelRules
deriveStickyPromptCacheKey deriveTrajectSpanId deriveTrajectTraceId derivedChildSessionId
derivedStateNoteKeys describeAllHostedLiveRequirements describeAnchoredPaths
describeDesktopControlHost describeKernelRules describeMcpError describeMemoryReviewer
describeModelRoute describeOmegaPluginAvailability describeRealtimeTransport
describeSandboxConfinement describeSandboxNetwork describeSandboxNetworkNoneHost designCurriculum
designGenerator desktopControlHostFromDocker detectBiases detectBinaryBytes detectBinaryText
detectBoilerplate detectContradictions detectDocumentFormat detectEvalShim detectKnowledgeGaps
detectLoginWall detectMediaMagic detectShellNetworkIsolation detectStall
deterministicStringSimilarityScorer developmentStage deviceSearch diffAgentContracts
diffContextPackVersions diffContextVersionRecords diffMemorySnapshotBundles diffPromptVersions
diffWorkspaceFingerprints directoryReadResult
dispatchA2AAgentCardTrustProviderRotationAlertDeliveryPlan
dispatchAgentReleaseDeploymentDriftAlertDeliveryPlan dispatchAgentReleaseScorecardAlertDeliveryPlan
dispatchAppProofBundleDriftAlertDeliveryPlan dispatchModelRoutePolicyDriftAlertDeliveryPlan
dispatchOmegaRuntimeAdapterBridge dispatchToolCalls distillActionLesson distillFailures
distillFromPeerTrace distillLesson distillProceduralPlaybook distillerFixtureKey docGenerator
docStoreFromByteStore dollarQuote driveRealtimeMediaFrameSpeechInput driveRealtimeSpeechActivity
driveRealtimeSpeechTranscription durableRunControlFromTraceEvent durableToolEvidenceId dynamicModel
dynamicSystemPrompt echoModel ed25519SkillKeyFingerprint effectiveAgentTools effectiveLimits
effectivePriorityRank effectiveSandboxMaxOutputBytes egressAddressAllowed egressNameAllowed
egressProxyEnvironment elasticIndexPrefix elasticVectorDocId embedTextsBatched embeddedCosine
embeddingCacheStoreFromByteStore embeddingSelector embeddingSimilarityPort embodiedLessonLabel
emitRedactedOutput empowermentDelta emptyAgentBuilderFirstRunEvidencePacket emptyManagedSandboxMeter
emptyQualityFailure emptyRate emulateTools encodeAwsEventStreamMessage encodeBaggageValue
encodeBoltRequest encodeBsonDocument encodeCqlAuthResponseBody encodeCqlFrame encodeCqlQueryBody
encodeCqlStartupBody encodeFutureAgiTrace encodeMySqlPacket encodeOmegaPcmWav
encodeOmegaPortablePayload encodeOpMsg encodeRealtimeDataChannelCommand
encodeRealtimeDataChannelOutgoingMessage encodeRespCommand encryptedWorkflowRunStore
encryptedWorkflowStore endpointRefKey enqueueCodeWorkerPatchMerge enqueueCodeWorkerPatchReview
ensureParentDir entropyFromOutcomes entropyShouldDecompose entrypoint entrypointFinal enumParser
envProxyFetch eraseRegisteredRemoteMirrors erasedRecordPlace erasureEntryWriteGuard
erasurePositivelyPlaced erasureRestorePlaces erasureRestorePlacesAudit erasureRestoreRelandedIds
erasureSnapshotEntryWritable escalateUp escapeHtml estimateContextTokens
estimateHardRequestInputTokens estimateMessageTokens estimatePromptOverheadTokens
estimateRequestBodyBytes estimateRequestTokens estimateSerializedInputTokensUpperBound
estimateTokens evalRunRecordToJson evalSuite evalSuiteFingerprint evalSuiteRecordToJson
evaluateA2AAgentCardTrustProviderRotationPolicy evaluateA2AAuthPolicy evaluateAgentContractPolicy
evaluateAgentContractReadiness evaluateAgentReleaseA2ATrustRemediationRecoveryRehearsal
evaluateAgentReleaseA2ATrustRemediationRecoveryRollbackRehearsal
evaluateAgentReleaseOnlineEvalWindow evaluateAnswerRelevancy evaluateBarMemEntailmentGate
evaluateC3bCustodyFirewall evaluateClthFusionTrigger evaluateContextPrecision evaluateContextRecall
evaluateContextRepairPolicyRollbackRehearsal evaluateContextRot evaluateCorrectness evaluateDataset
evaluateFaithfulness evaluateGuidelines evaluateJudge evaluateJudgeAsync
evaluateMemorySnapshotMigrationApply evaluateModelRoutePolicyRollbackRehearsal
evaluateOmegaDelegatedWorkDispatchPlanWorktreeScopeConflicts
evaluateOmegaDelegatedWorkDispatchRunReceipt evaluateOmegaDelegatedWorkerSupervisorPoolReceipt
evaluateOmegaInteractiveWorkerSession evaluateOmegaSchemaMigrationReadiness
evaluateOmegaSecretLeasePolicy evaluateOmegaWorkerPatchPolicy evaluateOmegaWorkerRuntimeSession
evaluateOmegaWorktreeLeaseConflicts evaluateOmegaWorktreeScopeHandoff evaluatePairwise
evaluatePlaybookLifecycle evaluatePromotion evaluatePromotionPolicy evaluateRealtimeRoomSession
evaluateRealtimeTurnSignal evaluateRetriever evaluateRuntimeAdapterDispatchAdmission
evaluateRuntimeSessionCommunication evaluateSemanticSimilarity evaluateSharedMemoryLease
evaluateSpendBudget evaluateTemporalVisibility evaluateTransportReadiness evaluateTransportSlo
evaluateWorkflowJudge evaluationSuiteId eventPart eventsVisibleThroughScopes evictDecayedMemories
evidenceOriginKey evolveBranchPopulation evolveSociety exactDaysBetween exactMcNemarPValue
execDeniedDisplayName execWithSensitiveEnv executeDualProcess executeForgedToolInSandbox
executedCompletionClaimIssue executedRealityCertifier executedRealityProof executiveAssemble expand
expandEntityAliases expandObjectStreams expectedAttestationSignature expectedOmegaSdkClientPath
expectedOmegaSdkConformanceRunnerPath expectedOmegaSdkLanguageFilePaths expectedOmegaSdkModelPath
expectedOmegaSdkPackagePaths expectedOmegaSdkQuickstartPaths experienceToEvent expireDueWorkflowRuns
expireWorkflowRunWaits explainMemoryRecall explainMemoryRetrievalPlan exportCompiledPagesToMarkdown
exportPortableMemoryBundle exportPortableMemoryBundleFromStore exportScope extendToolsetForGap
extensionOf externalStop extractActionEpisodeFromRecord extractAuthoredScript extractCitations
extractContentStreamText extractContract extractCrawlLinks extractHttpErrorStatus
extractIsoDatesFromText extractJsonObject extractMemoryCascade extractMemoryGraph
extractMemoryReadsFromTrace extractMetadata extractNounPhraseCandidates extractOoxmlEmbeddedMedia
extractPlaybookFromRecord extractPostingTerms extractRouteDecisionsFromTrace
extractSalientDiagnosticHunks extractSkillAdapterUsesFromTrace extractSkillCandidate
extractStrictTenantFromHeaders extractSurfaceRelations extractTraceContext
extractTurnTelemetryForPid extractUtilityMetrics extractVisualStateAssertions extractWikilinks
factResolveExtractorFromProvider failClosedResult failureMemoryFromToolResult failureSignature
faissIndexTotal falkorDecode falkorEncode falkorGraphModulePresent falkorQuery
fanOutNestedRunObservers fanOutScopesAreDisjoint feedDocumentId fenceUntrustedMemoryData
fenceUntrustedMemorySection fencedJsonString fewShotChatMessages fewShotPromptTemplate
fileMutationKey filePart fillBaseUrlTemplate filterAgentMailboxDeliveries filterAgentMailboxSessions
filterAgentReleases filterAppProofBundleRecords filterAppProofDriftWorkerRuns
filterArchitectureGraphProposalQueueRecords filterContextRepairPolicyRecords
filterContextVersionRecords filterContextVersionRepairPolicyApplications filterEvalRunRecords
filterEvalSuiteRecords filterHeadlessAutonomousTools filterMcpToolBridgeActivationReceipts
filterMcpToolBridgeIntakeRecords filterMemoryConsolidationReceipts
filterMemoryConsolidationRollbackApplyResults filterMemoryReadAccessLog
filterMemoryRecordsForScopeIdentity filterMessages filterModelRoutePolicyDriftWorkerRuns
filterModelRoutePolicyRecords filterOmegaDelegatedWorkArtifactRecords
filterOmegaDelegatedWorkerAdapterRecords filterOmegaDurableTaskJournalRecords
filterOmegaProofReceiptRecords filterOmegaRuntimeAdapterInvocationRecords
filterOmegaRuntimeAdapterLifecycleRecords filterOmegaRuntimeAdapterManifestRecords
filterOmegaRuntimeAdapterReadinessRecords filterOmegaWorkerRuntimeAdmissionRecords
filterOnlineEvalWorkerRuns filterPathsByGlob filterSimulationScenarioRecords
filterWeakTaskDatasetRows filterWorkflowCommunicationPolicyRecords
filterWorkflowDispatchPolicyPromotionReceipts filterWorkflowEvalRunRecords
filterWorkflowEvalSuiteRecords finalText findDanglingReference findGroupChatMentions
findMemoryHeldTenantIds findModelsDevProvider findNulCharacter findOrphanAgentProcesses
findProviderFileReference findTaskNode findUnbackedExecutionClaim findValidTimeDiscontinuity
firstJsonObject firstKeyedSearchProvider firstRunEvidencePacket fitPowerLawExponent
fixtureVersionEvaluationPort flexibleWhitespace flushDefaultTrajectDbEgress foldManagedSandboxUsage
foldToolHistoryIntoText followSupersessionChain fontName forceReleaseWorkflowRunClaim
forgeNotAdoptedReason forgedToolRecordFromJson forgedToolRecordToJson forgedValuesEqual
forgetMemorySelections formRoster formSociety formSocietyWithModel
formatA2AAgentCardTrustProviderRotationAlertDeliveryPlan
formatA2AAgentCardTrustProviderRotationAlertDispatchResult formatAgentContract
formatAgentContractPolicyResult formatAgentContractReadiness formatAgentDeploymentAdapterReadiness
formatAgentRelease formatAgentReleaseA2ATrustRemediationPlan
formatAgentReleaseA2ATrustRemediationRecovery formatAgentReleaseA2ATrustRemediationRecoveryRehearsal
formatAgentReleaseA2ATrustRemediationRecoveryRollbackApplication
formatAgentReleaseA2ATrustRemediationRecoveryRollbackRehearsal
formatAgentReleaseA2ATrustRepairQualityPolicyApplication
formatAgentReleaseA2ATrustRepairQualityPolicyPlan
formatAgentReleaseA2ATrustRepairQualityPolicyRollback formatAgentReleaseA2ATrustRepairQualityTrend
formatAgentReleaseContextDriftRemediationPlan formatAgentReleaseDeploymentDriftAlertDeliveryPlan
formatAgentReleaseDeploymentDriftAlertDispatchResult formatAgentReleaseDeploymentDriftHistory
formatAgentReleaseDeploymentDriftReport formatAgentReleaseDeploymentDriftSweep
formatAgentReleaseOnlineEvalWindow formatAgentReleaseOnlineEvalWorkerRun
formatAgentReleaseOperationalTradeoffRemediationPlan formatAgentReleaseScorecard
formatAgentReleaseScorecardAlertDeliveryPlan formatAgentReleaseScorecardAlertDispatchResult
formatAgentReleaseScorecardComparison formatAgentReleaseScorecardHistory
formatAgentReleaseSharedMemoryLeaseRemediationPlan
formatAgentReleaseShipCockpitRouteDispatchRemediationPlan
formatAgentReleaseSocietyGovernanceRemediationPlan formatAgentReleaseTeamProtocolRemediationPlan
formatAppProofBundleDriftAlertDeliveryPlan formatAppProofBundleDriftAlertDispatchResult
formatAppProofBundleDriftWorkerRun formatBaggage formatCalendarDelta formatContextRepairPolicyRecord
formatContextVersionRecord formatContextVersionRepairComparison
formatContextVersionRepairOptimizationPlan formatContextVersionRepairPolicyApplication
formatContextVersionRepairRehearsal formatContradictionBrief formatIsoDate formatIsoWithWeekday
formatMemoryPromotionQueue formatMemoryRecallExplanation formatModelRef
formatModelRoutePolicyDriftWorkerRun formatMultimodalCitation formatOmegaSchemaMigrationPlan
formatOmegaSdkBindingPlan formatOmegaSdkCodegenPlan formatOmegaSecretLeasePolicyEvaluation
formatOmegaShellArgv formatPortableMemoryVerification formatResolvedFactClaimCite formatSchemaErrors
formatSocietySseEvent formatTimestampMs formatTraceparent formatTracestate
forwardedModelStreamNamespace frameworkBundleToFiles frameworkReleaseCommandPlanFromManifest
fromSimulationResult fullTrustCapabilitySet fuseConversationFactSources fuseRankedLegs
futureAgiProjectName futureAgiTracesUrl gaiaQuestionMatches gaiaQuestionScorer gatewayModel
gcsObjectStorageClient generateAgentBuildArtifacts generateCuriosityGoals generateDeckSpec
generateModelWithFailureProvenance generateOptimizationCandidates generateSyntheticQaDataset
generateViaStream generatedArtifactSchemaStamp getAbortedSocietyRunResult getAgentBuilderTemplate
getAgentImprovementHistory getAgentProcessTree getBuiltInPersonalTool getBuiltInPersonalToolByName
getCatalogServer getCategoryConfig getObservedDockerExecutedVerificationAttempt
getObservedExecutedSpecAcceptance getOmegaConnector getOmegaSchemaArtifactDefinition
getPreviousState getStreamWriter getWorkflowContext globIsBasenameOnly globalModelFetch goalKeyOf
gradeAcceptsChange gradeSandboxCommandApproval graphFingerprintField graphQuestionPrompt
groundCitations groundSocietyArtifact groupBy guardShellCommand hardenIntrinsics
hardenIntrinsicsSource hardenOmegaEntryPoint harvestFromRemoteTrajectDb
harvestTrajectoriesForImprovement hasAnswerSubjectSupport hasAnswerSupport
hasCalendarWeakAnswerSubjectSupport hasCalendarWeakJointAnswerSubjectSupport hasDiscovery
hasGifSignature hasJointAnswerSubjectSupport hasMemorySourceMetadata hasPipedCodeReadingInterpreter
hasRetainProposal hashAuditEntry hashCanonical hashSource heapCapRefusal heldOutGate hexLiteral
hmacSkillVerifierFromEnv homeCredentialStoreHolding hostedChatRouteReadsImages htmlConnector
htmlToText httpCrawlFetch huggingFaceEmbeddingDimensions humanResponseEvent hydrateMultimodalRecall
imageGenerator imagePart imagine importBundle importGBrainMarkdownDirectory importMcpTools
importOpenApiTools importPortableMemoryBundle improveOwnSource inCrawlScope
inFlightFileMutationCount indexDocuments indexPatchContentDigests indexableText
inferCapabilityPackSource inferRuntime ingestAtomicChunk ingestChunkedDocument ingestDocumentIdOf
ingestMemoryConversation ingestMemoryDocument ingestMemoryFeed ingestMemorySource
ingestMultimodalSource ingestionCacheFromByteStore initGoalProgress injectTraceContext
innovationPressureFrom inputHashOf inputRequiredEvent inputStep instructionDiff interleaveRankings
interpretationsFromEnumeration interpreterFromShebang interrupt intrinsicMutationOptOutWarning
intrinsicReward isAbortedSpendProvenanceScope isAdmittedTurnOutcome isAdoptedForge
isAgentBrowserError isAgentDefinitionError isAgentLoopAwaitingApproval isAgentMailboxDelivery
isAgentMailboxGuardError isAgentMailboxSession isAgentReleaseRecord
isAgentReleaseShipCockpitRouteDispatch isAgentReleaseWorkflowRoomProofLink
isAgentReleaseWorkflowRoomProofRepairExecution isAgentSocietySessionReceipt
isAgentSpecModificationProposal isAnthropicApiBaseUrl isAppProofBundleRecord
isAppProofDriftWorkerRunRecord isAppliedAgentSpecModification isArchitectureGraphProposalQueueRecord
isBarMemOpenInferenceQuery isBarMemPreferenceQuery isBiasGuardResult isBodyCycleReceipt
isBoltStructure isBrowserGroundingCandidate isBuildDecision isBuiltinSkillSignatureVerifier
isBulkObservationKind isBusyStoreError isBypassedByNoProxy isCarriedKarma isCausalAttribution
isChromeElement isCitationBindingError isClaimableAgentMailboxDelivery isClaimableBlank
isCloudMetadataAddress isCloudMetadataHostname isCodeReadingInterpreterName
isCodeReadingStdinProgram isCollectiveLesson isComposeDecision isComposed isCompositeToolProposal
isConsolidationBatchApplyPort isContainerRuntimeAvailable isCuriosityGoal isCustodyRefusal
isDatasetParseError isDecisivelyAccepted isDeckPalettePreset isDelegatedWorkSession
isDeliverableError isDeliverableId isDeliverableKind isDirectoryReadError isDiscoveryActionProposal
isDiscoveryProposal isDurableRunRecord isEfficacySolvabilityReceipt isEmbeddingSendRefusal
isEmbodiedLearningView isEmbodiedToolLoop isEmbodimentAgentProfile isEmptyResult isEncryptedPdf
isEnumValueError isEvalRunRecord isEvalSuiteRecord isExecutedSpecAdversarialVerify
isExperimentBlocked isExplicitDetachedServiceCommand isFailureDistillResult isForgeDecision
isForgeFailureError isFunctionalInterrupt isFunctionalSuspended isFuzzyEligible
isGeneratedArtifactStamped isGroundTruthReceipt isHandRoutedModelVendor isHarnessSdkError
isHeadlessConfirmationTool isHeldTurnOutcome isHonestUngroundedMechanismAbstention
isHostLocalAddress isImaginationConjecture isImproveDecision isIntrinsicCuriosityOutput
isIsoTimestamp isLearningArtifactKind isLearningGenealogy isLearningItem isLifeRecord
isLiveOmegaExecutionCompositionAttestation isLiveToolSource isMachineRecord isManagedAgentError
isManagedSandboxIdentifier isManagedSandboxRecord isManagedSandboxState isManagedSandboxUsageDelta
isMcpCredentialAdmissionError isMemberDeclaration isMemoryConnector isMemoryFilesTool
isMemoryOperation isMemoryRecord isMemoryVectorSource isMentorshipSkillCandidate isModelPlannerError
isModelRoutePolicyDriftWorkerRunRecord isModelStreamInterruptedError isModelStreamStalledError
isModelTransportFinal isModelTransportRetriesExhausted isMultimodalEmbedder
isNarratableObservationKind isNestedMemberFinding isNoAnswerDecline isNodeAlive isNonNegativeFinite
isNonNegativeSafeInteger isObservationExpired isOmegaAccessPolicy isOmegaAdaptationPromotionGate
isOmegaAdaptationSelection isOmegaCapabilityRuntimeMeshPlan isOmegaCodeAgentSession
isOmegaCodeReviewReceipt isOmegaCodeWorkerPatchReleaseGate isOmegaCodeWorkerPrototypeProof
isOmegaCodeWorkerReplSession isOmegaCredentialDirectory isOmegaDelegatedWorkArtifactRecord
isOmegaDelegatedWorkDispatchPlan isOmegaDelegatedWorkDispatchRunEval
isOmegaDelegatedWorkDispatchRunReceipt isOmegaDelegatedWorkOrder
isOmegaDelegatedWorkTeamOptimizationMemoryRecord isOmegaDelegatedWorkTeamOptimizationProfile
isOmegaDelegatedWorkerAdapterManifest isOmegaDelegatedWorkerAdapterRecord
isOmegaDelegatedWorkerSupervisorPoolEval isOmegaDelegatedWorkerSupervisorPoolReceipt
isOmegaDurableTaskDueRunReceipt isOmegaDurableTaskJournalRecord isOmegaDurableTaskRecoveryExecution
isOmegaDurableTaskSchedulePlan isOmegaEvidenceProofReceipt
isOmegaInteractiveWorkerResponderPolicyOptimizationMemoryRecord
isOmegaInteractiveWorkerResponderPolicyOptimizationProfile isOmegaInteractiveWorkerSession
isOmegaInteractiveWorkerSessionEval isOmegaInteractiveWorkerTranscriptCompaction
isOmegaLifelongRetentionReport isOmegaMainWorkerNegotiation isOmegaMergeReconciliationReceipt
isOmegaNegativeLearningEntry isOmegaNoUiPrototypeReadiness isOmegaOperationAuthorization
isOmegaProofReceipt isOmegaProofReceiptRecord isOmegaRestCycleConsolidation
isOmegaRuntimeAdapterInvocationRecord isOmegaRuntimeAdapterLifecycleRecord
isOmegaRuntimeAdapterManifestRecord isOmegaRuntimeAdapterReadinessRecord
isOmegaSelfLearningLoopReceipt isOmegaSelfLearningReplayGate isOmegaTrainerResult
isOmegaTransportReadinessVerdict isOmegaVisualProofReceipt isOmegaWeakTaskDatasetRow
isOmegaWeakTaskTrainingCohort isOmegaWorkerCommandApproval isOmegaWorkerPatchCapture
isOmegaWorkerPatchComparison isOmegaWorkerPatchPolicyEval isOmegaWorkerRecoveryExecution
isOmegaWorkerRecoveryPlan isOmegaWorkerRuntimeAdmission isOmegaWorkerRuntimeAdmissionRecord
isOmegaWorkerRuntimeContract isOmegaWorkerRuntimeSession isOmegaWorkerRuntimeSessionEval
isOmegaWorktreeLease isOmegaWorktreeLeaseConflictEval isOmegaWorktreeScopeHandoffEval
isOneKeyFailoverForbidden isOnlineEvalWorkerRunRecord isPinnedSummaryMessage
isPlanCapableFactResolveExtractor isPolicySafePath isPooledClaimRefusal isPostureRefusal
isPromotionBlastRadiusScope isPromotionDecisionKind isPromotionRiskTier isPromotionRollbackDecision
isProviderCredentialEnvName isProviderMaskRefusal isQuarantinedMemoryRecord
isQuarantinedToolHealthRecord isRealtimeRoomError isReconciliationError isRefusal
isRefusedModelRequest isRemoteControlDeviceProof isRemoteControlDeviceSignature isRemoteControlFrame
isRemoteControlFrameBase64 isRemoteControlId isRemoteControlTaskLabel isRemotePointerAction
isReservedSensitiveEnvironmentName isResponsesEndpointUnsupportedError isResponsesPreferredModel
isResponsesTextVerbosity isRetryableHttpStatus isRetryableModelError isRetryingModelProvider
isRollbackProposal isRunSteerable isRuntimeAdapterDispatchRefusedError isSafeRelativePath
isSafeSnapshotPath isSandboxExecutedVerificationInconclusiveError isSandboxProvider
isSealedMemoryFile isSecretReferenceFieldName isSemanticCapability isSensitiveField
isSensitiveFieldName isSensitiveSecretFieldName isServiceIntent isServingNodeRecord
isSimulationScenarioRecord isSkillArtifactContentCovered isSocietySchedulerError
isStreamingModelProvider isStructurallyEmpty isSubstantiveVerificationCommand isSuccessfulForage
isSupersededPolicyStatus isSurfaceOrganPosture isSuspendableTool isSuspendedToolCall isSyscallDenied
isSystemControlFamily isTBReflectionHint isTemporalOrUpdateQuery isTenantLeaseRecord
isTerminalAgentMailboxSessionStatus isTerminalAssignmentStatus isTombstoneAuditEntry
isToolImprovementProposal isToolLibrary isToolSelfExtensionReceipt isToolSuspension
isToolSynthesisProposal isTraceSampled isTracestateKey isTransientModelError isUnhealthy
isUntestedForgeStub isUntrustedResultScreenOptedOut isUseDecision isValidRetentionReceipt
isVerifiedTrajectory isVisualImageFormat isWorkAgentError isWorkCategory isWorkQueueEvent
isWorkflowDispatchPolicyPromotionReceipt isWorkflowDispatchPolicyPromotionReceiptMemoryRecord
isWorkflowEvalRunRecord isWorkflowEvalSuiteRecord isWorkflowEvalSuiteResultLike isWorkflowEvent
isWorkflowInterrupt isWorkflowLoopEdge isWorkflowRunRecord isWrappedTurnOutcome isoToUtcDayNumber
isolationSummary iterateDirectory jaccard jinaEmbeddingDimensions joinCompleteRanking
joinOmegaSpeechAudio joinProviderText jsonArrayOutput jsonArraySchema jsonObjectOutput
jsonObjectSchema jsonParser jsonSchema judgeConversation judgeToolTrajectory judgeToolUse
keepInternalCallsOnGenerate kernelRulePaths keywordExtractor keywordFilter killAgentProcessTree
knowledgeGraphTools knownModelPrice knownSecretValueAdmissionsNow knownSecretValueRefusals
knownSecretValuesNow knownSurfaceFact kuzuLocalTablePrefix kuzuLocalVectorKey lanceDbQuoteLiteral
lanceDbTablePrefix lanceDbVectorKey lastN lateralPeer latestAppProofBundleRecord
latestEvalSuiteRecord latestMcpToolBridgeActivationReceipt latestMcpToolBridgeIntakeRecord
latestModelRoutePolicyRecord latestOmegaWorktreeLeaseRecords latestPersonalAgentProcess
latestSimulationScenarioRecord latestWorkflowEvalSuiteRecord latin1 layersNeeded leafChunks
learnToolUsage learningArtifactMaterializationToJson learningArtifactPlanToJson
learningArtifactReviewRecordToJson learningGenealogyToJson learningItemStoredContent
learningReleaseChecklistItemRecordToJson learningRunbookEntryRecordToJson learningSkillRecordToJson
learningStoreWriteGate ledgerHandlerToFetch legacyNormalizedOmegaPluginManifestJson
legacyOperationalLessonReasons legibleRatio lessonContentId lessonSearchText lessonsFromToolResults
lexicalFallbackEmbed lexicalLegCanDiscriminate lexicalSimilarityPort lexicalSupport lexicalTokens
lexicalWords lifeRecordFingerprint lifelongLearningArchitectureToJson lifetimeImprovement
liftDeclinedWritesForNewUserTurn limitsAssumed linkWrappedProviderForDetection listActionEpisodes
listAgentProcessChildren listAgentProcessDescendants listAgentProcessRoots listBuiltInPersonalTools
listBuiltInPromotionRules listOmegaConnectors listOmegaSchemaArtifacts listOmegaSdkBindingLanguages
listProceduralPlaybooks listRemoteSandboxProviders listWorkflowRunsOrdered liveObservations
llamaParseParser llmNodeDecomposer llmSelector llmTripletExtractor loadAgentDefinitions
loadAirtableRecords loadAudioTranscript loadAzureBlobDocuments loadConfluencePages loadDirectory
loadDocuments loadDocx loadDurableSociety loadEmail loadEpub loadFaissIndexConstructor loadFirecrawl
loadGcsDocuments loadGitHubFiles loadGoogleDriveFiles loadHtml loadMemoryPromotionQueueState
loadMemoryStoreOptionalDependency loadMicrosoft365Files loadNotionPages loadObjectStorageDocuments
loadOmegaMcpServers loadPdf loadPptx loadProcessKernel loadS3Documents loadSitemap loadSitemapUrls
loadTextFile loadWebPage loadWebPages loadXlsx loadYouTubeTranscript longContextReorder loopbackUrl
lshBands luhnValid machineIdentifier makeAuditChainAnchor makeAuditChainAnchorWitness makeEntry
makeForgedToolRecord makeHeldOutReplayer makeNegativeLearningEntry makeSandboxAwareValidator
makeTestExecutingValidator makeVerifiedHandoff managedChannelAgentGoalFromJson
managedChannelTaskInputFromJson managedModelUsageComponentTotal
managedRuntimeSandboxSupportsIsolatedVerification managedSandboxActivityAt
managedSandboxCredentialInjectionMode managedSandboxEffectiveActivityAt managedSandboxId
managedSandboxIdentityKey managedSandboxIsIdle managedSandboxOutputBytes
managedSandboxRecordTenantId managedSandboxResourceDelta managedSandboxResourceEventId
managedSandboxRestrictions managedSandboxServiceId managedSandboxTenantId managedTaskInputFromJson
managedTaskOwnerStamp managedVerifierIdentity mapLogicalWorkspacePath
mapLogicalWorkspacePathsInCommand mapRuntimeFailure mapStep mapWithConcurrency
marginalProgressAllocator markComputerUseProviderLoaded markLoggedRowOrg
markMcpCredentialAdmissionError markModelTransportFinal markdownListParser maskKnownCredentialValues
maskKnownSecretSpellings maskKnownSecretSpellingsInJson maskModelRequestForProvider
maskModelRequestSecrets maskedMemoryWrite masteryMean matchGlob materializeLearningArtifactPlan
maxMessages maxRecordIngestSeq mcpAgentTool mcpToolBridgeActivationReceiptToJson
mcpToolBridgeIntakeRecordToJson measureEmpowerment measureUserNamespaceRestriction mediaPart
meetLimits meetModelCapability meetModelCapabilitySets memExtFail memIngFail memOntFail
memTemporalFail memberSeatInstruction memberSeats memgraphStorageInfo memoryActorOptions
memoryAdministratorBlock memoryAdministratorFilter memoryAdministratorLink memoryAdministratorRecord
memoryAdministratorWriteAudit memoryAdmissionIdsBuilt memoryAdmissionVerdict memoryAnswerBasis
memoryAnswerContract memoryAnswerTimeSelectionEnabled memoryAuditedDeleteCall
memoryBlockOperationHasContent memoryBlockTools memoryCallId memoryCallerIdentity memoryCallerList
memoryCallerMayDelete memoryCallerMayDeleteId memoryCallerQuery memoryCallerRecord
memoryChainReanchorVerifier memoryChainReanchorVerifierFor memoryConflictPolicyReviewToJson
memoryConflictReviewToJson memoryConnectorServesVectorSearch memoryConsolidationApplyRehearsalToJson
memoryConsolidationApplyResultToJson memoryConsolidationCycleResultToJson
memoryConsolidationPlanToJson memoryConsolidationReceiptToJson
memoryConsolidationRollbackApplyResultToJson memoryConsolidationRollbackLedgerIds
memoryConsolidationUndoRehearsalToJson memoryContentSha256 memoryDeleteAuditEntry
memoryDeleteCallMayDelete memoryDeletionReceiptToJson memoryDialogueUnits memoryEmbeddingComponent
memoryEmbeddingReasonSuffix memoryEmbeddingSignals memoryEntityId memoryErasedDigester
memoryEventContentText memoryEventGraphSource memoryEventGraphSources memoryEvidenceFields
memoryExtractionCompletionFromProvider memoryFilesTool memoryGistScoreOf memoryGistTextOf
memoryGraphComponent memoryGraphReasonSuffix memoryGraphSignals memoryHandlerToFetch
memoryHeldTenantIdFields memoryHeldTenantIdRewrite memoryImperativeTurn memoryLexicalComponent
memoryLexicalReasonSuffix memoryLexicalSignals memoryMetadataIds memoryOperationActor
memoryOperationChain memoryOperationChainEntry memoryOperationHasErasureContent
memoryPolicyLeasedToSkills memoryPromotionFingerprint memoryQuarantineVerdict memoryQueryNowMs
memoryQuestionAsksRecommendation memoryQuestionNeedsReasoning memoryQuestionReasoningRoute
memoryQuestionShaped memoryReadAccessEntry memoryReadAccessIdentityEntry memoryReadAccessSearchEntry
memoryReadLogOwnData memoryRecallEvidenceNote memoryRecordCanonicalDigest memoryRecordEmbeddingText
memoryRecordForConsolidationInsert memoryRecordGraphSource memoryRecordGraphSources
memoryRecordHoldsNonPrimitiveTenantId memoryRecordIdTieBreak memoryRecordInput
memoryRecordTemporalVerdict memoryRecordToJson memoryRecordTtlExpired
memoryRecordVisibleToScopeIdentity memoryRecordWithConsolidation memoryRecordWithTemporalEnvelope
memoryRecordsAsOfResolutions memoryRecordsVisibleToCaller memoryRelationId
memoryRestCyclePressureToJson memoryRestoreBundle memoryRowReadable memoryScopeAuthorityKey
memorySelectionCacheKey memorySelectionInstruction memorySelectionLabel
memorySelectionProviderDeclaration memorySelectorBudgetCode memorySharedLeaseInput
memorySnapshotBundleDiffToJson memorySnapshotBundleFingerprint memorySnapshotBundleToJson
memorySnapshotMigrationApplyDecisionToJson memorySnapshotMigrationReviewToJson
memorySnapshotStateFingerprint memoryStoreWriteGate memorySupersessionMarks
memoryTemporalEnvelopeIds memoryTieContentKey memoryTombstoneAuditEntryIds memoryTools
memoryVectorCacheKey memoryVectorSearchRequest memoryVersionSnapshotToJson mergeBackForgedCode
mergeBackWithRepair mergeChildCheckpoints mergeDerivedNotes mergeDistilled mergeForgedToolRecord
mergeMcpCatalog mergeMessageRuns mergeOmegaDurableTaskJournalRecord mergeSocietyWorkDirectoryCopies
meritFromVerdict meshBusLogToJson messageToText messagesPlaceholder metacognitionTrouble
metadataTransformation meterManagedSandboxResources middlewareTools minhashSignature
mistralEmbeddingDimensions moatLiftPosterior mochowSpaceDigest mochowVectorRowId
modelCallLimitMiddleware modelCapabilityRank modelCapabilitySetFrom modelCascadePassesFromProvider
modelContextWindow modelDeclineClaim modelDescriptorFromCatalog modelDescriptorsFromCatalog
modelErrorHttpStatus modelListPrice modelModerationClient modelPoolHandlerToFetch
modelProviderConformanceReportToProofReceipt modelProviderConformanceReportToReleaseEvidence
modelProviderDeclaration modelProviderDefaults modelProviderHttpError modelRequestDispatchState
modelResponseFinishReason modelResponseFinishReasons modelResponseRejectedToolCall modelRetryDelayMs
modelRetryEnabled modelRoutePolicyDriftWorkerDueState modelRoutePolicyFingerprint
modelRoutePolicyRecordToJson modelRoutePolicyRecordToRouterPatch modelRouteTakesServerTools
modelRouter modelRunnable modelStageFromProvider modelStreamEventToJson modelStreamStallStatusOf
modelStreamStalledEnvelopeOf modelsDevApiKey modelsDevBaseUrl modelsDevPrefixRoutes
modelsDevProviderSource modelsDevRoute modelsDevUrlVariables moderationGuardrailCheck
moderationMiddleware nameEntropyBits namedCallerTenant namedMemorySelectionIds namedTeamLoader
namedTeamTools nativePasswordScramble negativeLearningKey negativeLearningKeyFromReceipt
negativeLearningRecordFromReceipt negotiateOmegaPortableInteraction neighborExpander
neo4jQueryApiPresent nestedFindingFromRun newTrajectSpanId newTrajectTraceId nextCronRunAt nextDelay
nextLife nodeForgeEntrySymbol nodeSqliteClient nomicEmbeddingDimensions nominateMemoryDialogueGroups
nonVacuousProof normaliseForgedToolName normalizeCitationUrl normalizeClaimTokens normalizeCrawlUrl
normalizeDeckSpec normalizeDeclaredDivergences normalizeEgressHost normalizeEntityName
normalizeForLookup normalizeForPosting normalizeForScan normalizeHex normalizeInvariantIds
normalizeLearningPolicy normalizeMediaVaultTenant normalizeModelUsage normalizeObjectiveText
normalizeOmegaDurableTaskJournalRecord normalizeOpenAIBaseUrl normalizePersistedAppProofBundleRecord
normalizeResourceKey normalizeRunControlEventName normalizeRunControlScope normalizeSearchGlob
normalizeSocietyReceiptCarry normalizeSubtaskRole normalizeTokens normalizeWorkflowApprovalReason
normalizeWorkflowRunRecord normalizedEntropy normalizedExactMatchScorer
normalizedOmegaPluginManifestJson normalizedSocietyDebateAnswer noteErasedRecordPlace
noteErasureOwnDeletePlace noteRunInjection nowIso numberedListParser objectiveSimilarity
observationErrorChain observePosterior ollamaEmbeddingDimensions omegaAdaptationPromotionGateToJson
omegaAdaptationSelectionToJson omegaAgentInteractionProtocolSchema omegaAgentSpecSchema
omegaCapabilityRuntimeMeshPlanToJson omegaCodeAgentSessionToJson
omegaCodeWorkerPatchReleaseGateToJson omegaCodeWorkerPrototypeProofToJson
omegaCodeWorkerReplSessionToJson omegaCommandTruncation omegaDelegatedWorkArtifactRecordToJson
omegaDelegatedWorkDispatchPlanToJson omegaDelegatedWorkDispatchPlanToMailboxInputs
omegaDelegatedWorkDispatchRunEvalToJson omegaDelegatedWorkDispatchRunReceiptToJson
omegaDelegatedWorkOrderToJson omegaDelegatedWorkTeamOptimizationMemoryReuseRefusal
omegaDelegatedWorkTeamOptimizationProfileMemoryQuarantineVerdict
omegaDelegatedWorkTeamOptimizationProfileToJson
omegaDelegatedWorkTeamOptimizationProfileToMemoryRecordInput omegaDelegatedWorkerAdapterRecordToJson
omegaDelegatedWorkerSupervisorPoolEvalToJson omegaDelegatedWorkerSupervisorPoolReceiptToJson
omegaDurableTaskCompensationReceiptToJson omegaDurableTaskDueRunReceiptToJson
omegaDurableTaskEpochReceiptToJson omegaDurableTaskJournalRecordToJson
omegaDurableTaskMemoryWriteReceiptToJson omegaDurableTaskRecoveryActionKey
omegaDurableTaskRecoveryExecutionToJson omegaDurableTaskRecoveryPlanToJson
omegaDurableTaskScheduleDueState omegaDurableTaskSchedulePlanToJson omegaDurableTaskScheduleRunKey
omegaDurableTaskStepIdempotencyKey omegaEvidenceDigest omegaEvidenceIntegritySchema
omegaExecutionCompositionAttestationToJson
omegaInteractiveWorkerResponderPolicyOptimizationProfileToJson
omegaInteractiveWorkerResponderPolicyOptimizationProfileToMemoryRecordInput
omegaInteractiveWorkerSessionEvalToJson omegaInteractiveWorkerSessionToJson
omegaInteractiveWorkerTranscriptCompactionToJson omegaLifelongLearningArchitecture
omegaLiveProofSuiteToJson omegaMainWorkerNegotiationToJson omegaNativeRuntimeSessionRecordToJson
omegaNoUiPrototypeHandoffVerdict omegaNoUiPrototypeReadinessConsistencyBlockers
omegaNoUiPrototypeReadinessExpectedFingerprint omegaNoUiPrototypeReadinessToJson
omegaOperationAuthorizationToJson omegaPluginIntegrity omegaPortableFingerprint
omegaPortableProofReceiptFingerprint omegaPortableSemanticTraceFingerprint
omegaProofReceiptRecordToJson omegaProofReceiptSchema omegaProofReceiptToJson
omegaRecoverableWorkerSessionFromInteractiveSession omegaRuntimeAdapterInvocationRecordToJson
omegaRuntimeAdapterInvocationToJson omegaRuntimeAdapterLifecycleRecordToJson
omegaRuntimeAdapterLifecycleToJson omegaRuntimeAdapterManifestRecordToJson
omegaRuntimeAdapterManifestToJson omegaRuntimeAdapterReadinessRecordToJson
omegaRuntimeAdapterReadinessToJson omegaRuntimeAdapterSchema omegaSdkConformanceDigest
omegaSdkConformancePassedFixtureIds omegaSelfLearningLoopEchoBaselinePasses
omegaSelfLearningLoopEchoCandidatePasses omegaSelfLearningLoopEchoEvalMode
omegaSelfLearningLoopReceiptToJson omegaSelfLearningLoopScoringPath
omegaSelfLearningReplayGateToJson omegaShellCommandSegments omegaTraceparent
omegaTrainerResultToJson omegaTransportReadinessVerdictToJson omegaUserConfigPath
omegaWeakTaskTrainingCohortToJson omegaWorkerCommandApprovalToJson
omegaWorkerCommandApprovalTruncation omegaWorkerPatchCaptureToJson
omegaWorkerRecoveryExecutionToJson omegaWorkerRecoveryPlanToJson omegaWorkerRecoveryTransitionKey
omegaWorkerRuntimeAdmissionRecordToJson omegaWorkerRuntimeAdmissionToJson
omegaWorkerRuntimeContractToDelegatedWorkerAdapterManifestInput omegaWorkerRuntimeContractToJson
omegaWorkerRuntimeControlRecordToJson omegaWorkerRuntimeEventToJson
omegaWorkerRuntimeSessionEvalToJson omegaWorkerRuntimeSessionToJson onModelStreamStallRetry
oneActionDeferrals oneLine onlineEvalWorkerDueState ooxmlConnector openAIEmbeddingDimensions
openAIModerationClient openAiApiRefusesTemperature openAiApiSupportsOriginalImageDetail
openCodeWorkerPatchReleaseGate openKuzuLocalConnection openKuzuLocalDatabase openLanceDbConnection
openSqliteVectorDatabase openSupabasePgVectorStore openTemporalContradictionDecision
operationalLessonClassification operationalLessonFingerprint operationalLessonImportance
optInContextRepairPolicyAcrossUsers optOutUntrustedResultScreen optimizeSociety
optionalDependencyInstallCommand optionalDependencyNamespace or outputStep
outputTruncationLimitFromEnv overlappingResources packContext packContextWithRecall
packMultiVectorMatrix packstreamEncode parkedDurableRunRecord parseA2ASseResponses
parseAdversarialVerifyResult parseAgentBlueprint parseAgentBuilderFirstRunEvidencePacket
parseAgentContractPolicy parseAgentDefinition parseAgentFlow parseAgentInteractionProtocolDocument
parseAgentSpec parseAgentWorkflow parseArxivAtomFeed parseAttributes parseBaggage parseBatchScores
parseBoltVersion parseCandidates parseCitedRecheck parseContract parseContractVerificationVerdict
parseCronExpression parseCsv parseCsvDocuments parseDatabaseRows parseDecompositionReply
parseDelimited parseDocumentFile parseDreamDurationMs parseDuration parseEvalSuite
parseExtractionProposal parseFactResolveReply parseFactResolveResponse parseFrameworkBundleManifest
parseFrontmatterYaml parseGBrainMarkdown parseGitHubRemote parseGitNumstat parseGitStatusPorcelain
parseGroundTruthReceipt parseHostPort parseJsonDocuments parseJudgeReply
parseLearningArtifactMaterialization parseLearningArtifactPlan parseMediaArtifactRef
parseMemorySelection parseModelRef parseMultiHopPlan parseOmegaAccessPolicy
parseOmegaAdaptationPromotionGate parseOmegaAdaptationSelection parseOmegaCodeWorkerPatchReleaseGate
parseOmegaCredentialDirectory parseOmegaDelegatedWorkArtifact parseOmegaDelegatedWorkDispatchPlan
parseOmegaDelegatedWorkerAdapterManifest parseOmegaDurableTaskDueRunReceipt
parseOmegaDurableTaskRecoveryExecution parseOmegaDurableTaskSchedulePlan parseOmegaEngineRange
parseOmegaExecutionCompositionAttestationJson parseOmegaInteractiveWorkerTranscriptCompaction
parseOmegaMainWorkerNegotiation parseOmegaOperationAuthorization parseOmegaPluginManifest
parseOmegaPluginRegistry parseOmegaProofReceipt parseOmegaRuntimeAdapterAdmission
parseOmegaRuntimeAdapterDocument parseOmegaSchemaVersion parseOmegaSdkConformanceResults
parseOmegaSelfLearningLoopReceipt parseOmegaTrainerResult parseOmegaTransportReadinessVerdict
parseOmegaVisualProofReceipt parseOmegaWeakTaskTrainingCohort parseOmegaWorkerCommandApproval
parseOmegaWorkerPatchCapture parseOmegaWorkerPatchComparison parseOmegaWorkerPatchPolicyEval
parseOmegaWorkerRecoveryExecution parseOmegaWorkerRecoveryPlan parseOmegaWorkerRuntimeContract
parseOmegaWorkerRuntimeSession parseOtlpHeaders parsePlaybookSkillMarkdown parsePortableMemoryBundle
parseProjectCapabilities parseProposedRoles parsePsqlJson parseReActText parseRealityVerdict
parseRelations parseResolverMarkdown parseRobots parseRows parseSandboxEgressAllowlist
parseSimulationScenario parseSocietyCapabilityMarkers parseTabular parseTraceparent parseTracestate
parseTransferableActionLesson parseTypes parseUnderstanding parseUserSimulationScenario
parseWorkflowEvalSuite parseWorkflowEvalSuiteResultPortable parseYouTubeVideoId parserRunnable
partialJsonParser partitionByTemporalVisibility partitionForOrganizedCompaction
partitionMemoryRecordsByTemporalVisibility patchDurableRunRecord patternCheck
pauseModelStreamFirstByte pdfConnector pdfDictionaryIndirectReference pdfDictionaryNameValue
pdfPageContents pdfPageDescriptors pendingConfirmedActions percentiles permissionManifestFromSkill
persistAutomaticConversationMemoryRecord pick pickNextWorkItem piiCheck piiRedactionMiddleware
pineconeVectorId planContextCompaction planContextRepairPolicyPromotion planContextRepairPolicyWrite
planElasticScaling planExecution planExpiredPurge planFromResolvedDecision planMcpToolBridge
planMemoryRecallSearch planMemoryRetrieval planModelRoutePolicyApplication planModelRoutePolicyWrite
planOmegaDurableTaskRecovery planOmegaDurableTaskSchedule planOmegaSchemaMigration
planOperationalLessonSweep planPolicyPromotion planSocietyDispatch planSpendBudgetCall
planSupersession planTerminalExecCommand planWorkflowCommunicationPolicyMaterialization
planWorkflowCommunicationPolicyPromotion planWorkflowCommunicationProtocolEvolution planWorkflowFork
planWorkflowForkAsync policyFromSelection pollOmegaRuntimeAdapterInvocationStatus
portableMemorySealToJson portableWorkflowEvalSuiteResult preemptProcess pressurePolicy
pressurePolicyForSignals previewAfterCountermeasures previousPolicyVersion
priceAnthropicBatchUsageUsd priceEstimateUsd priceTokensUsd probBetter probeReachable
probeSandboxDocker probeSandboxEgressNamespace probeSandboxNetworkNamespace producerLineagesOverlap
projectCapabilityToolDefinition projectEnvArgs projectModelRequestForProviderToolResultMedia
projectSensitiveEnvArgs projectStatsToEvents projectTurnCoordinatorReceipt
promoteGeneratedOptimizationCandidate promoteGistRescueRanking promoteOptimizerWinnerToRelease
promoteReceipt promoteReplyRanking promotionDecisionAllowsPromotion promptRunnable promptTemplate
promptVersionDiffToJson promptVersionToJson propertyStrength proposeAgentSpecModification
proposeExploration proposeForgeCandidates proposeProceduralInstructions proposeRollback
proposeSocietyRoles proposeToolForGap proposeToolImprovement providerContentText
providerDefaultCosts providerExcludedText providerMessageText providerSupportsToolResultMedia
providerSystemSecretMatches prune pruneCatalogModelEntry pruneTaskSubtree pruneWorkflowThread
prunedWorkflowRunCheckpoints prunedWorkflowRunRecord purgeExpired pythonDefinitions
qdrantDocumentPointId qdrantPointId qualifiedAnswerContent quarantineCorruptFile queryEngineTool
queryFusionStoreSource queryJsonPath questionsAnsweredExtractor queueLearningArtifactReviews
rankPlaybooksByUtility rankRelevance raptorTreeDocs rawTurnSessionId
readAgentReleaseScorecardAlertOutbox readAssociation readAuditChainAnchor
readAuditChainOffsiteWitness readAwsEventStream readBitemporalEnvelope
readCapabilityPackFromDirectory readCapabilityPackFromUrl readCapabilityPackJournalAnchor
readCapabilityPackJournalOffsiteWitness readCapabilityPackJournalWitness
readEffectivePromotionStatus readFileTextShape readForgeRuntimeSpec readHtmlNodes
readJsonFileOrQuarantine readJsonFileSoft readJsonSync readJsonlSync readMemoryProvenance
readMemorySelectionCache readMemoryUsage readOmegaSchemaArtifactKind readOmegaSchemaVersion
readOneKeyGatewayEvidence readPdfObjects readPromotionRollbackMarker readRecordSourceUnit
readRecordSourceUri readRetentionClass readServerSentEventData readSocietyLedger
readSocietyLedgerFromStore readSocietyWorkDirectoryPath readSqlTableSchemas readSubagentModelPolicy
readTranscriptCheckpoint readTranscriptCheckpointState readZipEntries readableSecretEntries
realtimeAudioStreamFromMediaFrames rebuildWorkflowForkInput recall recallAgentLessons recencyFromAge
recheckMemoryDeletionReceipt recombineLineages recommendCountermeasures recommendPersistence
recommendToolOrComposition reconcile reconcileMemory reconcileMemoryLexicalIndex
reconcileReleaseScorecardRemediation reconciliationRunResult reconstructContributions
recordActionEpisode recordAuditChainOffsiteWitness recordBelongsToTenant
recordCodeWorkerPatchConsolidation recordCodeWorkerPatchMerge recordCodeWorkerPatchReviewOutcome
recordIngestSeq recordInteractionTraceToTraceSink recordOperationalLesson recordPlaybookOutcome
recordPlaybookRecall recordTbComponentEvent recordTxDate recordingWebFetchPort
recoverOmegaWorkerSessionsFromArtifacts recoveredDurableRunRecord recoveryRedeliveryId
recursivelySelfImprove redactFindings redactJsonValue redactLivingText redactMemoryOperationContent
redactSecretValuesInText redactSecretsForRendering redactSecretsInJsonObject
redactSecretsInJsonValue redactSecretsInText redactSensitiveExecResult redactSensitiveProjection
redactSensitiveText redactSubgoals redactVerifiedRecord redactVerifiedTreeDocument redactedPreviewOf
redactedSecretMarker referencesGraderPath reflectOnFailedAttempt refreshProviderRequestMask refusal
refusalEnvelopeOf refuseBlockedMemoryWrites regexParser registerBaselineBashTools
registerCapabilityPackSkills registerCodeInterpreterTool registerCorePersonalTools
registerKnownSecretValuesSource registerProjectCapabilities registerRemoteMemoryMirror
registerRemoteSandboxProvider registerTraceEventDetailConsumer registryBaseUrl registryVendorRoute
regressionPackFingerprint regressionPackRecordToJson rehearseContextVersionRepairOptimizationPlan
rehearseMemoryConsolidationApply rehearseMemoryConsolidationUndo reinforce
rejectCodeWorkerPatchReleaseGate rekeyTombstoneAuditEntryIds relativeToRoot
releaseRemediationActionRequiredByPolicy releaseSandboxTempDirectories releaseWorkflowRunClaim
reliabilityFailsFast reliabilityPolicyCanHalt remoteA2aAgent remoteBearerGuard removeOmegaPlugin
removeSocietyWorkDirectoryCopy removeWorkspaceContainers renderAgentDefinition renderAppHtml
renderCapabilityRefusal renderCitation renderCitations renderCompactionTranscript
renderCompiledPageMarkdown renderContextPack renderDatabaseValue renderDeckHtml
renderEpisodeSummaryText renderFencedContextPack renderLivingMemoryBrief renderMemoryContext
renderMeshInbox renderMetacognitionRequest renderModelsDevOtherProtocols
renderModelsDevProvidersModule renderMultiHopResolvedFacts renderMultiHopSynthesisContext
renderOmegaSdkBindingFiles renderOmegaSdkCodegenFiles renderPlaybookAsSkillMarkdown
renderPlaybookRecordContent renderPromptVersion renderReActToolPrompt renderRow
renderSocietyChildHandoffs renderSql renderSurfaceFact renderTbDiagnosisReport
renderToolSkillSummary renewWorkflowRunClaim repairJsonlTailSync repairMemoryEventLog
repairMemoryHeldTenantIds repairToolPairing replaceWithWindow
replayAgentReleaseScorecardAlertOutboxEntry replayOmegaDurableTaskEpoch reportManagedSandboxMeter
reportMemoryHeldTenantIds reportModelStreamEvent reportToolProgress reportedUsageForSpendResponse
reportsPhysicalErasureResidual reprioritizeSkillRecord reproduceSurvivor
reprojectMultiHopResolvedFacts requestLimitRefusal requestStopAgentProcessTree requireArtifacts
requireDocumentBinding requireOptionalExport requireToolJournal requireVertexCredentialsPath
requiredModalitiesForRequest requiredPermissionsForBuiltInTools requiresToolPermissionGrant
rerankVisualCandidates researchGenerator researchSkepticInstructions reservedBuiltInToolNameReason
resetKnownSecretValuesSourcesForTests resetRemoteSandboxProvidersForTests
resetSandboxDockerProbeForTests resetSandboxNetworkNamespaceProbeForTests
resolveA2AAgentCardTrustProviders resolveAgentContractPolicy resolveAgentReleasePolicy
resolveAliases resolveAllowedServer resolveAsOf resolveAskAgentLimits resolveAudioPathAnnotation
resolveAwsCredentials resolveAwsRegion resolveBarMemMultiHop resolveBrowserContentScreen
resolveBudget resolveCarriageReturnFrames resolveClthFusionConfigFromEnv
resolveComparativeVisualRecall resolveContextRepairPolicy resolveDeckTheme
resolveDefaultBuilderModel resolveDefaultMemoryEmbedder resolveDefaultMemorySelector
resolveDefaultTraceSink resolveDefaultTraceSinkDetail resolveDefaultWebSearchPort
resolveDeploymentIdentity resolveDeterministicValidDates resolveEnvProxyUrl
resolveExtractedFactClaims resolveFanOutConcurrency resolveFanOutPolicy resolveFutureAgiTraceSink
resolveFutureAgiTracingConfig resolveInsideRoot resolveLedgerPathForOffsiteWitness
resolveLivingTenant resolveManagedTaskOwner resolveMemoryConnector resolveMemoryContradiction
resolveMemoryGraphSearchOptions resolveMemoryLexicalSearchOptions resolveMemoryReadLog
resolveMemoryRetrievalPlan resolveMemorySelectionRerank resolveMemoryStoreWriteGate
resolveMemoryStrategyRequest resolveMemoryTenancy resolveMemoryVectorSearchOptions
resolveMemoryVectorSource resolveModelCapabilities resolveModelStreamStallLimits
resolveModelTransportRetryPolicy resolveMultiHopFacts resolveObservationalMemoryOptions
resolveOmegaConnectors resolveOmegaCredentialPrincipal resolveOmegaPluginAvailability
resolveOmegaPluginMcpServers resolveOmegaPluginPlaceholders resolveOmegaSecretReference
resolveOmegaSelfLearningLoopEvaluator resolveOmegaVaultSecretPaths resolveOneKeyGateway
resolveOpenAIApiMode resolveOtelEgressFromEnv resolveOutputTruncationLimit
resolvePidBudgetControllerOptionsFromEnv resolveQuorumRequirement resolveRankTies
resolveRecalledFacts resolveReleaseRemediationPriority resolveReliabilityDisposition
resolveRoutedProvider resolveSandboxNetworkConfinement resolveSandboxProvider
resolveSandboxShellConfinement resolveSearchProvider resolveSelection
resolveSocietyFanOutConcurrency resolveSocietyMemberWorkDirectoryOptions resolveSocietyRoles
resolveSpeculation resolveStoreEmbedder resolveStoreLexicalRecall resolveStoreSelectionCache
resolveStoreSelector resolveSubagentModel resolveSupabaseConnectionString resolveSurfaceOrganPosture
resolveTemporalContradictionDecision resolveTemporalDecayConfig resolveTracesUrl
resolveTrajectServerUrl resolveVertexCredentialsPath resolveVideoPathAnnotation
resolveWorkspaceArtifactHarvestOptions resourcesOverlap responsesTransportFlags
restampGraphFingerprint restoreAgentProcessKernel restoreFileTextShape restoreReadOnlyPath
restoreRecordedOmegaPluginManifest restoreSnapshotFiles resumeNamedTeam retireContextRepairPolicy
retireSpecialist retractAutomaticConversationMemoryRecord retryAfterMsFromHeaders
retryAgentProcessFrom retryIfErrorType returnWithProof reviewCommunicationTrace
reviewContextRepairPolicyRecord reviewLearningSkillHardening reviewLearningSkillPromotion
reviewMcpToolBridgeIntakeRecord reviewModelRoutePolicyRecord reviewWorkflowCommunicationPolicyRecord
reviewerToJson reviseTaskNode rewardForCapability rewardFromResultJson rewardThresholdScorer
richMemoryConnectors ripgrepFileListArgs robotsAllows rollback
rollbackAgentReleaseA2ATrustRepairQualityPolicyApplication rollbackAgentSpecModification
rollbackCapabilityPackAppliedFiles rollbackConsolidation rollbackDreamCycle
rollbackFileMemoryConsolidationBatch round routeRequestBodyLimitBytes routedFetch runAgent
runAgentReleaseDeploymentDriftSweep runAgentReleaseOnlineEvalWorkerCycle runAllHostedLiveConformance
runAllHostedLiveConformanceCommand runAppProofBundleDriftWorkerCycle
runBarMemReconstructiveRetrieval runBatch runBatchAsCompleted runBayesianPopulationImprovement
runBodyCycle runBrowserSessionConformance runBuildLoop runCancelledReplyText runConsolidationCycle
runContainer runControlReasonProblem runControlRecord runControlRefusal runCreatorLint runCurrentDay
runDeployedAgentCycle runDiscoveryLoop runDistributedRsi runDreamCycle
runDueOmegaDurableTaskSchedules runElasticSociety runEmergencyStoppedText runEvolutionaryRound
runExecutableContractVerification runExecutedRealityGate runExperiment runForgeLoop runForgedTest
runForgedTestInProcess runForgedTestInSandbox runGovernedCommand runGradedSelfImprove runHeldOutEval
runHeldWhileStoppedText runHierarchicalGoalRsi runImprovementCycle runInjectionEscalationReason
runInjectionTaint runLivingReconciliation runLocalRsi runMemoryConsolidationCycle runMemoryDoctor
runMemoryMaintenance runMemoryMaintenanceIfDue runMemoryStoreConformance runModelGradedEval
runModelProviderConformanceKit runModelProviderSmokeProof runModelRoutePolicyDriftWorkerCycle
runMultiGoalRsi runNamedTeam runOmegaDurableTaskEpoch runOmegaPortableTraceReplay
runOmegaPortableTraceReplayFromArtifactSpec runOmegaSelfLearningLoop runOmegaSelfLearningReplayGate
runOmegaVoiceTurn runOmegaWorkerRuntimeSession runOrgKnowledgeBenchmark runOutcomeCounts
runOutputFileBytes runOutputFileListing runOutputFiles runOutputToJson runPass runPerAgentRsiCycle
runPostRunAgentSpecSelfImprovement runProof runRealtimeRoomConformance runRecordStopReason
runResumedText runRsiFrontierBenchmark runRsiGoal runRsiPortfolio runSandboxConformance
runSemanticConsolidationCycle runSessionIds runSleepDaemon runSociety runSocietyCapabilityTests
runSocietyFractalScaleBenchmark runSocietyTree runStoppedText runTablePlan runTenantLeaseConformance
runTrajectDreamingCycle runTrajectEvalCase runTransportConformance runUnderstanding
runVendorBridgeConformance runVerifiedTaskTree runWideResearch runWithColdInitRetry
runWithContextRepairPolicies runWithScopedTools runWorkingText runX3CustodyAuditSuite runnableBranch
runnableLambda runnableParallel runnablePassthrough runnableSequence
runtimeAdapterToConnectorDefinition runtimeFailureError runtimeSessionCommunicationEvalToJson
s3ObjectStorageClient s3VectorsVectorKey safeScratchPath sameSocietyWorkDirectoryEntry sameTenancy
sampleBetaPosterior sandboxExecutePort sandboxNetworkFix sandboxNetworkFixParts
sandboxNetworkRefusedError sandboxPolicyForNetworkNoneHost sandboxShellConfinementUnavailableError
sandboxStdinDigest sanitizeDescriptor sanitizeFeedKey sanitizeHtml sanitizeProtectedSubgoal
sanitizeProtectedSubgoals sanitizeSubmitFields satisfiesOmegaEngine saveClaimedWorkflowRun
saveMemoryPromotionQueueState saveProceduralPlaybook scanPdfObjects scanPoison scanSecretsAndPii
scanTopLevel schemaExtractor schemaTripletExtractor scopeContains scoreCapabilityFit
scoreInformationGain scoreLineSalience scoreMediaQuality scoreMemoryEvent scoreMoatCompounding
scoreTemporalDecay scoreTemporalDecayForMetadata scorerEvaluator screenBrowserContent
screenLearningItemWrite screenMemoryRecordFactWrite screenMemoryRecordWrite screenToolResultSecrets
screenUntrustedToolResult scrubRefusalText scrubRunControlReason scrubTrajectPiiDeep
sealSelfImproveReceipt searchAdmittedMemory searchMemoryRecords searchMultimodalMemory
searchProviderById searchTools seatbeltNetworkOnlyProfile seatbeltNetworkRules secondsText
secretFingerprint secretValueShape secretValueSpellings secretValueSpellingsOf
secretValueSpellingsWithPercentForm secretsCheck seedMemoryStoreExact seedSociety
segmentOmegaUtterances selectBid selectEntries selectFidelity selectInterpretation
selectMcpToolBridgeIntakeRecord selectMemoryCandidates selectModelRoutePolicyRecord
selectMultiHopBridge selectNegativeLearningEntries selectNode selectOmegaAdaptationMode
selectPackCandidates selectPackCandidatesFrom selectPolicyVersionsToSupersede selectPreemption
selectRecombinationPair selectRobustWinner selectSurvivors selectTeacher selectToInvest
selectWorkflowCommunicationPolicyRecord selectionForRole selfImproveAgentSpec sensitiveCaptureLimit
sensitiveEnvironmentRecord separatorsForLanguage serializePortableMemoryBundle serveMcpHttp
serveMcpStdio serviceContainerName setDefaultMemoryEmbedderSource setDefaultMemorySelectorSource
setDefaultToolJournal setOmegaPluginEnabled setSandboxEgressNamespaceProbeForTests
setTracestateEntry settleRealtimeSessionSpend settleSpendBudgetCall shannonEntropy shardForKey
sharedMemoryLeaseReviewToJson sheetGenerator shellCommandName shellCommandWriteTargets
shellCommandWritesFiles shellWriteEffectsAreKnown shingleJaccard shingles
shouldDeferParallelMutations shouldRun shouldTick shq signAwsRequestV4 signPcaeCertificate
signRemoteControlDeviceRequest signaturesEqual similarityCutoff simulatePromotion simulationScenario
simulationScenarioFingerprint simulationScenarioRecordToJson siteGenerator skillArtifactFingerprint
skillSigningKeyFingerprint skillToolCapabilityNeeds snapshotProtectedPaths
snapshotSocietyWorkDirectory snapshotWorkspaceFingerprints sniffContent sniffDelimiter
sniffMediaType societyAnswerQualification societyAnswerQualificationToJson societyCannotAskNote
societyCapabilityDigest societyCapabilityMarkerInstruction societyCapabilityTool
societyCriterionExactClaims societyCriterionIsMachineCheckable societyExecutorAskNote societyFitness
societyPlanReviewEventMetadata societyPlannerMembers societyPlannerSystemPrompt
societyReceiptCarryToJson societyRequiredOutputsVerifier societyResourcesOverlap
societyWorkIdempotencyKey sortedAgentReleases sortedAppProofBundleRecords sortedEvalRunRecords
sortedEvalSuiteRecords sortedSimulationScenarioRecords sortedWorkflowEvalRunRecords
sortedWorkflowEvalSuiteRecords sourceDiversityGate sourceDiversityGateReceipt
sourceDiversityRevisionInstruction sourceDiversityUnresolvedReceipt sourceExtensionOf sourceStemOf
sourceText spawnCommandExec specRunFinalStateCheck specRunTemplateExampleChecks
spendBudgetDecisionToJson spendBudgetLedgerForProvider spillCommandOutput spliceBehindAnchors
splitAtomicStatements splitCodeRecursive splitDocuments splitDocumentsByTokens
splitDocumentsSemantically splitFrontmatter splitHierarchical splitHtmlByHeaders splitJson
splitJsonText splitMarkdownByHeaders splitOmegaShellCommandSegments splitPostgresConnectionPassword
splitSentenceWindows splitTextByCharacter splitTextByTokens splitTextRecursive splitTextSemantically
splitterTransformation sqlQuestionPrompt sqlTableRetrievalTool sqliteVectorTablePrefix
sqliteWorkflowNodeCache stableKeyHash stampGeneratedArtifact stampMemoryProvenance
stampOmegaSchemaVersion standardSchemaParser steerRun stemLexicalToken stopOfTransition
streamA2ASseResponses streamModelResponse streamOmegaVoiceTurn streamRealtimeMediaFrameSpeechInput
streamRun streamWorkflow stripBoilerplate stripProviderCredentialEnv stripQuotedDataHeredocBodies
stripTombstoneAuditMarks stripUrlQuery structuredOutput structuredResponsesModel
structuredRowDeadlineAuditInstruction structuredRowEvidenceGate structuredRowEvidenceGateReceipt
structuredRowEvidenceRevisionInstruction structuredRowEvidenceUnresolvedReceipt
structuredRowMappingAuditReceipt structuredRowMappingRevisionInstruction
structuredRowMappingUnresolvedReceipt structuredRowRetrievalProgress structuredUnifiedDiff
subSocietyNodeSolver subagentRunResultToJson subagentSessionRecordToJson
subagentSessionReplayComparisonToJson subagentSessionReplayToJson
subscribeBrowserRealtimeMediaCapture subtaskRoleAffinity subworkflowStep
summarizeA2AAgentCardTrustProviderRotationAlertDeliveryPlan
summarizeA2AAgentCardTrustProviderRotationAlertDispatchResult
summarizeAdaptiveWorkflowCommunicationOptimization summarizeAgentBlueprintBuild
summarizeAgentContract summarizeAgentContractDiff summarizeAgentContractPolicyResult
summarizeAgentContractReadiness summarizeAgentContractVersion
summarizeAgentDeploymentAdapterReadiness summarizeAgentMailboxDelivery summarizeAgentMailboxSession
summarizeAgentOrchestrationPlan summarizeAgentOrchestrationReceipt summarizeAgentProcess
summarizeAgentReleaseA2ATrustRemediationPlan summarizeAgentReleaseA2ATrustRemediationRecovery
summarizeAgentReleaseA2ATrustRemediationRecoveryRehearsal
summarizeAgentReleaseA2ATrustRemediationRecoveryRollbackApplication
summarizeAgentReleaseA2ATrustRemediationRecoveryRollbackRehearsal
summarizeAgentReleaseA2ATrustRepairQualityPolicyApplication
summarizeAgentReleaseA2ATrustRepairQualityPolicyPlan
summarizeAgentReleaseA2ATrustRepairQualityPolicyRollback
summarizeAgentReleaseA2ATrustRepairQualityTrend summarizeAgentReleaseAppProofPromotionDelta
summarizeAgentReleaseContextDriftRemediationPlan
summarizeAgentReleaseDeploymentDriftAlertDeliveryPlan
summarizeAgentReleaseDeploymentDriftAlertDispatchResult summarizeAgentReleaseDeploymentDriftHistory
summarizeAgentReleaseDeploymentDriftReport summarizeAgentReleaseDeploymentDriftSweep
summarizeAgentReleaseOnlineEvalWindow summarizeAgentReleaseOnlineEvalWorkerRun
summarizeAgentReleaseOperationalTradeoffRemediationPlan summarizeAgentReleaseRecord
summarizeAgentReleaseScorecard summarizeAgentReleaseScorecardAlertDeliveryPlan
summarizeAgentReleaseScorecardAlertDispatchResult summarizeAgentReleaseScorecardComparison
summarizeAgentReleaseScorecardHistory summarizeAgentReleaseSharedMemoryLeaseRemediationPlan
summarizeAgentReleaseShipCockpitRouteDispatchRemediationPlan
summarizeAgentReleaseSocietyGovernanceRemediationPlan
summarizeAgentReleaseTeamProtocolRemediationPlan summarizeAppProofBundleComparison
summarizeAppProofBundleDriftAlertDeliveryPlan summarizeAppProofBundleDriftAlertDispatchResult
summarizeAppProofBundleDriftHistory summarizeAppProofBundleDriftWorkerRun
summarizeAppProofBundleRecord summarizeArchitectureGraphProposalQueueRecord
summarizeCapabilityPackActivationEvidence summarizeCapabilityPackCommandReport
summarizeCapabilityPackInstallPlan summarizeCapabilityPackInstallRecord
summarizeCapabilityPackManifest summarizeCapabilityPackProvenanceAttestation
summarizeCommunicationTrace summarizeContextPack summarizeContextRepairPolicyRecord
summarizeContextVersionRecord summarizeContextVersionRepairComparison
summarizeContextVersionRepairOptimizationPlan summarizeContextVersionRepairPolicyApplication
summarizeContextVersionRepairRehearsal summarizeDelegatedWorkSession
summarizeDeploymentHealthCheckResult summarizeDocuments summarizeDurableRun summarizeEpisodeMessage
summarizeEvalRunRecord summarizeEvalSuiteRecord summarizeEvalSuiteResult summarizeExperiment
summarizeGeneratedOptimizationResult summarizeGroundTruthReceipt summarizeHistoryMiddleware
summarizeHumanActions summarizeInteractionContent summarizeLearningArtifactReviewRecord
summarizeLearningGenealogy summarizeLearningReleaseChecklistItemRecord
summarizeLearningRunbookEntryRecord summarizeLearningSkillRecord summarizeLifelongRetention
summarizeManagedAgentSpec summarizeMcpToolBridgeIntakeRecord
summarizeMemoryConsolidationApplyRehearsal summarizeMemoryConsolidationApplyResult
summarizeMemoryConsolidationCycleResult summarizeMemoryConsolidationReceipt
summarizeMemoryConsolidationRollbackApplyResult summarizeMemoryConsolidationUndoRehearsal
summarizeMemoryDeletionReceipt summarizeMemoryProvenance summarizeMemoryRestCyclePressure
summarizeModelRoutePolicyDriftWorkerRun summarizeModelRoutePolicyRecord
summarizeOmegaAdaptationPromotionGate summarizeOmegaAdaptationSelection
summarizeOmegaCapabilityRuntimeMeshPlan summarizeOmegaCodeAgentSession
summarizeOmegaCodeReviewReceipt summarizeOmegaCodeWorkerPatchReleaseGate
summarizeOmegaCodeWorkerPrototypeProof summarizeOmegaCodeWorkerReplSession
summarizeOmegaDelegatedWorkDispatchPlan summarizeOmegaDelegatedWorkDispatchRunEval
summarizeOmegaDelegatedWorkDispatchRunReceipt summarizeOmegaDelegatedWorkOrder
summarizeOmegaDelegatedWorkTeamOptimizationProfile summarizeOmegaDelegatedWorkerSupervisorPoolEval
summarizeOmegaDelegatedWorkerSupervisorPoolReceipt
summarizeOmegaInteractiveWorkerResponderPolicyOptimizationProfile
summarizeOmegaInteractiveWorkerSession summarizeOmegaInteractiveWorkerSessionEval
summarizeOmegaInteractiveWorkerTranscriptCompaction summarizeOmegaLiveProofSuite
summarizeOmegaMainWorkerNegotiation summarizeOmegaMergeReconciliationReceipt
summarizeOmegaNativeRuntimeSessionRecord summarizeOmegaNoUiPrototypeReadiness
summarizeOmegaOperationAuthorization summarizeOmegaProofReceiptStatus
summarizeOmegaRestCycleConsolidation summarizeOmegaSdkConformanceResults
summarizeOmegaSecretLeasePolicyEvaluation summarizeOmegaSelfLearningLoopReceipt
summarizeOmegaSelfLearningReplayGate summarizeOmegaTransportReadinessVerdict
summarizeOmegaWeakTaskDatasetRow summarizeOmegaWeakTaskTrainingCohort
summarizeOmegaWorkerCommandApproval summarizeOmegaWorkerPatchCapture
summarizeOmegaWorkerPatchComparison summarizeOmegaWorkerPatchPolicyEval
summarizeOmegaWorkerRecoveryExecution summarizeOmegaWorkerRecoveryPlan
summarizeOmegaWorkerRuntimeAdmission summarizeOmegaWorkerRuntimeSessionEval
summarizeOmegaWorktreeLease summarizeOmegaWorktreeLeaseConflictEval
summarizeOmegaWorktreeScopeHandoffEval summarizeOptimizationResult summarizePermissionGrant
summarizePermissionRequest summarizePersonalAgentProcess summarizePromptVersion
summarizeRegressionPackRecord summarizeRuntimeSessionCommunicationEval
summarizeShipCockpitRouteDispatchCommunicationOptimization summarizeSimulationResult
summarizeSimulationScenarioRecord summarizeSocietyLedger summarizeTbFailureModes
summarizeTenantLeaseConformance summarizeTraceLearningTrend summarizeTraceTrendRemediationPlan
summarizeWorkflowCommunicationPolicyRecord summarizeWorkflowDispatchPolicyPromotionReceipt
summarizeWorkflowEvalRunComparison summarizeWorkflowEvalRunRecord summarizeWorkflowEvalSuiteRecord
summarizeWorkflowEvalSuiteResult summarizeWorkflowOptimizationResult summarizeWorkflowRunLineage
summarizeWorkflowRunRecord summaryExtractor supermemoryContainerToTenant supersedePolicyRecord
supersededAgentMailboxDeliveryIds supersededMemoryIds supportedImageMime supportsDurableReadBack
supportsExistingSessionWorkspace supportsIsolatedVerificationAttempts supportsMachineEnumeration
supportsMemoryBlockErasure supportsMemoryHeldTenantIdRewrite supportsMemoryOperationRedaction
supportsMemoryTombstones supportsPooledWorkspaceClaim supportsSensitiveEnvironment supportsServices
supportsSessionWorkspace supportsWorkspaceAdoption supportsWorkspaceAdoptionEpoch
supportsWorkspaceAllocationCleanup supportsWorkspaceAllocationRecovery
supportsWorkspaceCleanupRecovery supportsWorkspaceFreeze supportsWorkspacePause
surfaceOrganPostureFromWiring surfaceOrganPostureIsFlagship
surfaceParityAttestationFromExecutionComposition suspendableTool sweepLegacyOperationalLessons
sweepUnreachableChildRows syncForgedToolsIntoRegistry synthesizeResponse syntheticQaToJsonl
syntheticQaToRetrievalPairs syscallForToolCall tabularConnector takeMemoryDialogueGroups task
taskSignature tbComponentForTraceKind tbEventsFromTrace tbReflectionHintToBridgeHint teamProtocol
teeWithDefaultTraceEgress temporalDecayIsMonotoneDecreasing temporalMs temporalVisibilityOfMetadata
tenantKeyOf tenantLeaseDuration tenantLeaseIdentifier tenantLeaseInstant tenantLeaseToken
terminalExecArgumentsNeedShell terminalExecShellLineRefusal terminalExecSpawnArgv textConnector
textMention textOfContent textPart thompsonAllocate thompsonPick tierMeetsFloor
tightenApprovalPolicy timeout titleExtractor toAnthropicMessages toAntiTheaterPolicy toArtifactRef
toCsv toFutureAgiTraceRequest toManagedAgentSpec toOpenAIMessages toOpenTelemetryGenAIExport
toOpenTelemetryGenAISpans toOtelSpans toOtlpWireId toPageSlug toPgVectorWhere toQdrantFilter
toSkillSlug toToolName todoListMiddleware tokenBudget tombstoneAuditEntryFields tool
toolCallLimitMiddleware toolFailureEvidenceFromRun toolHealthRecordToJson toolHintsCount
toolIsMutating toolJournalRequired toolJournalSource toolMemoryRecord toolRetryMiddleware
toolScopeHintsCount toolSelectionMiddleware toolStep touchesGraderPath traceEmbeddingRequest
traceEvent traceEventDetail traceEventSpanId traceIsSampled traceRetriever trackModelFetch
transcriptCheckpointPath transientModelErrorClass transitionOmegaWorktreeLease trimHistoryMiddleware
trimMessages trimResolvedFacts tryParseWorkflowEvalSuiteResultPortable turbopufferVectorNamespace
typeGap unifiedDiff uniqueBy unknownModelCapabilitySet unknownModelMessage unknownSurfaceFact
unmetQuorumMinimums unregisterRemoteMemoryMirror unsupportedModalities untrustedResultSource
updateMemoryBlock updateWorkflowState upsertForgedToolRecord upsertOmegaPlugin urlLooksLikeLogin
urlPlaceholders useConversationFactWriteGate validateAgainstSchema validateAgentBlueprint
validateAgentInteractionProtocolDocument validateAgentSpec validateAgentWorkflow
validateAppArmorProfile validateConfig validateCron validateEditedSocietyPlan
validateEvaluationResult validateFilterExpr validateGoalStackSnapshot validateGroundTruthReceipt
validateMachineSpec validateModelSelection validateNodeHeartbeat validateOmegaProofReceipt
validateOmegaRuntimeAdapterDocument validateOmegaVisualProofReceipt validateOrganHook
validateSeccompProfile validateSensitiveEnvironment validateToolUseBehavior validatedMaxOutputBytes
validatedMemorySelectionPolicy vendorToolChoiceNoneOptions verifiablyDeleteMemories
verifiablyDeleteMemory verifiablyEraseMemoryBlock verifiablyEraseMultimodalMemory
verificationEvidenceUnobtainable verifyA2AAgentCardSignatures
verifyA2AAgentCardSignaturesWithTrustProviders verifyA2APushNotification verifyAcceptance
verifyAgainstSpec verifyArtifactShareChain verifyArtifactShareReceipt
verifyCapabilityPackAppliedFiles verifyCapabilityPackIntegrity
verifyCapabilityPackProvenanceAttestation verifyCommand verifyManagedRoutingModel verifyMediaBytes
verifyMemoryChainAcrossReanchors verifyMemoryOperationChain verifyMemoryReviewChain
verifyOmegaAuditLogChain verifyOmegaEvidenceIntegrity verifyOmegaSkillArtifact
verifyOmegaSkillArtifactSet verifyPcaeCertificateSignature verifyPortableMemoryBundle
verifyPortableMemoryRecall verifyPromotionChain verifyProofPack verifyRemoteControlDeviceRequest
verifySelfImproveReceiptChain verifySocietyCriterionReceipt verifySynthesis versionGateReceipt
vertexAnthropicBaseUrl vertexEmbeddingDimensions vertexGeminiProviderId
vertexVectorSearchDatapointId vertexVectorSearchLiveSpec vertexVectorSearchVectorDatapointId
videoGenerator videoPart viewCommandOutput visionOcrParser vizGenerator voyageEmbeddingDimensions
waitExponential waitFixed waitStep waiterUnmatchedEvent warmPoolKey watsonxEmbeddingDimensions
weakTaskCohortHoldoutSplit weakTaskCohortToTrainingExport weakTaskDatasetRowFromLearningExperience
weakTaskDatasetRowToJson weakTaskDatasetRowsFromLearningExperiences weakTaskDatasetToJsonl
weakTaskRowsFromCuriositySeeds weakTaskTrainingCohortFromLearningExperiences weaviateClassPrefix
weaviateObjectId webFetchRequestUrl webRequestSignal weightedFusion wilson95Interval
windowFileContent withAcceptedVerificationUnavailable withAgentToolModelObservers
withAskAgentHandleScope withBitemporalEnvelope withBodyCycle withBuiltInToolIdentity withCustomSpan
withDeclinedWriteEnforcement withDefaultModelOutputAllowance withEmbeddingCache withFileLock
withFileMutationLock withFileStoreLock withFixingParser withHiddenSecretFields withIngestSeq
withMemoryAnswerTimeSelection withMemoryRunClock withMemorySelectionCache
withMemorySelectionDeadline withMemoryUsage withMiddlewareTools withModelDispatcher
withModelFallback withModelFallbacks withModelProviderOperationDeadline withModelRateLimit
withModelResponseCache withModelStreamForward withModelTransportRetryObserver
withOmegaEvidenceIntegrity withRealtimeSpendAccrual withRefusedRetry withRetentionClass
withRetryParser withSandboxFileLock withSemanticIndex withSemanticResponseCache withSpecialistRoles
withStepRetry withStreamWriterScope withTextToolCalling withToolChoiceNoneRecovery
withToolNodeProgress withTracePayloadRedaction withVendorToolChoiceNoneRecovery withWebDeadline
withWorkflowCommunicationOptimizationProfile withdrawTemporalContradictionDecision
witnessCapabilityPackJournalHeight witnessCapabilityPackJournalHeightOffsite workflowApprovalQueue
workflowApprovalRequest workflowCheckpointKeyRing workflowCommunicationOptimizationJudges
workflowCommunicationPolicyFingerprint workflowCommunicationPolicyRecordToJson
workflowDispatchPolicyPromotionReceiptToJson
workflowDispatchPolicyPromotionReceiptToMemoryRecordInput
workflowDispatchPolicyPromotionReceiptToMemorySeed workflowEdge workflowEvalRunRecordToJson
workflowEvalSuiteFingerprint workflowEvalSuiteRecordToJson workflowEvalWorkflowFingerprint
workflowEvent workflowGraphFingerprint workflowInterrupt workflowLoopCeiling workflowLoopEdge
workflowLoopGraph workflowLoopRouting workflowNodeCacheFromByteStore workflowRunAgentRuns
workflowRunApprovalPath workflowRunApprovalRequests workflowRunBreakpointPause workflowRunCheckpoint
workflowRunCheckpointsThrough workflowRunClaimId workflowRunClaimIsExpired workflowRunContinuations
workflowRunDisplayStatus workflowRunEvidence workflowRunExpiresAt workflowRunExpiryMark
workflowRunHasActiveClaim workflowRunLineageRunIds workflowRunMetadataWithoutClaim workflowRunRecord
workflowRunStoreToolJournal workflowRunsPastExpiry workflowStateHistory workflowThreadPruneKeep
workflowThreadState workflowThreadStateHistory workflowToMermaid workflowWithSendInstances
workspaceIsHostVisible workspaceSupportsExecHarvest writeAcceptedConversationFacts
writeAuditChainAnchor writeFileAtomicSync writeFileAtomically writeFileExclusively
writeInstitutionalMemory writeJsonAtomicSync writeJsonFileGuarded writePendingTranscriptCheckpoint
writeTranscriptCheckpoint writeTranscriptCheckpointOrganActivation writtenPathArg xmlParser
youtubeWatchPageSource zipPackageMediaType
```

</details>

<details>
<summary>@future-agi/omega-sdk 1.4.2 — 34 root runtime names, 3 package entry points</summary>

**Package entry points** (`package.json` → `exports` keys; `.` is the root):

```text
. ./langgraph ./react
```

**Root ESM value exports** (sorted, whitespace-separated):

```text
Client DeploymentClient DeploymentClientError FleetClient FleetClientError HarnessSdkError
PUBLIC_SDK_VALUE_EXPORTS PromptCompileError RealtimeRoomError RemoteAgentError RemoteDefaultSetError
SandboxError agent asTool compilePrompt connect createFleetClient createOmega createRunStreamStore
defineHarness evaluate isFleetClientError isHarnessSdkError isRealtimeRoomError isRemoteAgentError
regionalBaseUrl remoteGraph runAgent setTraceSink toManagedAgentSpec tool traced withTraceSink
wrapOpenAI
```

</details>

<details>
<summary>@future-agi/omega-memory 1.4.2 — 1468 root runtime names, 25 package entry points</summary>

**Package entry points** (`package.json` → `exports` keys; `.` is the root):

```text
. ./backends ./barmem ./conformance ./dreaming ./eval ./event-log ./extract ./graph ./guards
./ingest ./lexical ./living ./machinery ./mgmt ./multimodal ./ontology ./quarantine ./rank ./read
./service ./stores ./strategy ./temporal ./types
```

**Root ESM value exports** (sorted, whitespace-separated):

```text
ABSTENTION_EVIDENCE_SUBSETS ABSTENTION_PHRASE ABSTENTION_POPULATION_PROVENANCE
ABSTENTION_SELECTION_RULE ABSTENTION_SELECTION_RULE_2026_08_03 ACTION_EPISODE_TAG ACTR_ASSOCIATIVE_S
ACTR_DECAY AS_OF_GATE_WITHDRAWN ATOMIC_RECORD_VERSION AWS_EMPTY_PAYLOAD_SHA256 ActionEpisodeLedger
AzureAISearchMemoryStore BM25_B BM25_K1 BOLT_MAGIC BOLT_REQUEST BOLT_RESPONSE Bm25MemoryBackend
BoltChunkReader CHARS_PER_TOKEN CHUNKING_FOREIGN_WORKSPACE CHUNKING_PRIMARY_WORKSPACE
CITED_RECHECK_PROMPT CONFLICTS_WITH_RELATION CONFLICT_RESOLUTION_RULE
CONFLICT_SELECTION_RULE_2026_08_08 CONNECTIVE_VERB_TOKENS CONSOLIDATED_FROM_KEY
CONSOLIDATION_CYCLE_KEY CONVERSATION_RAW_VERSION CQL_OPCODE CassandraMemoryStore
CausalMemoryCreditEngine ChromaMemoryStore CogneeCompat ColVisionStage1Adapter CqlFrameParser
CqlServerError DATABRICKS_RECORD_COLUMNS DATABRICKS_VECTOR_COLUMNS DEFAULT_ACCESS_BOOST_WEIGHT
DEFAULT_BOILERPLATE_MIN_CHARS DEFAULT_BOILERPLATE_MIN_PAGES DEFAULT_BOILERPLATE_THRESHOLD
DEFAULT_CITATION_BOOST DEFAULT_CONSOLIDATION_SIMILARITY DEFAULT_COVERAGE_POOL
DEFAULT_COVERAGE_WEIGHT DEFAULT_CRAWL_DELAY_MS DEFAULT_CRAWL_MAX_DEPTH DEFAULT_CRAWL_MAX_PAGES
DEFAULT_CRAWL_USER_AGENT DEFAULT_CROWDING_PENALTY DEFAULT_DREAM_COST_PER_1K_TOKENS_USD
DEFAULT_DREAM_CRON DEFAULT_DREAM_IDLE_AFTER_MS DEFAULT_DREAM_LOCK_TTL_MS DEFAULT_DREAM_MAX_COST_USD
DEFAULT_DREAM_MAX_TOKENS DEFAULT_DURABLE_HALF_LIFE_MS DEFAULT_EMBEDDING_WEIGHT
DEFAULT_EVENT_TIME_RESOLUTION DEFAULT_EVIDENCE_WEIGHTS DEFAULT_FEED_MAX_DOCUMENTS
DEFAULT_FUSION_TIES DEFAULT_GEMINI_EMBEDDING_MODEL DEFAULT_GEMINI_MULTIMODAL_MODEL
DEFAULT_GEMINI_VISUAL_RERANK_MODEL DEFAULT_GRAPH_DEPTH DEFAULT_GRAPH_HOP_DECAY
DEFAULT_GRAPH_MAX_ENTITY_SHARE DEFAULT_GRAPH_MIN_ENTITY_SUPPORT DEFAULT_GRAPH_WEIGHT
DEFAULT_IDLE_HALF_LIFE_MS DEFAULT_INGEST_IMPORTANCE DEFAULT_JACCARD_THRESHOLD DEFAULT_LEXICAL_WEIGHT
DEFAULT_LIVING_BRIEF_MAX_TOKENS DEFAULT_MAX_ENTITIES_PER_EVENT DEFAULT_MAX_ROW_CHARS
DEFAULT_MAX_TOKENS DEFAULT_MAX_UNUSED_DAYS DEFAULT_MAX_VECTOR_ENTRIES DEFAULT_MCP_MAX_CONTENT_BYTES
DEFAULT_MCP_MAX_HTTP_BODY_BYTES DEFAULT_MEDIA_MAX_BYTES DEFAULT_MEMORY_ANSWER_TIME_SELECTION
DEFAULT_MEMORY_ASSOCIATION_ANCHORS DEFAULT_MEMORY_ASSOCIATION_PERIOD DEFAULT_MEMORY_EMBEDDING_LEG
DEFAULT_MEMORY_GIST_ANCHORS DEFAULT_MEMORY_GIST_CUTOFF DEFAULT_MEMORY_GIST_MARGIN
DEFAULT_MEMORY_GIST_RESCUE DEFAULT_MEMORY_JOIN_ANCHORS DEFAULT_MEMORY_JOIN_COMPLETION
DEFAULT_MEMORY_JOIN_COMPLETIONS DEFAULT_MEMORY_JOIN_POOL DEFAULT_MEMORY_LEG_INTERLEAVE
DEFAULT_MEMORY_LEXICAL_ASSOCIATION DEFAULT_MEMORY_LEXICAL_LEG
DEFAULT_MEMORY_MAINTENANCE_EVICTION_LIMIT DEFAULT_MEMORY_MAINTENANCE_INTERVAL_MS
DEFAULT_MEMORY_ONTOLOGY_SPEC DEFAULT_MEMORY_ONTOLOGY_VERSION DEFAULT_MEMORY_RANK_FUSION
DEFAULT_MEMORY_RANK_RESOLUTION DEFAULT_MEMORY_REPLY_ANCHORS DEFAULT_MEMORY_REPLY_PROMOTION
DEFAULT_MEMORY_REPLY_SPEAKER_CHANGE DEFAULT_MEMORY_RETRIEVAL_STRATEGY
DEFAULT_MEMORY_SELECTION_MAX_OUTPUT_TOKENS DEFAULT_MEMORY_SELECTION_POOL
DEFAULT_MEMORY_SELECTION_TIMEOUT_MS DEFAULT_MEMORY_TERM_SPECIFICITY
DEFAULT_MEMORY_TOMBSTONE_RETENTION_MS DEFAULT_MULTIHOP_CANDIDATE_LIMIT
DEFAULT_MULTIHOP_RESOLVE_TIMEOUT_MS DEFAULT_OPENROUTER_MULTIMODAL_MODEL
DEFAULT_OPENROUTER_VISUAL_RERANK_MODEL DEFAULT_OUTPUT_TOKENS_PER_VERDICT DEFAULT_OVERLAP_TOKENS
DEFAULT_RECALL_RETRIEVAL DEFAULT_RECALL_TOKEN_BUDGET DEFAULT_RETENTION_BASE DEFAULT_RRF_K
DEFAULT_SELECTION_CACHE_ENTRIES DEFAULT_SELECTION_RULE DEFAULT_TARGET_TOKENS
DEFAULT_TYPED_RESOLUTION_BEFORE_REFUSAL DEFAULT_UNVERIFIED_HALF_LIFE_MS DEFAULT_WILSON_Z
DERIVED_NOTES_HEADER DERIVED_NOTES_MAX_LINES DETERMINERS DIRECT_ANSWERER_PROMPT
DIRECT_ANSWERER_PROMPT_BARE DIRECT_ANSWERER_PROMPT_CONFLICT_RESOLVED DIRECT_ANSWERER_PROMPT_EVIDENCE
DIRECT_ANSWERER_PROMPT_EVIDENCE_ENUMERATE DIRECT_ANSWERER_PROMPT_GROUNDED
DIRECT_ANSWERER_PROMPT_PREMISE_CONFLICT DIRECT_ANSWERER_PROMPT_PREMISE_CONFLICT_LINE3
DIRECT_ANSWERER_PROMPT_RECOMMENDING DIRECT_ANSWERER_PROMPT_RECOMMENDING_V2
DIRECT_ANSWERER_PROMPT_RETRIEVED_SET DIRECT_ANSWERER_PROMPT_STAMPED DISPOSITION_QUERY_SHAPE
DatabricksVectorSearchMemoryStore DreamCycleLockedError DreamScheduler DreamingEngine DreamingError
EVAL_INGEST_IMPORTANCE EVAL_ITEM_TAG_PREFIX EVAL_SESSION_TAG_PREFIX EVENT_TIME_ANNOTATION_PREFIX
EXTRACTION_GOLD_ID EXTRACTION_GOLD_ITEMS EXTRACTION_SYSTEMS ElasticMemoryStore FACT_RESOLVE_PROTOCOL
FAISS_OPTIONAL_DEPENDENCY FEED_ID_SEPARATOR FINGERPRINT_JACCARD_THRESHOLD FOCUSED_BASELINE
FOK_COMMITMENT_RULE FORBIDDEN_INSTRUCTION_PHRASES FORMAT_CHROME_MARKERS FORMAT_QUESTIONS
FORMAT_SOURCES FaissMemoryStore FaissSidecarCorruptError FalkorDbMemoryStore FfmpegVideoDecomposer
FileDreamReceiptStore FileMemoryConsolidationReceiptStore FileMemoryConsolidationRollbackApplyStore
FileMemoryStore FileSystemMediaVault FileTemporalDecisionStore GBRAIN_IMPORT_TAG GBrainCompat
HOLDOUT_ITEMS INSTITUTIONAL_IMPORTANCE InMemoryDreamReceiptStore InMemoryMediaVault
InMemoryMemoryConsolidationReceiptStore InMemoryMemoryConsolidationRollbackApplyStore
InMemoryMemoryStore InMemoryTemporalDecisionStore JSCORE_PRICE_TABLE JUDGE_VALIDATION_CASES
JUDGE_VALIDATION_GATE JsonlContentCache JudgeNoOutputError KUZU_OPTIONAL_DEPENDENCY
KuzuLocalMemoryStore KuzuMemoryStore LANCEDB_OPTIONAL_DEPENDENCY LIVESOURCE_CHROME_MARKERS
LIVESOURCE_DB_QUERY LIVESOURCE_DB_SCHEMA LIVESOURCE_FETCH_TEXT_PATHS LIVESOURCE_MIN_ALPHA_SHARE
LIVESOURCE_OWNERS LIVESOURCE_QUESTIONS LIVESOURCE_ROBOTS LIVESOURCE_SEED_PATH LIVESOURCE_SITE
LIVESOURCE_TEMPLATE_BLOCK LIVESOURCE_VENDORS LOCOMO_CATEGORY_NAMES LOCOMO_JSCORE_JUDGE
LOCOMO_JSCORE_SYSTEM_PROMPT LOCOMO_JSCORE_TEMPLATE LOCOMO_OFFICIAL_GRADER LOCOMO_SCORED_CATEGORIES
LONGMEMEVAL_OFFICIAL_JUDGE LONGMEMEVAL_TASK_TO_TYPE LSH_BAND_ROWS LanceDbMemoryStore
LateInteractionVisualIndex LivingTenantError MANDATED_ABSTENTION MAX_CANDIDATE_TOKENS
MAX_CONVERSATION_FACTS MAX_CONVERSATION_FACT_TURNS MAX_EVENT_TIME_FACT_CHARS
MAX_EXTENDED_RESOLUTIONS_PER_MEMORY MAX_FACT_RESOLVE_HOPS MAX_FACT_RESOLVE_TIMEOUT_MS
MAX_MEMORY_SELECTION_POOL MAX_MULTIHOP_CANDIDATE_LIMIT MAX_MULTIHOP_RESOLVE_TIMEOUT_MS
MAX_RELATION_GAP MAX_RESOLUTIONS_PER_MEMORY MAX_SELECTION_REPLY MEDIA_TYPE_BY_FORMAT
MEDIA_VAULT_REF_PREFIX MEMORY_CHAIN_REANCHOR_OP MEMORY_DECAY_EVICTION_REASON
MEMORY_ERASED_DERIVED_COPY_REASON MEMORY_ERASED_KEYED_COPY_REASON MEMORY_ERASED_RECORD_PLACES
MEMORY_ERASURE_ANCHOR_TAG MEMORY_EVAL_HARNESS_VERSION MEMORY_EXPLAIN_ARITHMETIC_EPSILON
MEMORY_FILE_KEY_ENV MEMORY_FILE_LOCK_HEARTBEAT_MS MEMORY_FILE_LOCK_STALE_MS
MEMORY_FILE_LOCK_TIMEOUT_MS MEMORY_GIST_FUNCTION_WORDS MEMORY_GRAPH_UNGATED
MEMORY_GUARD_METADATA_KEY MEMORY_HELD_OPERATION_ACTOR_WARNING MEMORY_HELD_TENANT_ID_FIELDS
MEMORY_HELD_TENANT_ID_WARNING MEMORY_IMPORT_MODE_RESTORE MEMORY_INGEST_SEQ_METADATA_KEY
MEMORY_LINK_METADATA_ID_POSITIONS MEMORY_OPERATION_CHAIN_VERSION MEMORY_OPERATION_KINDS
MEMORY_QUARANTINE_MAX_IMPORTANCE MEMORY_QUARANTINE_METADATA_KEY MEMORY_QUARANTINE_TAG
MEMORY_READ_LOG_ANONYMOUS MEMORY_READ_LOG_DEFAULT_MAX_ENTRIES MEMORY_READ_LOG_MAX_IDS
MEMORY_RECORD_METADATA_ID_POSITIONS MEMORY_REPLY_REASONING_LEAK_MARKERS MEMORY_RESTORE_PLACES_KEY
MEMORY_RESTORE_RELANDED_KEY MEMORY_RETENTION_CLASS_METADATA_KEY MEMORY_RETRIEVAL_STRATEGIES
MEMORY_RIGHTS MEMORY_SCOPE_NODE_KINDS MEMORY_SCOPE_NODE_RANK MEMORY_SELECTION_PROMPT_VERSION
MEMORY_STORE_KEEP_PERSONAL_DATA MEMORY_SUPERSEDES_METADATA_KEY MEMORY_TEMPORAL_METADATA_KEY
MEMORY_TOMBSTONE_AUDIT_ENTRY_IDS MEMORY_TOMBSTONE_SIDECAR_SUFFIX MEMORY_UNREADABLE_RECORD_WARNING
MEMORY_USAGE_METADATA_KEY MINHASH_PERMUTATIONS MIN_CANDIDATE_TOKENS MIN_FUZZY_ENTROPY
MIN_FUZZY_LENGTH MIN_LEGIBLE_RATIO MIN_MULTIHOP_RESOLVE_TIMEOUT_MS MIN_SHARED_TOKENS
MOCHOW_MAX_STRING_BYTES MODALITY_BY_FORMAT ManagedMemoryError McpTenantForbiddenError Mem0Memory
MemgraphMemoryStore MemoryChainReanchorStoreError MemoryConsolidationRollbackRefusedError
MemoryConsolidationStaleError MemoryContentCache MemoryDeleteScopeError MemoryDocumentFormatError
MemoryEventLogError MemoryExtractError MemoryFileCipher MemoryFileKeyError MemoryFileLockError
MemoryGistCache MemoryGraphError MemoryIdentityRequiredError MemoryIngestError MemoryMgmtError
MemoryOntologyError MemoryOperationChainError MemoryPromotionStateError MemoryPromotionTenancyError
MemoryQueryValidationError MemoryReadError MemoryReadLogEraseError MemoryReadLogRing
MemoryReadLogSidecar MemoryReviewAuthorityError MemoryReviewIdentityError
MemoryReviewUnauthenticatedError MemoryScopeError MemorySnapshotBundleStore
MemorySnapshotFingerprintError MemorySnapshotOrgRehomeError MemorySnapshotRestoreConflictError
MemorySnapshotRestoreUnfencedError MemoryStoreOptionalDependencyError MemoryTemporalError
MemoryTenantScopeError MemoryTombstoneErasedError MemoryTombstoneParkedConflictError
MemoryTombstoneRestorePartialError MemoryTombstoneUnsupportedError MemoryWriteBlockedError
MilvusMemoryStore MochowMemoryStore MongoDbMemoryStore MongoFrameParser MultimodalMediaError
MultimodalVectorIndex MySqlMemoryStore MySqlPacketParser NEPTUNE_ANALYTICS_STATEMENTS
NEPTUNE_STATEMENTS Neo4jMemoryStore NeptuneAnalyticsMemoryStore NeptuneMemoryStore
OMEGA_COGNEE_COMPAT_PROTOCOL OMEGA_COMPILED_PAGES_PROTOCOL OMEGA_EXPIRED_PURGE_PROTOCOL
OMEGA_GBRAIN_COMPAT_PROTOCOL OMEGA_GROUND_TRUTH_CONTRACT_PROTOCOL
OMEGA_GROUND_TRUTH_RECEIPT_PROTOCOL OMEGA_LIVING_ACTION_LEDGER_PROTOCOL OMEGA_LIVING_BRIEF_PROTOCOL
OMEGA_LIVING_OUTCOME_FEEDBACK_PROTOCOL OMEGA_LIVING_SKILL_DISTILLER_PROTOCOL
OMEGA_MANAGED_MEMORY_PROTOCOL OMEGA_MCP_PROTOCOL_VERSION OMEGA_MCP_TOOLS
OMEGA_MEMORY_ADMIN_OP_PROTOCOL OMEGA_MEMORY_BACKEND_PROTOCOL
OMEGA_MEMORY_CONSOLIDATION_APPLY_PROTOCOL OMEGA_MEMORY_CONTEXT_VIEW_PROTOCOL
OMEGA_MEMORY_CONTRADICTION_REVIEW_PROTOCOL OMEGA_MEMORY_DELETION_PROTOCOL
OMEGA_MEMORY_DREAMING_PROTOCOL OMEGA_MEMORY_EVENT_GENESIS_HASH OMEGA_MEMORY_EVENT_PROTOCOL
OMEGA_MEMORY_EXPLAIN_PROTOCOL OMEGA_MEMORY_EXPORT_FORMAT_VERSION OMEGA_MEMORY_EXTRACT_PROTOCOL
OMEGA_MEMORY_GRAPH_PROTOCOL OMEGA_MEMORY_GUARD_PROTOCOL OMEGA_MEMORY_INGEST_PROTOCOL
OMEGA_MEMORY_MCP_SERVER_INFO OMEGA_MEMORY_ONTOLOGY_PROTOCOL OMEGA_MEMORY_PACK_PROTOCOL
OMEGA_MEMORY_PROMOTION_PROTOCOL OMEGA_MEMORY_PROMOTION_QUEUE_STATE_PROTOCOL
OMEGA_MEMORY_PROVENANCE_PROTOCOL OMEGA_MEMORY_RECONCILIATION_PROTOCOL
OMEGA_MEMORY_REVIEW_GENESIS_HASH OMEGA_MEMORY_REVIEW_PROTOCOL OMEGA_MEMORY_ROUTER_PROXY_PROTOCOL
OMEGA_MEMORY_SCOPE_REF_PROTOCOL OMEGA_MEMORY_STRATEGY_PROTOCOL OMEGA_MEMORY_TEMPORAL_PROTOCOL
OMEGA_OPERATIONAL_LESSON_PROTOCOL OMEGA_PORTABLE_MEMORY_GENESIS_HASH OMEGA_PORTABLE_MEMORY_PROTOCOL
OMEGA_PORTABLE_MEMORY_PROTOCOL_V2 OMEGA_PROMOTION_DECISION_PROTOCOL OMEGA_REMOTE_MEMORY_PROTOCOL
OMEGA_SUPERMEMORY_COMPAT_PROTOCOL OMEGA_TEMPORAL_DECISION_STORE_PROTOCOL ONTOLOGY_ANY_TYPE
ONTOLOGY_CUE_WINDOW ONTOLOGY_EVIDENCE_CONFIDENCE OOXML_MAX_COMPRESSION_RATIO
OOXML_MAX_ENTRY_UNCOMPRESSED_BYTES OOXML_MAX_SOURCE_BYTES OOXML_MAX_TOTAL_UNCOMPRESSED_BYTES
OOXML_MAX_ZIP_ENTRIES OPERATIONAL_LESSON_CONTENT_PREFIX OPERATIONAL_LESSON_IMPORTANCE_CEILING
OPERATIONAL_LESSON_IMPORTANCE_FACTOR OPERATIONAL_LESSON_SCOPE OPERATIONAL_LESSON_TAG
OPERATIONAL_LESSON_TTL_MS OmegaMemoryMcpServer OmegaRemoteMemoryBackend OpenSearchMemoryStore
PDF_DOCUMENT_MAX_EXTRACTED_CHARS PDF_DOCUMENT_MAX_SOURCE_BYTES PDF_PAGE_MAX_FONT_RESOURCES
PLAIN_ANSWERER_PROMPT PLAYBOOK_SKILL_MAX_BODY_CHARS POISON_DETECTOR PREDICATE_PATTERNS
PREFERENCE_CONTRACT_LINE PREFLIGHT_ANSWER_CHARS PROCEDURAL_PLAYBOOK_TAG
PROMOTION_BLAST_RADIUS_SCOPES PROMOTION_DECISION_KINDS PROMOTION_RISK_TIERS PgVectorMemoryStore
PineconeMemoryStore QdrantMemoryStore RELATIONAL_GRAPH_DEPTH RELATIONAL_GRAPH_WEIGHT
RELATION_LOOKAHEAD REQUIRED_TENANT_HEADERS RUBRIC_AMBIGUITY_CASES RedisMemoryStore RespReplyParser
S3VectorsMemoryStore S3_VECTORS_EXACT_BLOB_KEY S3_VECTORS_RECORD_BLOB_KEY SCOPE_IDENTITY_FIELDS
SECRET_AND_PII_DETECTORS SEGMENT_SEPARATOR SESSION_DIGEST_MAX_SENTENCES
SESSION_DIGEST_MAX_SENTENCES_CAP SESSION_DIGEST_SECTION_HEADER SESSION_DIGEST_TAG
SESSION_DIGEST_VERSION SHINGLE_SIZE SLOT_ASSERTION_TOKEN_BOUND SLOT_EXTRACTION_RULE
STAGE_BASE_CONFIDENCE SUPERMEMORY_CONTAINER_TAG_PREFIX SUPPORTED_INFERENCE_ANSWERER_PROMPT
SUPPORT_CHECK_INSTRUCTION SqliteVectorMemoryStore SupermemoryCompat TEMPORAL_SYSTEM_PRINCIPAL
TRAJECT_EPISODE_METADATA_KEY TRAJECT_EPISODE_TAG TRUNCATION_FLOOR TURBOPUFFER_MAX_ID_BYTES
TYPED_CONFLICT_SELECTION_RULE_2026_08_08 TYPED_RELATION_PREDICATES TYPED_RESOLUTION_RULE
TemporalEnvelopeStaleError TrajectDbMemoryBackend TrajectMemoryBridge TurbopufferMemoryStore
UpstashVectorMemoryStore VARCHAR_MAX VectorMemoryBackend WeaviateMemoryStore abstentionAccounting
abstentionEvidenceSubset acronymOf actrBaseLevelActivation adjudicateTemporalWrite
admitProposedEntities admitProposedTypes admittedMemoryRecords aggregate aggregateByStrategy
aggregateByType annotateBitemporalText answerAll answerQuestion answerQuestionWithGroundedAdvice
appendMemoryReviewReceipt applyCausalQuarantineToRecord applyConsolidation
applyConversationFactValidityPreference applyEnvelopeToMetadata applyFileMemoryConsolidationBatch
applyMemoryConsolidationReceipt applyMemoryConsolidationRollback applyMemoryContradictionResolution
applyPlaybookLifecycleTransitions applyRetentionPolicy applySlotExtractionBeforeRefusal
applyTypedResolutionBeforeRefusal assembleChunks assembleSegmentText assertApprovalMatchesReceipt
assertContractIntact assertCostCeiling assertGraderProvenance assertHumanReviewAuthority
assertIngestableDocument assertJudgeValidated assertJudgeWasHeard assertKuzuIdentifier
assertMemoryPromotionQueueState assertMemoryQuery assertMemorySnapshotBundleIntact
assertMemorySnapshotMigrationApplicable assertMemorySnapshotRestoreAllowed
assertMemorySnapshotRestoreExpectedState assertNoHarnessTags assertOpenSearchDistribution
assertPersistableMemoryBlock assertPersistableMemoryLink assertPersistableMemoryRecord
assertRecordedHumanReviewer assertTruncationFloor assertValidationSetWellFormed associateRanking
awsAmzDate awsCanonicalQuery awsCanonicalRequest awsCredentialsFromEnvironment awsDateStamp
awsSigningKey awsStringToSign awsUriEncode azureSearchDecodeKeyToken azureSearchIndexPrefix
azureSearchKeyToken azureSearchVectorDocKey binarise bindPayload bm25Tokenize boilerplateKey
boltFailureMessage boltVersionProposal braceDefinitions buildAnswerPrompt buildBarMemEntityHubs
buildBarMemPostingIndex buildBitemporalChronologyTable buildCandidatePrompt buildCitation
buildContextPack buildDerivedNotes buildExtractionPrompt buildFactResolvePrompt buildFairComparison
buildJScoreReport buildLivingProfile buildLocomoDatasets buildLongMemEvalCorpus
buildLongMemEvalDatasets buildLongMemEvalDevLabels buildMemoryContradictionQueue
buildMemoryEmbeddingIndex buildMemorySelectionPrompt buildMemoryTermSpecificity
buildParticipantProfileSchema buildPreferenceProfile buildRelationPrompt buildReport
buildTypingPrompt buildVerifiedBitemporalTable buildVisualSupersessionGraph cachingSha2Scramble
canImportPortableState canonicalCalendarDay canonicalDirection canonicalFactGroupPart
canonicalMemoryJson canonicalSha256 captureConsolidationBatchPlan captureMemoryRecallProbes
checkMemoryDurability checkMemoryHeldTenantIdRewrite checkPortableMemoryKeyedSeal
chronologicalInversions chunkBoltMessage chunkCodeDocument chunkContentHash chunkEvalDocuments
chunkEvalQuestions chunkJsonDocument chunkJsonLinesDocument chunkMemoryDocument
chunkMemoryDocumentDetailed chunkMemorySegments chunkProseDocument chunkTabularDocument
chunkingCategories chunkingIsolationRate chunkingRecallRate chunkingRecordFormat
chunkingRepresentableRate citeMemoryUsage citedRecheck clampMemorySelectionPool
clampMemorySelectionTimeout clampQuarantinedImportance classifyBarMemIntentDeterministic
classifyEvidence classifyFact classifyFactResolutionIntent classifyMemoryDialogueSurface
classifyMemoryQueryShape classifyTemporalRelationship clearDamagedSidecars cloneFollowUpMemoryQuery
compactLowValueMemories compareMemoryRecordTie compareMemoryTie compileEntityPage compileEntityPages
compileMemoryOntology completeRanking computeCached computeEpisodeFingerprint computeMaxSim
computeMemoryReviewReceiptHash computePlaybookFingerprint computeRecordsStateSha256
computeWilsonLowerBound connectorProvenance consolidateSessionDigests consolidationChainingReport
consolidationPlanMismatches containsGuessLicence contentKey contentKeyOfEvent contextPackRowText
contextPackVersionToJson conversationFactPrompt conversationFactScreenCounts conversationFactTimeout
conversationFactWindow conversationSource corpusIdsOf cosineSimilarity coverageRerank crawlPuller
crawlSite createAzureSearchFetchClient createBitemporalEnvelope createBm25Index
createBoltQueryClient createBoundedSelectionCache createCandidatePass createCassandraCqlClient
createChromaFetchClient createClusterIndexVectorSource createColVisionStage1Adapter
createContextPackVersion createConversationFactWriter createDatabricksVectorSearchFetchClient
createDeterministicGraphExtractor createDeterministicLateInteractionEncoder
createDeterministicMultimodalEmbedder createDeterministicVisualListwiseScorer
createElasticFetchClient createExplainableMemoryStore createGeminiMultimodalAdapters
createGeminiMultimodalEmbedder createGeminiVisualListwiseScorer createGroundTruthContract
createGroundTruthReceipt createHttpLateInteractionEncoder createInMemorySelectionCache
createKuzuFetchClient createManagedMemoryGate createManagedMemoryService createManagedMemoryStore
createMemoryAcl createMemoryBackendHttpHandler createMemoryBlock createMemoryConflictPolicyReview
createMemoryConflictReview createMemoryConsolidationCycleDueState
createMemoryConsolidationPlanForRecordWrite createMemoryConsolidationPlanFromBundle
createMemoryConsolidationReceipt createMemoryConsolidationRollbackApplyProofReceipt
createMemoryEventLog createMemoryGraphIndex createMemoryGraphRecall createMemoryLexicalRecall
createMemoryLink createMemoryLogIndexes createMemoryPostgresEventStore createMemoryProjection
createMemoryPromotionQueue createMemoryRecord createMemoryRestCyclePressureFromBundle
createMemoryRouterProxy createMemoryScopeRef createMemoryScopeTree createMemorySnapshotBundle
createMemorySnapshotMigrationReview createMemorySqliteEventStore createMemoryTranslator
createMemoryVectorIndex createMemoryVectorJsonlStore createMemoryVectorStore
createMemoryVersionSnapshot createMemoryWriteGate createMilvusFetchClient createMochowFetchClient
createModelCascadePasses createModelExtractionStage createModelFactResolveExtractor
createModelMemorySelector createModelSessionDigester createMongoWireClient createMySqlClient
createNeo4jQueryClient createNeptuneAnalyticsFetchClient createNeptuneFetchClient
createOpenRouterMultimodalAdapters createOpenRouterVisualListwiseScorer createOpenSearchFetchClient
createPineconeFetchClient createPortableMemoryKeyedSeal createPromotionDecision
createProvenanceStampingMemoryStore createPsqlBridge createQdrantFetchClient createRedisRespClient
createRelationPass createS3VectorsFetchClient createTenantScopedMemoryStore
createTrajectMemoryBridge createTurbopufferFetchClient createTypingPass
createUpstashVectorFetchClient createWeaviateFetchClient currentAsOf currentMemoryFileLockKey
damagedSidecarsPresent databaseConnector databasePuller databaseSourceUri databricksVectorId dcg
decideCommitment decideTemporalRetention decodeBoltMessage decodeBsonDocument
decodeCqlAuthenticateBody decodeCqlResult decodeDatabricksFields decodeDatabricksValue
decodeEntities decodePdfLiteral decodePdfStream defaultMemoryConnectors
defaultMemoryEmbedderSourceInstalled defaultMemoryOntology defaultMemorySelectorSourceInstalled
defaultMemoryWriteConflictPolicy deriveMemoryGistTrace derivedStateNoteKeys
describeHostedLiveRequirements describeMemoryReviewer detectBoilerplate detectContradictions
detectDocumentFormat detectMediaMagic detectPlainLanguageContradictions detectRetrievedConflicts
diffContextPackVersions diffMemorySnapshotBundles distillProceduralPlaybook dollarQuote
elasticIndexPrefix elasticVectorDocId embedTextsBatched encodeBoltRequest encodeBsonDocument
encodeCqlAuthResponseBody encodeCqlFrame encodeCqlQueryBody encodeCqlStartupBody encodeMySqlPacket
encodeOpMsg encodeRespCommand eraseRegisteredRemoteMirrors erasedRecordPlace erasureEntryWriteGuard
erasurePositivelyPlaced erasureRestorePlaces erasureRestorePlacesAudit erasureRestoreRelandedIds
erasureSnapshotEntryWritable estimateJudgeCost estimateTokens evalItemIdOf evalSourceIdsOf
evaluateBarMemEntailmentGate evaluateMemorySnapshotMigrationApply evaluatePlaybookLifecycle
evaluateRetrieval evaluateRetrievalTurnToSession evaluateSharedMemoryLease
evaluateTemporalVisibility eventTimeAnnotationFor eventsVisibleThroughScopes evictDecayedMemories
exactDaysBetween exactMatchScore exactMcNemar expandEntityAliases expandObjectStreams
explainMemoryRecall explainMemoryRetrievalPlan exportCompiledPagesToMarkdown
exportPortableMemoryBundle exportPortableMemoryBundleFromStore exportScope extensionOf
extractActionEpisodeFromRecord extractContentStreamText extractCrawlLinks extractIsoDatesFromText
extractMemoryCascade extractMemoryGraph extractNounPhraseCandidates extractOoxmlEmbeddedMedia
extractPlainClaim extractPlaybookFromRecord extractPostingTerms extractSlotAssertionSet
extractSlotAssertions extractStrictTenantFromHeaders extractSurfaceRelations extractUtilityMetrics
extractVisualStateAssertions extractWikilinks extractiveSessionDigester faissIndexTotal falkorDecode
falkorEncode falkorGraphModulePresent falkorQuery feedDocumentId fenceUntrustedMemoryData
fencedJsonString filterMemoryConsolidationReceipts filterMemoryConsolidationRollbackApplyResults
filterMemoryReadAccessLog filterMemoryRecordsForScopeIdentity findMemoryHeldTenantIds
findValidTimeDiscontinuity firstJsonObject flexibleWhitespace followSupersessionChain
forgetMemorySelections formatCalendarDelta formatChromeAt formatContradictionBrief formatIsoDate
formatIsoWithWeekday formatMcNemar formatMemoryPromotionQueue formatMemoryRecallExplanation
formatMultimodalCitation formatPortableMemoryVerification formatRecallAt formatResolvedFactClaimCite
formatSurvivalRate formatTimestampMs fuseConversationFactSources fuseRankedLegs goldTokenOverlap
harnessTagsOn hasAnswerSubjectSupport hasAnswerSupport hasCalendarWeakAnswerSubjectSupport
hasCalendarWeakJointAnswerSubjectSupport hasJointAnswerSubjectSupport hasMemorySourceMetadata
hashCanonical hexLiteral holdoutCorpus holdoutDataset holdoutForeignCorpus holdoutQuestions
hostedLiveKitStoreCount hostedLiveStoreSpecs htmlConnector httpCrawlFetch hydrateMultimodalRecall
importBundle importGBrainMarkdownDirectory importPortableMemoryBundle inCrawlScope indexableText
ingestAtomicChunk ingestChunkedDocument ingestCorpus ingestDocumentIdOf ingestMemoryConversation
ingestMemoryDocument ingestMemoryFeed ingestMemorySource ingestMultimodalSource interleaveRankings
isAbstention isBarMemOpenInferenceQuery isBarMemPreferenceQuery isBoltStructure isChromeElement
isConsolidationBatchApplyPort isEncryptedPdf isFuzzyEligible isGroundTruthReceipt
isMemberDeclaration isMemoryConnector isMemoryOperation isMemoryRecord isMemoryVectorSource
isMultimodalEmbedder isPlanCapableFactResolveExtractor isPromotionBlastRadiusScope
isPromotionDecisionKind isPromotionRiskTier isQuarantinedMemoryRecord isSealedMemoryFile
isSessionDigestQuestion isTemporalOrUpdateQuery isTombstoneAuditEntry isUsableJudgeResponse
isVisualImageFormat isoToUtcDayNumber joinCompleteRanking judgeValidationReport kuzuLocalTablePrefix
kuzuLocalVectorKey lanceDbQuoteLiteral lanceDbTablePrefix lanceDbVectorKey latin1
learningItemStoredContent legacyOperationalLessonReasons legibleRatio lexicalLegCanDiscriminate
lexicalOverlapFloor lexicalTokens lexicalWords listActionEpisodes listProceduralPlaybooks
liveSourceChromeAt liveSourceCitationRate liveSourceHoldsSpans liveSourceIsBinaryResidue
liveSourceIsChrome liveSourceNegativeRate liveSourcePositives liveSourceRecallAt
liveSourceSurvivalRate loadFaissIndexConstructor loadMemoryPromotionQueueState
loadMemoryStoreOptionalDependency locomoCategory locomoJScorePrompt longMemEvalJudgePrompt
looksTruncated lshBands luhnValid markLoggedRowOrg maskedMemoryWrite maxRecordIngestSeq mean
memExtFail memIngFail memOntFail memTemporalFail memgraphStorageInfo memoryActorOptions
memoryAdministratorBlock memoryAdministratorFilter memoryAdministratorLink memoryAdministratorRecord
memoryAdministratorWriteAudit memoryAdmissionIdsBuilt memoryAdmissionVerdict memoryAnswerBasis
memoryAnswerContract memoryAnswerTimeSelectionEnabled memoryAuditedDeleteCall
memoryBlockOperationHasContent memoryCallId memoryCallerIdentity memoryCallerList
memoryCallerMayDelete memoryCallerMayDeleteId memoryCallerQuery memoryCallerRecord
memoryChainReanchorVerifier memoryChainReanchorVerifierFor memoryConflictPolicyReviewToJson
memoryConflictReviewToJson memoryConnectorServesVectorSearch memoryConsolidationApplyRehearsalToJson
memoryConsolidationApplyResultToJson memoryConsolidationCycleResultToJson
memoryConsolidationPlanToJson memoryConsolidationReceiptToJson
memoryConsolidationRollbackApplyResultToJson memoryConsolidationRollbackLedgerIds
memoryConsolidationUndoRehearsalToJson memoryContentSha256 memoryDeleteAuditEntry
memoryDeleteCallMayDelete memoryDeletionReceiptToJson memoryDialogueUnits memoryEmbeddingComponent
memoryEmbeddingReasonSuffix memoryEmbeddingSignals memoryEntityId memoryErasedDigester
memoryEventContentText memoryEventGraphSource memoryEventGraphSources memoryEvidenceFields
memoryGistScoreOf memoryGistTextOf memoryGraphComponent memoryGraphReasonSuffix memoryGraphSignals
memoryHandlerToFetch memoryHeldTenantIdFields memoryHeldTenantIdRewrite memoryLexicalComponent
memoryLexicalReasonSuffix memoryLexicalSignals memoryMetadataIds memoryOperationActor
memoryOperationChain memoryOperationChainEntry memoryOperationHasErasureContent
memoryPromotionFingerprint memoryQuarantineVerdict memoryQueryNowMs memoryQuestionAsksRecommendation
memoryQuestionNeedsReasoning memoryQuestionReasoningRoute memoryReadAccessEntry
memoryReadAccessIdentityEntry memoryReadAccessSearchEntry memoryReadLogOwnData
memoryRecallEvidenceNote memoryRecordCanonicalDigest memoryRecordEmbeddingText
memoryRecordForConsolidationInsert memoryRecordGraphSource memoryRecordGraphSources
memoryRecordHoldsNonPrimitiveTenantId memoryRecordIdTieBreak memoryRecordInput
memoryRecordTemporalVerdict memoryRecordToJson memoryRecordTtlExpired
memoryRecordVisibleToScopeIdentity memoryRecordWithConsolidation memoryRecordWithTemporalEnvelope
memoryRecordsAsOfResolutions memoryRecordsVisibleToCaller memoryRelationId memoryReplyLeaksReasoning
memoryRestCyclePressureToJson memoryRestoreBundle memoryRowReadable memoryScopeAuthorityKey
memorySelectionCacheKey memorySelectionInstruction memorySelectionLabel memorySharedLeaseInput
memorySnapshotBundleDiffToJson memorySnapshotBundleFingerprint memorySnapshotBundleToJson
memorySnapshotMigrationApplyDecisionToJson memorySnapshotMigrationReviewToJson
memorySnapshotStateFingerprint memoryStoreRanker memoryStoreWriteGate memorySupersessionMarks
memoryTemporalEnvelopeIds memoryTenancyDuplicateKey memoryTenancyPartitionKey memoryTieContentKey
memoryTimestampMs memoryTombstoneAuditEntryIds memoryVectorCacheKey memoryVectorSearchRequest
memoryVersionSnapshotToJson mergeDerivedNotes minhashSignature mochowSpaceDigest mochowVectorRowId
multiAnswerF1 nameEntropyBits namedMemorySelectionIds nativePasswordScramble ndcg
neo4jQueryApiPresent nextCronRunAt nodeSqliteClient nominateMemoryDialogueGroups normalizeAnswer
normalizeCrawlUrl normalizeEntityName normalizeForLookup normalizeForPosting normalizeForScan
normalizeMediaVaultTenant normalizeMemoryDuplicateText normalizeTokens noteErasedRecordPlace
noteErasureOwnDeletePlace ooxmlConnector openKuzuLocalConnection openKuzuLocalDatabase
openLanceDbConnection openSqliteVectorDatabase openSupabasePgVectorStore
openTemporalContradictionDecision operationalLessonClassification operationalLessonFingerprint
operationalLessonImportance optionalDependencyInstallCommand optionalDependencyNamespace
oracleRanker orderChronologically packContext packContextWithRecall packMultiVectorMatrix
packstreamEncode pairByUnitId parseAttributes parseBoltVersion parseCalendarDate parseCandidates
parseCitedRecheck parseCronExpression parseDatabaseRows parseDelimited parseDreamDurationMs
parseExtractionProposal parseFactResolveReply parseFactResolveResponse parseGBrainMarkdown
parseGroundTruthReceipt parseJScoreVerdict parseMediaArtifactRef parseMemorySelection
parseMemoryTimestamp parseMultiHopPlan parsePlaybookSkillMarkdown parsePortableMemoryBundle
parsePsqlJson parseRelations parseResolverMarkdown parseRobots parseStampExtended parseStampInstant
parseSupportClaims parseTabular parseTypes parseYesNoVerdict partitionByTemporalVisibility
partitionMemoryRecordsByTemporalVisibility pdfConnector pdfDictionaryIndirectReference
pdfDictionaryNameValue pdfPageContents pdfPageDescriptors pineconeVectorId planExpiredPurge
planFromResolvedDecision planMemoryRecallSearch planMemoryRetrieval planOperationalLessonSweep
planSupersession portableMemorySealToJson porterStem priceFor promoteGistRescueRanking
promoteReplyRanking promotionDecisionAllowsPromotion properNounStems proposeEventTimeEnvelope
provenanceViolations pruneSessionDigestsForErasedRecord purgeExpired pythonDefinitions qdrantPointId
questionAsOfBound questionEchoCount rankPlaybooksByUtility rawTurnSessionId readAssociation
readBitemporalEnvelope readHtmlNodes readMemoryProvenance readMemorySelectionCache readMemoryUsage
readPdfObjects readRecordSourceUnit readRecordSourceUri readRetentionClass readZipEntries
recheckMemoryDeletionReceipt reconcileMemory reconcileMemoryLexicalIndex reconstructContributions
recordActionEpisode recordHoldsSpans recordIngestSeq recordIsChrome recordOperationalLesson
recordPlaybookOutcome recordPlaybookRecall recordTxDate redactFindings redactJsonValue
redactLivingText redactMemoryOperationContent redactedPreviewOf reflectSessionDigests refusalShape
refuseBlockedMemoryWrites registerRemoteMemoryMirror rehearseMemoryConsolidationApply
rehearseMemoryConsolidationUndo rekeyTombstoneAuditEntryIds relationKey renderCitation
renderCitations renderCompiledPageMarkdown renderConflictNote renderContentCacheStats
renderContextPack renderCostEstimate renderDatabaseValue renderEpisodeSummaryText
renderEventTimeAnnotation renderExtractionReport renderFairComparisonMarkdown
renderFencedContextPack renderLivingMemoryBrief renderMemoryContext renderMultiHopResolvedFacts
renderMultiHopSynthesisContext renderPhraseOnlyAnnotation renderPlaybookAsSkillMarkdown
renderPlaybookRecordContent renderReportMarkdown renderRow renderSessionDigestSection
renderSuiteMarkdown repairMemoryEventLog repairMemoryHeldTenantIds reportMemoryHeldTenantIds
reportsPhysicalErasureResidual reprojectMultiHopResolvedFacts requireDocumentBinding
requireOptionalExport rerankVisualCandidates resolveAliases resolveAsOf resolveBarMemMultiHop
resolveComparativeVisualRecall resolveDefaultMemoryEmbedder resolveDefaultMemorySelector
resolveDeterministicValidDates resolveEventTimeRefusal resolveEventTimes resolveEventTimesExtended
resolveExtractedFactClaims resolveLivingTenant resolveMemoryConnector resolveMemoryContradiction
resolveMemoryGraphSearchOptions resolveMemoryLexicalSearchOptions resolveMemoryReadLog
resolveMemoryRetrievalPlan resolveMemorySelectionRerank resolveMemoryStoreWriteGate
resolveMemoryStrategyRequest resolveMemoryTenancy resolveMemoryVectorSearchOptions
resolveMemoryVectorSource resolveMultiHopFacts resolveQueryTimeInterval resolveRankTies
resolveRecalledFacts resolveRetrievedConflicts resolveStoreEmbedder resolveStoreLexicalRecall
resolveStoreSelectionCache resolveStoreSelector resolveSupabaseConnectionString
resolveTemporalContradictionDecision resolveTemporalDecayConfig resolveTypedConflicts
resolveWithExtraction reviewerToJson richMemoryConnectors robotsAllows rollbackConsolidation
rollbackDreamCycle rollbackFileMemoryConsolidationBatch round runBarMemReconstructiveRetrieval
runChunkingLane runConsolidationCycle runDreamCycle runHostedLiveConformance
runHostedLiveConformanceCommand runJudge runJudgeDiscriminationProbe runJudgeValidation
runLivingReconciliation runMemoryConsolidationCycle runMemoryDoctor runMemoryMaintenance
runMemoryMaintenanceIfDue runMemoryStoreConformance runPass runRetrieval
runSemanticConsolidationCycle s3VectorsVectorKey sameTenancy sanitizeFeedKey sanitizeHtml
saveMemoryPromotionQueueState saveProceduralPlaybook scanPdfObjects scanPoison scanSecretsAndPii
scanTopLevel scopeContains scoreExtraction scoreFormatQuestion scoreHoldoutRanking
scoreLiveSourceQuestion scoreLocomoAnswer scoreMemoryEvent scoreTemporalDecay
scoreTemporalDecayForMetadata screenLearningItemWrite screenMemoryRecordFactWrite
screenMemoryRecordWrite searchAdmittedMemory searchMemoryRecords searchMultimodalMemory
seedMemoryStoreExact selectMemoryCandidates selectMultiHopBridge selectPackCandidates
selectPackCandidatesFrom serializePortableMemoryBundle sessionDigestOf
setDefaultMemoryEmbedderSource setDefaultMemorySelectorSource sharedMemoryLeaseReviewToJson
shingleJaccard shingles shuffleRanker signAwsRequestV4 slotShapedTokenCount sniffContent
sniffDelimiter sourceExtensionOf sourceStemOf sourceText spliceBehindAnchors splitAtomicStatements
splitPostgresConnectionPassword sqliteVectorTablePrefix stampMemoryProvenance stemLexicalToken
stripAnswerWrapper stripBoilerplate stripTombstoneAuditMarks suiteToJson
summariseConflictResolutions summarizeContextPack summarizeGroundTruthReceipt
summarizeMemoryConsolidationApplyRehearsal summarizeMemoryConsolidationApplyResult
summarizeMemoryConsolidationCycleResult summarizeMemoryConsolidationReceipt
summarizeMemoryConsolidationRollbackApplyResult summarizeMemoryConsolidationUndoRehearsal
summarizeMemoryDeletionReceipt summarizeMemoryProvenance summarizeMemoryRestCyclePressure
supermemoryContainerToTenant supersededMemoryIds supportsDurableReadBack supportsMemoryBlockErasure
supportsMemoryHeldTenantIdRewrite supportsMemoryOperationRedaction supportsMemoryTombstones
sweepLegacyOperationalLessons tabularConnector takeMemoryDialogueGroups
temporalDecayIsMonotoneDecreasing temporalMs temporalVisibilityOfMetadata textConnector toPageSlug
toSkillSlug tokenF1 tombstoneAuditEntryFields totalCost trimResolvedFacts truncationAccounting
turbopufferVectorNamespace typeGap unregisterRemoteMemoryMirror updateMemoryBlock
useConversationFactWriteGate validateGroundTruthReceipt validatedMemorySelectionPolicy
verifiablyDeleteMemories verifiablyDeleteMemory verifiablyEraseMemoryBlock
verifiablyEraseMultimodalMemory verifyMediaBytes verifyMemoryChainAcrossReanchors
verifyMemoryOperationChain verifyMemoryReviewChain verifyPortableMemoryBundle
verifyPortableMemoryRecall weaviateClassPrefix weaviateObjectId withBitemporalEnvelope withIngestSeq
withMemoryAnswerTimeSelection withMemoryRunClock withMemorySelectionCache
withMemorySelectionDeadline withMemoryUsage withRetentionClass withdrawTemporalContradictionDecision
writeAcceptedConversationFacts writeFileAtomically writeFileExclusively writeInstitutionalMemory
writeSessionDigests
```

</details>
