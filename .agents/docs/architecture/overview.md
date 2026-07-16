# Pi Manager — Architecture Overview

## Summary

Pi Manager is a **Ruby on Rails 8.1** web dashboard for monitoring and controlling long-running CLI-based agent pipelines (referred to as "executions") managed by an external CLI tool (`bob_26`). The application polls the CLI via subprocess invocation, caches results, and presents real-time execution cards with approve/reject gates for human-in-the-loop workflows.

**Key characteristic:** The application is **stateless and database-less**. All data is fetched from the external CLI on each request (with a thin caching layer). There are no ActiveRecord models, no database tables, and no persistent storage beyond SQLite (used only for Rails cache and queue infrastructure in production).

## Design Principles

1. **CLI as source of truth** — The `bob_26` CLI is the authoritative data source. Rails acts as a thin presentation layer.
2. **Polling over push** — The frontend polls `/executions.list.json` every 5 seconds (with exponential backoff on failure) to maintain near-real-time status.
3. **XSS-safe rendering** — All user-controlled data (project names, commands, node names from CLI output) is set via `.textContent` or `.dataset`, never interpolated into HTML templates.
4. **Zero-shell-injection** — CLI subprocess calls use `Open3.capture3` with array arguments, never shell strings.
5. **Dark theme first** — The entire UI is designed for dark-mode operation (slate color palette).

## Project Structure

```
app/
├── controllers/
│   ├── executions_controller.rb      # CRUD + approve/reject/cancel/launch
│   └── pi_instances_controller.rb    # Instance listing and detail
├── helpers/
│   └── executions_helper.rb          # Status color/label mappings
├── javascript/controllers/
│   ├── card_controller.js            # Approve/reject/cancel interactions
│   ├── card_renderer.js              # XSS-safe card HTML builder
│   ├── fleet_controller.js           # Dashboard polling + gate manager
│   ├── filter_controller.js          # Client-side search/filter
│   ├── launch_controller.js          # New task form submission
│   ├── status_config.js              # Shared status config (dotClass, badgeClass, label)
│   └── index.js                      # Stimulus controller registry
├── services/
│   └── execution_stats_service.rb    # Aggregate execution stats
└── views/                            # ERB templates (executions, layouts)

lib/
└── pi_manager/
    └── cli_helper.rb                 # CLI subprocess wrapper + caching

test/                                 # Minitest + Capybara system tests
```

> **Note:** The application has no `models/`, `jobs/`, or ActiveRecord scaffolding — these were removed during the final hardening phase. The application is entirely stateless.

## Domain Model

The application operates on two lightweight domain concepts:

| Concept | Description | Source |
|---------|-------------|--------|
| **Execution** | A running/completed/failed agent pipeline with status, command, project, elapsed time, active node | `cli_helper.executions` |
| **Project** | A named project containing executions, identified by ID and path | `cli_helper.projects` |

Both are represented as plain Ruby hashes — no models or validations. Status values: `running`, `completed`, `failed`, `awaiting_input`, `pending`, `cancelled`, `error`.

## Deviations from Plan

This section documents deviations across all project phases between the original requirements and what was ultimately built.

### Core Infrastructure Phase (`2026-07-15-milestone-core-infrastructure-pi`)

- **M1 (Frontend Bootstrap):** Required 2 attempts — initial attempt had CSS stylesheet issues and missing root route. Resolved in remediation commit.
- **M2 (Backend Infrastructure):** Completed on first attempt.
- **Remediation:** Required 2 attempts. Key changes: `OpenStruct` replaced with `Struct` Result type, 30s timeout added to `execute()`, `ExecutionStatsService` extracted from helper, duplicate routes removed.

### Controllers Phase (`2026-07-15-milestone-controllers-pi-manager`)

- All milestones (Fixes/ErrorHandling, Controllers, Views+Stimulus, Tests, Final Polish) completed on first attempt.
- **Deviation:** The `error_handling.rb` concern was later deleted entirely (during gap-filling phase) in favor of explicit per-action `rescue` blocks.

### Gap-Filling Phase (`2026-07-15-fill-following-gaps-pi`)

