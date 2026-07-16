# Dependency Graph

## Execution Order
1. Milestone 1: Complete Review Audit (no dependencies — prerequisite gate)
2. Milestone 2: Pi Version + Info Dashboard (depends on: Milestone 1)
3. Milestone 3: Pi Config View (depends on: Milestone 2 — shares CliHelper patterns/patterns from M2)
4. Milestone 4: Manual Testing with Real Pi CLI (depends on: Milestone 1, Milestone 2, Milestone 3)
5. Milestone 5: Polish & Production Readiness (depends on: Milestone 4 — fixes issues found in manual testing)

## Notes
- M2 and M3 are logically independent (version display vs config panel) but both modify `cli_helper.rb` and `index.html.erb`. Sequential execution avoids merge conflicts and lets M3 build on M2's CliHelper method patterns.
- M4 is a validation gate — if tests fail, loop back to fix in M5 before declaring done.
- M5 should only start AFTER M4 results are fully logged and any issues identified.
