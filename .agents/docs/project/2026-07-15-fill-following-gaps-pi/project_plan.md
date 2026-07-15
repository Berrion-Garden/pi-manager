# Project Plan: 2026-07-15-fill-following-gaps-pi

## Hypotheses Considered

### Hypothesis 1: Sequential by Dependency
Work through each gap as an independent milestone, ordered so that milestones touching the same file (fleet_controller.js) are sequenced properly. Milestones 1 and 3 both modify fleet_controller.js at different methods, so M3 depends on M1 being applied first.

### Hypothesis 2: Combined Frontend Pass
Merge Gaps 1, 3, and 4 into a single frontend milestone (they all touch Stimulus controllers) and keep Gap 2 as a backend milestone. Simpler dependency graph but a larger, riskier single pass.

### Hypothesis 3: Two-Phase (Backend then Frontend)
Do all backend/controller changes first (Gap 2 controller, Gap 4 controller), then all frontend changes (Gaps 1, 3, 4 views/JS). But Gaps 1 and 3 are pure frontend — no backend changes — so this adds unnecessary coupling.

### Selected: Hypothesis 1
Each gap is small enough to be a self-contained milestone. Ordering them sequentially respects shared file dependencies (M3 must see M1's fleet_controller.js state). M2 and M4 have no shared files so could theoretically parallelize, but sequential execution is safer for a small 4-gap task. The key risk is test assertions that may need updating for changed HTML structure (cancel button, health dot, instance detail fields).

---

## Milestone 1: Health Indicator (FR-1)

**Intent:** Add a live health dot to the dashboard header that the fleet_controller.js polling loop updates to green (healthy) or red (unreachable).

### Implementation

#### Backend Work Items
- N/A

#### Frontend Work Items
- [ ] `app/views/executions/index.html.erb`: Add `<span id="health-dot" class="inline-block w-2 h-2 rounded-full bg-emerald-500"></span>` next to the "Pi Manager" heading inside the `<h1>` on line 7
- [ ] `app/javascript/controllers/fleet_controller.js`: In the `refresh()` method, after a successful fetch (line ~39), add logic to set `#health-dot` className to `inline-block w-2 h-2 rounded-full bg-emerald-500`. In the catch block (line ~110), set `#health-dot` className to `inline-block w-2 h-2 rounded-full bg-red-500 status-dot-pulse`

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | Dashboard page loads with health dot visible in header | `assert_selector "#health-dot"` finds the element with default emerald class |
| System | Polling failure triggers red dot | (Cannot test via rack_test; manual verification) |

### Verification Criteria
- [ ] `#health-dot` span renders next to "Pi Manager" in the header with `bg-emerald-500` class
- [ ] `fleet_controller.js` updates the dot to `bg-emerald-500` on successful fetch
- [ ] `fleet_controller.js` updates the dot to `bg-red-500 status-dot-pulse` on fetch failure
- [ ] `bundle exec rails test` passes
- [ ] `bundle exec rails test:system` passes

---

## Milestone 2: Instance Detail Improvements (FR-9)

**Intent:** Enhance the pi instance show page to display instance ID, a panel for active (running) executions with cancel/view-logs actions, and real execution history filtered from the global list.

### Implementation

#### Backend Work Items
- [ ] `app/controllers/pi_instances_controller.rb`: Update `show` action to match by `p[:id]` in addition to `p[:name]`, and add `@executions = @cli_helper.executions.select { |e| e[:project] == @project[:name] }`

#### Frontend Work Items
- [ ] `app/views/pi_instances/show.html.erb`: Add an Instance ID info card displaying `@project[:id]`. Add an "Active Execution" panel section above the execution history that shows running/pending/awaiting_input executions for this instance with Cancel button (using card cancel action) and View Logs link. Update the execution history section to use `@executions` from controller instead of `@project[:executions]`

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Controller | `show` fetches and filters executions for the project | `@executions` contains only executions where `e[:project]` matches |
| System | Instance detail page shows instance ID | `assert page.has_content?` for the ID |
| System | Instance detail page shows execution history from filtered list | Cards display only executions for this project |

### Verification Criteria
- [ ] Instance detail page shows the numeric Instance ID (not just the name)
- [ ] Active execution panel appears with cancel and view-logs buttons for running executions
- [ ] Execution history is filtered to show only this instance's executions
- [ ] Launch New Task form remains present
- [ ] `bundle exec rails test` passes
- [ ] `bundle exec rails test:system` passes

---

## Milestone 3: Cancel via Stimulus (FR-10)

**Intent:** Replace form-based cancel buttons (`button_to`/`<form>`) with Stimulus data-action buttons that use the existing `card#cancel` method in `card_controller.js` — enabling inline cancel without page reload.

### Implementation

#### Backend Work Items
- N/A

#### Frontend Work Items
- [ ] `app/views/executions/_execution_card.html.erb` (lines 99-110): Replace the `button_to cancel_execution_path(...)` block with a `<button data-action="click->card#cancel" ...>Cancel</button>` matching the specified markup (SVG icon, styling classes). Remove the confirm data attribute (the card controller's cancel method already prompts).
- [ ] `app/views/executions/show.html.erb` (lines 17-28): Replace the `button_to cancel_execution_path(...)` with a data-action button. Add `data-controller="card"` and `data-card-id-value` to the wrapper `<div>` (or wrap the button in its own card-controller div) so the card controller's cancel method can read the execution ID.
- [ ] `app/javascript/controllers/fleet_controller.js` (buildCardHtml method, lines 245-256): Replace the `<form action="/executions/${id}/cancel" ...>` block with a `<button data-action="click->card#cancel" ...>Cancel</button>` matching the server-rendered template

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | Running card shows cancel button with data-action | `find(".execution-card[data-status='running'] button[data-action='click->card#cancel']")` exists |
| System | Show page shows cancel with data-action (not form) | `find_button("Cancel Execution")` has `data-action` attribute |
| System | Completed card does NOT show cancel | `assert_no_selector` for cancel action on completed cards |

### Verification Criteria
- [ ] Cancel button on execution cards uses `data-action="click->card#cancel"` (not `<form>`)
- [ ] Cancel button on execution show page uses `data-action` with card controller wired
- [ ] Card controller's `cancel()` method fires, posts to `/executions/:id/cancel`, and updates the UI
- [ ] `fleet_controller.js` `buildCardHtml` generates matching data-action cancel buttons (no form)
- [ ] `bundle exec rails test` passes
- [ ] `bundle exec rails test:system` passes (tests may need assertions updated for new button structure)

---

## Milestone 4: Launch Form — Pass Directory from Instance

**Intent:** When a user selects a target instance in the Launch New Task form, automatically include that instance's working directory as a hidden field so the backend can pass it to the CLI.

### Implementation

#### Backend Work Items
- [ ] `app/controllers/executions_controller.rb`: Verify `launch` action already accepts `params[:directory]` and passes it to `@cli_helper.launch` — confirmed, no changes needed

#### Frontend Work Items
- [ ] `app/views/executions/_launch_task_form.html.erb`: Add a `data-directory` attribute to each `<option>` in the instance select (using `p[:path]`). Add a hidden `directory` field inside the form.
- [ ] `app/javascript/controllers/launch_controller.js`: In the `submit()` method, read the selected instance option's `data-directory` attribute and append it to the FormData before sending the fetch request

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | Instance select options have data-directory | `find("option[value='pi-manager']")["data-directory"]` returns the path |
| System | Hidden directory field present in form | `find("input[name='directory']", visible: false)` exists |

### Verification Criteria
- [ ] Instance select options carry `data-directory` with each instance's path
- [ ] Hidden `directory` field exists in the form
- [ ] `launch_controller.js` reads `data-directory` and appends to FormData on submit
- [ ] `bundle exec rails test` passes
- [ ] `bundle exec rails test:system` passes
