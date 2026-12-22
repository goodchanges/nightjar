# Nightjar morning report

`2026-12-22T04-42-35.248Z`

Good morning, maintainers. My feathers are thoroughly ruffled by this fresh pot of dark roast. No fixes tonight: 0 fixes ready for review, 1 rejected, 3 crashes recovered.

## Flake forecast

Last night ☔ 12 flaky tests → this morning ☔ 12 without a verified fix

Forecast counts verified proposals as well as merged fixes. A proposal has not changed the base branch. Infrastructure cases are excluded.

## Needs you

- Investigate: `4 tests` — `replay: failed: test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome`
- Investigate: [`8 tests`](https://github.com/goodchanges/trinity/pull/4) — `verified locally; SonarQube never analysed this commit`

## Test evidence

| Repair group | Before | After | Clean-run odds | Root cause (hypothesis) | Verification | Decision | SonarQube gate | PR |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `test_ent844_expired_approval_outcome.py + 1 more (4 tests)` | `10/16 (62.5%)` | `9/13 (69.2%)` | `about 61%` | shared-state: The test file or another test creates tasks in a global or module-scoped event loop or container like operator\_resume\_service.\_inflight, which retains tasks bound to a closed or different event loop from a previous test or run. When subsequent tests run, \_drain attempts to gather these leftover tasks using the current event loop, triggering a ValueError because the tasks belong to a different loop. (gemini-3.5-flash-lite, confidence 95%) | `diff policy: passed (1); replay: failed (4); Baseline: test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open, test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation, test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets, test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips, test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account, test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket, test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed, test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat` | `rejected: replay: failed: test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome` | `unknown` | — |
| `test_login_rate_limit_split.py (8 tests)` | `8/32 (25%)` | `0/200 (0%)` | `about 1 in 3` | other: The test fails when run alone because auth.py imports channel\_login\_limit from the services package, but the test's auth\_module fixture creates a stub services package that lacks channel\_login\_limit. When run as part of the full suite, an earlier test imports the real services module, populating sys.modules\['services'\], which allows the import to succeed. (gemini-3.5-flash-lite, confidence 99%) | `diff policy: passed (1); replay: passed (1); isolate: passed (176); shuffled: passed (2); Baseline: test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending, test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it` | `needs-human: verified locally; SonarQube never analysed this commit` | [`TIMEOUT`](https://github.com/goodchanges/trinity/pull/4/checks) | [`Review`](https://github.com/goodchanges/trinity/pull/4) |

Rates show total failures / observations. Group odds show the most likely individual clean streak, not a joint probability. Survival odds use (1-p)^n with p at the lower Wilson 95% bound of the old failure rate. This assumes independent runs; it is not the probability that the fix is correct. Example: If the test were still broken at its lowest plausible old failure rate (15%), the chance of passing all 3 runs would be about 61%.

<details><summary>test_ent844_expired_approval_outcome.py + 1 more (4 tests)</summary>

- `test_ent844_expired_approval_outcome.py::TestTheAuditTrailSaysSo::test_the_expiry_audit_row_names_an_unknown_outcome_and_only_that — before 2/4 (50%) · Wilson 95%: 15%–85%; after 2/3 (66.7%); about 61%`
- `test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome — before 2/4 (50%) · Wilson 95%: 15%–85%; after 1/4 (25%); about 52%`
- `test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_repeated_withdraw_replays_without_a_second_ending — before 3/4 (75%) · Wilson 95%: 30.1%–95.4%; after 3/3 (100%); about 1 in 3`
- `test_ent901_withdraw_ask.py::TestWithdrawSink::test_a_withdraw_ends_the_ask_records_it_and_announces_it — before 3/4 (75%) · Wilson 95%: 30.1%–95.4%; after 3/3 (100%); about 1 in 3`

</details>

<details><summary>test_login_rate_limit_split.py (8 tests)</summary>

- `test_login_rate_limit_split.py::TestDegraded::test_redis_unavailable_fails_open — before 1/4 (25%) · Wilson 95%: 4.56%–69.9%; after 0/25 (0%); about 1 in 3`
- `test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_applies_across_ips — before 1/4 (25%) · Wilson 95%: 4.56%–69.9%; after 0/25 (0%); about 1 in 3`
- `test_login_rate_limit_split.py::TestPerAccountIsolation::test_per_account_lockout_does_not_affect_other_account — before 1/4 (25%) · Wilson 95%: 4.56%–69.9%; after 0/25 (0%); about 1 in 3`
- `test_login_rate_limit_split.py::TestPerIpBucket::test_no_account_only_uses_ip_bucket — before 1/4 (25%) · Wilson 95%: 4.56%–69.9%; after 0/25 (0%); about 1 in 3`
- `test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_lockout_when_threshold_crossed — before 1/4 (25%) · Wilson 95%: 4.56%–69.9%; after 0/25 (0%); about 1 in 3`
- `test_login_rate_limit_split.py::TestPerIpBucket::test_per_ip_threshold_loose_enough_for_shared_nat — before 1/4 (25%) · Wilson 95%: 4.56%–69.9%; after 0/25 (0%); about 1 in 3`
- `test_login_rate_limit_split.py::TestSuccessClears::test_account_normalisation — before 1/4 (25%) · Wilson 95%: 4.56%–69.9%; after 0/25 (0%); about 1 in 3`
- `test_login_rate_limit_split.py::TestSuccessClears::test_success_clears_both_buckets — before 1/4 (25%) · Wilson 95%: 4.56%–69.9%; after 0/25 (0%); about 1 in 3`

</details>

## Shift ledger

- `Hours worked: 1.48 (elapsed through this snapshot, including any downtime)`
- `Completed survey and patrol iterations: 6`
- `Tirion runs: 3 · Tokens: 1134356 (3 metered) · Cost: $0.109788 (3 priced)`
- `Omega model grants: 5 · Tokens: 22626 (3 metered) · Cost: unknown (0 priced)`
- `Reported subtotals only. Missing usage is unknown, not free. Tirion cost is an estimate, not an invoice.`
- `Discord report: not sent`
- `Evidence through event 328 · dcb366587984eb308261716cd1aad41344c19c75a75b3c50c7cb2b4aa4a23a46`

## What went wrong

- `10:14:44 · process stopped (detected on restart; crash time unknown); 10:14:44 picked up again from step 1 of 7; 4 iterations repeated`
- `10:49:21 · Gemini overloads (detective) (2): last: gemini-3.8-flash attempt 2 failed: HTTP 503 (provider overloaded)`
- `10:49:21 · Gemini backoffs (2): last: backing off 125398 ms before attempt 3`
- `10:52:00 · detective fallbacks (2): last: switching to gemini-3.5-flash-lite (circuit open): test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome`
- `10:52:37 · fixer: interrupted test_login_rate_limit_split.py (8 tests), attempt 1 remains charged`
- `10:52:37 · process stopped (detected on restart; crash time unknown); 10:52:37 picked up again from step 4 of 7; 0 iterations repeated`
- `10:55:00 · Gemini quota pauses (2): last: Gemini quota pause 2/6 for test_ent844_expired_approval_outcome.py + 1 more (4 tests): wait 62348 ms, 31 requests left`
- `11:10:29 · process stopped (detected on restart; crash time unknown); 11:10:29 picked up again from step 5 of 7; 0 iterations repeated`
- `11:20:08 · test_login_rate_limit_split.py (8 tests): PR https://github.com/goodchanges/trinity/pull/4 gate TIMEOUT pending`
- `11:24:12 · test_ent844_expired_approval_outcome.py + 1 more (4 tests): replay rejected (4) in 243825 ms — replay: failed: test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome`
- `11:24:12 · test_ent844_expired_approval_outcome.py + 1 more (4 tests): verify repair round 1`
- `11:30:26 · test_ent844_expired_approval_outcome.py + 1 more (4 tests): replay rejected (4) in 255586 ms — replay: failed: test_ent844_expired_approval_outcome.py::TestTheReplacePathAuditSaysSoToo::test_the_replace_path_expiry_audit_row_names_an_unknown_outcome`
- `11:30:27 · test_login_rate_limit_split.py (8 tests): PR https://github.com/goodchanges/trinity/pull/4 gate TIMEOUT pending`
- `11:39:20 · test_login_rate_limit_split.py (8 tests): PR https://github.com/goodchanges/trinity/pull/4 gate TIMEOUT pending`

[`Verification details and tracebacks`](verification-failures.md)
