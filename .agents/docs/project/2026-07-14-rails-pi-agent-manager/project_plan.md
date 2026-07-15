# Project Plan: 2026-07-14-rails-pi-agent-manager

## Hypotheses Considered

### Hypothesis 1: Minimal PORO Approach (Ephemeral CLI Data)
CliHelper wraps `bob_26` CLI via Open3, returning structured POROs/hashes. No ActiveRecord models — all data is ephemeral, fetched live from CLI on each request. Controllers parse stdout and serve JSON/HTML. Stimulus controllers poll for live updates. Simplest approach; mocking Open3 in tests is straightforward.

### Hypothesis 2: Cached ActiveRecord Models with Background Polling
ActiveRecord models (Execution, Project) cache CLI output. SolidQueue job polls `b_26` periodically and upserts into DB. Controllers read from DB. More complex but enables filtering, history, and offline viewing. Requires migrations, SolidQueue configuration, and DB-backed test fixtures alongside Open3 mocks.

### Hypothesis 3: API-First with Structured JSON Parsing
CliHelper assumes `bob_26` outputs JSON (e.g. `--format json` flag). POROs parsed from JSON provide strong typing. Controllers serve both HTML and JSON APIs. Clean architecture but depends on the CLI supporting structured output, which may not exist.

### Selected: Hypothesis 1
The task explicitly requires "comprehensive tests mocking Open3" — signalling that the CLI is the single source of truth and persistence is out of scope. No models are mentioned. The epitome of KISS: fewer moving parts, no migrations, no background jobs. Live polling via Stimulus keeps the UI fresh without caching complexity. If persistence is needed later, it can be layered on beneath CliHelper without changing controllers or views.

**Key assumption:** `bob_26` exists on PATH (or path is configurable) and its subcommands (executions, status, approve, reject, logs, projects, doctor) produce parseable text output. If the CLI output format is unknown, CliHelper parsing methods will need adjustment during implementation.

**Risk:** CLI latency on every request. Mitigated by Stimulus polling at reasonable intervals (5-10s) and loading states in the UI.

---

## Milestone 1: Core Infrastructure — CliHelper, Routes, Tailwind, Stimulus Bootstrap

**Intent:** Establish the backbone: CLI wrapper module, RESTful routes, CSS framework, and JavaScript pipeline. Everything else builds on this foundation.

### Implementation

#### Backend Work Items
- [ ] **Gemfile**: Add `gem "tailwindcss-rails"` then run `bundle install` and `rails tailwindcss:install`
- [ ] **config/importmap.rb**: Create importmap config pinning stimulus, turbo, and application controllers
- [ ] **lib/pi_manager/cli_helper.rb**: Create `PiManager::CliHelper` module with methods:
  - `execute(command, *args)` — runs `bob_26 <command>` via Open3.capture3, returns stdout/stderr/status
  - `executions` — parses `bob_26 executions` output into array of hashes
  - `execution_status(id)` — parses single execution status
  - `approve(id)` / `reject(id, reason)` — runs approval/rejection commands
  - `logs(id)` — returns execution log text
  - `projects` — parses `bob_26 projects` into array of hashes
  - `doctor` — returns health check output
  - CLI path configurable via `PiManager::CliHelper.cli_path=` (default `"bob_26"`)
- [ ] **config/routes.rb**: Define RESTful routes:
  - `resources :executions, only: [:index]` with collection routes `:list` (GET), `:status` (GET with id param), `:logs` (GET with id param), and member routes `:approve` (POST), `:reject` (POST)
  - `resources :pi_instances, only: [:index]`
  - `root "executions#index"`
- [ ] **app/helpers/executions_helper.rb**: Create helper with:
  - `status_dot_class(status)` — returns Tailwind color class for status emerald/red/violet/slate/emerald
  - `status_label(status)` — human-readable status text
  - `format_timestamp(ts)` — time-ago formatting
  - `stats_from_executions(executions)` — computes gates/errors/running/total counts

