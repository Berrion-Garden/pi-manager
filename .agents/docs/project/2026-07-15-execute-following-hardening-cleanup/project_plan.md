# Project Plan: 2026-07-15-execute-following-hardening-cleanup

## Hypotheses Considered

### Hypothesis 1: All blocks as sequential milestones
Execute each of the 5 instruction blocks as its own standalone milestone in strict order. This is the most granular approach but fragments work too finely — some blocks are 3-line changes that don't warrant a separate milestone with its own test/verification round.

### Hypothesis 2: Grouped by risk profile (dead code → CardRenderer → caching + controller)
Three milestones grouped by risk: safe dead-code removal first (low-risk, immediate test suite validation), then the CardRenderer XSS rewrite + CSS safelist (highest risk — replacement of the entire card rendering pipeline), then CLI caching + controller fix + route comment (moderate risk, self-contained). This isolates the riskiest change for focused attention.

### Hypothesis 3: Frontend vs backend split
Two milestones: all backend changes in one pass (dead code, caching, controller), all frontend changes separately (dead `_method` inputs, CardRenderer rewrite, CSS safelist). Clean separation by stack but creates a dependency issue — the CSS safelist should be tested concurrently with the CardRenderer JS rewrite; separating them risks that one passes in isolation but breaks when combined.

### Selected: Hypothesis 2
Grouping by risk profile is the strongest approach. The dead code removal (M1) is trivially verifiable by the existing test suite — any mistake immediately surfaces as a test failure. The CardRenderer rewrite (M2) is the core safety fix (XSS + Tailwind JIT) and demands focus; isolating it prevents contamination from unrelated changes. The CLI caching + controller fix (M3) is self-contained and independent of M2's frontend changes. Key risk: M2 requires careful CSS safelist verification since this project uses Tailwind v4 without `@apply` support, so raw CSS color values must be used.

---

## Milestone 1: Remove Dead Code

**Intent:** Strip unused methods, tests, and redundant HTML bytes with zero behavioral impact. Entirely verifiable by the existing test suite — any accidental deletion of live code immediately surfaces as a failure.

### Implementation

#### Backend Work Items
- [ ] **app/helpers/executions_helper.rb**: Remove `format_timestamp` method (lines 48-55) and its blank line separator — method is never called from any view and `@execution[:timestamp]` is always nil
- [ ] **test/helpers/executions_helper_test.rb**: Remove three `format_timestamp` tests (lines 68-81): "returns nil for nil input", "returns string for valid timestamp", "falls back to to_s on unparseable input"
- [ ] **lib/pi_manager/cli_helper.rb**: Remove `doctor` method (lines 170-172) — has no route, no controller action, no UI
- [ ] **test/lib/pi_manager/cli_helper_test.rb**: Remove two `doctor` tests (lines 362-384): "doctor returns Result with stdout on success" and "doctor returns failed Result on failure"
- [ ] **app/javascript/controllers/fleet_controller.js**: Remove two `<input type="hidden" name="_method" value="post">` lines (lines 183 and 188) — forms default to POST, these are redundant bytes sent on every gate approval/rejection

#### Frontend Work Items
- N/A (the fleet_controller.js change is the only JS change in this milestone, listed under backend)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | Full suite via `bundle exec rails test` | All tests pass; no test references `format_timestamp` or `doctor` |
| Unit | `bundle exec rails test test/helpers/executions_helper_test.rb` | All remaining helper tests pass |
| Unit | `bundle exec rails test test/lib/pi_manager/cli_helper_test.rb` | All remaining CLI tests pass |

### Verification Criteria
- [ ] `rails test` exits with 0 failures and 0 errors
- [ ] `grep -r "format_timestamp" app/ test/` returns no matches
- [ ] `grep -r "def doctor" lib/` returns no matches
- [ ] `grep -r '_method.*value.*post' app/javascript/controllers/fleet_controller.js` returns no matches

---

## Milestone 2: Fix CardRenderer XSS + Dynamic Tailwind + CSS Safelist

**Intent:** Eliminate the XSS vector in `card_renderer.js` (user-controlled data from CLI output was interpolated directly into HTML) and fix dynamic Tailwind class names that the JIT compiler can't detect. This is the highest-risk change — the entire card rendering pipeline is being rewritten.

### Implementation

