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

FleetController re-renders all cards on each poll cycle, which resets the DOM. The FilterController's state is maintained via `this.activeStatus`. FleetController checks for the active filter before rendering cards and applies filtering during the render cycle itself (in `fleet_controller.js`, lines 68-71), bypassing the FilterController's client-side filter during poll updates.
