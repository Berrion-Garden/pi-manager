# Dependency Graph

## Execution Order

1. **Milestone 1** (no dependencies)
   - Core Infrastructure — CliHelper, Routes, Tailwind, Stimulus Bootstrap
   - Nothing else can be built without the CLI wrapper, routes, and asset pipeline

2. **Milestone 2** (depends on: Milestone 1)
   - Controllers — ExecutionsController and PiInstancesController
   - Needs CliHelper to exist, routes to be defined, and app boots cleanly

3. **Milestone 3** (depends on: Milestone 1, Milestone 2)
   - Views and Stimulus Controllers
   - Needs controllers serving data and Tailwind/Stimulus pipeline from M1

4. **Milestone 4** (depends on: Milestone 2, Milestone 3)
   - Comprehensive Tests
   - Unit tests for M1 artifacts can be written after M1, but full controller/system tests need M2 and M3 complete. Consolidated here to avoid splitting test files across milestones.

## Parallelization Notes

- Milestone 4's **unit tests** (CliHelper, ExecutionsHelper) could be written in parallel with Milestone 3 since they only depend on M1 and M2 artifacts.
- All milestones are sequential in practice because each produces artifacts the next milestone needs to compile/test against.
