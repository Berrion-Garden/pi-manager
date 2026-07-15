# ExecutionsController (`app/controllers/executions_controller.rb`)

## Purpose

Primary controller for all execution-related operations. Handles HTML views, JSON API endpoints, and CLI interactions for the full execution lifecycle.

## Actions

| Action | HTTP Method | Route | Response Format | Description |
|--------|-------------|-------|-----------------|-------------|
| `index` | GET | `/executions` | HTML | Dashboard: executions, stats, instances |
| `show` | GET | `/executions/:id` | HTML | Execution detail page |
| `list` | GET | `/executions.list.json` | JSON | JSON array of all executions (for polling) |
| `status` | GET | `/executions/:id.status.json` | JSON | JSON status of single execution |
| `logs` | GET | `/executions/:id/logs` | HTML | Execution log viewer |
| `approve` | POST | `/executions/:id/approve.json` | JSON | Approve a gated execution |
| `reject` | POST | `/executions/:id/reject.json` | JSON | Reject a gated execution (requires `reason`) |
| `cancel` | POST | `/executions/:id/cancel.json` | JSON | Cancel a running/pending execution |
| `launch` | POST | `/executions/launch.json` | JSON | Launch a new execution |

## Error Handling

All actions follow a consistent error handling pattern:
- **CLI unreachable** (`Errno::ENOENT`, general `StandardError`): Returns JSON `{error: "CLI unreachable"}` with status `503 Service Unavailable` for API endpoints, or redirects with alert for HTML endpoints.
- **Validation errors** (e.g., blank/reason-too-long on reject): Returns `422 Unprocessable Entity` with descriptive error.
- **CLI-level failures** (non-zero exit): Returns `502 Bad Gateway` with CLI stderr.

## Dependencies

- `@cli_helper` — set via `before_action :set_cli_helper`, instantiated as `PiManager::CliHelper.new`
- `ExecutionStatsService` — called in `index` to compute aggregate stats
