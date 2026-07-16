# Project Plan: 2026-07-16-final-hardening-pi-manager

## Hypotheses Considered

### Hypothesis 1: Sequential execution (push → sync test → production → audit)
Execute milestones strictly in order. Push first, then add cross-reference test (verified locally), then production verification, then final audit. Safe but slow and prevents shipping the sync test with the push.

### Hypothesis 2: Write sync test first, then push everything together
Add the status mapping sync test to `executions_helper_test.rb`, run it locally, then push all 5 commits (existing 4 + new test). Then do production verification and final audit. Ensures the test ships but adds a commit to the push batch.

### Hypothesis 3: Push ASAP, then independent milestones in parallel
Push to origin/main immediately. Then run the sync test (M2) and production verification (M3) in parallel since they are fully independent. Final audit (M4) gates on both. Fastest time-to-ship, minimizes local divergence risk.
**Selected: Hypothesis 3** — The 4 commits are verified (112+44 tests pass, 0 RuboCop, 0 Brakeman) and ready. Pushing immediately eliminates the risk of local divergence. The sync test and production verification have zero shared dependencies and can proceed in parallel. The final audit naturally gates on both completing.

---

## Milestone 1: Push to origin/main

**Intent:** Ship the 4 verified commits to the shared repository so the team sees the latest state and CI validates them on the canonical branch.

### Implementation

#### Backend Work Items
- N/A (operations task)

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| CI (remote) | All CI jobs pass on push to main | Green: scan_ruby, scan_js, lint, test, system-test |

### Verification Criteria
- [ ] `git push origin main` succeeds without rejection
- [ ] GitHub CI workflow triggers on push to main
- [ ] All 5 CI jobs pass (brakeman, bundler-audit, importmap audit, rubocop, test, system-test)
- [ ] Remote `origin/main` shows all 4 commits

---

## Milestone 2: Status Mapping Cross-Reference Sync Test

**Intent:** Prevent the 7-status mappings in `executions_helper.rb`, `card_controller.js`, and `card_renderer.js` from drifting out of sync. Without a test, adding an 8th status risks missing one of the three locations. The test reads all 3 files and asserts every known status in the Ruby helper has a matching entry in both JS mappings.

### Implementation

#### Backend Work Items
- [ ] `test/helpers/executions_helper_test.rb`: Add `test "JS status mappings are in sync with Ruby helper"` that:
  1. Reads `STATUS_DOT_CLASSES.keys` from the helper (source of truth)
  2. Reads `app/javascript/controllers/card_controller.js` and parses `statusConfig` keys
  3. Reads `app/javascript/controllers/card_renderer.js` and parses `dotColors`, `badgeColors`, `labels` keys
  4. Asserts every Ruby key exists in both JS files
  5. Asserts every JS key exists in the Ruby helper (bidirectional)

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit (helper test) | All 7 statuses present in all 3 locations | No assertion failures |
| Unit (helper test) | Adding a status to helper but not JS files fails | Test fails (catches drift) |
| Unit (helper test) | Adding a status to JS but not helper fails | Test fails (catches drift) |

### Verification Criteria
- [ ] `bin/rails test test/helpers/executions_helper_test.rb` passes with the new test included
- [ ] All existing 210 lines of helper tests still pass
- [ ] The test reads JS source files from disk (no mocking — tests the actual files)
- [ ] Test description includes a comment that these 3 sources MUST stay in sync

---

## Milestone 3: Production Mode Verification

**Intent:** Verify the Rails application boots and operates correctly in production mode, ensuring precompile, credentials, CSP, and static assets all work before real deployment.

### Implementation

#### Backend Work Items
- [ ] `RAILS_ENV=production bin/rails runner "puts Rails.application.routes.routes.map(&:name).compact.sort"`: Verify all routes resolve
- [ ] `RAILS_ENV=production bin/rails assets:precompile`: Verify no precompile errors
- [ ] `RAILS_ENV=production bin/rails runner "Rails.application.credentials.secret_key_base"`: Verify credentials decrypt
- [ ] `RAILS_ENV=production bin/rails runner "puts Rails.configuration.content_security_policy_nonce_generator.present?"`: Verify CSP initializer loads
- [ ] `RAILS_ENV=production bin/rails runner "puts Rails.application.config.force_ssl"`: Verify force_ssl is true
- [ ] Boot the server in production mode and verify the health check endpoint returns 200

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Integration | Production mode boots | No crash, no missing constants |
| Integration | Assets precompile | No error output, assets generated in public/assets |
| Integration | Credentials decrypt | Returns secret_key_base without raising |
| Integration | CSP nonce generator configured | Returns true |
| Integration | Health check responds | `curl -k http://localhost:$PORT/up` returns 200 HTML |
| Integration | force_ssl is enabled | Returns true |

### Verification Criteria
- [ ] `RAILS_ENV=production` boots without errors (no constant missing, no autoload failures)
- [ ] Assets precompile successfully
- [ ] Credentials are decryptable
- [ ] CSP initializer loads without errors in production
- [ ] Health check endpoint responds in production mode
- [ ] No "secret_key_base is missing" or "assets not precompiled" errors

---

## Milestone 4: Final Audit

**Intent:** Run the complete safety net — all tests, all scanners, ERB injection checks, controller rescue audits, and route verification — to certify production readiness.

### Implementation

#### Backend Work Items
- [ ] Run `bin/rails test && bin/rails test:system` — verify 0 failures
- [ ] Run `bin/brakeman --no-pager` — verify 0 warnings
- [ ] Run `bin/bundler-audit` — verify 0 advisories
- [ ] Run `bin/rubocop` — verify 0 offenses
- [ ] Run `bin/importmap audit` — verify 0 vulnerabilities
- [ ] Audit all ERB templates: grep for `raw`, `html_safe`, `<%==` — verify no injection vectors
- [ ] Audit all controllers: verify every action has a rescue block or the global rescue_from catches it
- [ ] Verify all 14 routes respond (rails routes count)

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | Full test suite (156 tests) | 0 failures, 0 errors |
| SAST | Brakeman scan | 0 warnings |
| SCA | bundler-audit | 0 vulnerabilities |
| SCA | importmap audit | 0 vulnerabilities |
| Lint | RuboCop (37 files) | 0 offenses |
| Manual | ERB injection audit | 0 raw/html_safe injections |

### Verification Criteria
- [ ] `bin/rails test` — 112 tests, 0 failures
- [ ] `bin/rails test:system` — 44 tests, 0 failures
- [ ] `bin/brakeman --no-pager` — 0 warnings
- [ ] `bin/bundler-audit` — 0 advisories
- [ ] `bin/rubocop` — 0 offenses
- [ ] `bin/importmap audit` — 0 vulnerabilities
- [ ] No ERB injection risks found (no `raw`, `html_safe`, `<%==` in user-data paths)
- [ ] Every controller action has error handling (rescue block or global rescue_from)
- [ ] All 15 routes resolve: `/`, `/up`, executions CRUD (8), pi_instances (2), pwa (2), root (1)
