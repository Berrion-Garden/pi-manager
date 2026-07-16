# FilterController (`app/javascript/controllers/filter_controller.js`)

## Purpose

Client-side filtering of execution cards by status chip and free-text search query. Operates on cards that are already rendered in the DOM by FleetController.

## Mounting

Attached to the filter toolbar container in `index.html.erb`:

```erb
<div data-controller="filter">
```

## Targets

| Target | Element | Description |
|--------|---------|-------------|
| `search` | Input | Free-text search field |
| `statusFilter` | Buttons | Status filter chips (All, Running, Gate, Failed, Done, Cancelled) |
| `card` | Card divs | Individual execution cards |
| `grid` | Grid div | Cards container (for appending empty state) |

## Status Filter Chips

| Chip Label | `data-status` Value | Matches |
|-----------|---------------------|---------|
| All | `all` | All cards |
| Running | `running` | `running` |
| Gate | `awaiting_input` | `awaiting_input` |
| Failed | `failed` | `failed` |
| Done | `completed` | `completed` |
| Cancelled | `cancelled` | `cancelled` |

## Filtering Logic

`applyFilters(query, status)` iterates over all card targets:
1. Filter by status: if active status is not "all", only show cards matching `card.dataset.status`.
2. Filter by search: if query is non-empty, search across `card.dataset.id`, `card.dataset.project`, `card.dataset.command`, `card.dataset.status` (all lowercase, joined with spaces).
3. Set `card.style.display` to `""` (visible) or `"none"` (hidden).
4. Show/hide empty filter state div when no cards match.

## Interaction with FleetController

FleetController re-renders all cards on each poll cycle, which resets the DOM and creates new card elements. The FilterController listens for the `cards:updated` custom event (dispatched by FleetController after each refresh and by CardController after in-place updates). On receiving this event, it re-applies the current filter state (stored in `this.activeStatus` and the search input value) to the newly rendered cards. This ensures filters persist across poll cycles without FleetController needing to know about the filter state.

The FilterController stores its event handler as `this._onCardsUpdated` and properly removes it in `disconnect()` to prevent memory leaks.
