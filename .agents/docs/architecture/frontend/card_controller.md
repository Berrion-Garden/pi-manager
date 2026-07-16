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
4. On success: call `updateCardStatus()` to change status to "running" in-place (dot, badge, data attributes), call `updateCardActions()` to swap gate buttons for cancel button, dispatch `cards:updated` event, show "Approved ✓" message. **No page reload.**
5. On failure: show error message, re-enable button.

### `showReject(event)` / `hideReject()`

Toggle visibility of the reject form within the card.

### `reject(event)`

1. Validate that a reason is provided; show "Reason is required" message if blank and return early.
2. Disable submit button, show "Submitting..." text.
3. POST form data as `application/x-www-form-urlencoded` via `fetch()`.
4. On success: call `updateCardStatus()` to change status to "failed" in-place, call `updateCardActions()` to hide all action buttons, dispatch `cards:updated` event, show "Rejected" message. **No page reload.**
5. On failure: show error message, re-enable button.

### `cancel(event)`

1. Confirm with `confirm()` dialog.
2. POST to `/executions/{id}/cancel` via `fetch()`.
3. On success: call `updateCardStatus()` to change status to "cancelled" in-place, call `updateCardActions()` to hide all action buttons, dispatch `cards:updated` event, show "Cancelled" message. **No page reload.**

### `updateCardStatus(element, newStatus)`

In-place DOM update: swaps dot class (removes all `dot-*`, adds correct one), swaps badge class and text, updates `dataset.cardStatusValue` and `dataset.status`, toggles `status-dot-pulse` class for running status. Uses `statusConfig` static map for class/label lookup.

### `updateCardActions(element, newStatus)`

Shows/hides action buttons based on new status: running → hide gate actions, show cancel; failed/cancelled → hide all action buttons.

### `showMessage(text, colorClass)`

Creates or updates the message target element with the given text and color class. Auto-hides and removes the element after **2 seconds** (clears stale timeout before setting a new one).
