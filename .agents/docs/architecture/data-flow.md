# Data Flow

## Request Lifecycle

### Dashboard Load (Server-Side Render)

```
Browser → GET /extensions
  ↓
ExtensionsController#index
  ↓
  cli.extensions  →  cache read ("cli/extensions") → miss → CLI subprocess ("pi list") → parse → cache write (10s TTL)
  ↓
Render index.html.erb
  → Flash messages (notice/alert)
  → Install form (with InstallController)
  → Extension card grid: _extension_card.html.erb × N
    (each card: name, type badge, source badge, path, Remove/Update buttons)
  → Empty state if no extensions
  ↓
HTML delivered to browser
```

### Dashboard Polling (Client-Side Refresh)

```
Browser (every 30s) → GET /extensions (with Accept: text/html)
  ↓
ExtensionsController#index
  ↓
  cli.extensions  →  cache read → hit → return cached data
  ↓
HTML rendered (same as initial load)
  ↓
ExtensionsController.refresh()
  → DOMParser parse response HTML
  → Replace grid.innerHTML with new grid content
  → Replace flash messages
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
Browser → Fill source field → Submit form (POST /extensions)
  ↓
InstallController.submit()
  → Validate non-blank source
  → Disable button, show "Installing..."
  → Standard form submission (Turbo)
  ↓
ExtensionsController#create
  ↓
  Validate source.present?
  cli.install(source)  →  CLI subprocess: pi install {source}
  Rails.cache.delete("cli/extensions")
  ↓
  Success → Redirect to /extensions with notice "Installed: {source}"
  Failure → Redirect to /extensions with alert "Install failed: {message}"
```

### Remove Flow

```
Browser → Click "Remove" on card → Turbo confirm → POST /extensions/{name}
  ↓
ExtensionsController#destroy
  ↓
  cli.remove(name)  →  CLI subprocess: pi remove {name}
  Rails.cache.delete("cli/extensions")
  ↓
  Success → Redirect to /extensions with notice "Removed: {name}"
  Failure → Redirect to /extensions with alert "Remove failed: {message}"
```

### Update Flow

```
Browser → Click "Update" on card → POST /extensions/{name}/update_extension
  ↓
ExtensionsController#update_extension
  ↓
  target = params[:id].presence
  cli.update(target)  →  CLI subprocess: pi update {target}  (or pi update if nil)
  Rails.cache.delete("cli/extensions")
  ↓
  Success → Redirect to /extensions with notice "Updated: {target || 'pi'}"
  Failure → Redirect to /extensions with alert "Update failed: {message}"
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
