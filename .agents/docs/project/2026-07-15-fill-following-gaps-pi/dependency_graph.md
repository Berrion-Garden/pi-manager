# Dependency Graph

## Execution Order
1. Milestone 1 (no dependencies) — Health Indicator: modifies `fleet_controller.js` refresh method only
2. Milestone 2 (depends on: nothing) — Instance Detail: touches `pi_instances_controller.rb` + `show.html.erb`, no shared files with other milestones
3. Milestone 3 (depends on: Milestone 1) — Cancel via Stimulus: modifies `fleet_controller.js` buildCardHtml method; must apply after M1 to avoid merge conflicts in same file
4. Milestone 4 (depends on: nothing) — Launch Form Directory: touches `_launch_task_form.html.erb` + `launch_controller.js`, no shared files with other milestones

## Shared File Conflicts

| File | Milestones Touching | Resolution |
|------|-------------------|------------|
| `app/javascript/controllers/fleet_controller.js` | M1, M3 | M1 modifies `refresh()` method; M3 modifies `buildCardHtml()` method. Different regions of the file, but sequential execution avoids any diff context issues. |
| All other files | One milestone each | No conflicts. |

## Parallel Execution Potential

Milestones 2 and 4 could execute in parallel with each other and with M1, since they touch completely disjoint files. However, sequential execution is recommended for a task this small to maintain a single coherent state.

## Test Update Cascade

Any system test that asserts on cancel button structure (`form[action$='/cancel']`, `button_to`) will need updating in M3. M2 may require updating instance detail page assertions if the view structure changes significantly. M1 and M4 should not break existing tests.
