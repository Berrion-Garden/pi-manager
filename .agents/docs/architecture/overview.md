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
│   └── pi_instances_controller.rb    # Instance/project listing
├── helpers/
│   └── executions_helper.rb          # Status color/label mappings
├── javascript/controllers/
│   ├── card_controller.js            # Approve/reject/cancel interactions
│   ├── card_renderer.js              # XSS-safe card HTML builder
│   ├── fleet_controller.js           # Dashboard polling + gate manager
│   ├── filter_controller.js          # Client-side search/filter
│   ├── launch_controller.js          # New task form submission
│   └── index.js                      # Stimulus controller registry
├── services/
│   └── execution_stats_service.rb    # Aggregate execution stats
└── views/                            # ERB templates (executions, layouts)

lib/
└── pi_manager/
    └── cli_helper.rb                 # CLI subprocess wrapper + caching

test/                                 # Minitest + Capybara system tests
```

## Domain Model

The application operates on two lightweight domain concepts:

| Concept | Description | Source |
|---------|-------------|--------|
| **Execution** | A running/completed/failed agent pipeline with status, command, project, elapsed time, active node | `cli_helper.executions` |
| **Project** | A named project containing executions, identified by ID and path | `cli_helper.projects` |

Both are represented as plain Ruby hashes — no models or validations. Status values: `running`, `completed`, `failed`, `awaiting_input`, `pending`, `cancelled`, `error`.

## Deviations from Plan

The project plan (`2026-07-15-execute-following-hardening-cleanup`) described three milestones plus remediation. All completed successfully on first attempt:

- **M1 (Dead Code Removal):** Completed. Removed `format_timestamp` helper, `doctor` CLI method, redundant `_method` inputs, and associated tests.
- **M2 (CardRenderer XSS + CSS Safelist):** Completed. Rewrote `card_renderer.js` with XSS-safe patterns and added CSS safelist for dynamic status classes.
- **M3 (CLI Caching + Controller Fix + Route Docs):** Completed. Added Rails.cache wrapping with `cli_path`-discriminated keys, simplified controller comparison, documented JSON status route.
- **M4 (Remediation):** Completed. Fixed 1 Critical (zero cache test coverage) + 3 Major findings (XSS gap in status/label interpolation, missing `cli_path` in cache keys, cached empty arrays masking transient errors). Added 7 cache tests + 4 cancel/launch tests.

**No features were skipped or deferred.** All planned work was implemented as described in the milestones.
