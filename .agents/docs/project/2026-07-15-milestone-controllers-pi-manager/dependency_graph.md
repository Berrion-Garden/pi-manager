# Dependency Graph

## Execution Order
1. Milestone 1 (no dependencies) — Fixes and ErrorHandling Concern
2. Milestone 2 (depends on: Milestone 1) — Controllers (ExecutionsController + PiInstancesController)
3. Milestone 3 (depends on: Milestone 2) — Controller Tests

## Rationale

- **M1 must come first** because controllers `include ErrorHandling` and need the CliHelper rescue to be in place before they're built.
- **M2 depends on M1** because controllers reference `render_json_error`/`render_json_success` and expect CliHelper failures to be handled by the concern.
- **M3 depends on M2** because tests exercise the fully wired controllers — they can't be written against `NotImplementedError` stubs.

## Parallelism

No parallelism across milestones. Each milestone is a strict dependency of the next. However, within M2, the two controllers (`ExecutionsController` and `PiInstancesController`) are independent and can be built concurrently by separate agents if parallelized.
