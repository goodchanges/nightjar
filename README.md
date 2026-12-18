# Nightjar

Nightjar is an overnight pytest flake hunter. Milestone 2 runs Scout and records auditable, resumable evidence. The Omega workflow also has investigate, fix, verify and patrol handoffs. Those later agents are not implemented yet; a completed survey does **not** mean a fix was made or verified. Nightjar does not push, open PRs or merge changes in this milestone.

## What we survey, and why

The target is **our `goodchanges/trinity` fork of `Abilityai/trinity`** (Apache-2.0, Python 3.13). The full suite produced about 47,000 test results and took over an hour per run. Repeating that suite enough times won't fit in one night. We deliberately chose a **biased sample**, not a random sample or a claim about the whole project:

- 44 files from Trinity's own `tests/lint_sys_modules_baseline.txt` list of `sys.modules` offenders. Shared module state can make order matter; a listing alone does not prove a flake.
- Three additional files that failed early during full-suite runs. Three *other* early failures were left out because they always failed on this machine, not intermittently.

The ordered list is [docs/trinity-tests.txt](docs/trinity-tests.txt), 47 files relative to Trinity's `tests/` directory. Slow tests are excluded. On Dec 17, on normal disk with four runs in parallel (18 cores, 7.5 GB allocated to WSL), a run took about four minutes. Replaying a seed gave the same failures in all 11 replays. These are observations from that setup, not a guarantee for other commits or machines. The deterministic polluter in `test/fixtures/pytest` is **only** a Nightjar test fixture, never a demo target.

## Running locally

Use Linux/WSL, Node 22.18+ and `npm ci`. The checked-in [configuration](nightjar.config.json) expects the fork at `~/targets/trinity`, `origin` pointing to `goodchanges/trinity`, and Python at `~/targets/trinity-check/.venv-check/bin/python` **outside** the checkout. Use that interpreter as-is; don't change `trinity-check`. The target environment needs pytest, pytest-randomly, pytest-timeout, pytest-reportlog, pytest-repeat and detect-test-pollution. Never push to or open a PR against `Abilityai/trinity`.

`targetTestPaths` accepts an array or a file with one path per line (the list file is relative to the config). The ordered selection is hashed into the ledger. Survey runs start in `<target>/tests` with `-m "not slow" --timeout=300 -p no:cacheprovider -o tmp_path_retention_policy=none -o addopts=`, a deterministic seed and both JUnit and reportlog outputs. Isolation disables randomization. Each invocation has private, disposable HOME and TMPDIR directories on disk and a minimal environment. This prevents accidental inheritance of credentials; it is **not** an OS sandbox for untrusted repositories.

From the Nightjar root, use the `nightjar` package bin or its equivalent `npm start --`:

```sh
npm start -- start [nightId]
npm start -- status [nightId]
npm start -- resume [nightId]
npm start -- verify-log runs/<nightId>/
```

Omit the brackets when supplying an ID. `start` reopens an unfinished night or assigns a timestamp to a new one. `resume` and `status` default to the latest recorded night. A supplied ID selects that night; use a fresh one for a different commit or plan. Status reads SQLite, not the log mirror or a PID file. `open` means the last shift has not recorded an end or clean shutdown, not that a process is necessarily alive. An interrupted shift resumes from the last atomic Omega checkpoint in `state/`; committed SQLite iterations are not repeated. The log in `runs/` is exported by the run logger only. `verify-log` also accepts a bare ID or `runs/<nightId>` and checks the chain and its two mirrors; retain an independent count and hash for stronger evidence.

Scout waits below 10 GiB free on `/var/tmp` or 1.5 GiB available RAM. It limits survey concurrency to four and kills a pytest group after 15 minutes (polluter search: 30 minutes). A missing summary, collection error, inconsistent report or machine failure is logged as infrastructure and contributes **no** test results. The ledger keeps the exact ordered node IDs, not raw output. Failure rates and Wilson 95% intervals use non-skipped outcomes at the same commit and selection. Both a pass and a failure are required. Timeout, network and OS signatures take precedence as infrastructure.

Scout runs each suspect alone in **five fresh pytest processes**. Mixed solo outcomes indicate an intrinsic flake. Five failures indicate order dependence: the test needs state from a predecessor, so Scout does not search for a polluter. After five passes, Scout runs `isolationRepeats` repetitions in one process. A first pass followed by failures is evidence of self-pollution, not intrinsic flakiness. These five-pass cases are order-dependent; bisection uses only the observed failing prefix through the victim. Scout records when no polluter is confirmed.

Up to `surveyConcurrency` classifications run at once. Searches for victims in the same file share a candidate: Scout runs just the polluter followed by the victim twice in separate processes. Both victim runs must fail to confirm the pair; otherwise Scout falls back to bisection. Each solo, repeat and pair attempt is independently resumable.

## Development

The tests use a disposable fixture, **not Trinity**. By default they use the configured Python interpreter; to use a separate fixture environment like CI, run `python3 -m venv .venv-test` and `.venv-test/bin/python -m pip install -r test/fixtures/requirements.txt`. Run `npm run build && npm run lint && npm test && npm run test:coverage`. The crash tests kill only their own fixture processes in temporary workspaces. Never interrupt an official shift for a rehearsal. Nightjar is built with Tirion; this milestone uses Omega for workflow execution without making model calls.
