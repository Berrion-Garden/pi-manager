# Pi Manager — Architecture Overview

## Summary

Pi Manager is a **Ruby on Rails 8.1** web dashboard for managing extension packages installed via the `pi` CLI tool. The application lists installed extensions, provides install/remove/update operations, and displays extension detail pages with type, source, and path information.

**Key characteristic:** The application is **stateless and database-less**. All data is fetched from the external `pi` CLI on each request (with a thin caching layer). There are no ActiveRecord models, no database tables, and no persistent storage beyond SQLite (used only for Rails cache and queue infrastructure in production).

## Design Principles

1. **CLI as source of truth** — The `pi` CLI is the authoritative data source. Rails acts as a thin presentation layer.
2. **Polling over push** — The dashboard refreshes via `fetch("/extensions", {Accept: "text/html"})` every 30 seconds to keep the extension list current.
3. **Dark theme first** — The entire UI is designed for dark-mode operation (slate color palette).
4. **Zero-shell-injection** — CLI subprocess calls use `Open3.capture3` with array arguments, never shell strings.
5. **Minimalism** — The application has a single controller, two Stimulus controllers, and no services layer or helpers.

## Project Structure

```
app/
├── controllers/
│   ├── application_controller.rb      # Base: CSRF, global error handling
│   └── extensions_controller.rb       # CRUD for extension packages
├── javascript/controllers/
│   ├── application.js                 # Stimulus Application starter
│   ├── extensions_controller.js       # Dashboard polling + refresh
│   ├── index.js                       # Stimulus controller registry
│   └── install_controller.js          # Install form validation/submission
├── views/
│   ├── extensions/
│   │   ├── index.html.erb             # Dashboard: grid + install form
│   │   ├── show.html.erb              # Extension detail page
│   │   └── _extension_card.html.erb   # Card partial for grid
│   └── layouts/
│       └── application.html.erb       # Base layout with Tailwind/Turbo
├── assets/
│   ├── stylesheets/application.css    # Custom CSS (animations, scrollbar)
│   └── tailwind/application.css       # Tailwind v4 entrypoint
├── jobs/                              # Empty (AR scaffolding removed)
└── models/                            # Empty (AR scaffolding removed)

lib/
└── pi_manager/
    └── cli_helper.rb                  # CLI subprocess wrapper + caching

test/
├── controllers/
│   └── extensions_controller_test.rb  # 15 integration tests
├── lib/pi_manager/
│   └── cli_helper_test.rb             # 14 unit tests
├── system/
│   └── extensions_flow_test.rb        # 13 system tests
└── test_helper.rb                     # Minitest config + parallelize
```

## Domain Model

The application operates on a single lightweight domain concept:

| Concept | Description | Source |
|---------|-------------|--------|
| **Extension** | An installed package managed by `pi`, with name, type (npm/git/local), source (user/system), and filesystem path | `cli_helper.extensions` |

Extensions are represented as plain Ruby hashes with keys: `:name`, `:type`, `:source`, `:path`. No models or validations.

## Deviations from Plan

### Prior Architecture (Replaced)

The original codebase was a **"Pi Manager — Execution Dashboard"** application for monitoring long-running CLI agent pipelines ("executions") with approve/reject gates, real-time polling (5s), and a complex Stimulus-based frontend (6 controllers, XSS-safe CardRenderer, status config sync). This was entirely replaced in commit `373ff7e` by the new **"Pi Manager — Extension Manager"** application.

### This Phase (`2026-07-16-finalize-pi-manager-pi`)

This phase was a finalization effort for the rebuilt extensions application. Key changes:

- **CLI binary renamed:** From `bob_26` to `pi` in `cli_helper.rb`
- **Domain shifted:** From "executions" (agent pipelines) to "extensions" (installed packages)
- **Application simplified:** Single controller, 2 Stimulus controllers, no services layer, 42 tests, 153 assertions total
- **All 3 milestones completed on first attempt** with zero retries:
  - M1: 32 unit/integration tests fixed and passing (14 CliHelper + 15 controller)
  - M2: 13 system tests verified passing
  - M3: Full audit — RuboCop 0 offenses, Brakeman 0 warnings, server health OK

### Features Skipped or Deferred

- No features were skipped or deferred in this finalization phase.
