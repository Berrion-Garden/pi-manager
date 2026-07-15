# Project Plan: 2026-07-15-milestone-controllers-executionscontroller-piinstancescontroller

## Hypotheses Considered

### Hypothesis 1: Minimal Inline Wiring
Wire each controller action directly with begin/rescue in every method body. No shared error-handling concern. Fix routes ad-hoc. Simple but duplicates error-handling logic across 9+ actions and leaves inconsistent JSON shapes.

### Hypothesis 2: Structured with ErrorHandling Concern
Create a shared `ErrorHandling` concern with `rescue_from` blocks and consistent `render_json_success`/`render_json_error` helpers. Clean separation between HTML-rendering actions (index, show) and JSON actions (list, status, approve, reject, logs). Fix routes to support both formats with proper defaults. This matches Rails conventions and the project's KISS/SRP architecture principles.

### Hypothesis 3: Full-Stack with View Templates
Same as H2 but also create ERB view templates for executions#index, executions#show, and pi_instances#index/show. More than the task scope which focuses on controllers.

### Selected: Hypothesis 2
Structured with ErrorHandling concern. This is the strongest approach because it keeps error handling DRY (one rescue_from per error class rather than N begin/rescue blocks), produces consistent JSON error/success shapes, following Rails controller conventions that the existing codebase already uses. The concern is small (<50 lines) — it justifies its existence by eliminating 9+ inline rescue blocks. The route fix (removing blanket `defaults: { format: :json }`) is necessary for the HTML index page to render.

Key risks: The `list` and `show` routes don't exist yet and must be added. The `PiManager::CliHelper` is used as a class instance (not a module), so the concern must rescue `StandardError` (CLI failures bubble up as generic errors from the Result struct, not a custom exception class). Input validation for blank reject reasons must be done at the controller level since CliHelper.reject raises ArgumentError.

---

## Milestone 1: Foundation — Fixes, Routes, and ErrorHandling

**Intent:** Apply all M1 review fixes, create the shared ErrorHandling concern, update ApplicationController, and fix routes so the controllers (M2) have a correct foundation to wire against. This must complete first because controllers depend on the concern and routes.

### Implementation

#### Backend Work Items
- [ ] `lib/pi_manager/cli_helper.rb`: Apply M1 review fixes — change bare `rescue => e` (line 40) to `rescue StandardError => e`, add `keyword_init: true` to Result Struct (line 6), and add `error: nil` to the success-path hash in `execution_status` (after line 99)
- [ ] `app/controllers/concerns/error_handling.rb`: Create concern with `rescue_from StandardError` (production: generic message, dev/test: full message), helper methods `render_json_error(status, message)` and `render_json_success(data = {})`
- [ ] `app/controllers/application_controller.rb`: Add `protect_from_forgery with: :null_session, if: -> { request.format.json? }`
- [ ] `config/routes.rb`: Restructure — remove `defaults: { format: :json }` from executions resource level; add `collection { get :list }` to executions for JSON listing; add `:show` to executions `only:`; add `member { get :logs }` for turbo_stream format; add `defaults: { format: :json }` scoped to member routes that are API-only (status, approve, reject, logs)
- [ ] `app/controllers/executions_controller.rb`: Include `ErrorHandling` concern

#### Frontend Work Items
N/A (backend-only milestone)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | M1 fixes: `keyword_init` allows `Result.new(stdout: "x")` | Struct accepts keyword args |
| Unit | M1 fixes: `execution_status` success path includes `error: nil` | Hash has `error: nil` key |
| Unit | ErrorHandling concern methods render correct JSON | Correct status codes and body shapes |
| Integration | Routes: `rails routes` shows all expected routes | list, show, status, logs, approve, reject all resolve |

### Verification Criteria
- [ ] `rails routes` shows: GET `/executions` (HTML index), GET `/executions/list` (JSON), GET `/executions/:id` (HTML show), GET `/executions/:id/status`, GET `/executions/:id/logs`, POST `/executions/:id/approve`, POST `/executions/:id/reject`
- [ ] `rails routes` shows: GET `/pi_instances` (HTML index), GET `/pi_instances/:id` (HTML show)
- [ ] No bare `rescue => e` in cli_helper.rb (only `rescue StandardError => e`)
- [ ] `protect_from_forgery with: :null_session` present in ApplicationController
- [ ] ErrorHandling concern loads without errors

---

## Milestone 2: Controller Implementations

**Intent:** Wire all controller actions to CliHelper methods. ExecutionsController gets 7 actions (index, list, show, status, logs, approve, reject). PiInstancesController gets 2 actions (index, show). Each action handles success, empty state, and error paths per the spec.

### Implementation

