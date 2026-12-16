# Nightjar: overnight flaky-test hunter (Night Shift hackathon plan)

> **Status: frozen** (Dec 16). Reviewed by Claude and Codex. Change it only when real results in `docs/VERIFIED.md` show an assumption was wrong.

## Context

**The hackathon.** WeMakeDevs Night Shift runs **Dec 17, 12:01 AM IST to Dec 23, 11:59 PM IST**. Teams build a team of AI agents that does a real developer chore overnight. Tirion builds the project, Omega runs the agents and SonarQube Cloud gates the code.

**Entry requirements.** A project must meet all four, or it is not judged:
- The SonarQube quality gate passes on main, on real code.
- The agents run unattended for 6+ hours, with a `runs/` log.
- It passes the pull-the-plug test.
- The demo video is 3 minutes or less.

**Judging.** Points are out of 100:

| Points | Criterion |
|---|---|
| 25 | Tirion and SonarQube use |
| 25 | Omega use (clear roles, handoffs, no repeated work after a restart, readable log) |
| 20 | The two tools working together. The top tier needs every code change to go through Tirion, with nothing merged until SonarQube passes. |
| 20 | Would a real team leave this running? |
| 10 | Demo video |

**Bonuses.** There is a separate prize for the best morning report, which should be honest about failures and fun to read. There is another for the best social post.

**The idea we picked.** **Nightjar** (a nightjar is a bird that hunts at night) is an agent team that hunts flaky tests in a real Python/pytest repo overnight. Flaky tests are a real, widely hated chore, and the night is the natural time for this work, because proving flakiness takes hundreds of test reruns, which is too costly in daytime CI.

**Why this idea wins:**
1. **The 6 hours are filled with real work.** Hundreds of shuffled reruns and 200x fix checks fill the night honestly. Many teams will run out of work after 30 minutes and pad the time.
2. **Trust can be proven with numbers.** For example: "test_x failed 7/150 before the fix, 0/200 after." This is the 20-point "would a real team leave this running" criterion made measurable.
3. **It reaches the top work-together tier.** Every fix is written by Tirion, the PR is gated by SonarQube, and if the gate fails, the issues go back to Tirion.
4. **It uses few model calls.** Reruns are plain compute, so the Gemini key's rate limits are not a risk.

**Choices made:**
- **Target repo:** Python/pytest.
- **Model:** Gemini, for both the Omega agents and Tirion.
- **Machine:** the agents run on Windows 11 via **WSL2 (Ubuntu)**. Omega supports only macOS and Linux.

## Ground rules (breaking any of these means disqualification or failing to qualify)

- **Created during the hackathon.** The agent repo, the SonarQube projects and the agents must all be created after Dec 17, 12:01 AM IST. Only planning and installing tools happen before then.
- **Tirion is the main builder.** Any other AI tool used, Claude included, must be listed in the README.
- **The quality gate stays as it is.** Never weaken the SonarQube gate. The free plan's default gate cannot be changed anyway.
- **Nothing is faked.** No faked logs, no staged demos, and **no flaky tests injected on purpose**. The target must already be flaky on its own. Never edit files in `runs/` by hand.
- **No answering the agents.** Answering an agent during the 6-hour run counts as touching it. Tirion therefore runs with `--prompt-permission-mode fail-on-ask`, so it fails instead of asking.
- **Use the right npm scope.** Install only `@future-agi/*` packages, never `@omega/*`. The cookbook's `@omega/core` imports are the repo's internal workspace names and should not be copied.
- **Repo hygiene.** The repo is public, has an open-source license (Apache-2.0) and contains no committed secrets. A `.env.example` lists the variables.

## Architecture

There are two GitHub repos, and each has its own SonarQube Cloud project (free for public repos):
- **`nightjar`** is the agent code (TypeScript, Omega). Its own quality gate must pass on main.
- **The target fork** is a real open-source Python repo with known flaky tests. Fix PRs target the fork's `main`, because on the free plan SonarQube analyzes only PRs that target main. PRs are never opened against the upstream repo; a human can choose to send a fix upstream later.

