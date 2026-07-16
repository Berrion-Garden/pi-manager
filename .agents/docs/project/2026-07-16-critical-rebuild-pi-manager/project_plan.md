# Project Plan: 2026-07-16-critical-rebuild-pi-manager

## Hypotheses Considered

### Hypothesis 1: Sequential Full-Stack
Build views first, then Stimulus controllers, then styles, then tests — strictly in dependency order. Each step verified before the next. Safest but slowest; views and styles have no real dependency and could be built in parallel.

### Hypothesis 2: Test-First
Write all tests before any implementation code (red-green-refactor). System tests need HTML to exist, so this forces mock-heavy tests or inverted build order. Increases friction without meaningful benefit for a greenfield view rebuild.

### Hypothesis 3: Everything-at-Once
Create all files in a single milestone. Fastest to execute but combines deletion, views, JS, CSS, and 3 test tiers into one massive pass. Hard to verify intermediate states; if tests fail, debugging spans every layer simultaneously.

### Selected: Hypothesis 4 — Deliverable-Atomic
Group by deliverable: (1) delete old + build views/layout/styles, (2) Stimulus controllers, (3) CliHelper + controller tests, (4) system tests. Each milestone is self-contained and verifiable. Deletions happen first so no old code pollutes test runs. Views and styles are independent of JS, so they can ship together. Tests are split by layer (unit/integration vs system) to keep milestones small.

---

## Milestone 1: Delete Old Files + Build Views + Layout + Styles

**Intent:** Remove all bob_26-era code (controllers, views, JS), then build the new extension dashboard UI: index with stats bar + card grid + install form, show detail page, dark-themed layout with flash messages, and cleaned-up CSS with extension-specific card/badge styles.

### Implementation

#### Backend Work Items
- [ ] **app/views/layouts/application.html.erb**: Add flash message area (notice/alert) below `<body>` tag, nav bar with "Pi Manager" brand link
- [ ] **app/views/extensions/index.html.erb**: Dashboard page — stats bar (total/user/system counts), install form (text input + submit), card grid of installed extensions (name, type badge, source badge, truncated path, remove button), flash message container
- [ ] **app/views/extensions/show.html.erb**: Extension detail — full path, type, source, update button, remove button, back link

#### Frontend Work Items
- [ ] **app/assets/stylesheets/application.css**: Rewrite — remove all old execution styles (status dots, badges, modals, log viewer, filter chips). Keep skeleton-pulse, pulse-ring, scrollbar, prefers-reduced-motion. Add extension card styles, type/source badge styles, flash message animations (slide-in/fade-out), refresh pulse animation
- [ ] **Delete**: `app/views/executions/` (8 files)
- [ ] **Delete**: `app/views/pi_instances/` (2 files)
- [ ] **Delete**: `app/javascript/controllers/fleet_controller.js`
- [ ] **Delete**: `app/javascript/controllers/filter_controller.js`
- [ ] **Delete**: `app/javascript/controllers/card_controller.js`
- [ ] **Delete**: `app/javascript/controllers/card_renderer.js`
- [ ] **Delete**: `app/javascript/controllers/launch_controller.js`

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Manual | Visit `/` — page loads with dark theme, "Pi Manager" nav | No blank screen, no console errors |
| Manual | Visit `/extensions/unknown` — redirects to index with alert | Flash alert visible |

### Verification Criteria
- [ ] `app/views/executions/` directory no longer exists
- [ ] `app/views/pi_instances/` directory no longer exists
- [ ] Only `fleet_controller.js`, `filter_controller.js`, `card_controller.js`, `card_renderer.js`, `launch_controller.js` deleted from controllers — `application.js`, `index.js`, `status_config.js` preserved
- [ ] Layout has `<body class="bg-slate-950 text-slate-100">` with nav + flash area
- [ ] Index page shows stats bar (Total, User, System counts derived from `@extensions`)
- [ ] Index page shows install form with text input and submit button
- [ ] Index page shows card grid with extension data
- [ ] Show page shows full extension detail with back link
- [ ] Zero references to bob_26, bob26, Bob26 in any project file
- [ ] `application.css` has no `.dot-*`, `.badge-*`, `.modal-*`, `.log-*`, `.filter-*`, `.execution-*` classes

---

## Milestone 2: Stimulus Controllers

**Intent:** Build the frontend interactivity layer — auto-refreshing extension grid and install form validation. Connect/disconnect cleanup for polling interval.

### Implementation

#### Backend Work Items
- N/A

