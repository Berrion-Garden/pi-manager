# Dependency Graph

## Execution Order
1. **Milestone 1** (no dependencies) — Delete old files + Views + Layout + Styles
2. **Milestone 2** (depends on: Milestone 1) — Stimulus controllers (needs view HTML structure for target/data-action names)
3. **Milestone 3** (no dependencies) — CliHelper + Controller tests (CliHelper already exists, controller already exists; tests are independent of views/JS)
4. **Milestone 4** (depends on: Milestone 1, Milestone 2, Milestone 3) — System tests (need views, JS, and confidence that lower layers pass)

## Parallel Execution
- Milestone 1 and Milestone 3 can execute in parallel (views/styles vs backend tests)
- Milestone 2 must wait for Milestone 1 (needs HTML element IDs and data attributes)
- Milestone 4 must wait for all prior milestones