### Five agents with clear roles and handoffs (Omega workflow, one run per night)

| Agent | Kind | Job | Hands off |
|---|---|---|---|
| **Scout** | Mostly deterministic tools | Runs the full suite N times with `pytest-randomly` seeds and a JUnit XML report. Parses the results per test. A test is **flaky** when it both passes and fails on the same commit. Then reruns each suspect on its own (`pytest-repeat --count=50`) to sort it: *order-dependent* (fails only inside the suite, and the polluting test is found by bisection, e.g. with `detect-test-pollution`) or *intrinsic* (fails on its own too). | A flaky-test record with failure rate, seeds that fail, distinct error signatures and the polluting test, to Detective |
| **Detective** | Gemini | Collects evidence: tracebacks, the test and fixture source, the polluting test, `git log`, and **SonarQube issues in those files** from the Sonar API or MCP. Writes a structured **fix brief** (JSON schema): root-cause category (shared state, timing/sleep, ordering, randomness, network, time zone or clock), hypothesis, planned fix, confidence. | Fix brief to Fixer. Low-confidence cases go to the report as "needs a human" |
| **Fixer** | **Tirion** run as an Omega subagent (recipe 52 pattern) | Runs `tirion --prompt - --format result-json --mode build -C <worktree> --prompt-permission-mode fail-on-ask --timeout 1800 --max-model-requests <cap>` in a fresh `git worktree` branch. Vortex (Guide, Verify, Solve) checks the change. | Commit on the branch, to Verifier |
| **Verifier** | Deterministic, plus a gate loop | (1) The **diff policy** rejects cheating fixes: `skip`/`xfail`, `@flaky`/rerun markers, deleted tests, weakened or removed asserts, and larger timeouts used as the only change. (2) First **replays every original failing seed and order** (and the polluter → victim pair). Then it runs the fixed test **200x** on its own, then 20 fresh shuffled full-suite runs. It requires 0 failures. (3) Pushes and opens a PR to the fork's main (`gh`). (4) Polls the **SonarQube PR quality gate**. If it fails, sends the new issues back to Tirion, at most 2 rounds. | PR marked `ready-for-human` or `needs-human`, to Reporter |
| **Reporter** | Gemini for the summary, plus templates | Writes the morning report (see below) | — |

**Merge policy.** By default, Nightjar **never merges**; a human approves in the morning. Optional `AUTO_MERGE=true` merges only when all three pass: the gate, the 200x check and the diff policy. Branch protection on the fork requires the SonarCloud check, which makes "nothing merges until SonarQube passes" true at the GitHub level too.

**Shift schedule.** Survey (about 2–3 h), then investigate and fix, then verify (hours), then **patrol**: until `SHIFT_END` (for example 07:00), more seeds run on main to catch rarer flakes. Every minute is real work.

### Crash safety (the Omega score and the pull-the-plug test)

- Each step is an Omega workflow step. Checkpoints are written through `onEvent` (`workflow.checkpointed`) to a temp file, then moved into place with an atomic `rename` (recipe 39). Resume uses `runner.resume(..., { checkpoint })`.
- **A SQLite ledger records each unit of work.** Every rerun iteration has a key `(night, commit, seed, iteration)`. Every side effect also has an idempotency key: branch name, PR (found by branch before it is created) and Tirion session id. Omega reruns the step that was in flight when the process died, so the ledger lets that step skip iterations already done. Each iteration's results, its "done" mark and its log event are saved in **one SQLite transaction**, so finished work never repeats. Only the iteration that was in flight runs again, with the same seed. **A kill during iteration 38/150 resumes by redoing 38. Iterations 1–37 are not repeated.**
- A systemd user service with `Restart=on-failure` restarts the agents after a real crash. Each restart is logged as `process stopped` / `picked up again from step X of Y`.
- Tirion exit code 75 (provider connection lost) is safe to rerun. Gemini 429 responses back off with jitter. The budget is ₹0 (Gemini free tier), so caps are on request counts. When a cap is reached, model steps stop and are recorded, while the survey and patrol work keep running.

