# status_config.js (`app/javascript/controllers/status_config.js`)

## Purpose

Shared status configuration module providing a single source of truth for all status-to-display mappings used by JavaScript controllers. Introduced during the final hardening phase (M4 review remediation) to eliminate duplicate status configuration between `card_controller.js` and `card_renderer.js`.

## Exports

### `statusConfig`

Complete configuration object mapping each status to its display properties:

```javascript
{
  running:        { dotClass: 'dot-running',    badgeClass: 'badge-running',    label: 'Running',        pulse: true  },
  completed:      { dotClass: 'dot-completed',  badgeClass: 'badge-completed',  label: 'Completed',      pulse: false },
  failed:         { dotClass: 'dot-failed',     badgeClass: 'badge-failed',     label: 'Failed',         pulse: false },
  awaiting_input: { dotClass: 'dot-awaiting',   badgeClass: 'badge-awaiting',   label: 'Awaiting Input', pulse: false },
  pending:        { dotClass: 'dot-pending',    badgeClass: 'badge-pending',    label: 'Pending',        pulse: false },
  cancelled:      { dotClass: 'dot-cancelled',  badgeClass: 'badge-cancelled',  label: 'Cancelled',      pulse: false },
  error:          { dotClass: 'dot-error',      badgeClass: 'badge-error',      label: 'Error',          pulse: false }
}
```

### `dotColors` / `badgeColors` / `labels`

Convenience flat maps extracted for backward compatibility with `card_renderer.js` which references `dotColors[status]` and `badgeColors[status]` directly.

## Consumers

| File | Imports | Usage |
|------|---------|-------|
| `card_controller.js` | `statusConfig` | `updateCardStatus()` and `updateCardActions()` for in-place card updates |
| `card_renderer.js` | `dotColors`, `badgeColors`, `labels` | Card HTML template generation |

## Consistency Guarantee

The bidirectional sync test in `test/helpers/executions_helper_test.rb` (49 tests) verifies that status mappings are consistent across:
- Ruby `ExecutionsHelper` (server-side ERB rendering)
- JavaScript `card_controller.js` (client-side in-place updates)
- JavaScript `card_renderer.js` (client-side card rendering)
- JavaScript `status_config.js` (shared configuration)