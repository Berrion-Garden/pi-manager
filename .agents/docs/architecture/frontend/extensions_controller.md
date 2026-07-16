# ExtensionsController (`app/javascript/controllers/extensions_controller.js`)

## Purpose

Stimulus controller for the dashboard page. Manages the polling loop and grid refresh.

## Mounting

Attached to the grid container in `index.html.erb`:

```erb
<div data-controller="extensions" data-extensions-target="grid" class="...">
```

## Targets

| Target | Element | Description |
|--------|---------|-------------|
| `grid` | Grid div | Extension cards container |
| `refreshIcon` | SVG icon | Refresh button icon (animated during fetch) |

## Polling Behavior

1. On `connect()`, starts polling via `setInterval` at 30 second intervals.
2. Each poll cycle calls `refresh()` which fetches `/extensions` with `Accept: text/html`.
3. Response HTML is parsed via `DOMParser`. The new grid content replaces `grid.innerHTML`.
4. Flash messages are also updated by replacing the old flash container with the new one.
5. On `disconnect()`, the poll timer is cleared.

## Refresh Cycle

1. Animate refresh icon (add `animate-spin` class).
2. Fetch `/extensions` with `text/html` accept header.
3. Parse response HTML with `DOMParser`.
4. Extract new grid content (`[data-extensions-target="grid"]`) and replace existing grid.
5. Extract new flash messages (`[data-extensions-target="flashes"]`) and replace existing flashes.
6. Stop refresh icon animation.
7. No error handling on fetch failure — failures are silent (no retry logic or exponential backoff).
