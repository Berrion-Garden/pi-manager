# Project Plan: 2026-07-16-critical-finalize-pi-manager

## Hypotheses Considered

### Hypothesis 1: System Tests Only
Write only the system tests (M4 from critical-rebuild) and verify they pass. Minimal scope — ships the one remaining deliverable from the rebuild plan. No audit, no hardening.

### Hypothesis 2: System Tests + Full Audit
Write system tests, then run the full safety net (all tests, Brakeman, RuboCop, bundler-audit, importmap audit). Fix any issues discovered. This combines the missing rebuild deliverable with the hardening pattern already established.

### Selected: Hypothesis 2
The critical-rebuild left M4 (system tests) undone, and the prior hardening plan (`2026-07-16-final-hardening-pi-manager`) completed its work against a different branch state (it references `fleet_controller.js`, 44 system tests, and other now-deleted artifacts). Hypothesis 2 delivers the missing work AND re-verifies the safety net against the actual current codebase. It is self-contained with no external dependencies: views, controllers, JS, and unit/integration tests already exist and work.

---

## Milestone 1: System Tests for Extension Dashboard

**Intent:** Write end-to-end browser tests covering the complete extension dashboard flow: page load, install, remove, update, empty state, detail page navigation, and flash messages. Uses `rack_test` driver (already configured in `application_system_test_case.rb`). All test data is mocked via `Open3.stub` since `pi` CLI is not available in CI.

### Implementation

#### Backend Work Items
- [ ] **test/system/extensions_flow_test.rb**: Create — system tests covering:
  - Dashboard loads with dark theme (`bg-slate-950`) and "π Manager" header
  - Extension cards render with name, type badge, source badge, Remove/Update buttons (when `pi list` returns data)
  - Empty state renders "No extensions installed" message (when `pi list` returns empty)
  - Install form submits valid source → redirect with flash notice "Installed: npm:test"
  - Install form rejects blank source → redirect with flash alert "Extension source is required"
  - Remove button works → redirect with flash notice "Removed: npm:test-pkg"
  - Update button works → redirect with flash notice "Updated: npm:test-pkg"
  - Navigation to show page → displays extension name, type badge, path
  - Show page has back link that returns to index
  - Show page redirects for unknown extension → flash alert on index
- [ ] **test/system/extensions_flow_test.rb**: Use `Open3.stub(:capture3, ...)` in every test to mock `pi` CLI output, since the CLI is not available in test environment. Use the same `@sample_list` fixture pattern from the controller test.

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | Full dashboard page load with mocked extensions | Dark theme, header, card grid visible |
| System | Empty state with no extensions | "No extensions installed" message |
| System | Install form submission (valid) | Flash notice "Installed: npm:test" |
| System | Install form submission (blank) | Flash alert "Extension source is required" |
| System | Remove extension via card button | Flash notice "Removed: npm:test-pkg" |
| System | Update extension via card button | Flash notice "Updated: npm:test-pkg" |
| System | Show page navigation and back link | Detail renders, back link works |
| System | Show for unknown extension | Redirect to index with alert |

### Verification Criteria
- [ ] `bin/rails test:system` passes — all system tests green
- [ ] System tests mock `Open3.capture3` (no real `pi` CLI calls)
- [ ] Tests cover: index (with data), index (empty), create (valid), create (blank), destroy, update, show (valid), show (unknown)
- [ ] Every test uses `assert_response`, `assert_selector`, or `assert_text` assertions (not just "no crash")

---

## Milestone 2: Full Safety Net Audit

**Intent:** Run the complete safety net against the actual current codebase to certify production readiness. This re-verifies everything that the prior hardening plan validated, but against the real rebuilt state rather than the deleted code.

### Implementation

#### Backend Work Items
- [ ] Run `bin/rails test && bin/rails test:system` — verify 0 failures across all test tiers
- [ ] Run `bin/brakeman --no-pager` — verify 0 warnings
- [ ] Run `bin/bundler-audit` — verify 0 advisories
- [ ] Run `bin/rubocop` — verify 0 offenses (or only pre-existing/convention exceptions)
- [ ] Run `bin/importmap audit` — verify 0 vulnerabilities
- [ ] Audit ERB templates: grep `app/views/` for `raw`, `html_safe`, `<%==` — verify no injection vectors in user-data paths
- [ ] Audit controller error handling: verify every action in `ExtensionsController` has rescue blocks or the global `rescue_from` catches exceptions
- [ ] Run `bin/rails routes` — verify all routes resolve (extensions CRUD + static pages + health check)
- [ ] Verify no dead code: check for any remaining references to deleted files (executions, pi_instances, fleet_controller, etc.)

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit + Integration | All backend tests (cli_helper_test + extensions_controller_test) | 0 failures |
| System | All system tests (extensions_flow_test) | 0 failures |
| SAST | Brakeman scan | 0 warnings |
| SCA | bundler-audit | 0 advisories |
| SCA | importmap audit | 0 vulnerabilities |
| Lint | RuboCop | 0 offenses |
| Manual | ERB injection audit | 0 raw/html_safe injections |
| Manual | Controller error handling audit | Every action has error handling |

### Verification Criteria
- [ ] `bin/rails test` — all unit and integration tests pass (expected: cli_helper_test + extensions_controller_test)
- [ ] `bin/rails test:system` — all system tests pass
- [ ] `bin/brakeman --no-pager` — 0 warnings
- [ ] `bin/bundler-audit` — 0 advisories
- [ ] `bin/rubocop` — 0 offenses
- [ ] `bin/importmap audit` — 0 vulnerabilities
- [ ] No ERB injection risks (no `raw`, `html_safe`, `<%==` in user-data paths)
- [ ] Every controller action has error handling (rescue block)
- [ ] All routes resolve correctly
- [ ] No references to deleted files anywhere in the project
