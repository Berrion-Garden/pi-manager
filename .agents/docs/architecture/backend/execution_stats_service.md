# ExecutionStatsService (`app/services/execution_stats_service.rb`)

## Purpose

Stateless service that computes aggregate statistics from an array of execution hashes. Used by `ExecutionsController#index` to populate the stats bar.

## Interface

```ruby
stats = ExecutionStatsService.call(executions_array)
# => { gates: 2, errors: 1, running: 3, total: 15 }
```

## Status Categories

| Stat | Statuses Included |
|------|-------------------|
| `gates` | `awaiting_input` |
| `errors` | `failed`, `error`, `rejected` |
| `running` | `running` |
| `total` | All executions |

## Implementation Notes

- Accepts `nil` safely (treats as empty array).
- Handles both string and symbol keys in execution hashes (`e["status"] || e[:status]`).
- No caching, no side effects, fully pure function.
