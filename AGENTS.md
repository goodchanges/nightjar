# Nightjar — agent rules

Nightjar is a team of Omega agents that hunts and fixes flaky pytest tests in a fork of a real
Python repo, overnight, unattended. Full design: docs/PLAN.md. Read it before any task.

## Hard rules (breaking one disqualifies the project)
- Never fabricate an API. Omega (`@future-agi/omega-core`, `-sdk`, `-memory`), Tirion's CLI and the
  SonarQube Web API must be checked against the installed package, `--help` output or live docs
  before use. Record what you checked in docs/VERIFIED.md.
- Install only `@future-agi/*` Omega packages. Never install anything from the `@omega/*` npm scope.
  The cookbook's `@omega/core` imports are internal names; translate them to `@future-agi/omega-core`.
- Never write, edit, delete or generate files under `runs/` except through src/log/runlog.ts at runtime.
  Never create example or fake run logs.
- Never add flakiness to the target repo. Never "fix" a flaky test by skipping it, marking it
  xfail/flaky, adding reruns or retries, deleting it, or weakening its assertions.
- Never change SonarQube quality gate settings, and never add `sonar.exclusions` or other config
  whose purpose is to hide code from analysis.
- Never commit secrets. All keys come from environment variables listed in .env.example.
  Never write a secret to runs/, state/, PR bodies, reports or console output.
- The official 6-hour run is never touched by a human: no kills, no answers, no restarts by hand.
  The pull-the-plug test is demonstrated in a separate run.
- Never open PRs or push to the upstream target repo; only to the user's fork.
- The overnight run must need zero human input: every external call has a timeout, retries with
  backoff, and a recorded failure path instead of a prompt.

## Engineering standards
- TypeScript strict mode, Node 22.18+, ESM. No `any` unless justified in a comment.
- Keep functions small and simple (SonarQube cognitive complexity < 15).
- vitest tests for every module. Coverage ≥ 80% on new code, as lcov for SonarQube.
- Every external side effect (git push, PR create, Tirion run, Discord post) goes through the ledger
  with an idempotency key, so re-running a step after a crash never repeats finished work.
- Small commits with clear messages. After each task: run `npm run lint && npm test`, and report
  what changed, what was verified and what is still unverified.
