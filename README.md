# Nightjar

Nightjar is an overnight pytest flake hunter. Milestone 3 runs Scout, Detective and Fixer in a resumable Omega workflow. An accepted patch stays in a local target worktree for review. **Patched does not mean verified.** Verification and patrol remain deferred. Nightjar does not push, open PRs or merge changes in this milestone.

## What we survey, and why

The target is **our `goodchanges/trinity` fork of `Abilityai/trinity`** (Apache-2.0, Python 3.13). The full suite produced about 47,000 test results and took over an hour per run. Repeating that suite enough times won't fit in one night. We deliberately chose a **biased sample**, not a random sample or a claim about the whole project:

- 44 files from Trinity's own `tests/lint_sys_modules_baseline.txt` list of `sys.modules` offenders. Shared module state can make order matter; a listing alone does not prove a flake.
- Three additional files that failed early during full-suite runs. Three *other* early failures were left out because they always failed on this machine, not intermittently.

The ordered list is [docs/trinity-tests.txt](docs/trinity-tests.txt), 47 files relative to Trinity's `tests/` directory. Slow tests are excluded. On Dec 17, on normal disk with four runs in parallel (18 cores, 7.5 GB allocated to WSL), a run took about four minutes. Replaying a seed gave the same failures in all 11 replays. These are observations from that setup, not a guarantee for other commits or machines. The deterministic polluter in `test/fixtures/pytest` is **only** a Nightjar test fixture, never a demo target.

## Running locally

Use Linux/WSL, Node 22.18+ and `npm ci`. The checked-in [configuration](nightjar.config.json) expects the fork at `~/targets/trinity`, `origin` pointing to `goodchanges/trinity`, and Python at `~/targets/trinity-check/.venv-check/bin/python` **outside** the checkout. Use that interpreter as-is; don't change `trinity-check`. The target environment needs pytest, pytest-randomly, pytest-timeout, pytest-reportlog, pytest-repeat and detect-test-pollution. Never push to or open a PR against `Abilityai/trinity`.

`targetTestPaths` accepts an array or a file with one path per line (the list file is relative to the config). The ordered selection is hashed into the ledger. Survey runs start in `<target>/tests` with `-m "not slow" --timeout=300 -p no:cacheprovider -o tmp_path_retention_policy=none -o addopts=`, a deterministic seed and both JUnit and reportlog outputs. Isolation disables randomization. Each invocation has private, disposable HOME and TMPDIR directories on disk and a minimal environment. This prevents accidental inheritance of credentials; it is **not** an OS sandbox for untrusted repositories.

