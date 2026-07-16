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

1. On `connect()`, renders skeleton placeholder cards via `showSkeletons()`, then calls `refresh()` immediately, then starts polling.
2. `_poll()` schedules the next `refresh()` via `setTimeout`.
3. On fetch failure, increment `_consecutiveFailures` and apply exponential backoff: `baseInterval * 2^failures`, capped at 60 seconds.
4. On success, reset `_consecutiveFailures` to 0 and resume base interval.
5. On `disconnect()`, clear the poll timer and remove any Escape keydown listener.

### Skeleton Placeholders

`showSkeletons()` renders 6 placeholder card divs with pulsing animation before the first data fetch completes. These are naturally replaced by real cards when `refresh()` sets `grid.innerHTML` — no explicit removal needed. Respects `prefers-reduced-motion` via CSS.

## Refresh Cycle

1. Fetch JSON from `urlValue` (typically `/executions.list.json`).
2. Compute counts: total, running, gates, errors.
3. Update stat card numbers via `.textContent`.
4. Update gate count badge.
5. Re-render all execution cards via `CardRenderer.buildCardHtml()` and set `grid.innerHTML`.
6. Show/hide empty filter state based on visible count.
7. Update status indicator and health dot (green = healthy, red + pulse = connection lost).

## Gate Manager Modal

The modal lists all `awaiting_input` executions with inline approve/reject actions. The `loadGates()` method fetches fresh data from the polling URL and renders gate items using template literal HTML.

### Gate Actions (AJAX)

- **`approveGate(event)`** — POST to `/executions/{id}/approve` via fetch. On success, calls `removeGateElement()` to remove the gate DOM element, decrement the gate count badge, and dispatch `cards:updated`.
- **`rejectGate(event)`** — POST to `/executions/{id}/reject` with reason from a nearby input, using `application/x-www-form-urlencoded` content type. On success, same cleanup as approve.
- Both show inline error messages on failure and re-enable the button.

### Gate Cleanup

- **`removeGateElement(gateId)`** — Removes the gate DOM element, decrements the gate count badge, and if no gates remain, shows "No open gates" message and auto-closes the modal after 1.5 seconds.

### Keyboard Support

- Escape key closes the modal. Handler is stored as `this._escapeHandler` and properly cleaned up in both `disconnect()` and `closeGateManager()` to prevent persistent listeners.

### Note on XSS

The gate modal template uses string interpolation for `${g.id}`, `${g.project}`, and `${g.command}` from CLI data. This differs from the XSS-safe CardRenderer approach. These values are considered low-risk (numeric IDs and short project/command names), but should be evaluated for XSS-hardening if CLI output trust boundaries change.
