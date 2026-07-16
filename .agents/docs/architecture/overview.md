# Pi Manager — Architecture Overview

## Summary

Pi Manager is a **Ruby on Rails 8.1** web dashboard for managing extension packages installed via the `pi` CLI tool. The application lists installed extensions, provides install/remove/update operations, and displays extension detail pages with type, source, and path information.

**Key characteristic:** The application is **stateless and database-less**. All data is fetched from the external `pi` CLI on each request (with a thin caching layer). There are no ActiveRecord models, no database tables, and no persistent storage beyond SQLite (used only for Rails cache and queue infrastructure in production).

## Design Principles

1. **CLI as source of truth** — The `pi` CLI is the authoritative data source. Rails acts as a thin presentation layer.
2. **Polling over push** — The dashboard refreshes via `fetch("/extensions", {Accept: "text/html"})` every 30 seconds to keep the extension list current.
3. **Dark theme first** — The entire UI is designed for dark-mode operation (slate color palette).
4. **Zero shell injection** — CLI subprocess calls use `Open3.capture3` with array arguments, never shell strings.
5. **Minimalism** — Single controller, three Stimulus controllers (application + extensions + install), one helper module, no services layer.

## Project Structure

```
app/
├── controllers/
│   ├── application_controller.rb              # Base: CSRF, importmap ETag, global error handling
│   └── extensions_controller.rb               # CRUD for extension packages + pi_status
├── helpers/
│   └── extensions_helper.rb                   # Badge class helpers for extension display
├── javascript/controllers/
│   ├── application.js                         # Stimulus Application starter
│   ├── extensions_controller.js               # Dashboard polling + refresh + status
│   ├── index.js                               # Stimulus controller registry
│   └── install_controller.js                  # Install form validation/submission
├── views/
│   ├── extensions/
│   │   ├── index.html.erb                     # Dashboard: grid + install form + config panel
│   │   ├── show.html.erb                      # Extension detail page
│   │   └── _extension_card.html.erb           # Card partial for grid
│   ├── layouts/
│   │   └── application.html.erb               # Base layout with Tailwind/importmap/PWA
│   └── pwa/
│       ├── manifest.json.erb
│       └── service-worker.js
├── assets/
│   ├── stylesheets/application.css            # Custom CSS (animations, scrollbar, reduced-motion)
│   └── tailwind/application.css               # Tailwind v4 entrypoint
└── jobs/                                      # Empty (AR scaffolding removed)

lib/
└── pi_manager/
    └── cli_helper.rb                          # CLI subprocess wrapper + caching

test/
├── controllers/
│   └── extensions_controller_test.rb          # 18 integration tests
├── lib/pi_manager/
│   └── cli_helper_test.rb                     # 20 unit tests
├── system/
│   └── extensions_flow_test.rb                # 13 system tests
├── helpers/
│   └── extensions_helper_test.rb              # 4 helper tests
└── test_helper.rb                             # Minitest config + parallelize
```

## Domain Model

The application operates on a single lightweight domain concept:

| Concept | Description | Source |
|---------|-------------|--------|
| **Extension** | An installed package managed by `pi`, with name, type (npm/git/local), source (user/system), and filesystem path | `cli_helper.extensions` |

Extensions are represented as plain Ruby hashes with keys: `:name`, `:type`, `:source`, `:path`. No models or validations.

## Error Classes

| Class | Inherits From | Meaning |
|-------|---------------|---------|
| `CliNotAvailableError` | `StandardError` | The `pi` binary was not found at the configured path (ENOENT) |
| `PiExitError` | `RuntimeError` | The `pi` command exited non-zero or timed out |

## Deviations from Plan

### Prior Architecture (Replaced)

The original codebase was a **"Pi Manager — Execution Dashboard"** application for monitoring long-running CLI agent pipelines ("executions") with approve/reject gates, real-time polling (5s), and a complex Stimulus-based frontend (6 controllers, XSS-safe CardRenderer, status config sync). This was entirely replaced by the new **"Pi Manager — Extension Manager"** application.

### This Phase (`2026-07-16-comprehensive-pi-manager-home`)

This phase executed all five milestones sequentially, building on each other:

- **M1:** Full audit — zero `bob_26` references, test suite and linting passed
- **M2:** Added `version` and `extension_stats` to CliHelper; dashboard header shows Pi version badge + stats bar (total/user/system/type breakdown)
- **M3:** Added `config` method to CliHelper; collapsible config sidebar on dashboard (provider/model/settings)
- **M4:** Manual verification against real `pi` CLI — 7/7 tests passed
- **M5:** Polish, CLI-unavailable handling, `pi_status` JSON endpoint, loading states

### Deviations from Original Plan

1. **Test count growth:** Planning expected ~29 tests. Final count is **55 tests** (20 CLI helper + 18 controller + 13 system + 4 helper), reflecting additional coverage for version, stats, config, cli_available?, blank-id guard, and helper methods.
2. **PiStatusController → ExtensionsController action:** The original plan envisioned a separate `PiStatusController`. The final implementation places `pi_status` as an action on `ExtensionsController`, avoiding unnecessary controller churn.
3. **`check_cli_available` scope:** The plan redirected on CLI unavailability in *all* actions. The final implementation restricts `before_action :check_cli_available` to write actions only (create/destroy/update_extension). Read actions (index/show) display a graceful error state in the view instead of redirecting.
4. **ExtensionsHelper module:** A dedicated helper module (`extension_type_badge_class`) was extracted for badge styling — not mentioned in the original plan but improves DRYness across templates.
5. **Loading states on detail page:** The `show.html.erb` uses `turbo_submits_with` for inline loading feedback (matching index card behavior), which the original plan did not explicitly call out for the detail page.
6. **Importmap ETag invalidation:** `stale_when_importmap_changes` was added to `ApplicationController` for automatic cache invalidation when importmaps change.

### Features Skipped or Deferred

- No features were skipped or deferred in this phase. All milestones completed successfully.

### Remediation Notes

The project went through 4 rounds of remediation after the initial M5 review:
- **Round 1 (61d72ad):** Fixed redirect loop, error hierarchy (PiExitError > RuntimeError), dead `rescue_from`, JS URLs via data attributes, DRY'd CSS helper, CLI-unavailable system test.
- **Round 2 (0a8958d):** Fixed blank-id guard in update, helper tests (4 branches), start_with?("/") path detection.
- **Round 3 (1b3173e):** Rejected incorrect conclusion about lambda stubs.
- **Round 4:** Confirmed lambda stubs in cli_helper_test.rb are correct Minitest behavior (stubbed callables are invoked). False positives from reviewer.

Final state: 55 tests, 0 RuboCop offenses, 0 Brakeman warnings, 12 commits ahead of origin/main.