Set `GEMINI_API_KEY`, `SONAR_TOKEN` (SonarQube Cloud Web API) and `SONARQUBE_TOKEN` (Tirion's **required**, user-level read-only `sonarqube_ci` MCP server; see [verified setup](docs/VERIFIED.md#sonarqube-mcp)). `start` and `resume` load `.env` from the Nightjar root when present, without replacing existing environment variables. Missing or blank credentials stop the launch before opening a shift. `status` and `verify-log` need no credentials. Set `targetSonarProjectKey` for **the fork**, not Nightjar.

`tirionPath` defaults to `~/.local/bin/tirion`. Nightjar expands `~/` and resolves relative paths from the config directory. `start` and `resume` check for an executable Linux file before opening the ledger. The child gets only the binary's directory, `/usr/local/bin`, `/usr/bin` and `/bin` on `PATH`, not your login shell's PATH.

From the Nightjar root, use the `nightjar` package bin or its equivalent `npm start --`:

```sh
npm start -- start [nightId]
npm start -- status [nightId]
npm start -- resume [nightId]
npm start -- verify-log runs/<nightId>/
```

Omit the brackets when supplying an ID. `start` reopens an unfinished night or assigns a timestamp to a new one. `resume` and `status` default to the latest recorded night. A supplied ID selects that night; use a fresh one for a different commit or plan. Status reads SQLite, not the log mirror or a PID file. `open` means the last shift has not recorded an end or clean shutdown, not that a process is necessarily alive. An interrupted shift resumes from the last atomic Omega checkpoint in `state/`; committed SQLite iterations are not repeated. The log in `runs/` is exported by the run logger only. `verify-log` also accepts a bare ID or `runs/<nightId>` and checks the chain and its two mirrors; retain an independent count and hash for stronger evidence.

Scout waits below 10 GiB free on `/var/tmp` or 1.5 GiB available RAM. It limits survey concurrency to four and kills a pytest group after 15 minutes (polluter search: 30 minutes). A missing summary, collection error, inconsistent report or machine failure is logged as infrastructure. Scout retries the same iteration up to twice with the original seed and resource checks. The ledger counts one usable run on recovery, or one terminal infrastructure failure and **no** results after exhaustion. It keeps the ordered node IDs and redacted, bounded traceback evidence. Failure rates and Wilson 95% intervals use non-skipped outcomes at the same commit and selection. Both a pass and a failure are required. Timeout, network and OS signatures take precedence as infrastructure.

Scout runs each suspect alone in **five fresh pytest processes**. Mixed solo outcomes indicate an intrinsic flake. Five failures indicate order dependence: the test needs state from a predecessor, so Scout does not search for a polluter. After five passes, Scout runs `isolationRepeats` repetitions in one process. A first pass followed by failures is evidence of self-pollution, not intrinsic flakiness. These five-pass cases are order-dependent; bisection uses only the observed failing prefix through the victim. Scout saves the last 40 lines of each search (redacted, at most 4,096 characters), its exit code and seed. If it finds no polluter, it tries one more recorded order from a different failing seed when available.

Up to `surveyConcurrency` classifications run at once. Searches for victims in the same file share a candidate: Scout runs just the polluter followed by the victim twice in separate processes. Both victim runs must fail to confirm the pair; otherwise Scout falls back to bisection. Each solo, repeat and pair attempt is independently resumable.

## Investigation and repair

Detective reads the surveyed Git revision, not local edits. It gathers test source, a polluter excerpt, up to three distinct failure traces, recent history and open SonarQube issues. Each file is queried directly as `<project>:<repo-relative path>`. A missing file component is noted as zero open issues; an unavailable service, invalid response or missing branch is not an empty result. An isolated Python AST helper selects the fixtures requested by the test and polluter, their dependencies, applicable autouse fixtures and relevant imports from ancestor `conftest.py` files. It does not execute target code; dynamically computed fixture names and external plugins may not be visible. The complete prompt, including instructions and retry feedback, is capped at 40,000 characters. Logs contain section sizes, not the prompt or raw replies.

On the first pass, Detective tries Gemini 3.8 Flash at most twice per test, then Gemini 3.5 Flash Lite (`budgets.models.detectiveFallback`) up to twice if retryable. It goes straight to Lite if Flash's 15-request pool is empty. Failed and interrupted attempts stay charged. Both models have a 300-second deadline per attempt and must return the same six required fields in a bare or single `json`-fenced object. Nightjar adds `testId` from the finding locally and validates the strict seven-field Fixer brief. Malformed replies receive only safe validation feedback. Confidence below 0.5, exhausted retries and unavailable source require human review.

HTTP 503, a 429 without a retry hint, and timeouts count as overload. Detective waits 30 seconds, then 120 seconds, plus up to 10% jitter before retrying. Two consecutive Flash overloads across tests send new work directly to Lite for 15 minutes, even after restart. The next Flash request probes recovery. If Lite is empty while Flash is cooling down, Detective reports `provider-overloaded`, not `budget-reached`. Only two empty pools produce a Detective budget refusal. The ledger, run log and morning report identify the model that wrote each accepted brief, even after Fixer changes the test's status.

After all first-pass investigations, tests whose attempts failed **only** with 503, 429 or timeout share one 10-minute pause and get one additional probe each, subject to remaining funds and the circuit. Both the pause deadline and probe reservations survive restart. An explicit `budgets.maxAttemptsPerWorkKey` caps total attempts, including the probe. Without it, Fixer and Reporter retain their three-turn limits.

Detective fallback and Reporter each use one request from the same 450-request Flash Lite pool as Fixer. Fixer reserves the full `tirionMaxModelRequests` allowance (default 40) before claiming a worktree or creating a branch, and again before a retry. Eleven full Fixer turns alone leave ten single requests, not another Fixer turn.

Fixer uses `worktrees/fix-<slug>-<nightId>` on the target's `nightjar/fix-<slug>-<nightId>` branch. The slug includes a digest to separate similarly named tests. Tirion runs through Omega with the pinned Google Flash Lite route, an explicit environment and `fail-on-ask`. Its tool list includes only the two read-only SonarQube tools for MCP. Exit 75 retries in the same tree within the configured limits. A failed required SonarQube connection is recorded as `sonar-unavailable`; other terminal errors, route mismatches and rejected diffs also lead to `needs-human`. The ledger retains CLI receipts and session IDs, not an authorization to merge. For each non-completed run the receipt includes the redacted stderr tail (at most 40 lines and 4,096 characters). The run log gives a one-line cause, not the prompt or full stderr.

Nightjar checks staged, unstaged and new files against the brief's exact paths. It parses the Python changes without executing them, checking for disabled tests, retry configuration, removed tests, fewer assertions per test and wait-only increases. Invalid or empty diffs fail closed. Review both accepted and rejected worktrees before reusing or removing them. The branch/PR gate client treats only `OK` as passing; no gate polling or SHA verification runs yet.

## Development

The tests use a disposable fixture, **not Trinity**. By default they use the configured Python interpreter; to use a separate fixture environment like CI, run `python3 -m venv .venv-test` and `.venv-test/bin/python -m pip install -r test/fixtures/requirements.txt`. Run `npm run build && npm run lint && npm test && npm run test:coverage`. The crash tests kill only their own fixture processes in temporary workspaces. Never interrupt an official shift for a rehearsal. Nightjar is built with Tirion. The tests exercise Omega locally with offline model and Tirion responses; they do not need live credentials.
