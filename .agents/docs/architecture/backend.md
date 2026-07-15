# Backend Architecture

## Directory Layout

```
app/
├── controllers/
│   ├── application_controller.rb       # Base controller (empty)
│   ├── concerns/.keep                  # No controller concerns
│   ├── executions_controller.rb        # Main controller: index, show, list, status, logs, approve, reject, cancel, launch
│   └── pi_instances_controller.rb      # Instance listing and detail
├── helpers/
│   ├── application_helper.rb           # Empty base helper
│   └── executions_helper.rb            # Status color/label helpers
├── jobs/
│   └── application_job.rb              # Empty base job (no active jobs)
├── models/
│   ├── application_record.rb           # Empty base model (AR::Base)
│   └── concerns/.keep                  # No model concerns
└── services/
    └── execution_stats_service.rb      # Stateless aggregation service

lib/
└── pi_manager/
    └── cli_helper.rb                   # CLI subprocess wrapper + caching
```

## Key Modules

- **[CliHelper](backend/cli_helper.md)** — Core CLI wrapper. Parses `bob_26` subprocess output into structured hashes. Provides caching via `Rails.cache` with per-`cli_path` keys.
- **[ExecutionsController](backend/executions_controller.md)** — Primary controller. All actions delegate to `CliHelper`, with error handling and JSON/HTML dual responses.
- **[PiInstancesController](backend/pi_instances_controller.md)** — Instance listing and detail pages.
- **[ExecutionStatsService](backend/execution_stats_service.md)** — Stateless service that computes aggregate counts (gates, errors, running, total) from an execution array.
- **[ExecutionsHelper](backend/executions_helper.md)** — View helpers for status dot/badge class names and labels.
