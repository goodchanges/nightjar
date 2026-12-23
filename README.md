# Nightjar

A pytest failure that disappears on rerun costs time and can hide a regression. Nightjar runs the same tests in different orders at one Git revision, looks for shared state, and asks Tirion for a repair. It replays the failures and tests the patch in isolation before opening a pull request on **the fork only**. In the morning, a maintainer gets the evidence, the rejections and the work that still needs a decision.

## Official unattended run

Nightjar `2c3365e` ran as a systemd user service from 2026-12-22 21:04:42 to 2026-12-23 07:00:22 IST (**9 h 55 min 40 s**). There was no operator intervention, crash or restart. The `kill -9` evidence comes from the [separate crash rehearsal](#pull-the-plug).

The [morning report](runs/20261222-153440/morning-report.md) lists **12 flaky tests in 3 groups**. Before and after counts are failures/observations **per test**.

| Group | Before | After | SonarQube gate | Result |
|---|---|---|---|---|
| login (8 tests) | 37/100 | 0/277 | OK | [PR #8](https://github.com/goodchanges/trinity/pull/8) · `ready-for-human` |
| ent844 (2 tests) | 58/100 | 0/138 | OK | [PR #9](https://github.com/goodchanges/trinity/pull/9) · `ready-for-human` |
| ent901 (2 tests) | 56/100 | 8/8 (final replay) | — | No PR; needs human investigation |

**ent901 was not fixed.** Replay rejected the first patch and both repairs.

Fork PRs #1–#7 came from earlier live tests. The official run opened #8 and #9. Neither is merged, so all 12 tests are still flaky on the base branch.

The [run log](runs/20261222-153440/run.log) records 1,770 events. All 687 completed iterations had unique IDs, including 100 survey runs and 70 patrol runs. Gemini Flash was overloaded, so Flash Lite wrote all three briefs. Tirion resumed after each of two Gemini quota pauses.

**[Watch the demo video (2:56)](https://youtu.be/Ofw-AQvysXs)**

## How a night works

```mermaid
flowchart TD
    Base["Pinned goodchanges/trinity checkout"] --> S["Scout: shuffle, classify and group"]
    S -->|Failing seeds, traces and member IDs| D["Detective: diagnose with Gemini"]
    D -->|Validated brief and surveyed files| F["Fixer: Tirion in a worktree"]
    F -->|Candidate diff| V["Verifier: policy, replay, isolation, shuffle"]
    V -->|Bounded local repair feedback| F
    V -->|Locally verified SHA| PR["Fork PR"]
    PR --> G["SonarQube PR gate via REST"]
    G -->|New issues, bounded repair| F
    G -->|Missing analysis: recheck later| V
    G -->|Exact SHA and OK| Review["Human review by default"]
    V --> P["Patrol until cutoff"]
    P -->|New base observations| S
    S --> L[(SQLite ledger)]
    D --> L
    F --> L
    V --> L
    P --> L
    L -->|Committed events| Log["Hash-chained run log"]
    L -->|Decisions, usage and recovery| R["Reporter"]
    R --> Out["Morning Markdown, HTML and failure evidence"]
```

Omega checkpoints the seven steps: survey, classify, investigate, fix, verify, patrol and report. The [ledger](src/state/ledger.ts) records the finer details: iteration IDs, seeds, outcomes, budgets and side-effect receipts. The [run logger](src/log/runlog.ts) exports evidence. **The log alone cannot resume a night**; keep the private `state/` directory and repair worktrees intact.

Scout looks for both a pass and a failure on the same base and selection. Five fresh solo runs help separate intrinsic failures from order dependence. A test may need an earlier test's setup, suffer from an earlier test's leftover state, or leak state into its own repeats. Shared signatures within a file and common polluters across files connect tests into repair groups. See the [workflow reference](docs/WORKFLOW.md) for bisection, fallback models, quotas and how unrelated failures are attributed.

## Set up from a clean machine

Use Linux or WSL2 with Node **22.18+**, npm, Git, GitHub CLI (`gh` with `auth token --no-refresh`), Python 3.13 with `venv`, and the Linux Tirion CLI. Use an account authorized to manage **`goodchanges/trinity`**. The publisher is intentionally tied to that fork, not a general-purpose GitHub bot. Without that access you can still run the local tests and verify the supplied log.

### 1. Install Nightjar and its offline tests

```sh
git clone https://github.com/goodchanges/nightjar.git "$HOME/nightjar"
cd "$HOME/nightjar"
npm ci
python3.13 -m venv .venv-test
.venv-test/bin/python -m pip install -r test/fixtures/requirements.txt
.venv-test/bin/python -m pip check
npm run build && npm run lint && npm test && npm run test:coverage
```

The tests use disposable checkouts, real SQLite and local process tests, and offline provider responses. They do not require live credentials. The order-dependent example in `test/fixtures/pytest` is a test fixture, **not the demo target**. Vitest limits file concurrency to three; coverage writes `coverage/lcov.info`. Typed SonarJS linting on `src` and `test` is an early warning, not a substitute for Cloud analysis.

### 2. Prepare the target separately

Run from `~/nightjar`. Keep the target clean on `main` and put its interpreter **outside** the target checkout. On a new machine, for example:

```sh
mkdir -p "$HOME/targets" "$HOME/.venvs"
git clone --branch main https://github.com/goodchanges/trinity.git "$HOME/targets/trinity"
python3.13 -m venv "$HOME/.venvs/nightjar-trinity"
py="$HOME/.venvs/nightjar-trinity/bin/python"
"$py" -m pip install -r "$HOME/targets/trinity/tests/requirements-test.txt" -r test/fixtures/requirements.txt
"$py" -m pip check
git -C "$HOME/targets/trinity" status --short --branch
git -C "$HOME/targets/trinity" remote -v
```

Set `targetPython` in [nightjar.config.json](nightjar.config.json) to `~/.venvs/nightjar-trinity/bin/python` for this layout. The checked-in value points at an existing machine-specific environment; **do not modify `~/targets/trinity-check`**. Check the target revision's own test prerequisites. The fixture requirements supply Nightjar's pytest plugins, not Trinity's application dependencies. Use a trusted checkout: pytest executes its code.

### 3. Configure credentials and analysis

Create a private `.env` from [.env.example](.env.example) in the Nightjar root. On a fresh install use `install -m 0600 .env.example .env`, then fill it locally. Never commit it or paste tokens into logs. `start` and `resume` load it without overriding existing variables, even empty ones.

| Setting | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini for Detective, Tirion's Google route and the optional greeting text. |
| `SONARQUBE_TOKEN` | Tirion's required read-only `sonarqube_ci` MCP connection. |
| `SONAR_TOKEN` | Nightjar's independent SonarQube Cloud REST reads. |
| `GH_TOKEN` or `GITHUB_TOKEN` | Prefer a fork-scoped token for branches, PRs and labels. Otherwise configure the service user's `gh` login ahead of time; lookup never refreshes a token interactively. |
| `DISCORD_WEBHOOK_URL` | Optional. Sends a redacted Markdown report to a trusted channel; `discordWitness` separately enables hash witnesses. |

Install Tirion at `~/.local/bin/tirion` or set `tirionPath` to its executable Linux path. Configure its `google` provider and the [required user-level MCP server and two read permissions](docs/VERIFIED.md#sonarqube-mcp). Verify the service user can run Node, Tirion, `/usr/bin/git` and `/usr/bin/gh`. Do not rely on shell aliases or a prompt to grant access at night. Set up PR analysis on the fork against `main` before running.

## Configuration and running a night

Review [the plan](nightjar.config.json) and [schema defaults](src/config.ts) **before** starting. `start` is live: it can spend model requests, push a branch and open or update a fork PR even with merging disabled.

| Setting | Checked-in plan or effective default |
|---|---|
| `targetRepoPath`, `forkRemote`, `baseBranch` | `~/targets/trinity`, `origin`, `main`. Both fetch and push URLs must identify the fork. |
| `targetWorkdir`, `targetTestPaths` | `tests`, [47 selected files](docs/trinity-tests.txt) relative to that directory. Deliberately biased toward shared-state risks, not a random sample. Slow tests excluded. |
| `surveyIterations`, `surveyConcurrency`, `isolationRepeats` | 100 shuffled suites, up to four at once, 50 in-process diagnostic repeats. Allow at least 10 GiB free on disk-backed `/var/tmp` and 1.5 GiB available RAM. |
| `shiftEnd`, `timezone` | `07:00`, `Asia/Kolkata`. Stops admitting new patrol seeds, **not** a hard shutdown. Set `shiftEnd` to `null` for one pass without patrol. |
| `allowProductEdits`, `autoMerge` | Both `false`. Keep these defaults for a test-only, human-reviewed night. |
| `budgets` | 15 Flash requests; 450 Lite requests shared by fallback, Fixer and Reporter. Each full Fixer attempt reserves 40 requests and has a 1,800 s CLI deadline. |
| `maxVerifyRepairRounds`, `maxGateRounds` | Two local repairs and two gate repairs per group in this plan, subject to remaining budget. Three initial turns plus six local repairs reserve 360 of 450 Lite requests, before other spending. |
| `targetSonarProjectKey` | `goodchanges_trinity`, **not** `goodchanges_nightjar`. |

For an unattended night, follow the [systemd user service runbook](docs/OPERATIONS.md) for install, start, status, logs and stop. The service restarts a failed process with the same ID. **WSL stops running work when Windows sleeps and can shut down when no WSL window is open. Lingering is off by default.** Keep the host awake and the user manager running. A service restart is not a reboot or sleep guarantee.

For a foreground run instead, from the Nightjar root:

```sh
night=$(date -u +%Y%m%d-%H%M%S)   # keep this ID
npm start -- start "$night"
```

From another terminal, `npm start -- status "$night"` reads SQLite. An open night is not proof a process is alive. Only one writer may run. `state/` must be owned by the service user with mode `0700`. Use a **new ID** after upgrading or changing the base revision, plan or selection. Do not start a foreground writer alongside the service.

## Pull the plug

**Practice only. Never kill, answer prompts for or manually restart the official unattended run.** Use a separate disposable Nightjar copy and target with no real publication credentials. The offline `npx vitest run test/shift-crash.test.ts` drill creates its own temporary target and checks process cleanup, the original seeds and the absence of duplicate work. For the service version see [stop or rehearse](docs/OPERATIONS.md#stop-or-rehearse-never-during-the-official-run).

For a manual CLI rehearsal on an already configured **practice** copy, use one shell. Start Node directly so `$!` is the Nightjar writer, not npm. Do not use these commands with the user service running.

```sh
night="practice-$(date -u +%Y%m%d-%H%M%S)"
node src/cli.ts start "$night" &
writer=$!
# Wait until status shows completed work AND another iteration in flight.
node src/cli.ts status "$night"
ps -p "$writer" -o pid,args
# Confirm that PID belongs to this exact practice night before continuing.
kill -KILL "$writer"
wait "$writer" || test "$?" -eq 137
node src/cli.ts status "$night"
node src/cli.ts resume "$night"
node src/cli.ts verify-log "runs/$night"
```

Compare `iteration.retried` and `iteration.done` IDs and seeds in `run.jsonl`. A process killed before a transaction commits may run again. A committed iteration must not. `resume` needs the original private ledger, not a copy of a public report.

**Recorded fork rehearsal, not the official run:** [2026-12-22T04-42-35.248Z](runs/2026-12-22T04-42-35.248Z/), on `3cfa5f9`, lasted about **1.5 hours**. The operator deliberately sent three SIGKILLs: mid-survey, mid-Tirion and mid-gate-poll. The [log](runs/2026-12-22T04-42-35.248Z/run.log) records resumptions at steps 1, 4 and 5. Four in-flight survey iterations were retried; all 109 completed iteration IDs are unique. The [original report](runs/2026-12-22T04-42-35.248Z/morning-report.md) predates the new wording: one group was rejected; one passed locally but had no SonarQube analysis. **Neither was ready for review.** The [systemd probe](docs/VERIFIED.md#disposable-systemd-user-service-not-the-fork-rehearsal) was a separate offline check.

## Verify the log

Both checks are read-only. No target, credentials or database needed after `npm ci`.

**Official unattended run:**

```sh
node src/cli.ts verify-log runs/20261222-153440 \
  --expect-count 1770 \
  --expect-hash 95a5cdcdeffd2ce4dcad2c3b8411482715e665d35e8c0b19a59e9e619f03b5da
```

**Separate crash rehearsal:**

```sh
node src/cli.ts verify-log runs/2026-12-22T04-42-35.248Z \
  --expect-count 328 \
  --expect-hash dcb366587984eb308261716cd1aad41344c19c75a75b3c50c7cb2b4aa4a23a46
```

`OK` means the canonical event chain in `run.jsonl`, its readable `run.log` mirror and `HEAD.json` agree with the supplied count and hash. You can omit the two flags for an internal check, or use a bare night ID. Keep a separate trusted copy of the final count and hash: someone who can rewrite the entire directory can recompute the chain. The check does **not** authenticate the operator, prove why a process died or sign the reports. A Discord witness is additional evidence, not immutable proof. Do not reformat files under `runs/`.

## Trust boundaries

- **Never merges by default.** A passing candidate is labelled `ready-for-human`. Only explicit `autoMerge: true` can request a merge, with a matching head. Keep branch protection enabled.
- **Fork only.** The publisher checks every configured fetch and push URL, GitHub fork metadata, parent, base and PR identity. It publishes only to `goodchanges/trinity`. Never push or open a PR against `Abilityai/trinity`.
- **Test files only by default.** After validating a brief, Nightjar adds every member's test file from the pinned survey, not a model guess. It removes and records non-test paths. Allowed paths must be named in the brief and be `conftest.py`, `test_*.py`, `*_test.py` or under a `tests/` directory. With no eligible path, the group needs a person, not a Tirion turn. Both agents are instructed to repair setup, teardown or isolation, and disclose suspected product bugs.
- **Independent [diff policy](src/guardrails/diff-policy.ts).** Staged, unstaged and untracked paths are checked, including another check of the actual index before commit. The policy rejects out-of-scope edits, empty or unparseable diffs, added skip/xfail/flaky markers or reruns, removed tests, reduced assertion counts and wait-only increases. A rejected edit can remain in a disposable worktree; these checks govern acceptance, not every write a tool might attempt.
- **Repeated local verification.** Replay original failing seeds and known pairs. Normally run each member alone for `verifyRepeats` (200) repeats, plus `verifyFreshRuns` (20) fresh solos for tests known to fail alone. Only if all five fresh solos on the base passed and repeat 1 passed but every later repeat failed, substitute `verifyUnrepeatableFreshRuns` (60) fresh processes for that member’s repeat job. Missing or intermittent evidence keeps the strict check. Every fresh solo must pass. All groups still run `verifyShuffledSuites` (20) fresh shuffled suites. Missing evidence and skipped group members are not passes. Unexpected bystander failures get a same-order base comparison; confirmed regressions block publication. [Decision table and diagnostics](docs/WORKFLOW.md#verification-and-publication).
- **Exact-commit gate.** Local success can open a PR for analysis, not approve it. A stale SHA, unavailable gate, missing analysis or non-OK status cannot make it ready.

These are finite checks, not a proof of every possible order, assertion strength or root cause. A test directory can contain non-test logic. Test code runs as the local user; private HOME/TMPDIR, filtered environments, redaction and a worktree are **not** an OS sandbox. Review diffs and reports before sharing them. A clean streak's `(1-p)^n` estimate assumes independent observations at a conservative old failure rate, not the probability the fix is correct.

## SonarQube integration

Tirion is instructed to read open issues for touched files through the **SonarQube MCP server** `sonarqube_ci`. Detective also collects file issues via REST. Neither an agent's opinion nor the Nightjar project's own gate decides a target PR. **Vortex is a paid add-on this Free organisation lacks**; [Vortex was not used](docs/VERIFIED.md#vortex).

The Verifier independently reads the **SonarQube Cloud REST API**. The PR analysis must name the locally verified commit, and its gate must agree with `project_status` and be `OK`. A trusted scanner receipt, if present, must also match. Nightjar rechecks the GitHub head and remote branch. New PR issues can go back to Tirion for a bounded repair; a new commit starts verification again. There is no main-branch fallback.

GitHub lookups get up to five attempts. A transport failure keeps the verified branch pending without spending a repair round, including when the PR body or label update fails. Patrol retries at most once per group every ten minutes and there is one bounded final pass. A wrong fork, URL, head or PR identity is a final refusal. If publication is still unconfirmed, check the named local branch and the fork before opening a PR. Nightjar never resends a merge request.

After a ten-minute analysis wait, a missing result stays pending. Patrol can recheck every ten minutes; a final check gets up to two minutes per pending PR. Without analysis, the proposal remains `needs-human`, **verified locally but never analysed by SonarQube**. See [external-call limits and recovery](docs/VERIFIED.md#unattended-external-call-audit).

## Read the morning handoff

Open `runs/<nightId>/morning-report.md` or `morning-report.html`, keeping `verification-failures.md` beside it. The greeting counts **repair groups**; the forecast counts outstanding **tests** and separates unconfirmed GitHub publication or updates from missing SonarQube analysis. Neither case is ready for review. Expand a member to see any fresh-process substitution and the actual number checked. Only locally verified, gate-OK proposals with confirmed updates or merges reduce that count. An unmerged proposal has not changed the base. Expand a group for per-test observations, then inspect **Needs you**, **What went wrong** and the local tracebacks. Missing cost or usage is unknown, not free.

## AI tools used

Tirion was the main builder. Codex and Claude helped with planning, review and live testing. Claude also wrote the build prompts given to Tirion and checked the results.

At runtime Nightjar orchestrates the agents with Omega, uses Gemini for diagnosis and greeting text, and invokes Tirion headlessly for repairs. Counts and decisions come from the ledger, not generated prose.

Greptile, a GitHub app installed on the account, automatically commented on the fork PRs. Nightjar does not use those comments for any decision.