### Run log

`runs/<night>/run.jsonl` gets one timestamped line per step, plus a readable `run.log`. **Each line holds the SHA-256 of the line before it**, which makes the log tamper-evident. `nightjar verify-log` checks the chain. This directly answers "can the work be trusted?" and costs very little to build.

### Morning report (the AirPods bonus)

The report is written to Markdown in the repo and an HTML page. Posting it to Discord is optional, and the run never depends on it. It contains:
- **A "Flake forecast" in weather terms**: last night ☔ 4 flaky tests → this morning ⛅ 1.
- A table per test: failure rate before and after, root cause, PR link and SonarQube gate status.
- **"Needs you"**: the PRs to approve.
- **"What went wrong"**, written honestly: fixes Tirion could not make, gate failures, rejected cheating attempts, rate-limit pauses, crashes and resumes ("killed at 02:13, resumed 02:14, 0 iterations repeated"), and the confidence behind each claim. Because no failures were seen in 200 runs, the report also gives the probability that a fix would still pass 200/200 at the old failure rate.
- Tokens and cost, and the hours worked.

## Repo layout (`nightjar`, scaffolded by Tirion from the hackathon starter prompt)

```
src/agents/{scout,detective,fixer,verifier,reporter}.ts
src/workflow/night-shift.ts     # defineWorkflow + AgentWorkflowRunner + checkpoint/resume
src/state/ledger.ts             # SQLite ledger, idempotency keys
src/tools/{pytest,junit,git,github,sonar,tirion}.ts
src/guardrails/diff-policy.ts
src/log/runlog.ts               # hash-chained JSONL → runs/
src/report/{morning,html,discord}.ts
src/cli.ts                      # start | resume | status | verify-log | report
test/                           # vitest, with coverage reported to SonarQube
.github/workflows/sonar.yml     # CI analysis with lcov coverage (turn automatic analysis off)
nightjar.config.json            # target path, iterations, SHIFT_END, budgets, AUTO_MERGE
.env.example                    # GEMINI_API_KEY, GITHUB_TOKEN, SONAR_TOKEN, DISCORD_WEBHOOK_URL
runs/  README.md  LICENSE
```

## Day-by-day schedule

- **Dec 16 (today, planning only).**
  - Install WSL2 Ubuntu, Node 22.18+, Python 3.11+, `gh` and Tirion (Linux installer).
  - Get a Gemini key.
  - Shortlist 3 target repos, using `gh search issues "flaky" --label flaky --language python --state open`. Each must have open flaky-test issues, a suite under about 90 s, a license that allows forking, and installs cleanly.
  - Write no project code yet.
- **Dec 17.**
  - Create the `nightjar` repo and import it into SonarQube Cloud.
  - Connect Tirion to Gemini and Vortex. Run `tirion vortex status`, because Vortex may not be offered on the free plan. If it isn't, Tirion still works and the Verifier's SonarQube PR gate does the gating.
  - Install Omega with Gemini and check the real exports of `@future-agi/omega-core` against the cookbook.
  - Scaffold with the starter prompt. Fork the target and import it into SonarQube.
  - **Prove that the flakes reproduce:** 50 manual shuffled runs. If none do, switch to the next repo.
- **Dec 18.** Build the Scout, ledger, run log and resume, with unit tests. Kill and resume by hand.
- **Dec 19.** Build the Detective and the Tirion Fixer subagent, then the diff policy.
- **Dec 20.** Build the Verifier, PR flow and SonarQube gate loop, then the Reporter.
  - **Night of Dec 20:** a full dress-rehearsal run.
