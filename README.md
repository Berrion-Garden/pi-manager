# Pi Manager

A browser-based control panel for Pi AI coding assistant agents. Monitor running executions in real-time, approve or reject gated tasks, browse agent instances, and launch new tasks — all from a single dark-themed dashboard.

Built with **Rails 8.1**, **Stimulus**, **Turbo**, and **Tailwind v4**. All agent data comes from the `bob_26` CLI — no database tables, no external services.

---

## Features

- 🎛️ **Dashboard** — Real-time execution monitoring with 5-second auto-refresh polling
- 🟢 **Status Indicators** — Health dot for server connection, per-card status dots with pulse animation on running tasks
- 🔍 **Filter & Search** — Client-side filtering by status (Running / Completed / Failed / Gates) and full-text search
- ✅ **Gate Manager** — Centralized modal for reviewing and approving/rejecting gated agent tasks
- 🚀 **Launch Tasks** — Create new agent tasks from the browser with auto-directory from the selected instance
- ❌ **Cancel Inline** — Cancel running or pending executions with one click (Stimulus AJAX, no page reload)
- 📋 **Execution Detail** — Full metadata panel (8 fields) with turbo-frame streaming log viewer
- 🏢 **Instance Browser** — Browse all registered Pi agent projects with active execution panels and filtered history
- 🛡️ **Production Security** — CSP headers, SSL enforcement, host validation, XSS-safe client-side rendering

---

## Quick Start

```bash
git clone https://github.com/Berrion-Garden/pi-manager.git
cd pi-manager
bundle install
bin/dev
```

