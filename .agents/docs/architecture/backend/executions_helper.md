# ExecutionsHelper (`app/helpers/executions_helper.rb`)

## Purpose

View helper providing status color mappings and label formatting for execution status values. Used in ERB templates (server-side rendering) as fallback for the client-side CardRenderer.

## Constants

| Constant | Purpose | Example |
|----------|---------|--------|
| `STATUS_DOT_CLASSES` | Semantic CSS class for status dots | `"running" => "dot-running"` |
| `STATUS_BADGE_CLASSES` | Semantic CSS class for status badges | `"running" => "badge-running"` |
| `STATUS_LABELS` | Human-readable status labels | `"awaiting_input" => "Awaiting Input"` |

All semantic classes (`dot-*`, `badge-*`) are defined in the CSS safelist in `application.css` with raw hex color values (Tailwind v4 JIT compiler cannot detect dynamic class names).

## Methods

| Method | Description |
|--------|-------------|
| `status_dot_class(status)` | Returns semantic dot class for status, defaults to `"dot-unknown"` |
| `status_badge_class(status)` | Returns semantic badge class for status, defaults to `"badge-unknown"` |
| `status_label(status)` | Returns human-readable label, falls back to `status.to_s.humanize` |
| `running?(status)` | Returns true if status is `"running"` |
| `awaiting_input?(status)` | Returns true if status is `"awaiting_input"` |
| `can_cancel?(status)` | Returns true if status is `"running"`, `"pending"`, or `"awaiting_input"` |

## Note

These helpers are used in server-side ERB partials (`_execution_card.html.erb`). The client-side CardRenderer (`card_renderer.js`) has its own parallel set of mappings and does NOT use these helpers. Both sets use the same color scheme for consistency.
