# ExtensionsController (`app/javascript/controllers/extensions_controller.js`)

## Purpose

Stimulus controller for the dashboard page. Manages the polling loop, grid refresh, and extension count status.

## Mounting

Attached to the grid container in `index.html.erb`:

```erb
<div data-controller="extensions"
     data-extensions-target="grid"
     data-extensions-poll-interval-value="30000"
     data-extensions-path="/extensions"
     data-pi-status-path="/pi_status"
     class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
```

## Targets

| Target | Element | Description |
|--------|---------|-------------|
| `grid` | Grid div | Extension cards container |
| `refreshIcon` | SVG icon | Refresh button icon (animated during fetch) |
| `count` | Span | Extension count display (updated by status fetch) |
| `flashes` | Div | Flash messages container (updated on refresh) |

## Data Attributes

| Attribute | Value | Purpose |
|-----------|-------|---------|
| `data-extensions-path` | `/extensions` | URL for grid refresh fetch |
| `data-pi-status-path` | `/pi_status` | URL for status JSON fetch |
| `data-extensions-poll-interval-value` | `30000` | Poll interval in milliseconds |

## Polling Behavior

1. On `connect()`, starts polling via `startPolling()` and calls `fetchStatus()`.
2. `startPolling()` sets up `setInterval` at 30 second intervals.
3. Each interval fires both `refresh()` and `fetchStatus()`.
4. On `disconnect()`, clears the poll timer.

## Refresh Cycle

1. Animate refresh icon (add `animate-spin` class).
2. Fetch grid HTML from `data-extensions-path` (default `/extensions`) with `Accept: text/html`.
3. Parse response HTML with `DOMParser`.
4. Extract new grid content (`[data-extensions-target="grid"]`) and replace `gridTarget.innerHTML`.
5. Extract new flash messages (`[data-extensions-target="flashes"]`) and replace existing flashes via `replaceWith`.
6. Stop refresh icon animation (`.finally()`).
7. No error handling on fetch failure — failures are silent (no retry logic or exponential backoff).

## Status Fetch

1. Fetches `data-pi-status-path` (default `/pi_status`) expecting JSON.
2. If response has `extension_count` and the controller has a `countTarget`, updates its `textContent`.
3. Errors are logged to console with `console.warn` (no user-visible feedback).