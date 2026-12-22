# Nightjar

Nightjar is an overnight pytest flake hunter. Milestone 4 runs Scout, Detective, Fixer, Verifier, patrol and Reporter in a resumable Omega workflow. A verified proposal can open a real PR **only on `goodchanges/trinity`**. By default a human reviews it; `autoMerge` defaults to `false`. No patch is merged on the strength of local tests or a green main gate alone.

## What we survey, and why

The target is **our `goodchanges/trinity` fork of `Abilityai/trinity`** (Apache-2.0, Python 3.13). The full suite produced about 47,000 test results and took over an hour per run. Repeating that suite enough times won't fit in one night. We deliberately chose a **biased sample**, not a random sample or a claim about the whole project:

- 44 files from Trinity's own `tests/lint_sys_modules_baseline.txt` list of `sys.modules` offenders. Shared module state can make order matter; a listing alone does not prove a flake.
- Three additional files that failed early during full-suite runs. Three *other* early failures were left out because they always failed on this machine, not intermittently.

The ordered list is [docs/trinity-tests.txt](docs/trinity-tests.txt), 47 files relative to Trinity's `tests/` directory. Slow tests are excluded. On Dec 17, on normal disk with four runs in parallel (18 cores, 7.5 GB allocated to WSL), a run took about four minutes. Replaying a seed gave the same failures in all 11 replays. These are observations from that setup, not a guarantee for other commits or machines. The deterministic polluter in `test/fixtures/pytest` is **only** a Nightjar test fixture, never a demo target.

## Running locally

Use Linux/WSL, Node 22.18+ and `npm ci`. The checked-in [configuration](nightjar.config.json) expects the fork at `~/targets/trinity`, `origin` pointing to `goodchanges/trinity`, and Python at `~/targets/trinity-check/.venv-check/bin/python` **outside** the checkout. Use that interpreter as-is; don't change `trinity-check`. The target environment needs pytest, pytest-randomly, pytest-timeout, pytest-reportlog, pytest-repeat and detect-test-pollution. Never push to or open a PR against `Abilityai/trinity`.

`targetTestPaths` accepts an array or a file with one path per line (the list file is relative to the config). The ordered selection is hashed into the ledger. Survey runs start in `<target>/tests` with `-m "not slow" --timeout=300 -p no:cacheprovider -o tmp_path_retention_policy=none -o addopts=`, a deterministic seed and both JUnit and reportlog outputs. Isolation disables randomization. Each invocation has private, disposable HOME and TMPDIR directories on disk and a minimal environment. This prevents accidental inheritance of credentials; it is **not** an OS sandbox for untrusted repositories.

