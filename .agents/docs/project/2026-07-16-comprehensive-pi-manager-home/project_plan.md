# Project Plan: 2026-07-16-comprehensive-pi-manager-home

## Hypotheses Considered

### Hypothesis 1: Sequential Milestones (as specified)
Execute M1→M2→M3→M4→M5 in the exact order specified by the user. Each milestone gates the next — audit must pass before any feature work begins, features are built incrementally, manual testing validates the combined result, and polish is the final pass.

### Hypothesis 2: Audit-First, Parallel Feature Builds
M1 as gate → M2 and M3 executed in parallel (they touch different concerns) → M4 integration test → M5 polish. Faster than sequential but risks merge conflicts since both M2 and M3 modify `cli_helper.rb` and `index.html.erb`.

### Hypothesis 3: Incremental with Embedded Testing
Fold testing into each milestone. No separate M4 — verification happens at each step. M5 becomes the only distinct gate. Cleaner for CI but loses the dedicated manual testing pass the user explicitly wants.

### Selected: Hypothesis 1
Sequential execution matches the user's explicit specification and is the lowest-risk approach. Each milestone has a clear completion gate, and the dedicated M4 manual-testing pass with real `pi` CLI is a critical validation checkpoint that shouldn't be fragmented across milestones. M2 (version/info) and M3 (config view) are logically independent but both touch `cli_helper.rb` — sequential avoids merge conflicts and lets M3 build on M2's CliHelper patterns.

---

## Milestone 1: Complete Review Audit

**Intent:** Establish a verified baseline. Read every file in app/, lib/, config/, test/ to confirm zero `bob_26` references in production code, verify all tests pass, run security and linting tools, and document any gaps found.

### Implementation

#### Backend Work Items
- [ ] **N/A (audit only, no code changes)** — Read all files in `app/`, `lib/`, `config/`, `test/`
- [ ] **grep audit**: Run `grep -rn 'bob_26\|bob\.build\|bob-26\|bob26' app/ lib/ test/ config/` — must return zero results
- [ ] **Test suite**: Run `bin/rails test && bin/rails test:system` — all tests must pass
- [ ] **RuboCop**: Run `bin/rubocop` — zero offenses
- [ ] **Brakeman**: Run `bin/brakeman --no-pager` — zero warnings
- [ ] **Route smoke test**: Start server on 8888, `curl` each endpoint (GET /, GET /up, GET /extensions/:name) and verify non-error responses

#### Frontend Work Items
- [ ] **N/A (audit only)** — Verify JavaScript controllers load without errors in browser console

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Audit | `bob_26` references in app/lib/test/config | Zero matches |
| Audit | Full test suite (unit + system) | All 29 tests pass |
| Audit | RuboCop | Zero offenses |
| Audit | Brakeman | Zero warnings |
| Audit | Route HTTP responses | All non-404/500 |

### Verification Criteria
- [ ] Zero `bob_26` references in any source file (app/, lib/, test/, config/)
- [ ] All 29 tests pass (unit/integration + system)
- [ ] Zero RuboCop offenses
- [ ] Zero Brakeman security warnings
- [ ] All 6 routes return valid HTTP responses (200/302, not 500)
- [ ] `pi list` output format is verified against the parser in `cli_helper.rb` (sample output matches actual pi list format)
- [ ] Audit report documents any gaps found (missing error handling, edge cases, UX issues)

---

## Milestone 2: Pi Version + Info Dashboard

**Intent:** Add `pi --version` support to CliHelper, display the Pi version prominently in the dashboard header, and add extension breakdowns (count, user vs system, type distribution) to make the dashboard informative at a glance.

### Implementation

#### Backend Work Items
- [ ] `lib/pi_manager/cli_helper.rb`: Add `version` method that runs `pi --version` via execute(), returns version string. Add error handling (returns "unknown" on failure). Cache with 60s TTL.
- [ ] `lib/pi_manager/cli_helper.rb`: Add `extension_stats` method that calls `extensions()` and returns a stats hash: `{ total:, user_count:, system_count:, by_type: { "npm" => n, ... } }` — computed from existing extension data, no new CLI call.

#### Frontend Work Items
- [ ] `app/views/extensions/index.html.erb`: Update dashboard header to show Pi version (fetched from a new controller variable `@pi_version`), displayed next to/existing heading. Add a stats bar below the header showing: total extensions, user count, system count, type breakdown.
- [ ] `app/controllers/extensions_controller.rb`: Add `@pi_version = cli.version` and `@stats = cli.extension_stats` to the `index` action.

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | `CliHelper#version` returns version string | Non-empty string on success, "unknown" on failure |
| Unit | `CliHelper#extension_stats` returns correct counts | Hash with total, user_count, system_count, by_type |
| Integration | Index page renders version in header | Version string visible in dashboard header |
| Integration | Index page renders stats bar | Counts and breakdowns match test data |

### Verification Criteria
- [ ] `PiManager::CliHelper.new.version` returns a string (or "unknown" if pi not installed)
- [ ] Dashboard header shows Pi version (e.g., "Pi v2.1.0")
- [ ] Stats bar shows total extension count, user vs system breakdown
- [ ] Flash messages (notice/alert) are displayed and styled correctly
- [ ] All existing tests still pass
- [ ] New tests pass (unit + integration)

---

## Milestone 3: Pi Config View (Read-Only)

**Intent:** Read Pi's active configuration and display it as a sidebar/panel on the dashboard. Use `pi config` if parseable, otherwise read `~/.pi/agent/settings.json` directly. Display provider, model preferences, and key settings.

