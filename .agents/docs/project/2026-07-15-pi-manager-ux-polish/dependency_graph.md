# Dependency Graph

## Execution Order

Milestones 2, 3, and 4 are independent of each other. They can execute in parallel after Milestone 1 completes.

```
Milestone 1: Template Cleanup & Nav Fixes
  ├─► Milestone 2: Fleet Controller Improvements
  ├─► Milestone 3: Card Controller In-Place Updates
  └─► Milestone 4: CSS Polish & Loading Skeletons
```

## Rationale

- **Milestone 1 must run first** because it removes `hello_controller.js` (deleted file) and the Hello World greeting from the dashboard. Running any milestone before this means the "greeting displays on dashboard" system test would fail.
- **M2 and M3 are controller-isolated**: fleet_controller.js and card_controller.js are separate Stimulus controllers. The only coupling is the `cards:updated` custom event, which fleet dispatches and both filter controller and post-M3 card controller respond to — but M3 changes are consumers, not dispatchers.
- **M4 is CSS-isolated**: it touches `application.css` and adds skeleton logic to `fleet_controller.js`. The skeleton insertion in `connect()` is additive and does not conflict with M2's gate modal or Escape key changes. If M4 lands before M2, the merged fleet_controller.js needs both the skeleton method and the Escape/gate changes — straightforward merge.

## Merge Notes

If M2, M3, or M4 modify overlapping sections of the same file (all touch `fleet_controller.js` to varying degrees), the merge order should be:
1. Apply M2's fleet_controller changes (Escape key, gate AJAX, listener cleanup)
2. Apply M4's fleet_controller changes (skeleton loading)
3. M3 does not touch fleet_controller.js — only card_controller.js

Fleet controller merge points in order of application:
- `connect()`: M4 adds `this.showSkeletons()` before `this.refresh()` — M2 does not change `connect()`
- `disconnect()`: M2 adds Escape listener removal — M4 does not change `disconnect()`

No manual conflict resolution required.