#### Frontend Work Items
- [ ] **app/javascript/application.js**: Create entry point importing `@hotwired/turbo-rails`, stimulus application bootstrap
- [ ] **app/javascript/controllers/index.js**: Create Stimulus manifest loader
- [ ] **app/javascript/controllers/application.js**: Create Stimulus application instance
- [ ] **app/views/layouts/application.html.erb**: Update to add `<body class="bg-slate-950 text-slate-100">`, Tailwind stylesheet tag, and stimulus importmap tags

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | CliHelper.execute mocks Open3 | Returns stdout on success, stderr on failure |
| Unit | CliHelper.executions parsing | Parses mock output into correct hash structure |
| Unit | ExecutionsHelper status helpers | Correct CSS classes and labels per status |
| Integration | Routes resolve to correct controller actions | All routes return 200 (controller stubs) |

### Verification Criteria
- [ ] `PiManager::CliHelper.execute("doctor")` returns stdout with mock Open3
- [ ] All 8 routes defined in `rails routes` output
- [ ] `bin/dev` serves pages without JS errors
- [ ] Tailwind classes render dark theme correctly on a test page

---

## Milestone 2: Controllers — ExecutionsController and PiInstancesController

**Intent:** Wire CliHelper to controllers serving both HTML views and JSON endpoints. The JSON endpoints power Stimulus polling; HTML serves initial page load and turbo-frame log viewer.

### Implementation

#### Backend Work Items
- [ ] **app/controllers/executions_controller.rb**: Create with actions:
  - `index` — renders HTML view with initial data via CliHelper.executions
  - `list` — GET JSON, returns all executions as JSON array for Stimulus polling
  - `status` — GET JSON, returns single execution status by id param
  - `logs` — returns logs in turbo-frame partial (HTML) or plain text
  - `approve` — POST, calls CliHelper.approve(id), returns JSON success/error
  - `reject` — POST, calls CliHelper.reject(id, reason), returns JSON success/error
  - Error handling: rescue CLI failures, return 502 with error message
- [ ] **app/controllers/pi_instances_controller.rb**: Create with:
  - `index` — renders HTML listing bob_26 projects via CliHelper.projects
  - Data passed as instance variables for view rendering
- [ ] **app/helpers/executions_helper.rb**: Expand with `execution_card_partial_for(execution)` — returns correct partial name based on execution state

#### Frontend Work Items
- N/A (backend-only milestone)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Integration | GET /executions | 200 with HTML body |
| Integration | GET /executions/list | 200 with JSON array |
| Integration | GET /executions/status?id=X | 200 with execution JSON |
| Integration | POST /executions/:id/approve | 200 with success JSON, CliHelper.approve called |
| Integration | POST /executions/:id/reject | 200 with success JSON, CliHelper.reject called |
| Integration | GET /executions/:id/logs | 200 with turbo-frame HTML |
| Integration | GET /pi_instances | 200 with HTML listing projects |
| Integration | CLI error propagation | 502 when Open3 raises, error message in JSON |

### Verification Criteria
- [ ] All 8 endpoints return correct status codes and content types
- [ ] JSON responses match expected schema (execution has id, status, project, timestamp, etc.)
- [ ] CLI errors surface as 502 with descriptive messages
- [ ] `rails test test/controllers` passes all controller tests

---

## Milestone 3: Views and Stimulus Controllers

**Intent:** Build the responsive UI with dark theme, stats bar, filter toolbar, agent card grid, gate approve/reject buttons, and log viewer. Stimulus controllers handle polling, filtering, and card interactions.

### Implementation

#### Backend Work Items
- N/A (frontend-only milestone, controllers already exist)

#### Frontend Work Items
- [ ] **app/views/executions/index.html.erb**: Main page with:
  - Stats bar (gates/errors/running/total) using ExecutionsHelper
  - Filter toolbar: search text input, status multi-select checkboxes, instance filter dropdown
  - Agent cards in responsive grid (`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4`)
- [ ] **app/views/executions/_execution_card.html.erb**: Card partial showing:
  - Status dot (emerald/running, red/failed, violet/awaiting_input, slate/cancelled)
  - Execution ID, project name, timestamp
  - Gate approve/reject buttons (only when status is awaiting_input)
  - Reject feedback textarea (hidden, shown on reject click)
  - Link to logs
- [ ] **app/views/executions/_stats_bar.html.erb**: Stats bar partial with 4 stat pills
- [ ] **app/views/executions/_filter_toolbar.html.erb**: Filter bar partial
- [ ] **app/views/executions/logs.html.erb**: Turbo-frame wrapped log viewer with monospace log output
- [ ] **app/views/pi_instances/index.html.erb**: Instance listing page showing bob_26 projects
- [ ] **app/javascript/controllers/fleet_controller.js**: Stimulus controller:
  - Polls `/executions/list` every 5 seconds
  - Re-renders agent cards server-side via Turbo Stream or client-side update
  - Shows loading indicator during poll
  - Handles connection errors gracefully
