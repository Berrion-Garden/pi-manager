# Pi Manager

A browser-based extension inventory dashboard for the **Pi** AI coding assistant CLI. Browse installed extensions, install new ones, remove or update existing packages — all from a single dark-themed dashboard.

Built with **Rails 8.1**, **Stimulus**, and **Tailwind v4**. All extension data comes from the `pi` CLI — no database tables, no external services.

---

## Features

- **Extension Inventory** — Browse all installed Pi extensions with type and source badges
- **Install Form** — Install new extensions by source name (npm:, local:, etc.)
- **Remove & Update** — Remove extensions or update individual extension targets
- **Detail Page** — View extension metadata (name, path, type, source)
- **Dark Theme** — `bg-slate-950` dashboard design with card-based layout
- **Caching** — Extension list cached with 10-second TTL to avoid redundant CLI calls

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
- **`pi` CLI** on PATH (provides extension data)

---

## Architecture

```
Browser (Stimulus controllers + Turbo)
    ↕ HTML/JSON
Rails Controllers (ExtensionsController)
    ↕ Service object
PiManager::CliHelper (cached, 10s TTL)
    ↕ Open3 subprocess (no shell injection)
pi CLI (extension management)
```

### Key Components

| Component | Path | Role |
|-----------|------|------|
| `CliHelper` | `lib/pi_manager/cli_helper.rb` | All `pi` CLI interaction (list, install, remove, update), cached with 10s TTL |
| `ExtensionsController` | `app/controllers/extensions_controller.rb` | 5 actions: index, show, create, destroy, update_extension |
| Index view | `app/views/extensions/index.html.erb` | Extension grid with cards, install form, empty state |
| Show view | `app/views/extensions/show.html.erb` | Extension detail page with back link |
| Extension card partial | `app/views/extensions/_extension_card.html.erb` | Reusable card for each extension in the grid |

### Project Structure

```
pi-manager/
├── app/
│   ├── controllers/        # ExtensionsController + ApplicationController
│   ├── javascript/
│   │   └── controllers/    # 2 Stimulus controllers (extensions, install)
│   └── views/
│       ├── extensions/     # 3 ERB templates (index, show, _extension_card)
│       └── layouts/        # Application layout
├── lib/
│   └── pi_manager/
│       └── cli_helper.rb   # CLI wrapper — the single point of contact with pi
├── config/
│   ├── environments/
│   │   └── production.rb   # CSP, SSL, host validation, solid_cache
│   └── routes.rb           # 5 extension routes + health check + PWA
├── public/
│   ├── 404.html            # Dark-themed error pages
│   ├── 422.html
│   └── 500.html
├── .agents/
│   ├── README.md           # Agent-facing documentation
│   └── docs/               # Design documents
└── test/
    ├── controllers/        # 11 integration tests
    ├── lib/                # 8 unit tests (CliHelper)
    └── system/             # 10 system tests (RackTest)
```

---

## Development

### Running Tests

```bash
# Unit + integration (19 tests)
bundle exec rails test

# System tests (10 tests — HTML structure checks via RackTest)
bundle exec rails test:system

# Everything
bundle exec rails test && bundle exec rails test:system
```

### Code Quality

```bash
# Security vulnerability scan
bin/brakeman --no-pager

# Linting
bin/rubocop

# Gem vulnerability audit
bin/bundler-audit
```

---

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/` | Extension dashboard (root) |
| `GET` | `/extensions/:name` | Extension detail page |
| `POST` | `/extensions` | Install new extension (param: `source`) |
| `DELETE` | `/extensions/:name` | Remove an extension |
| `POST` | `/extensions/:name/update_extension` | Update an extension target |
| `GET` | `/up` | Health check (`rails/health#show`) |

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

## Security

- **Content Security Policy** (CSP) — restricts script/style sources with session nonces
- **SSL** — enforced in production with `Strict-Transport-Security`
- **Host header validation** — via `RAILS_HOSTS` env var
- **No command injection** — all `pi` calls use `Open3.capture3` with array arguments (no shell)
- **Parameter filtering** — sensitive params (`passw`, `token`, `secret`, etc.) filtered from logs
- **Request forgery protection** — CSRF tokens on all state-changing requests
- **Global error safety net** — `rescue_from StandardError` returns structured JSON 500 or error page

---

## Design System

- **Background:** `bg-slate-950` (#020617)
- **Cards:** `bg-slate-900` border `border-slate-800`
- **Type badges:** Color-coded badges for npm, local, pip, and other extension types
- **Animations:** Pulse on running status (respects `prefers-reduced-motion`)
- **Layout:** 1 column (mobile) → 2 (tablet) → 3 (desktop) responsive grid

---

## For AI Agents

See [`.agents/README.md`](.agents/README.md) for the complete agent-facing documentation covering architecture rules, patterns, and task guides.
