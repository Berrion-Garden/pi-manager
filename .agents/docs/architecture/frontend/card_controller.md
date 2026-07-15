# CardController (`app/javascript/controllers/card_controller.js`)

## Purpose

Per-card Stimulus controller that handles user interactions on individual execution cards: approve, reject, cancel, and inline message display.

## Mounting

Each card has `data-controller="card"` set by the CardRenderer template. The controller is attached by Stimulus automatically when the card HTML is injected into the DOM.

## Targets

| Target | Element | Description |
|--------|---------|-------------|
| `approveBtn` | Button | Approve button (optional — not always present) |
| `rejectForm` | Div | Reject form container (hidden by default) |
| `reasonInput` | Input | Rejection reason text input |
| `message` | Div | Inline status message (created dynamically if absent) |

## Data Attributes

| Attribute | Source | Description |
|-----------|--------|-------------|
| `data-card-id-value` | CardRenderer | Execution ID for cancel/launch actions |
| `data-card-status-value` | CardRenderer | Current execution status |

## Actions

### `approve(event)`

1. Find the nearest form element.
2. Disable the approve button, show "Approving..." text.
3. POST form data via `fetch()` with CSRF header.
4. On success: show "Approved ✓" message, update `data-card-status-value` to "running", reload page after 1 second.
5. On failure: show error message, re-enable button.

### `showReject(event)` / `hideReject()`

Toggle visibility of the reject form within the card.

### `reject(event)`

1. Validate that a reason is provided.
2. Disable submit button, show "Submitting..." text.
3. POST form data as `application/x-www-form-urlencoded` via `fetch()`.
4. On success: show "Rejected" message, reload page after 1 second.
5. On failure: show error message, re-enable button.

### `cancel(event)`

1. Confirm with `confirm()` dialog.
2. POST to `/executions/{id}/cancel` via `fetch()`.
3. On success: show "Cancelled" message, reload page after 1 second.

### `showMessage(text, colorClass)`

Creates or updates the message target element with the given text and color class. Auto-hides after 3 seconds.
