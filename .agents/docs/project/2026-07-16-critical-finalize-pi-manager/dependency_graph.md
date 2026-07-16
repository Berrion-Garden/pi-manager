# Dependency Graph

## Execution Order
1. **Milestone 1** (no dependencies) — System tests for extension dashboard
2. **Milestone 2** (depends on: Milestone 1) — Full safety net audit (needs system tests to exist and pass)

## Rationale
- Milestone 1 writes the system tests. They cannot be part of an audit until they exist.
- Milestone 2 runs the complete safety net including the new system tests. If M1 fails, M2 is skipped.
- Both milestones are backend-only (no frontend work items).
- M1 is the only remaining deliverable from the critical-rebuild plan. M2 re-verifies the safety net against the actual codebase state (prior hardening was validated against now-deleted code).