#### Frontend Work Items
- [ ] **app/javascript/controllers/extensions_controller.js**: Create Stimulus controller — `connect()` starts 30s polling via `setInterval` to fetch `/extensions` (HTML), parse response, extract card grid element, replace in DOM. `disconnect()` clears interval. Handle fetch errors gracefully (log, don't crash).
- [ ] **app/javascript/controllers/install_controller.js**: Create Stimulus controller — `submit(event)` validates source input is not blank, disables button + shows loading state, lets form submit naturally. Error handling for failed responses.
- [ ] **Delete**: `app/javascript/controllers/status_config.js` (old execution status configuration, no longer needed)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Manual | Visit index, wait 30s — grid refreshes | Page updates without full reload |
| Manual | Submit empty install form — validation prevents submit | Form does not submit, input stays focused |
| Manual | Navigate away from index — no polling errors in console | No `setInterval` errors after disconnect |

### Verification Criteria
- [ ] `extensions_controller.js` registers via Stimulus eager loading (file named `*_controller.js` in controllers dir)
- [ ] Auto-refresh polls `/extensions` every 30 seconds
- [ ] Interval is cleared on `disconnect()`
- [ ] `install_controller.js` prevents blank source submission
- [ ] `status_config.js` deleted
- [ ] Zero bob_26 references in any JS file

---

## Milestone 3: CliHelper + Controller Tests

**Intent:** Verify the backend data layer and HTTP layer work correctly. The CliHelper test validates the `pi list` output parser. The controller test verifies all 5 actions return correct responses.

### Implementation

#### Backend Work Items
- [ ] **test/lib/pi_manager/cli_helper_test.rb**: Rewrite completely — remove all old tests (executions, projects, approve, reject, logs, cancel, launch). Replace with:
  - `parse_extension_list` tests using sample `pi list` output (user packages → npm:name → path format)
  - Empty output → empty array
  - Error handling → returns `[]`
  - `install`, `remove`, `update` smoke tests (verify they call execute with correct args)
  - Timeout test
  - Cache key tests (`cli/extensions`)
- [ ] **test/controllers/extensions_controller_test.rb**: Create — tests for:
  - `index` returns success, assigns `@extensions`
  - `show` with valid name returns success
  - `show` with unknown name redirects with alert
  - `create` with valid source redirects with notice
  - `create` with blank source redirects with alert
  - `destroy` redirects with notice
  - `update_extension` redirects with notice
  - Error cases: install/remove/update failures redirect with alert
- [ ] **Delete**: `test/controllers/executions_controller_test.rb`
- [ ] **Delete**: `test/controllers/pi_instances_controller_test.rb`

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | `CliHelper#extensions` parses pi list output | Correct array of {name, type, source, path} hashes |
| Unit | `CliHelper#extensions` on empty output | Returns `[]` |
| Integration | `ExtensionsController#index` | 200 OK, assigns @extensions |
| Integration | `ExtensionsController#create` with blank source | 302 redirect with alert |

### Verification Criteria
- [ ] `bin/rails test test/lib/pi_manager/cli_helper_test.rb` passes
- [ ] `bin/rails test test/controllers/extensions_controller_test.rb` passes
- [ ] Old test files deleted
- [ ] Zero bob_26 references in any test file

---

## Milestone 4: System Tests

**Intent:** End-to-end browser tests verify the complete dashboard flow — page loads, install, remove, update, empty state. Uses `rack_test` driver (already configured).

### Implementation

#### Backend Work Items
- [ ] **test/system/extensions_flow_test.rb**: Create — system tests:
  - Dashboard loads with dark theme and "Pi Manager" title
  - Stats bar shows count badges
  - Empty state when no extensions installed (graceful message)
  - Install form submits and shows flash notice
  - Install form rejects blank source (flash alert)
  - Remove button works (flash notice)
  - Update button works (flash notice)
  - Navigation to extension detail page
  - Detail page has back link
  - Flash messages appear and are dismissible
- [ ] **Delete**: `test/system/executions_flow_test.rb`
- [ ] **Delete**: `test/system/detail_pages_test.rb`

#### Frontend Work Items
- N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | Full dashboard page load | Dark theme visible, stats bar present |
| System | Install flow from form to flash | Notice message appears after submit |
| System | Remove flow from card button to flash | Notice message appears after click |
| System | Navigation to detail page and back | Back link returns to index |

### Verification Criteria
- [ ] `bin/rails test:system` passes (only extensions_flow_test.rb runs)
- [ ] Full test suite passes: `bin/rails test && bin/rails test:system`
- [ ] Old system test files deleted
- [ ] Zero bob_26 references anywhere in the project
