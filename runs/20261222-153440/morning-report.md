# Nightjar morning report

`20261222-153440`

Good morning, maintainers. My feathers are thoroughly ruffled by this extraordinary brew. 2 fixes ready for review, 1 rejected, 0 crashes recovered.

## Flake forecast

Last night ☔ 12 flaky tests → this morning ⛅ 2 without a gate-confirmed fix

Only proposals and merged fixes with local verification and an OK gate reduce the forecast. A proposal has not changed the base branch. Infrastructure cases are excluded.

## Needs you

- Review PR: [`2 tests`](https://github.com/goodchanges/trinity/pull/9) — `verified; gate OK`
- Investigate: `2 tests` — `replay: error: test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending`
- Review PR: [`8 tests`](https://github.com/goodchanges/trinity/pull/8) — `verified; gate OK`

## Test evidence

| Repair group | Before | After | Clean-run odds | Root cause (hypothesis) | Verification | Decision | SonarQube gate | PR |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `test_ent844_expired_approval_outcome.py (2 tests)` | `116/200 (58%)` | `0/276 (0%)` | `about 1 in 10^39` | shared-state: The asynchronous drain helper `_drain` in `test_ent844_expired_approval_outcome.py` collects inflight tasks from `ors._inflight` (a global set maintained by `services.operator_resume_service`) across tests and event loops without clearing or properly isolating them per test loop, leading to a loop mismatch `ValueError: The future belongs to a different loop than the one specified as the loop argument` when asyncio creates new event loops per test function under pytest-asyncio. (gemini-3.5-flash-lite, confidence 95%) | `diff policy: passed (1); replay: passed (58); isolate: passed (120); shuffled: passed (20); Baseline: test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation, test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets, test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open, test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account, test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips, test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat, test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed, test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket, test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it, test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending` | `ready-for-human: verified; gate OK` | [`OK`](https://github.com/goodchanges/trinity/pull/9/checks) | [`Review`](https://github.com/goodchanges/trinity/pull/9) |
| `test_ent901_withdraw_ask.py (2 tests)` | `112/200 (56%)` | `16/16 (100%)` | `about 1 in 143` | shared-state: The async test uses a background event loop or creates a future/task associated with an event loop that is closed or changed between tests when another test file or test case initializes or closes a different event loop (such as through pytest-asyncio loop fixtures or asynchronous mocks). When `await _drain()` is called, it attempts to await a future bound to a different event loop, triggering a ValueError indicating the future belongs to a different loop. (gemini-3.5-flash-lite, confidence 92%) | `diff policy: passed (1); replay: failed (8); Baseline: test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that, test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome, test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation, test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets, test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open, test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account, test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips, test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat, test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed, test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket` | `rejected: replay: error: test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending` | `unknown` | — |
| `test_login_rate_limit_split.py (8 tests)` | `296/800 (37%)` | `0/2216 (0%)` | `about 1 in 10^40` | shared-state: The test fixture auth\_module in test\_login\_rate\_limit\_split.py mocks the 'services' module with a custom stub dictionary, but omits 'channel\_login\_limit' which routers/auth.py attempts to import from services. When run alone or in certain orders where the real services module is not already imported or cached in sys.modules, the import fails with ImportError. The test setup must be updated to include channel\_login\_limit in the services stub. (gemini-3.5-flash-lite, confidence 99%) | `diff policy: passed (1); replay: passed (37); isolate: passed (1760); shuffled: passed (20); Baseline: test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome, test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that, test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it, test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending` | `ready-for-human: verified; gate OK` | [`OK`](https://github.com/goodchanges/trinity/pull/8/checks) | [`Review`](https://github.com/goodchanges/trinity/pull/8) |

Rates show total failures / observations. Group odds show the most likely individual clean streak, not a joint probability. Survival odds use (1-p)^n with p at the lower Wilson 95% bound of the old failure rate. This assumes independent runs; it is not the probability that the fix is correct. Example: If the test were still broken at its lowest plausible old failure rate (48%), the chance of passing all 138 runs would be about 1 in 10^39.

<details><summary>test_ent844_expired_approval_outcome.py (2 tests)</summary>

- `test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — before 58/100 (58%) · Wilson 95%: 48.2%–67.2%; after 0/138 (0%); about 1 in 10^39 · Could not run twice in one process on the unpatched base; checked in 60 fresh processes instead.`
- `test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — before 58/100 (58%) · Wilson 95%: 48.2%–67.2%; after 0/138 (0%); about 1 in 10^39 · Could not run twice in one process on the unpatched base; checked in 60 fresh processes instead.`

</details>

<details><summary>test_ent901_withdraw_ask.py (2 tests)</summary>

- `test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — before 56/100 (56%) · Wilson 95%: 46.2%–65.3%; after 8/8 (100%); about 1 in 143`
- `test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — before 56/100 (56%) · Wilson 95%: 46.2%–65.3%; after 8/8 (100%); about 1 in 143 · Could not run twice in one process on the unpatched base; no fresh checks completed.`

</details>

<details><summary>test_login_rate_limit_split.py (8 tests)</summary>

- `test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — before 37/100 (37%) · Wilson 95%: 28.2%–46.8%; after 0/277 (0%); about 1 in 10^40`
- `test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — before 37/100 (37%) · Wilson 95%: 28.2%–46.8%; after 0/277 (0%); about 1 in 10^40`
- `test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — before 37/100 (37%) · Wilson 95%: 28.2%–46.8%; after 0/277 (0%); about 1 in 10^40`
- `test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket — before 37/100 (37%) · Wilson 95%: 28.2%–46.8%; after 0/277 (0%); about 1 in 10^40`
- `test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — before 37/100 (37%) · Wilson 95%: 28.2%–46.8%; after 0/277 (0%); about 1 in 10^40`
- `test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — before 37/100 (37%) · Wilson 95%: 28.2%–46.8%; after 0/277 (0%); about 1 in 10^40`
- `test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — before 37/100 (37%) · Wilson 95%: 28.2%–46.8%; after 0/277 (0%); about 1 in 10^40`
- `test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — before 37/100 (37%) · Wilson 95%: 28.2%–46.8%; after 0/277 (0%); about 1 in 10^40`

</details>

## Shift ledger

- `Hours worked: 9.93 (elapsed through this snapshot, including any downtime)`
- `Completed survey and patrol iterations: 170`
- `Tirion runs: 5 · Tokens: 1811386 (5 metered) · Cost: $0.176906 (5 priced)`
- `Omega model grants: 6 · Tokens: 33605 (4 metered) · Cost: unknown (0 priced)`
- `Reported subtotals only. Missing usage is unknown, not free. Tirion cost is an estimate, not an invoice.`
- `Discord report: not sent`
- `Evidence through event 1770 · 95a5cdcdeffd2ce4dcad2c3b8411482715e665d35e8c0b19a59e9e619f03b5da`

## What went wrong

- `23:07:50 · Gemini overloads (detective) (2): last: gemini-3.8-flash attempt 2 failed: timeout (provider overloaded)`
- `23:07:50 · Gemini backoffs (2): last: backing off 126024 ms before attempt 3`
- `23:15:44 · detective fallbacks (3): last: switching to gemini-3.5-flash-lite (circuit open): test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending`
- `02:11:00 · test_ent901_withdraw_ask.py (2 tests): replay rejected (4) in 271538 ms — replay: failed: test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending`
- `02:11:00 · test_ent901_withdraw_ask.py (2 tests): verify repair round 1`
- `02:12:02 · Gemini quota pauses (2): last: Gemini quota pause 2/6 for test_ent901_withdraw_ask.py (2 tests):verify-1: wait 61706 ms, 26 requests left`
- `02:29:03 · test_ent901_withdraw_ask.py (2 tests): replay rejected (8) in 829310 ms — replay: error: test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending`
- `02:29:03 · test_ent901_withdraw_ask.py (2 tests): verify repair round 2`
- `02:44:16 · test_ent901_withdraw_ask.py (2 tests): replay rejected (8) in 875678 ms — replay: error: test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending`

[`Verification details and tracebacks`](verification-failures.md)