- **Dec 21.** Fix what the rehearsal showed. Get the `nightjar` gate passing with real coverage.
  - **Daytime, Dec 21:** the **crash rehearsal**, a separate run with its own night ID. It does 3 real `kill -9`s (mid-survey, mid-Tirion, mid-gate poll) and records the pull-the-plug demo clip. Keep its `runs/` folder as evidence.
  - **Night of Dec 21:** the **official 6h+ run**. **Nobody touches it**: no kills, no answers, no restarts by hand. If it crashes on its own, systemd restarts it with no human involved, and the log shows it honestly. Commit `runs/` unedited.
- **Dec 22.**
  - Record the demo video (script below). Write the README: what it does, how to run it, other AI tools used.
  - Post on X and LinkedIn, tagging Sonar, Future AGI and WeMakeDevs. Star Omega on GitHub.
  - The night of Dec 22 is a spare night if the official run failed.
- **Dec 23 (submit by noon IST, not at the deadline).** Fill in the feedback form, then submit the repo, SonarQube link, run log, video and post links.

## Target repo shortlist (found Dec 16; check each one on Dec 17)

1. **ClickHouse/clickhouse-connect** (Apache-2.0). Open issues #1437, #1407 and #1406 each name a flaky unit test caused by a thread race or a tight wait, and the issues say the fix stays in the test file and needs no ClickHouse server. The full suite is large, so the Scout surveys only `tests/unit_tests`. The issues were filed by a bot, so we must confirm they reproduce locally.
2. **PersonalClaw/PersonalClaw** (MIT). Issue #6692 is order-dependent: a log-writer thread leaks rows between tests. Issue #6696 is a timing mismatch. The suite is huge, so we would run single files only.
3. **WingedGuardian/GENesis-AGI** (MIT). Issues #2464 and #5501 are flaky tests that use git subprocesses, and their causes are less well diagnosed.

Fork at a pinned commit. If upstream fixes an issue during the week, the fork still has the flaky test, and the demo can compare Nightjar's fix with the maintainer's.

## Demo video (under 3:00)

| Time | What it shows |
|---|---|
| 0:00 | Hook: "Flaky tests: everyone hits rerun. Nightjar fixes them while you sleep." |
| 0:15 | Tirion building with Vortex, and the SonarQube gate passing on `nightjar`. |
| 0:45 | The agents at work: log timelapse and dashboard. |
| 1:30 | **Pull the plug** (from the separate crash-rehearsal run): `kill -9` during iteration 38, restart, "redoing 38, 1–37 not repeated". |
| 2:00 | One fix: the brief, Tirion's diff, 200/200 passes, the SonarQube PR gate passing. |
| 2:40 | The morning report, including "what went wrong". |

## Risks and how we handle them

| Risk | What we do |
|---|---|
| The target has no reproducible flakes | Prove flakiness on Dec 17 and keep 2 backup repos. Never fake flakes. |
| The free plan has no Vortex | The Verifier's own SonarQube PR gate still covers the top tier. |
| The default gate's coverage condition | CI-based analysis with lcov from vitest, so coverage is real. |
| Gemini rate limits | Few model calls by design, backoff, and patrol work that uses no model. |
| The laptop sleeps | Plugged in, sleep off, systemd restarts. Optional fallback: a cheap Linux VM. |
| An Omega API differs from the cookbook | Check the exports on day 1 and adapt early. |

## Verification (before submitting)

1. `npm test` passes with coverage. The SonarQube gate is **Passed** on `nightjar` main, with visible issues found and fixed by Tirion in the git history.
2. In the separate crash rehearsal, kill and restart at 3 points (mid-survey, mid-Tirion, mid-gate poll). Each resume repeats no committed work, and only the in-flight step retries, which the ledger and log prove.
3. `nightjar verify-log runs/<night>` passes for the official run, and its log covers **6+ consecutive hours with no human input**.
4. At least one fix PR on the fork has the SonarQube gate passing and 200/200 local passes, and the diff policy has been shown to reject a skip-style fix.
5. The video is 3:00 or less and shows Tirion, Omega, SonarQube and the pull-the-plug test.
6. The repo is public, licensed and free of secrets (`gitleaks`/manual check). The README lists any other AI tools.