#### Backend Work Items
- [ ] `app/controllers/executions_controller.rb`: Replace all `NotImplementedError` stubs with wired actions:
  - `index` — HTML: `@executions = cli_helper.executions`, `@stats = ExecutionStatsService.call(@executions)`, handle empty array
  - `list` — JSON: render `cli_helper.executions` as JSON array
  - `show` — HTML: `@execution = cli_helper.execution_status(params[:id])`, `@logs = cli_helper.logs(params[:id])`, handle 404
  - `status` — JSON: render single execution status, 404 if id missing
  - `logs` — responds to turbo_stream and text formats: `@logs = cli_helper.logs(params[:id]).stdout`
  - `approve` — JSON POST: `result = cli_helper.approve(params[:id])`, return `{ success: true }` or error
  - `reject` — JSON POST: validate reason (present, non-blank, <= 1000 chars), sanitize, `result = cli_helper.reject(params[:id], sanitized)`, return `{ success: true }` or 422/502
- [ ] `app/controllers/pi_instances_controller.rb`: Replace stubs:
  - `index` — HTML: `@instances = cli_helper.projects`, handle empty array
  - `show` — HTML: `@instance = find_project_by_name(params[:id])`, `@executions = executions_for_project(params[:id])`, handle 404
- [ ] Both controllers: add private `cli_helper` method that instantiates `PiManager::CliHelper.new`

#### Frontend Work Items
N/A (backend-only milestone — views are Milestone 3+)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | ExecutionsController#reject with blank reason | Returns 422 with error message |
| Unit | ExecutionsController#reject with reason > 1000 chars | Returns 422, reason truncated/sanitized |
| Integration | GET /executions (HTML) | Renders without error, assigns @executions and @stats |
| Integration | GET /executions/list (JSON) | Returns JSON array of executions |
| Integration | GET /executions/:id/status | Returns single execution JSON |
| Integration | GET /executions/:id/logs | Returns log text |
| Integration | POST /executions/:id/approve | Returns JSON success |
| Integration | GET /pi_instances (HTML) | Renders without error, assigns @instances |
| Integration | GET /pi_instances/:id (HTML) | Renders or returns 404 for unknown project |

### Verification Criteria
- [ ] `ExecutionsController#index` responds 200 (even with empty executions list)
- [ ] `ExecutionsController#list` returns JSON array (even if empty)
- [ ] `ExecutionsController#show` responds 200 for valid id, 404 for missing
- [ ] `ExecutionsController#status` returns JSON with all required keys (id, status, command, project, timestamp, graph_name, working_directory, active_node, elapsed_time)
- [ ] `ExecutionsController#approve` returns `{ success: true }` on success
- [ ] `ExecutionsController#reject` returns 422 for blank reason, 200 with `{ success: true }` for valid reason
- [ ] `PiInstancesController#index` responds 200 (even with empty projects list)
- [ ] `PiInstancesController#show` responds 200 for valid project name, 404 for unknown
- [ ] CLI errors propagate as 502 JSON responses

---

## Milestone 3: Controller Tests

**Intent:** Comprehensive test coverage for both controllers. Mock `PiManager::CliHelper` at the module/instance level to avoid real CLI calls. Cover success paths, error paths, edge cases (missing params, empty data, validation failures).

### Implementation

#### Backend Work Items
- [ ] `test/controllers/executions_controller_test.rb`: Create test file covering all 7 actions:
  - `#index` — HTML success (200), empty state, handles CliHelper returning []
  - `#list` — JSON success (200) with executions array, empty array
  - `#show` — HTML success (200) with valid id, 404 for unknown id
  - `#status` — JSON success (200) with full hash shape validation, 404 for missing id
  - `#logs` — turbo_stream/text success (200) with log content
  - `#approve` — JSON success (200), 404 for missing id, 502 on CLI error
  - `#reject` — JSON success (200) with reason, 422 for blank reason, 422 for too-long reason, 404 for missing id, 502 on CLI error
- [ ] `test/controllers/pi_instances_controller_test.rb`: Create test file:
  - `#index` — HTML success (200), handles empty projects list
  - `#show` — HTML success (200) for valid project, 404 for unknown project name
- [ ] Both test files: Use `PiManager::CliHelper.any_instance.stubs` (Mocha-style) or dependency injection to mock CliHelper responses. Test JSON response shapes for all JSON endpoints.

#### Frontend Work Items
N/A (backend-only milestone)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Integration | `rails test test/controllers/` | All controller tests pass |
| Integration | JSON shape validation | All JSON responses have correct keys |
| Integration | Error status codes | 404, 422, 502 returned correctly |

### Verification Criteria
- [ ] `rails test test/controllers/executions_controller_test.rb` — all tests pass
- [ ] `rails test test/controllers/pi_instances_controller_test.rb` — all tests pass
- [ ] Every action tested for both success and at least one error path
- [ ] JSON responses validated for shape (not just status code)
- [ ] No real CLI calls made during tests (all mocked)
