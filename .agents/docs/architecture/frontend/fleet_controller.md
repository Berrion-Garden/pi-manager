# FleetController (`app/javascript/controllers/fleet_controller.js`)

## Purpose

Top-level Stimulus controller for the dashboard page. Manages the polling loop, stats bar updates, execution card rendering, and the gate manager modal.

## Mounting

Attached to the `<div>` wrapping the entire page in `index.html.erb`:

```erb
<div data-controller="fleet" data-fleet-url-value="<%= list_executions_path(format: :json) %>">
```

## Values

| Value | Type | Default | Description |
|-------|------|---------|-------------|
| `url` | String | — | JSON endpoint URL (set via `data-fleet-url-value`) |
| `pollInterval` | Number | 5000 | Base polling interval in milliseconds |

## Targets

| Target | Element | Description |
|--------|---------|-------------|
| `gateCount` | Badge span | Live gate count badge in header |
| `gateModal` | Modal div | Gate manager overlay |
| `gateList` | Container div | List of gate items in modal |
| `grid` | Grid div | Execution cards container |
| `statusIndicator` | Text span | "Updated just now" / "Connection lost" |

## Polling Behavior

1. On `connect()`, calls `refresh()` immediately, then starts polling.
2. `_poll()` schedules the next `refresh()` via `setTimeout`.
3. On fetch failure, increment `_consecutiveFailures` and apply exponential backoff: `baseInterval * 2^failures`, capped at 60 seconds.
4. On success, reset `_consecutiveFailures` to 0 and resume base interval.
5. On `disconnect()`, clear the poll timer.

## Refresh Cycle

1. Fetch JSON from `urlValue` (typically `/executions.list.json`).
2. Compute counts: total, running, gates, errors.
3. Update stat card numbers via `.textContent`.
4. Update gate count badge.
5. Re-render all execution cards via `CardRenderer.buildCardHtml()` and set `grid.innerHTML`.
6. Show/hide empty filter state based on visible count.
7. Update status indicator and health dot (green = healthy, red + pulse = connection lost).

## Gate Manager Modal

The modal lists all `awaiting_input` executions with inline approve/reject forms. CSRF token is read once at module level. The `loadGates()` method fetches fresh data and renders gate cards with template string interpolation — **note:** this interpolation uses execution ID, project, and command from the CLI response (same data source as CardRenderer, but rendered via template string in the modal).
