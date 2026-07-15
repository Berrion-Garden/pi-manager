# Pi Manager — Agent Guide

## What Is This

A **Rails 8.1 + Stimulus + Tailwind v4** browser-based control panel for Pi AI coding assistant agents. It replaces raw CLI usage of `bob_26` with a visual dashboard.

## Quick Facts for Agents

| Attribute | Value |
|-----------|-------|
| **Framework** | Rails 8.1 (API-light, JSON + HTML) |
| **Frontend** | Stimulus controllers + Turbo + importmap (no Webpack/Vite) |
| **Styling** | Tailwind v4 (JIT, no config file needed) |
| **Database** | SQLite3 (Solid Cache + Solid Queue) |
| **CLI Integration** | `PiManager::CliHelper` wraps `bob_26` via `Open3.capture3` (no shell injection) |
| **Caching** | `Rails.cache` with 3s TTL for executions, 10s TTL for projects |
| **Auth** | None (dashboard is single-user / LAN) |
| **Tests** | 124 total (80 unit + 44 system), Minitest + Capybara |
| **CI** | Brakeman, bundler-audit, importmap audit, RuboCop, test suite |

## Key Architecture Rules

### Data Flow
```
Browser → Stimulus Controllers → /executions/list (JSON, 5s poll) → Controller → CliHelper → bob_26 CLI
Browser → ERB Views (initial render) → Controller → CliHelper → bob_26 CLI
```

### Critical Patterns

1. **No database models.** All state comes from `bob_26` CLI subprocess calls. The app has zero ActiveRecord models.

2. **CLI output parsing is text-based.** `CliHelper#executions` splits on `/   {2,}/` (2+ spaces). `CliHelper#execution_status` splits on `:`. If `bob_26` changes its output format, the parsers break silently (no error, just missing data).

3. **Caching is opinionated.** Use `Rails.cache.fetch("cli/executions", expires_in: 3.seconds)` for reads. The `CliHelper` constructor accepts `cache:` keyword for dependency injection. In tests, pass `ActiveSupport::Cache::NullStore.new`.

4. **CardRenderer is XSS-safe.** All user-controlled data from the CLI is set via `.textContent` or `.dataset`, NOT by string interpolation in template literals. Never change this pattern.

5. **Status classes are CSS-safelisted.** The `dot-*` and `badge-*` classes in `card_renderer.js` map to CSS rules in `app/assets/stylesheets/application.css`. This is required because Tailwind v4 JIT can't detect dynamically-constructed class names.

6. **Filter state is shared.** After `fleet_controller#refresh()` replaces the grid DOM, it dispatches `cards:updated` custom event. `filter_controller` listens for this and re-applies the current filter. Both controllers must stay in sync.

### Stimulus Controller Boundaries

| Controller | File | Owns |
|-----------|------|------|
| `fleet` | `fleet_controller.js` | Polling, stats bar, grid refresh, gate modal, health dot, status indicator |
| `card` | `card_controller.js` | Per-card approve (via fetch), reject (form show/submit), cancel (via fetch) |
| `filter` | `filter_controller.js` | Status chip toggle, search input, card visibility, empty state |
| `launch` | `launch_controller.js` | New task form validation + submission + directory passing |
| `CardRenderer` | `card_renderer.js` | Builds card HTML from JSON (XSS-safe, pure function) |

## Key Files to Know

| Path | Purpose |
|------|---------|
| `lib/pi_manager/cli_helper.rb` | All `bob_26` CLI interaction (9 commands) |
| `app/controllers/executions_controller.rb` | All execution endpoints (9 actions) |
| `app/controllers/pi_instances_controller.rb` | Instance listing + detail (3 actions) |
| `app/javascript/controllers/card_renderer.js` | Client-side card DOM builder |
| `app/services/execution_stats_service.rb` | Stats aggregation from execution list |
| `config/environments/production.rb` | CSP, SSL, host validation, solid_cache |
| `.agents/docs/architecture/` | 16 detailed design docs |

## Common Tasks

### Adding a new execution status
1. Update `ExecutionsHelper` constants (`STATUS_DOT_CLASSES`, `STATUS_BADGE_CLASSES`, `STATUS_LABELS`)
2. Update `CardRenderer` dot/badge maps + labels in `card_renderer.js`
3. Add CSS rules to `app/assets/stylesheets/application.css` for `dot-{status}` and `badge-{status}`
4. Update `ExecutionStatsService` if the status should count toward gates/errors/running
5. Update `can_cancel?` / `awaiting_input?` helpers if needed

### Adding a new controller action
1. Add route in `config/routes.rb` (remember `defaults format: :json` for JSON-only endpoints)
2. Add action in controller with explicit `rescue StandardError => e`
3. Add view or JSON response
4. Add test in the corresponding controller test file
5. If it returns JSON called from JS, add Stimulus controller target/data-action

## Security Rules (DO NOT VIOLATE)

- **Never use innerHTML** for user-controlled data — use `textContent` + DOM methods
- **Never construct Tailwind class names dynamically** — use CSS safelist classes
- **Never use backtick/shell execution** — use `Open3.capture3` with array arguments
- **Always add `rescue StandardError => e`** to every controller action
- **Always log errors** with `Rails.logger.error`
- **Keep CSP enabled** — any new script source must be added to the policy
