# Data Flow

## Request Lifecycle

### Dashboard Load (Server-Side Render)

```
Browser → GET / (root → extensions#index)
  ↓
ExtensionsController#index
  ↓
  cli.cli_available?  → true/false
  cli.extensions      →  cache read ("cli/extensions") → miss → CLI subprocess ("pi list") → parse → cache write (10s TTL)
  cli.version         →  cache read ("cli/version") → miss → CLI subprocess ("pi --version") → cache write (60s TTL)
  cli.extension_stats →  computed from extensions() (cached)
  cli.config          →  cache read ("cli/config") → miss → CLI ("pi config") → parse → cache write (30s TTL),
                         or fallback → JSON.parse(~/.pi/agent/settings.json)
  ↓
Render index.html.erb
  → @cli_available check → "Pi CLI Not Available" banner if false
  → Config panel (collapsible) if @config present, else "Configuration unavailable"
  → Stats bar (total/user/system/type breakdown) if @stats[:total] > 0
  → Flash messages (notice/alert)
  → Install form (with InstallController)
  → Extension card grid: _extension_card.html.erb × N
    (each card: name, type badge, source badge, path, Remove/Update buttons)
  → Empty state if no extensions
  → Version badge in header (@pi_version)
  ↓
HTML delivered to browser
```

### Dashboard Polling (Client-Side Refresh)

```
Browser (every 30s) → ExtensionsController.js polling interval
  ↓
  refresh()
    → fetch("/extensions", { Accept: "text/html" })
    → DOMParser parse response HTML
    → Replace grid.innerHTML with new grid content
    → Replace flashes via replaceWith
    → Animate refreshIcon (spin during fetch)
  ↓
  fetchStatus()
    → fetch("/pi_status") → JSON parse
    → Update countTarget.textContent with data.extension_count
```

### Extension Detail Page

```
Browser → Click extension card (Turbo link) → GET /extensions/npm:test-pkg
  ↓
ExtensionsController#show
  ↓
  cli.extensions  →  (cache read → hit or miss → CLI if miss)
  @extensions.find { |e| e[:name] == params[:id] }
  ↓
  Found → Render show.html.erb (type/source badge, path, Remove/Update buttons)
  Not found → Redirect to /extensions with alert
  ↓
HTML delivered to browser
```

### Install Flow

```
Browser → Fill source field → Input changes → validateInput() → submit enabled
  ↓
Browser → Submit form (POST /extensions)
  ↓
InstallController.submit()
  → Validate non-blank source
  → Disable button, change text to "Installing..."
  → Hide previous messages
  ↓
ExtensionsController#create
  ↓
  source = params[:source].strip
  source.present? → true
  cli.install(source)  →  CLI subprocess: pi install {source}
  Rails.cache.delete("cli/extensions")
  ↓
  Success → Redirect to /extensions with notice "Installed: {source}"
  Failure → rescue_from PiExitError → redirect with alert "pi CLI exited with status N: ..."
```

### Remove Flow

```
Browser → Click "Remove" on card → Turbo confirm → DELETE /extensions/{name}
  ↓
ExtensionsController#destroy
  ↓
  cli.remove(name)  →  CLI subprocess: pi remove {name}
  Rails.cache.delete("cli/extensions")
  ↓
  Success → Redirect to /extensions with notice "Removed: {name}"
  Failure → rescue_from PiExitError → redirect with alert
```

### Update Flow

```
Browser → Click "Update" on card → POST /extensions/{name}/update_extension
  ↓
ExtensionsController#update_extension
  ↓
  target = params[:id].presence
  cli.update(target)  →  CLI subprocess: pi update {target}
  Rails.cache.delete("cli/extensions")
  ↓
  Success → Redirect to /extensions with notice "Updated: {target}"
  Failure → rescue_from PiExitError → redirect with alert
```

### Status JSON Endpoint

```
Browser → ExtensionsController.js fetchStatus()
  ↓
GET /pi_status → ExtensionsController#pi_status
  ↓
  {
    version: cli.version,
    cli_available: cli.cli_available?,
    extension_count: cli.extensions.size
  }
  → render json: { ... }
```

## Caching Layer

```
┌──────────────────────────────────────────────┐
│  ExtensionsController Action                 │
│  (e.g., ExtensionsController#index)          │
└──────────────────────┬───────────────────────┘
                       ▼
┌──────────────────────────────────────────────┐
│  CliHelper.extensions                        │
│  @cache.read("cli/extensions")               │
└──┬───────────────────────────────────────────┘
   │
   ├── HIT ───────────────────────────────► Return cached data (no CLI call)
   │
   └── MISS
         │
         ▼
    ┌──────────────────────────────────────┐
    │  execute("list")                     │
    │  (Open3.capture3, 30s timeout)       │
    └──┬───────────────────────────────────┘
       │
       ├── SUCCESS → Parse output → @cache.write(key, data, expires_in: 10s) → Return data
       │
       └── FAILURE → Return [] immediately (NO cache write — prevents stale empty cache)
```

## Cache Invalidation

Cache is explicitly deleted after write operations (`install`, `remove`, `update_extension`) via `Rails.cache.delete("cli/extensions")` in the controller. This ensures the next dashboard load (or poll) fetches fresh data from the CLI.

Version and config caches are not invalidated after write operations — they expire naturally (60s and 30s TTLs respectively).