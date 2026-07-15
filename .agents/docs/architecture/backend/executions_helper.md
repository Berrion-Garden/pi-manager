# ExecutionsHelper (`app/helpers/executions_helper.rb`)

## Purpose

View helper providing status color mappings and label formatting for execution status values. Used in ERB templates (server-side rendering) as fallback for the client-side CardRenderer.

## Constants

| Constant | Purpose | Example |
|----------|---------|---------|
| `STATUS_DOT_CLASSES` | Tailwind bg-color for status dots | `"running" => "bg-emerald-500"` |
| `STATUS_BADGE_CLASSES` | Tailwind classes for status badges | `"running" => "bg-emerald-500/10 text-emerald-400"` |
| `STATUS_LABELS` | Human-readable status labels | `"awaiting_input" => "Awaiting Input"` |

## Methods

| Method | Description |
|--------|-------------|
| `status_dot_class(status)` | Returns Tailwind class for status dot, defaults to `"bg-gray-500"` |
| `status_badge_class(status)` | Returns Tailwind classes for status badge |
| `status_label(status)` | Returns human-readable label, falls back to `status.to_s.humanize` |
| `running?(status)` | Returns true if status is `"running"` |
| `awaiting_input?(status)` | Returns true if status is `"awaiting_input"` |
| `can_cancel?(status)` | Returns true if status is `"running"` or `"pending"` |

## Note

These helpers are used in server-side ERB partials (`_execution_card.html.erb`). The client-side CardRenderer (`card_renderer.js`) has its own parallel set of mappings and does NOT use these helpers. Both sets use the same color scheme for consistency.