Open [http://localhost:3000](http://localhost:3000)

### Prerequisites

- **Ruby** 3.4.4
- **Rails** 8.1+
- **SQLite3** (development database, included in `storage/`)
- **`bob_26` CLI** on PATH (provides live agent execution data)

---

## Architecture

```
Browser (Stimulus controllers + Turbo)
    ↕ HTTP/JSON (5s polling, AJAX actions)
Rails Controllers (ExecutionsController, PiInstancesController)
    ↕ Service object
ExecutionStatsService | CliHelper (cached, 3s TTL)
    ↕ Open3 subprocess (no shell injection)
bob_26 CLI (agent graph execution engine)
```

### Key Components

| Component | Path | Role |
|-----------|------|------|
| `CliHelper` | `lib/pi_manager/cli_helper.rb` | All `bob_26` interaction (9 CLI commands), cached with 3s/10s TTL |
| `ExecutionsController` | `app/controllers/executions_controller.rb` | 9 actions: index, list, show, status, logs, approve, reject, cancel, launch |
| `PiInstancesController` | `app/controllers/pi_instances_controller.rb` | Instance listing and detail with filtered execution history |
| `FleetController` | `app/javascript/controllers/fleet_controller.js` | Dashboard polling loop, stats bar, card grid refresh, gate manager modal |
| `CardRenderer` | `app/javascript/controllers/card_renderer.js` | XSS-safe card HTML builder from JSON data (uses `textContent`, not `innerHTML`) |
| `CardController` | `app/javascript/controllers/card_controller.js` | Per-card approve, reject, and cancel via AJAX |
| `FilterController` | `app/javascript/controllers/filter_controller.js` | Client-side status chip filtering, search, and empty state |
| `LaunchController` | `app/javascript/controllers/launch_controller.js` | New task form validation, auto-directory, and submission |
| `ExecutionStatsService` | `app/services/execution_stats_service.rb` | Stats aggregation (total, running, gates, errors) |

### Project Structure

```
pi-manager/
├── app/
│   ├── controllers/        # Rails controllers (Executions, PiInstances + concerns)
│   ├── helpers/            # View helpers: status colors, labels, timestamps
│   ├── javascript/
│   │   └── controllers/    # 5 Stimulus controllers + 1 pure JS class
│   ├── services/           # ExecutionStatsService
│   └── views/              # ERB templates (executions, pi_instances, layouts, pwa)
├── lib/
│   └── pi_manager/
│       └── cli_helper.rb   # CLI wrapper — the single point of contact with bob_26
├── config/
│   ├── environments/
│   │   └── production.rb   # CSP, SSL, host validation, solid_cache, structured logging
│   └── routes.rb           # 15 routes (HTML + JSON endpoints)
├── public/
│   ├── 404.html            # Dark-themed error pages (matching app design)
│   ├── 422.html
│   └── 500.html
├── .agents/
│   ├── README.md           # Agent-facing documentation
│   └── docs/architecture/  # 16 design docs (overview, data-flow, frontend, backend, testing)
└── test/
    ├── controllers/        # 80 unit/integration tests
    └── system/             # 44 system tests (RackTest)
```

---

## Development

### Running Tests

```bash
# Unit + integration (80 tests)
bundle exec rails test

# System tests (44 tests — HTML structure checks via RackTest)
bundle exec rails test:system

# Everything
bundle exec rails test && bundle exec rails test:system
```

### Code Quality

```bash
# Security vulnerability scan
bin/brakeman --no-pager

# Gem vulnerability audit
bin/bundler-audit

# JavaScript dependency audit
bin/importmap audit

# Linting
bin/rubocop
```

---

## API Endpoints

| Method | Path | Format | Purpose |
|--------|------|--------|---------|
| `GET` | `/` | HTML | Dashboard |
| `GET` | `/executions` | HTML | Dashboard (root) |
| `GET` | `/executions/list` | JSON | Execution list for polling |
| `GET` | `/executions/:id` | HTML | Execution detail |
| `GET` | `/executions/:id/status` | JSON | Execution status |
| `GET` | `/executions/:id/logs` | HTML (Turbo Frame) | Log viewer |
| `POST` | `/executions/:id/approve` | JSON | Approve gated execution |
| `POST` | `/executions/:id/reject` | JSON | Reject with reason |
| `POST` | `/executions/:id/cancel` | JSON | Cancel running/pending |
| `POST` | `/executions/launch` | JSON | Create new task |
| `GET` | `/pi_instances` | HTML | List instances |
| `GET` | `/pi_instances/:id` | HTML | Instance detail |

---

## Deployment

The project ships with a production-grade `Dockerfile` (multi-stage build, jemalloc, Thruster reverse proxy, non-root user) and is designed for deployment via **Kamal** or direct Docker use.

Required environment variables in production:

| Variable | Purpose |
|----------|---------|
| `RAILS_MASTER_KEY` | Rails credentials key (required) |
| `RAILS_HOSTS` | Comma-separated allowed hostnames (required for host header validation) |
| `RAILS_LOG_LEVEL` | Log verbosity (optional, defaults to `info`) |
| `PORT` | Server port (optional, defaults to `3000`) |
| `RAILS_MAX_THREADS` | Puma thread pool (optional, defaults to `3`) |

---

## CI/CD

GitHub Actions runs on every push to `main`:

| Job | What it runs |
|-----|-------------|
| `scan_ruby` | Brakeman (security) + bundler-audit (vulnerable gems) |
| `scan_js` | importmap audit (vulnerable JS dependencies) |
| `lint` | RuboCop (style) |
| `test` | Full `rails test` suite |
| `system-test` | `rails test:system` with screenshot artifacts on failure |

---

## Security

- **Content Security Policy** (CSP) — restricts script/style sources with session nonces
- **SSL** — enforced in production with `Strict-Transport-Security`
- **Host header validation** — via `RAILS_HOSTS` env var
- **XSS prevention** — client-side card rendering uses `textContent`, not `innerHTML`
- **No command injection** — all `bob_26` calls use `Open3.capture3` with array arguments (no shell)
- **Parameter filtering** — sensitive params (`passw`, `token`, `secret`, etc.) filtered from logs
- **Request forgery protection** — CSRF tokens on all state-changing requests
- **Global error safety net** — `rescue_from StandardError` returns structured JSON 500 or error page

---

## Design System

- **Background:** `bg-slate-950` (#020617)
- **Cards:** `bg-slate-900` border `border-slate-800`
- **Status colors:**
  - 🟢 Emerald — Running / Completed
  - 🔴 Red — Failed / Error
  - 🟣 Violet — Awaiting Input (gate)
  - 🟡 Amber — Pending
  - ⚪ Slate — Cancelled
- **Animations:** Pulse on running status dots (respects `prefers-reduced-motion`)
- **Layout:** 1 column (mobile) → 2 (tablet) → 3 (desktop) responsive grid

---

## For AI Agents

See [`.agents/README.md`](.agents/README.md) for the complete agent-facing documentation covering architecture rules, patterns, stimulus controller boundaries, and task guides.