#### Backend Work Items
- [ ] **app/assets/stylesheets/application.css**: Append status-dot and status-badge CSS safelist classes at the end of the file (before the `@media` block). Use **raw hex color values** (not `@apply`) since this project uses Tailwind v4 (`@import "tailwindcss"`) which does not support `@apply` by default. Add `.dot-running`, `.dot-completed`, `.dot-failed`, `.dot-awaiting`, `.dot-pending`, `.dot-cancelled`, `.dot-error`, `.dot-unknown` and corresponding `.badge-*` classes.

#### Frontend Work Items
- [ ] **app/javascript/controllers/card_renderer.js**: Replace entire file (143 lines) with the new XSS-safe version. Key changes:
  - Reads CSRF token once at module level (no per-call DOM query)
  - Uses `.textContent` to set user-controlled data (id, project, command, activeNode, elapsed) — no string interpolation of CLI output
  - Uses pre-defined CSS class name strings for status-dependent styling (no `bg-${color}` dynamic concatenation)
  - maxlength on rejection reason input changed from 1000 to 500 (matches CliHelper validation)
  - Removes redundant `_method` hidden inputs (approve/reject forms default to POST)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | `bundle exec rails test` — verify no regressions | All backend tests pass |
| Manual | Navigate to fleet dashboard with running/failed/completed executions | Cards render with correct status dot colors, badges, labels, and elapsed time |
| Manual | Verify rejection reason input on a gate card | maxlength=500, form submits with valid reason |
| Manual | Check console for errors after page load | No JS errors, no undefined variable warnings |
| Manual | Verify CSRF token is present in approve/reject forms | Approve and reject actions succeed without 422 errors |

### Verification Criteria
- [ ] All existing test suite passes
- [ ] Status dot colors match the original design: running/completed = green, failed/error = red, awaiting_input = violet, pending = amber, cancelled = slate
- [ ] User-controlled text (project name, command, active node) appears correctly without raw HTML being rendered
- [ ] Cards with `active_node` display the "Node:" label; cards without it do not
- [ ] Approve and Reject forms work correctly when interacting with awaiting_input executions
- [ ] Cancel button works for running/pending executions
- [ ] Complete, cancelled, and failed cards show no action buttons

---

## Milestone 3: CLI Caching Layer + Controller Fix + Route Documentation

**Intent:** Add a lightweight caching layer to reduce redundant CLI calls (same data polled every 5 seconds), fix a redundant comparison in the PiInstancesController, and document the `/executions/:id/status` route for external use.

### Implementation

#### Backend Work Items
- [ ] **lib/pi_manager/cli_helper.rb**: Add caching layer:
  - Add `attr_accessor :cache` to initializer, defaulting to `Rails.cache`
  - Wrap `executions` method result in `@cache.fetch("cli/executions", expires_in: 3.seconds)`
  - Wrap `projects` method result in `@cache.fetch("cli/projects", expires_in: 10.seconds)`
  - Note: Test env uses `:null_store` for cache, so no test changes needed — tests will bypass the cache automatically
- [ ] **app/controllers/pi_instances_controller.rb**: Simplify instance matching on line 17 — remove redundant `p[:name].to_s == params[:id].to_s` (both are already strings, and `p[:name] == params[:id]` handles the string comparison)
- [ ] **config/routes.rb**: Add comment above the JSON status route (line 16-18) documenting it's preserved for external/debugging use: `# JSON status endpoint for external tooling / debugging`

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | `bundle exec rails test test/lib/pi_manager/cli_helper_test.rb` | All CLI helper tests pass (null store bypasses cache) |
| Unit | `bundle exec rails test test/controllers/` | All controller tests pass |
| Unit | `bundle exec rails test` — full suite | All tests pass |

### Verification Criteria
- [ ] Full test suite passes with 0 failures
- [ ] Caching does not affect correctness — mocked CLI calls in tests produce same results with/without cache
- [ ] PiInstancesController#show finds projects by name and by id (both matching modes still work)
- [ ] Routes file has clear comment documenting the status endpoint

---

## Final Verification (After All Milestones)

Run the full test suite:
1. `cd /home/kyle/Projects/pi-manager && bundle exec rails test` — all must pass
2. `cd /home/kyle/Projects/pi-manager && bundle exec rails test:system` — all must pass