- [ ] **app/javascript/controllers/filter_controller.js**: Stimulus controller:
  - Filters cards client-side by search text (matches ID, project name)
  - Filters by selected statuses (multi-select)
  - Filters by selected instance
  - Updates visible card count in stats
- [ ] **app/javascript/controllers/card_controller.js**: Stimulus controller:
  - Handles approve/reject button clicks (POST via fetch)
  - Shows/hides reject feedback textarea
  - Submits reject with reason
  - Shows success/error flash messages
  - Disables buttons during API call

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | Page loads with stats bar visible | Four stat pills show correct counts |
| System | Filter by search text | Only matching cards visible |
| System | Filter by status | Only cards with selected status visible |
| System | Approve gate button | POST fires, card updates to running |
| System | Reject gate with reason | Textarea shown, POST fires with reason |
| System | Log viewer in turbo-frame | Logs load in-frame without full page reload |
| System | Responsive grid | Cards reflow at md and xl breakpoints |

### Verification Criteria
- [ ] Stats bar shows gates:0 errors:0 running:0 total:0 on empty data
- [ ] Filtering by status "awaiting_input" shows only gate cards
- [ ] Clicking Approve triggers POST and card status dot changes
- [ ] Log viewer scrolls independently within turbo-frame
- [ ] Dark theme renders correctly: slate-950 background, slate-900 cards, readable text
- [ ] No layout break at mobile (375px), tablet (768px), desktop (1280px)

---

## Milestone 4: Comprehensive Tests

**Intent:** Full test coverage mocking Open3 at the CliHelper boundary. Unit tests for helper/parsing logic, integration tests for controllers, system tests for UI flows.

### Implementation

#### Backend Work Items
- [ ] **test/lib/pi_manager/cli_helper_test.rb**: Unit tests:
  - `execute` returns stdout on success
  - `execute` returns stderr on command failure
  - `execute` raises on timeout
  - `executions` parses output into correct hash array
  - `execution_status(id)` returns correct status hash
  - `approve(id)` calls correct CLI command
  - `reject(id, reason)` passes reason to CLI
  - `logs(id)` returns full log string
  - `projects` parses project listing
  - `doctor` returns health output
  - CLI path configuration works
- [ ] **test/helpers/executions_helper_test.rb**: Unit tests:
  - Status colors map correctly
  - Stats computation handles empty/partial/full data
  - Timestamp formatting edge cases
- [ ] **test/controllers/executions_controller_test.rb**: Integration tests:
  - Index renders HTML with executions
  - List returns JSON array
  - Status returns single execution JSON
  - Approve calls CliHelper and returns success
  - Reject calls CliHelper with reason and returns success
  - Logs returns turbo-frame HTML with log content
  - CLI errors return 502
  - Missing id returns 404
- [ ] **test/controllers/pi_instances_controller_test.rb**: Integration tests:
  - Index renders HTML with projects
  - Empty project list renders with "no instances" message
- [ ] **test/system/executions_flow_test.rb**: System tests (Capybara + Selenium):
  - Full page loads with dark theme
  - Stats bar updates after polling
  - Filter toolbar filters cards
  - Approve/reject flow end-to-end
  - Log viewer turbo-frame navigation
  - Responsive layout at multiple breakpoints
- [ ] **test/system/pi_instances_flow_test.rb**: System tests:
  - Instance list renders project cards
  - Empty state displays correctly

#### Frontend Work Items
- [ ] **test/javascript/controllers/fleet_controller_test.js**: (if JS testing is set up, otherwise covered by system tests)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| N/A | This milestone IS the test suite | All tests pass, coverage > 90% |

### Verification Criteria
- [ ] `rails test` passes all tests
- [ ] `rails test:system` passes all system tests
- [ ] No test touches the real `bob_26` CLI — all Open3 calls mocked
- [ ] CliHelper test coverage: all public methods exercised
- [ ] Controller test coverage: all actions exercised for success and error paths
- [ ] System test coverage: all major UI flows (approve, reject, filter, logs)
