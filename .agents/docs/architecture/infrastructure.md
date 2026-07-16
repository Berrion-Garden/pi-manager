# Infrastructure

## Dependencies

### Runtime Gems

| Gem | Purpose |
|-----|---------|
| `rails ~> 8.1.3` | Framework |
| `puma >= 5.0` | Web server |
| `sqlite3 >= 2.1` | Database adapter (used for cache/queue, no app tables) |
| `propshaft` | Asset pipeline |
| `importmap-rails` | ES module import maps (no bundler) |
| `turbo-rails` | Turbo drive + frames |
| `stimulus-rails` | Stimulus JS framework |
| `tailwindcss-rails` | Tailwind CSS v4 |
| `jbuilder` | JSON API building |
| `solid_cache` | Database-backed Rails.cache adapter |
| `solid_queue` | Database-backed Active Job adapter |
| `bootsnap` | Boot time optimization |
| `kamal` | Docker deployment |
| `thruster` | HTTP asset caching/compression for Puma |

### Development/Test Gems

| Gem | Purpose |
|-----|---------|
| `debug` | Ruby debugger |
| `bundler-audit` | Security auditing |
| `brakeman` | Static security analysis |
| `rubocop-rails-omakase` | Code style linting |
| `web-console` | Development exception pages |
| `capybara` | System test DSL |
| `selenium-webdriver` | Browser automation |
| `minitest-mock` | Mock objects for tests |

## Database

**Schema version: 0** — No application tables. The application is entirely stateless; all data is fetched from the CLI on each request.

SQLite is used only for infrastructure:
- **Development:** `storage/development.sqlite3`
- **Test:** `storage/test.sqlite3`
- **Production:** Three databases:
  - `storage/production.sqlite3` — primary (unused by app, present for Rails boot)
  - `storage/production_cache.sqlite3` — solid_cache backing store
  - `storage/production_queue.sqlite3` — solid_queue backing store

## Boot Sequence

1. `bin/docker-entrypoint` — Entrypoint script (database preparation)
2. `bin/thrust` — Thruster HTTP reverse proxy (asset caching/compression)
3. `bin/rails server` — Puma application server

### ApplicationController Setup

```ruby
class ApplicationController < ActionController::Base
  allow_browser versions: :modern
  
  # Changes to the importmap will invalidate the etag for HTML responses
  stale_when_importmap_changes
  
  # Only allow JSON sessions (protect_from_forgery with :null_session if JSON)
  protect_from_forgery with: :null_session, if: -> { request.format.json? }
  
  # Global error handling safety net for unexpected errors
  rescue_from StandardError do |e|
    # → HTML: render public/500.html
    # → JSON: 500 with { error: "Internal server error" }
  end
end
```

## Deployment

Deployed via **Kamal** (Docker-based zero-downtime deployments):

```bash
kamal deploy
```

### Docker Image

- **Base:** `ruby:3.4.4-slim`
- **Multi-stage build** — build stage for gems, final stage for runtime
- **jemalloc** — memory allocator for reduced latency
- **Non-root user** — runs as UID/GID 1000
- **Port 80** — exposed via Thruster

## External Dependencies

| Dependency | Type | Required |
|-----------|------|----------|
| `pi` CLI | Executable binary | Yes — the application cannot function without it |
| PATH | Environment | `pi` must be on PATH (configurable via `cli_path` parameter in `CliHelper.new`) |