- **M1 (Health Indicator, FR-1):** Implemented as a health dot on the dashboard header — green on success, red + pulse on fetch failure. Matches requirements.
- **M2 (Instance Detail, FR-9):** Implemented with matching by both `:name` and `:id`. Added Active Execution panel with cancel/view-logs actions.
- **M3 (Cancel via Stimulus, FR-10):** Cancel moved from form-based (`button_to`) to Stimulus `data-action` buttons. `card_controller.js` created as a new Stimulus controller.
- **M4 (Launch Form):** Added `data-directory` attributes to instance select options for passing working directory.
- **M5-M7 (Remediation):** `error_handling.rb` concern deleted entirely; `GATE_STATUSES` updated to real CLI values; `CardRenderer` extracted from `fleet_controller.js` into its own module.
- **Deviation:** `ERROR_STATUSES` in `ExecutionStatsService` includes `"rejected"` status which is not a real CLI status value — the service gracefully handles unknown statuses by returning a count of 0 for them.

### Hardening Phase (`2026-07-15-execute-following-hardening-cleanup`)

- **M1 (Dead Code Removal):** Removed `format_timestamp` helper, `doctor` CLI method, redundant `_method` inputs, and associated tests.
- **M2 (CardRenderer XSS + CSS Safelist):** Rewrote `card_renderer.js` with XSS-safe patterns (`textContent`, `.dataset`). Added 110-line CSS safelist for status dots and badges in `application.css`.
- **M3 (CLI Caching):** Added `Rails.cache` wrapping with `cli_path`-discriminated keys (3s TTL for executions, 10s for projects).
- **M4 (Remediation):** Fixed 1 Critical + 3 Major findings. Added 7 cache tests + 4 cancel/launch tests. CLI failures no longer cache (prevents stale empty arrays).

### UX Polish Phase (`2026-07-15-pi-manager-ux-polish`)

- **M1 (Template Cleanup):** Removed `hello_controller.js`, deleted Hello World greeting, fixed "New Task" nav link to `scrollToLaunch`.
- **M2 (Fleet Controller):** Added Escape key handler for gate modal; converted gate modal approve/reject to fetch-based AJAX (no full page reload); added `removeGateElement()` helper.
- **M3 (Card Controller In-Place Updates):** Replaced all `window.location.reload()` calls with `updateCardStatus()` and `updateCardActions()` in-place DOM updates. Fixed ERB/JS class mismatch — ERB cards now use `dot-*`/`badge-*` semantic classes matching CardRenderer.
- **M4 (CSS Polish):** Card actions always visible (`opacity: 1`); hover lift gated behind `@media (hover: hover)`; skeleton card placeholders added for initial load.
- **M5 (Review Remediation):** Fixed 5 bugs: cancel button visibility (uses `can_cancel?` helper), rejectGate content-type (switched to `application/x-www-form-urlencoded`), card#reject blank reason validation, filter_controller memory leak (added `disconnect()`), Escape handler persistence (added `removeEventListener` in `closeGateManager()`).

### Final Hardening Phase (`2026-07-16-final-hardening-pi-manager`)

- **M1 (Push to origin/main):** Code committed and verified locally; push to origin blocked by environment. All 157 tests pass.
- **M2 (Status Mapping Cross-Reference Sync Test):** Added bidirectional sync test (102 lines) in `test/helpers/executions_helper_test.rb` verifying all 7 statuses match across Ruby helper and 2 JS controller files.
- **M3 (Production Mode Verification):** All 6 production checks passed.
- **M4 (Final Audit):** All 8 safety net checks passed. Review identified 7 issues (1 critical XSS, 3 major, 3 minor).
- **M5 (Review Remediation):** All 7 review findings fixed across 19 files:
  - CRITICAL: XSS in `fleet_controller.js#loadGates()` — rewritten with `document.createElement` + `.textContent`
  - MAJOR: maxlength aligned to 500 in both ERB templates
  - MAJOR: Duplicate status config extracted to `status_config.js`, imported by both `card_controller.js` and `card_renderer.js`
  - MAJOR: Business logic delegated from `PiInstancesController#show` to `CliHelper#project_executions`
  - MINOR: Route count updated to 15 in README and project plan
  - MINOR: Dead AR scaffolding removed (`application_record.rb`, `application_job.rb`, `concerns/.keep`)
  - MINOR: `@filters` moved from view to `ExecutionsHelper` constant

### Features Skipped or Deferred

- **No features were skipped or deferred.** All functional requirements (FR-1 through FR-10) from the original requirements document were implemented.