Set `GEMINI_API_KEY`, `SONAR_TOKEN` (SonarQube Cloud Web API) and `SONARQUBE_TOKEN` (Tirion's **required**, user-level read-only `sonarqube_ci` MCP server; see [verified setup](docs/VERIFIED.md#sonarqube-mcp)). `start` and `resume` load `.env` from the Nightjar root when present, without replacing existing environment variables. Missing or blank credentials stop the launch before opening a shift. `status` and `verify-log` need no credentials. Set `targetSonarProjectKey` for **the fork**, not Nightjar.

Install `gh` on `/usr/bin:/bin` and choose one GitHub authentication method before `start` or `resume`:

- Export a fork-scoped `GH_TOKEN` (preferred) or `GITHUB_TOKEN`, or set it in the private `.env`.
- Leave both empty to use the service user's existing GitHub CLI login. Nightjar runs `gh auth token --hostname github.com --no-refresh` **once** at startup, noninteractively, with a ten-second timeout. It keeps the token in memory only. Never paste the command's output into a log or report.

Nightjar creates `state/` with mode `0700`. If it already exists, it must be a real directory owned by the service user with exactly those permissions. Nightjar refuses unsafe state rather than changing its permissions. Authenticated publication uses a disposable home beneath `state/`, with Git discovery stopped at `state/`. On startup the writer removes only matching private homes whose owner process is gone.

If neither method supplies a usable credential, startup stops before opening the shift and names only the missing variables. Grant permission to push branches and manage PRs and labels on the fork; grant merge permission only if enabled. Configure fork PR analysis against `main`. Publication uses an isolated GitHub environment, not the checkout's credentials. The original checkout must stay clean on the base branch at the surveyed revision.

`tirionPath` defaults to `~/.local/bin/tirion`. Nightjar expands `~/` and resolves relative paths from the config directory. `start` and `resume` check for an executable Linux file before opening the ledger. The child gets only the binary's directory, `/usr/local/bin`, `/usr/bin` and `/bin` on `PATH`, not your login shell's PATH.

From the Nightjar root, use the `nightjar` package bin or its equivalent `npm start --`:

```sh
npm start -- start [nightId]
npm start -- status [nightId]
npm start -- resume [nightId]
npm start -- verify-log runs/<nightId>/
```

Omit the brackets when supplying an ID. `start` reopens an unfinished night or assigns a timestamp to a new one. `resume` and `status` default to the latest recorded night. A supplied ID selects that night; use a fresh one for a different commit or plan. Status reads SQLite, not the log mirror or a PID file. `open` means the last shift has not recorded an end or clean shutdown, not that a process is necessarily alive. An interrupted shift resumes from the last atomic Omega checkpoint in `state/`; committed SQLite iterations are not repeated. The log in `runs/` is exported by the run logger only. `verify-log` also accepts a bare ID or `runs/<nightId>` and checks the chain and its two mirrors; retain an independent count and hash for stronger evidence.

The official [night plan](nightjar.config.json) sets `surveyIterations` to **100**, with four suites in parallel. At the measured 6.9 minutes per batch, 25 batches take about **2 hours 53 minutes** rather than roughly 4.3 hours for 150 iterations. This leaves more time for verification and repair; the estimate is not a deadline. Use a new night ID when changing the plan.

Scout creates pytest workspaces inside the service user's private `0700` directory `/var/tmp/nightjar-pytest-<uid>/`. The volume must be root-owned and, if writable by others, sticky. Scout waits below 10 GiB free on `/var/tmp` or 1.5 GiB available RAM. It limits survey concurrency to four and kills a pytest group after 15 minutes (polluter search: 30 minutes). A missing summary, incomplete collection, inconsistent report or machine failure is logged as infrastructure. Seeded suites use `--continue-on-collection-errors`: only when tests actually ran and all reports reconcile can a failed collector enter the baseline, keyed by node and error signature. It is not an executable test. Scout retries the same iteration up to twice with the original seed and resource checks. The ledger counts one usable run on recovery, or one terminal infrastructure failure and **no** results after exhaustion. It keeps the ordered node IDs and redacted, bounded traceback evidence. Failure rates and Wilson 95% intervals use non-skipped outcomes at the same commit and selection. Both a pass and a failure are required. Timeout, network and OS signatures take precedence as infrastructure.

Scout runs each suspect alone in **five fresh pytest processes**. Mixed solo outcomes indicate an intrinsic flake. Five failures indicate order dependence: the test needs state from a predecessor, so Scout does not search for a polluter. After five passes, Scout runs `isolationRepeats` repetitions in one process. A first pass followed by failures is evidence of self-pollution, not intrinsic flakiness. These five-pass cases are order-dependent; bisection uses only the observed failing prefix through the victim. Scout saves the last 40 lines of each search (redacted, at most 4,096 characters), its exit code and seed. If it finds no polluter, it tries one more recorded order from a different failing seed when available.

Up to `surveyConcurrency` classifications run at once. Searches for victims in the same file share a candidate: Scout runs just the polluter followed by the victim twice in separate processes. Both victim runs must fail to confirm the pair; otherwise Scout falls back to bisection. Each solo, repeat and pair attempt is independently resumable.

## Investigation and repair

Before investigation Nightjar persists connected groups: the same file and a shared error signature, **or** the same polluter even across files. A group gets one brief identifying all members, one initial Fixer turn, one verification sequence and at most one PR. A later patrol sibling is not credited automatically; an existing proposal must be checked against the expanded group. Ambiguous or unavailable prior repairs go to human review.

Detective reads the surveyed Git revision, not local edits. It gathers test source, a polluter excerpt, up to three distinct failure traces, recent history and open SonarQube issues. If Scout recorded self-pollution, one sentence names the affected members and directs Detective to state that needs resetting between repeats, even if a polluter was also found. Each file is queried directly as `<project>:<repo-relative path>`. A missing file component is noted as zero open issues; an unavailable service, invalid response or missing branch is not an empty result. A transient file lookup failure (timeout, network error, HTTP 408/429/5xx or invalid response) retries the complete lookup once after 250 ms. Logs give the category or HTTP status, not remote response bodies. An isolated Python AST helper selects the fixtures requested by the test and polluter, their dependencies, applicable autouse fixtures and relevant imports from ancestor `conftest.py` files. It does not execute target code; dynamically computed fixture names and external plugins may not be visible. The complete prompt, including instructions and retry feedback, is capped at 40,000 characters. Logs contain section sizes, not the prompt or raw replies.

On the first pass, Detective tries Gemini 3.8 Flash at most twice per group, then Gemini 3.5 Flash Lite (`budgets.models.detectiveFallback`) up to twice if retryable. It goes straight to Lite if Flash's 15-request pool is empty. Failed and interrupted attempts stay charged. Both models have a 300-second deadline per attempt and must return the same six required fields in a bare or single `json`-fenced object. Nightjar adds `testId` from the finding locally, validates the strict seven-field brief and attaches `testIds` for multi-test groups. Malformed replies receive only safe validation feedback. Confidence below 0.5, exhausted retries and unavailable source require human review.

HTTP 503, a 429 without a retry hint, and timeouts count as overload. Detective waits 30 seconds, then 120 seconds, plus up to 10% jitter before retrying. Two consecutive Flash overloads across tests send new work directly to Lite for 15 minutes, even after restart. The next Flash request probes recovery. If Lite is empty while Flash is cooling down, Detective reports `provider-overloaded`, not `budget-reached`. Only two empty pools produce a Detective budget refusal. The ledger, run log and morning report identify the model that wrote each accepted brief, even after Fixer changes the test's status.

After all first-pass investigations, tests whose attempts failed **only** with 503, 429 or timeout share one 10-minute pause and get one additional probe each, subject to remaining funds and the circuit. Both the pause deadline and probe reservations survive restart. An explicit `budgets.maxAttemptsPerWorkKey` caps total attempts, including the probe. Without it, Fixer and Reporter retain their three-turn limits.

Detective fallback and Reporter each use one request from the same 450-request Flash Lite pool as Fixer. Fixer reserves the full `tirionMaxModelRequests` allowance (default 40) before claiming a worktree or creating a branch, and again before a retry. Eleven full Fixer turns alone leave ten single requests, not another Fixer turn.

Fixer uses `worktrees/fix-<slug>-<nightId>` on the target's `nightjar/fix-<slug>-<nightId>` branch. The slug includes a digest to separate similarly named tests. Tirion runs through Omega with the pinned Google Flash Lite route, an explicit environment and `fail-on-ask`. Its tool list includes only the two read-only SonarQube tools for MCP. Exit 75 retries in the same tree within the configured limits. A failed required SonarQube connection is recorded as `sonar-unavailable`; terminal launch errors and route mismatches lead to `needs-human`. Rejected diffs go to the Verifier for the same bounded repair decision as failed tests. The ledger retains CLI receipts and session IDs, not an authorization to merge. For a terminal failure or disconnect the receipt includes the redacted stderr tail (at most 40 lines and 4,096 characters). The run log gives a one-line cause, not the prompt or full stderr.

**Gemini quotas during Fixer work:**

- An explicit input-token or request **per-minute** limit pauses the turn. Nightjar waits for Google's retry delay (60 seconds if omitted) plus jitter, at most 120 seconds total. It then sends a headless continuation to the exact Tirion session in the same worktree with the same pinned model, `fail-on-ask` and tool restrictions. The CLI's request cap applies to each prompt, so a turn that has used 8 of 40 requests can resume with at most 32. A pause never buys a new grant.
- The ledger records the wait, deadline, session, pause count and remaining requests. A restart during the wait sleeps only the remaining time. After six pauses, or without a safe session ID or request count, the turn fails closed. A crash during an active continuation with unknown usage does not refill the allowance.
- A **daily** quota stops new Fixer turns for the rest of that night, including verification and gate repairs. Outstanding briefs get `needs-human` with reason `budget-reached`. Already patched groups still go through verification, and reporting still runs. A generic 429 without an identified minute or daily quota does not authorize resuming a session.

Nightjar checks staged, unstaged and new files against the accepted brief's exact `filesToTouch`. A change to any other file is rejected automatically. The rejection, run log and repair feedback name both the offending and allowed paths. Tirion must restore the out-of-scope files to their base versions, not expand the brief. Other policy findings include the file and line when known (original lines for removed tests or assertions). It parses the Python changes without executing them, checking for disabled tests, retry configuration, removed tests, fewer assertions per test and wait-only increases. Invalid or empty diffs fail closed. Review both accepted and rejected worktrees before reusing or removing them. The Verifier rechecks policy and the staged patch before running tests. All changes are committed on the repair branch, never on the base branch.

## Verification and publication

The diff policy runs first. Then each stage runs up to `surveyConcurrency` pytest processes at once (default and maximum 4). On the first rejection Nightjar stops scheduling jobs, waits for the in-flight ones to record their results and does not start the next stage. Every job has its own resumable ledger iteration. The log shows a group estimate from measured survey and solo timings and an elapsed time for each completed stage. Estimates are not deadlines.

1. Replay every original failing seed with the original ordered selection and compare the exact executed node order. Also replay each known polluter → victim pair by itself.
2. Start one fresh process per member and run **only that member** `verifyRepeats` times inside it using pytest-repeat (default 200). Members classified as failing when run alone **also** get `verifyFreshRuns` separate single-run processes (default 20). The PR and both reports count actual per-test observations, not process launches.
3. Run `verifyShuffledSuites` full selected suites (default 20) with fresh seeds. Every fixed test must run and pass. Missing or inconsistent reports, a new collector error, changed replay order and skips of fixed tests reject the proposal. Failures of other tests already observed on the same base and selection are disclosed in the PR rather than counted against the fix.

A short survey can miss a flake. When another test fails for the first time during replay or shuffle, Nightjar checks that same seed and order in a clean, detached worktree of the pinned **base SHA**. One check covers all newly failing tests in that run. The original checkout is never switched. Nightjar removes the comparison worktree after the check.

| Base result | Same-seed patch confirmation | Decision |
|---|---|---|
| Fails | Not needed for this test | **Pre-existing.** Add it to this verification's baseline, log the ID and seed, and make the base failure available to patrol and the morning report. |
| Passes | Fails again | **Regression.** Reject the patch and include the confirmed failure in any funded repair. |
| Passes | Passes | **Inconclusive.** Log the observation and add one fresh shuffled suite per distinct inconclusive test. This alone neither rejects the patch nor triggers repair. |

A missing, skipped or out-of-order comparison is not a pass. Group members must still pass on every patch run, including confirmations. The ledger ties comparisons to their source iteration: restart reuses completed checks and resumes interrupted jobs with their original seeds. Patch confirmations and extra suites count toward per-test totals; base checks do not.

For eight such members, isolation starts **168 processes** (8 repeat jobs + 160 fresh solos), not 1,600. With one shared failing seed, no polluter pairs and 20 shuffled suites, that is 189 processes across the three pytest stages, with 241 observations per member on a clean pass. Real totals depend on the recorded seeds and pairs.

Nightjar stores **no verification diagnostic for a passing pytest run**. Failed and infrastructure runs retain up to three failing IDs, outcomes and redacted report-log traces (at most 60 lines and 4,096 characters per trace), followed by the pytest summary or the infrastructure reason. Repeat failures show the pattern, for example `repeat 1 passed, repeats 2-200 failed (199/200); the test leaks state into its own reruns; reset that state in setup or teardown`. An interrupted repeat counts only the complete prefix as diagnostic evidence, never as a valid result. Both morning reports link to `verification-failures.md` in the same run directory for these diagnostics, including earlier attempts. The PR's verification failure section shows only failed group members and confirmed regressions on that branch, or `None`. Other failures reproduced on the base appear by name only under **Other failures observed on the base (not caused by this patch)**. An inconclusive comparison is not a confirmed regression.

A rejected diff, failing group member or confirmed regression can start up to `maxVerifyRepairRounds` additional Fixer turns **per group** (default 1, zero disables). Nightjar reserves the full turn first. Tirion gets the same brief, stage, affected tests, seed and the stored diagnostic filtered to responsible failures, or structured policy reasons for a rejected diff. Infrastructure failures block publication without speculative repairs. Tirion repairs the same branch. Verification starts over at the diff policy; only the new candidate counts toward the final pass totals. The repair plan, completed turn and verification position survive restarts. No budget or an exhausted local repair limit leaves a failing proposal rejected, not published.

Before publication Nightjar checks **all** fetch and push URLs for `forkRemote` and `gh repo view goodchanges/trinity` (including parent and default branch). Only the canonical fork can receive the verified SHA. `gh pr list` checks the head across all states before creation. Pushes, PRs, labels and opt-in merges have durable receipts and are reconciled against the remote. Never change the remote to `Abilityai/trinity`.

PR titles identify the test count, file and cause, for example `Nightjar: fix 8 flaky tests in test_login_rate_limit_split.py (shared-state)`. The Markdown body shows each stage, all members, baseline failures, before/after counts, seeds, hypothesis, Tirion session and gate. If it would reach 60,000 characters, the body ends at a complete line with an omission notice; the ledger retains full results.

The PR and both reports use the **lower bound of the Wilson 95% interval**, not the observed failure fraction, for the plausible old failure rate `p`. The chance of a clean streak in `n` independent runs is `(1-p)^n`, **not** the probability that the patch is correct. For example, with two failures in four surveys: “If the test were still broken at its lowest plausible old failure rate (15%), the chance of passing all 230 runs would be about 1 in 10^16.” Small probabilities are rounded to the nearest order of magnitude using the unrounded bound. Tables use the short form (`about 1 in 10^16`), with one worked example below. For a group the report shows the most likely individual clean streak, not the product of probabilities for related tests.

The PR gate has a ten-minute deadline per round, including time lost to restarts. A trusted scanner integration can place `state/sonar-<full-sha>.json` before polling, owned by the service user, not group/world writable, with `project`, numeric `pr`, `sha` and `ceTaskId` for that exact scan. Do not take this from the candidate checkout. The CE task must succeed for the correct component and supply an analysis ID. Otherwise, when no receipt exists, Nightjar uses `pullRequest`, never a branch. A matching analyzed revision and `OK` are required. An absent or incomplete PR row, older commit or disagreement between the PR row and `project_status` is pending. Nightjar polls both views with backoff (2 seconds up to 30 seconds), never substitutes the main gate, and reports `TIMEOUT` if the views do not converge by the deadline. A stale result, timeout, missing analysis, `NONE`, `WARN` or `ERROR` cannot authorize a merge.

A timeout or unavailable analysis leaves a verified group **`gate-pending`**, not rejected or ready. Nightjar moves to the next group without spending a gate repair round. Between patrol iterations it checks each pending PR at most once every ten minutes. Immediately before the report, even with patrol disabled, it makes a final check with a two-minute deadline per pending PR. The ledger preserves the cooldown, deadline and completed result across restarts.

A late `OK` still requires the exact verified commit. Nightjar rechecks the PR head and remote branch before updating the body and label. A changed head is not approved. A late `ERROR` follows normal gate repair while there is time before `shiftEnd`; otherwise it needs human review. With no result at the final check, the PR and ledger say `verified locally; SonarQube never analysed this commit` and the decision is `needs-human`.

The gate repair budget is independent: on a non-passing analysis, open PR issues can trigger up to `maxGateRounds` additional Fixer turns (default 2) on that branch, subject to the same nightly request pool. Each new commit goes through all checks again. Nightjar uses `needs-human` or `ready-for-human`; only `autoMerge: true` permits merging a fully passing PR with a matching head SHA. Keep branch protection enabled.

## Patrol and morning report

`shiftEnd` defaults to `07:00` in the configured `timezone` (`Asia/Kolkata` for the official night). **This is a cutoff for starting new patrol seeds, not a shutdown timer.** Nightjar uses the first such local minute at or after the original start, not a new deadline on restart. If verification is still running at 07:00, it finishes, including its repair and gate work. Patrol then starts no new seed and the morning report runs normally. After verification, patrol runs new seeds on the pinned base and routes new mixed outcomes through classification, investigation, repair and verification. It considers newly reproduced base failures alongside the survey, not patched observations or unrelated tests from a targeted check. Until classified, discoveries appear as `awaiting patrol` in the morning report, even if patrol is disabled. It finishes an in-flight seed and its handoffs, but schedules no new seed at or after cutoff. Set `shiftEnd` to `null` for a single pass without patrol. Use a **fresh night ID** when upgrading from an earlier milestone 4 run or changing the verification plan. Do not mix old console-tail evidence with this version's comparison and traceback records.

**What went wrong** is an oldest-first incident timeline, not a list of expected survey or isolation failures. It uses short file and test-count labels; `run.log` retains the full branch and commit. It counts repeated iterations on resume, groups overloads, fallbacks and quota pauses, and records infrastructure trouble, Tirion causes, verification rejections, newly reproduced base failures, failed gates and repairs. It shows up to 25 lines and points to `run.log` for omitted entries. Crashes, rejections and Tirion failures take priority; if necessary they share lines.

Read `runs/<nightId>/morning-report.md` or open `runs/<nightId>/morning-report.html`. Nightjar greets the maintainers with counts of fixes ready for review, rejected repairs and recovered crashes. These counts come from the ledger, not Gemini, even with the fallback greeting. **Test evidence** has one row per repair group with summed observations; expand a group below the table for the test names, individual counts, Wilson bounds and odds. The forecast still counts tests. The shift ledger treats unreported usage and cost as unknown. Keep `verification-failures.md` beside the reports so their relative links work.

If `DISCORD_WEBHOOK_URL` is set, Nightjar saves all three files first, then sends the redacted morning Markdown as one attachment with mentions disabled. Use only a trusted channel: test names and PR links are included. The linked tracebacks stay local. Only an explicit 429 can trigger another attempt. Ambiguous deliveries are recorded, not resent. `discordWitness` controls the separate hourly and end-of-shift hash witnesses.

## Running unattended with systemd

Use a Linux user manager (enable systemd in WSL first). The [unit template](docs/nightjar.service) assumes the repo is `~/nightjar` and Node 22.18+ is on its explicit `PATH`; adjust those paths before installing. The CLI loads `.env` itself. Verify the checkout, credentials, selected files, budgets and local cutoff **before** starting. Installation does not start a shift:

```sh
mkdir -p ~/.config/systemd/user
install -m 0644 docs/nightjar.service ~/.config/systemd/user/nightjar@.service
systemctl --user daemon-reload
```

Use one unique night ID per intended run. `Restart=on-failure` reuses that ID and the last checkpoint. Keep the user manager running after logout (for example, configure lingering with your administrator) and prevent sleep.

```sh
night=$(date +%Y%m%d-%H%M%S)
systemctl --user start "nightjar@$night.service"
journalctl --user -u "nightjar@$night.service" -f
npm start -- status "$night"
npm start -- verify-log "$night"
```

Do not run a second CLI writer alongside systemd, or intervene in the official run. Use a separate disposable night for crash rehearsals.

## Development

The tests use a disposable fixture, **not Trinity**. By default they use the configured Python interpreter; to use a separate fixture environment like CI, run `python3 -m venv .venv-test` and `.venv-test/bin/python -m pip install -r test/fixtures/requirements.txt`. Run `npm run build && npm run lint && npm test && npm run test:coverage`. Vitest uses at most three file workers to bound competing process groups. The counting tests use fake pytest executions but real SQLite transactions and log flushes. Disposable fixture workspaces prefer a writable, executable Linux `/dev/shm` with at least 256 MiB free and otherwise use the normal temp directory. Production storage and the four-way verification limit are unchanged. The crash tests kill only their own fixture processes in temporary workspaces. Never interrupt an official shift for a rehearsal. Nightjar is built with Tirion. The tests exercise Omega locally with offline model and Tirion responses; they do not need live credentials.
