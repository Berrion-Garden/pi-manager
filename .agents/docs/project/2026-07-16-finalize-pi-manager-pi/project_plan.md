# Project Plan: 2026-07-16-finalize-pi-manager-pi

## Hypotheses Considered

### Hypothesis 1: Sequential fix-and-verify
Run `bin/rails test` first, fix any unit/integration test failures (likely Open3 stub scope issues with parallelized test workers), then run `bin/rails test:system` and fix system test failures, then run the audit (RuboCop, Brakeman, server boot). Linear, predictable, each phase gates the next.

### Hypothesis 2: Audit-first then fix
Run RuboCop and Brakeman first to catch any code-level issues, auto-correct RuboCop offenses, then run both test suites. Risk: RuboCop auto-corrections could introduce subtle test breakage that's harder to diagnose in bulk.

### Hypothesis 3: Parallel triage
Run all test suites and audit tools in parallel, collect all failures, triage them for shared root causes (e.g., a single `require` issue breaking many tests), then fix root causes in one pass. Faster if there's a single root cause, riskier if failures are unrelated.

### Selected: Hypothesis 1
The codebase already has complete tests (8 unit + 11 integration + 10 system). The most efficient path is to run them, fix what's broken, then audit. The `Open3.stub` pattern with parallelized workers is the most likely failure point and fixing that first unblocks system tests. The system tests are already written and comprehensive — they just need to be verified passing.

---

## Milestone 1: Fix unit and integration tests

**Intent:** Ensure `bin/rails test` (unit + integration) passes with zero failures. The tests use `Open3.stub(:capture3, ...)` which may conflict with `parallelize(workers: :number_of_processors)` in test_helper.rb. Also verify `require "ostruct"` is effective.

### Implementation

#### Backend Work Items
- [ ] `test/test_helper.rb`: Verify `require "ostruct"` is present and at the right position (before `require_relative "../config/environment"`). Confirm `parallelize` setting does not cause stub collisions.
- [ ] `test/lib/pi_manager/cli_helper_test.rb`: Run and fix any failures. Likely issues: Open3.stub scope bleeding under parallel execution; may need to add `parallelize(workers: 1)` at class level or switch to dependency-injection mocking.
- [ ] `test/controllers/extensions_controller_test.rb`: Run and fix any failures. Same Open3.stub concerns. Also verify that controller stubs for `PiManager::CliHelper.stub(:new, cli_mock)` work correctly.

#### Frontend Work Items
- N/A (backend tests only)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | `bin/rails test test/lib/pi_manager/cli_helper_test.rb` | 8 tests pass |
| Integration | `bin/rails test test/controllers/extensions_controller_test.rb` | 11 tests pass |
| Full suite | `bin/rails test` | All 19 tests pass, 0 failures, 0 errors |

### Verification Criteria
- [ ] `bin/rails test` exits with code 0
- [ ] All 8 CliHelper tests pass (extensions list, error handling, timeout, install, remove, update, update with target, caching)
- [ ] All 11 controller tests pass (index, empty state, show, show redirect, create, create blank, destroy, update_extension, and 3 failure-mode tests)

---

## Milestone 2: Verify system tests pass

**Intent:** The system test file `test/system/extensions_flow_test.rb` is already written with 10 tests covering the full dashboard flow. Run them and fix any failures — most likely timing issues with Turbo confirm dialogs or Stimulus controller initialization.

### Implementation

#### Backend Work Items
- [ ] `test/system/extensions_flow_test.rb`: Run `bin/rails test:system`. Fix failures:
  - System tests use `driven_by :rack_test` (no JS), so Turbo confirm dialogs won't trigger — the Remove button test may need `accept_confirm` or the button may submit directly.
  - Verify flash message assertions match actual rendered text ("Installed: npm:test", "Removed: npm:test-pkg", "Extension source is required").
  - Check that `Open3.stub` works inside Capybara sessions (rack_test runs in-process, so stubs should hold).
  - The install form submits via POST — verify the test path is `extensions_path` not `extensions_url`.

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | `bin/rails test test/system/extensions_flow_test.rb` | 10 tests pass |
| System | `bin/rails test:system` | Full system suite passes, 0 failures |

### Verification Criteria
- [ ] `bin/rails test:system` exits with code 0
- [ ] Dashboard loads with dark theme and "π Manager" header
- [ ] Extension cards render with name, type, source badges, Remove/Update buttons
- [ ] Empty state renders "No extensions installed"
- [ ] Install form submits valid source, shows "Installed:" flash
- [ ] Install form rejects blank source, shows alert flash
- [ ] Remove button shows "Removed:" flash
- [ ] Update button shows "Updated:" flash
- [ ] Show page displays extension details (name, path, type)
- [ ] Show page back link returns to root
- [ ] Show page redirects for unknown extension with alert

---

## Milestone 3: Full audit — RuboCop, Brakeman, server health

**Intent:** Run the full audit pipeline to confirm zero style offenses, zero security warnings, and a healthy booting server on port 8888. This is the final gate before declaring the project finalized.

### Implementation

#### Backend Work Items
- [ ] `.rubocop.yml`: Already inherits `rubocop-rails-omakase`. Run `bin/rubocop`. Fix any offenses (likely minor spacing or style issues from the omakase ruleset).
- [ ] `Gemfile`: Brakeman is already in `:development, :test` group. Run `bin/brakeman --no-pager`. Address any warnings.
- [ ] `config/puma.rb` or boot config: Verify server boots on port 8888. Run `bin/rails s -p 8888 > /tmp/rails.log 2>&1 &`, poll `/up` endpoint, verify HTTP 200.
- [ ] `README.md`: Update to remove any remaining `bob_26` references if they conflict with the "zero bob_26" guard (the README describes historical context — may need to update for accuracy post-rebuild).

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Audit | `bin/rubocop` | 0 offenses |
| Audit | `bin/brakeman --no-pager` | 0 warnings |
| Health | `curl -s -o /dev/null -w "%{http_code}" http://localhost:8888/up` | 200 |

### Verification Criteria
- [ ] `bin/rubocop` reports 0 offenses
- [ ] `bin/brakeman --no-pager` reports 0 warnings
- [ ] Server boots on port 8888 and `/up` returns HTTP 200
- [ ] Zero `bob_26` references in `app/`, `lib/`, `test/`, `config/` (only allowed in `.agents/` docs)
- [ ] `bin/rails test` and `bin/rails test:system` both pass after any RuboCop auto-corrections
