# Data Flow

## Request Lifecycle

### Dashboard Load (Server-Side Initial Render)

```
Browser → GET /executions
  ↓
ExecutionsController#index
  ↓
  CliHelper.new.executions  →  (cli_path discriminator check → cache read → miss → CLI subprocess → parse → cache write)
  CliHelper.new.projects    →  (cli_path discriminator check → cache read → miss → CLI subprocess → parse → cache write)
  ExecutionStatsService.call(@executions)
  ↓
Render index.html.erb
  → _stats_bar.html.erb (server-side stats)
  → _filter_toolbar.html.erb
  → _execution_card.html.erb × N (server-side ERB rendering, uses ExecutionsHelper)
  → _launch_task_form.html.erb
  → _gate_manager_modal.html.erb
  ↓
HTML delivered to browser
```

### Dashboard Polling (Client-Side Refresh)

```
Browser (every 5s) → GET /executions.list.json
  ↓
ExecutionsController#list
  ↓
  CliHelper.new.executions  →  (cache read → hit or miss → CLI subprocess if miss → parse → cache write if miss)
  ↓
JSON array returned
  ↓
FleetController.refresh()
  → Compute stats client-side
  → Update stat card DOM elements
  → CardRenderer.buildCardHtml(exec) × N  →  grid.innerHTML = cardsHtml
  → Update status indicator, health dot
  ↓
On failure: exponential backoff (2^failures × 5000ms, max 60s)
```

### Approve/Reject Flow

```
Browser → Click "Approve" button on card
  ↓
CardController.approve(event)
  ↓
  fetch(POST /executions/{id}/approve.json, {CSRF header, FormData})
  ↓
ExecutionsController#approve
  ↓
  CliHelper.new.approve(id)  →  CLI subprocess: bob_26 approve {id}
  ↓
  JSON response: {success: true} or {error: "..."}
  ↓
On success: CardController shows message, sets data-card-status-value="running", reloads page after 1s
On failure: CardController shows error message, re-enables button
```

### Cancel Flow

```
Browser → Click "Cancel" button on card
  ↓
confirm("Cancel this execution?")
  ↓
CardController.cancel(event)
  ↓
  fetch(POST /executions/{id}/cancel.json, {CSRF header})
  ↓
ExecutionsController#cancel
  ↓
  CliHelper.new.cancel(id)  →  CLI subprocess: bob_26 cancel {id}
  ↓
  JSON response: {success: true} or {error: "..."}
  ↓
On success: Show "Cancelled" message, reload page after 1s
```

## Caching Layer

```
┌──────────────────────────────────────────────────┐
│  Controller Action                                │
│  (e.g., ExecutionsController#index)              │
└──────────────────────┬───────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────┐
│  CliHelper.executions / .projects                │
│  @cache.read("cli/{method}/{cli_path}")          │
└──┬───────────────────────────────────────────────┘
   │
   ├── HIT ──────────────────────────────────────► Return cached data (no CLI call)
   │
   └── MISS
         │
         ▼
   ┌──────────────────────────────────────┐
   │  execute("executions" / "projects")  │
   │  (Open3.capture3, 30s timeout)       │
   └──┬───────────────────────────────────┘
      │
      ├── SUCCESS → Parse output → @cache.write(key, data, expires_in: TTL) → Return data
      │
      └── FAILURE → Return [] immediately (NO cache write — prevents stale empty arrays)
```

## XSS Prevention Flow

```
CLI Output (untrusted data)
    │
    ▼
CliHelper.parse → Ruby hash with string values
    │
    ▼
Controller → JSON serialization (@executions.to_json)
    │
    ▼
FleetController.refresh() → JSON.parse() → exec object
    │
    ▼
CardRenderer.buildCardHtml(exec)
    │
    ├── Template phase: structure only, NO user data interpolation
    │   (only CSS class names from pre-defined maps, CSRF token from meta tag)
    │
    └── Data injection phase:
        ├── .textContent = exec.id/project/command/elapsed → safe (no HTML parsing)
        ├── .dataset.status = exec.status → safe (DOM API escapes)
        ├── .href = `/executions/${id}/...` → safe (property assignment escapes)
        └── .action = `/executions/${id}/approve` → safe (property assignment escapes)
```