### Implementation

#### Backend Work Items
- [ ] `lib/pi_manager/cli_helper.rb`: Add `config` method. First try `execute("config")` to get text output. Parse into hash of key-value pairs (expects `KEY: VALUE` or `KEY=VALUE` format). If that fails, fall back to reading `~/.pi/agent/settings.json` with `JSON.parse`. Returns hash with keys: `provider`, `model`, and any other detected settings. Cache with 30s TTL.

#### Frontend Work Items
- [ ] `app/views/extensions/index.html.erb`: Add a config panel/sidebar (collapsible) on the dashboard showing: provider name, model name, and any additional key settings in a simple key-value list. Use the existing dark theme styling.
- [ ] `app/controllers/extensions_controller.rb`: Add `@config = cli.config` to the `index` action.

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | `CliHelper#config` parses `pi config` output | Returns hash with provider/model keys |
| Unit | `CliHelper#config` fallback reads settings.json | Returns hash when CLI fails but file exists |
| Unit | `CliHelper#config` handles missing CLI and file | Returns empty hash gracefully |
| Integration | Index page renders config panel | Config values visible in sidebar/panel |

### Verification Criteria
- [ ] Config panel renders on the dashboard when config data is available
- [ ] Config panel gracefully hides or shows "unavailable" when no config found
- [ ] Provider and model preferences are displayed
- [ ] Config panel does not break the existing dashboard layout
- [ ] All existing tests still pass
- [ ] New tests pass (unit + integration)

---

## Milestone 4: Manual Testing with Real Pi CLI

**Intent:** End-to-end verification of every feature against a real `pi` CLI installation. Boot the server on port 8888 and systematically test every route, action, and Stimulus behavior.

### Implementation

#### Backend Work Items
- [ ] N/A — no code changes; verification only

#### Frontend Work Items
- [ ] N/A — no code changes; verification only

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Manual | `GET /up` | 200 OK with green body |
| Manual | `GET /` dashboard loads | Real extensions from `pi list` displayed |
| Manual | `GET /extensions/:name` detail page | Real extension detail renders |
| Manual | Install form flow | Submit valid source → success flash → extension appears |
| Manual | Remove action | Click Remove → confirm → success flash → extension gone |
| Manual | Update action | Click Update → success flash |
| Manual | Stimulus auto-refresh | Wait 30s → grid refreshes with current data |
| Manual | Stimulus install form validation | Empty input → disabled submit button |
| Manual | Pi version displayed | Header shows correct version |
| Manual | Config panel displayed | Shows real provider/model settings |
| Manual | Console error check | Zero errors in browser console or server logs |

### Verification Criteria
- [ ] Server boots on port 8888 with `bin/rails server -p 8888`
- [ ] Health check returns 200
- [ ] Dashboard renders with real extension data from `pi list`
- [ ] Extension detail page shows real data
- [ ] Install/remove/update actions all work with real pi CLI
- [ ] Stimulus 30s auto-refresh works (verify grid updates)
- [ ] Install form validates empty input (button stays disabled)
- [ ] No browser console errors
- [ ] No server-side exceptions in log output
- [ ] All results logged to a results file

---

## Milestone 5: Polish & Production Readiness

**Intent:** Handle edge cases, add loading states, clean up stale documentation, and push to origin/main.

### Implementation

#### Backend Work Items
- [ ] `lib/pi_manager/cli_helper.rb`: Handle edge cases — pi CLI not installed (raise clear error), empty `pi list` output, malformed `pi list` output (log warning, return partial results). Add a `cli_available?` method that checks if `pi` is on PATH.
- [ ] `app/controllers/extensions_controller.rb`: Add `before_action :check_cli_available` that redirects to an error page if pi CLI is not found. Add rescue for `Errno::ENOENT` in all actions.
- [ ] `app/controllers/extensions_controller.rb`: Add `pi_status` action (GET /pi_status) that returns JSON `{ version:, cli_available:, extension_count: }` for the Stimulus controller to poll.

#### Frontend Work Items
- [ ] `app/views/extensions/index.html.erb`: Add a "pi CLI not available" error state when `@cli_available` is false.
- [ ] `app/javascript/controllers/extensions_controller.js`: Add loading spinner/state to install and remove buttons (disable button, show "Installing..." / "Removing..." text during action).
- [ ] `app/javascript/controllers/extensions_controller.js`: Update polling to also fetch `/pi_status` JSON alongside grid refresh.
- [ ] `.agents/README.md`: Clean up all `bob_26` references (replace with `pi` CLI context where historically relevant, or remove stale docs).

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | `CliHelper#cli_available?` | Returns true when pi on PATH, false otherwise |
| Unit | `CliHelper` handles malformed output | Returns partial results, logs warning |
| Integration | Index when pi not available | Renders error state, not a crash |
| Integration | pi_status endpoint | Returns JSON with version/cli_available/count |
| System | Loading states on buttons | Buttons show disabled+text during actions |

### Verification Criteria
- [ ] Dashboard shows clear error message when pi CLI is not installed
- [ ] Install/remove/update buttons show loading state during action
- [ ] Malformed `pi list` output doesn't crash the app (partial results + log warning)
- [ ] `/pi_status` endpoint returns valid JSON
- [ ] `.agents/` documentation is free of stale `bob_26` references
- [ ] All 29+ tests still pass
- [ ] Code pushed to origin/main
