# Project Plan: 2026-07-15-milestone-controllers-pi-manager

## Hypotheses Considered

### Hypothesis 1: Sequential step-by-step (Steps 1→2→3→4→5→6)
Execute each step in exact order: fix cli_helper → ApplicationController → ErrorHandling → ExecutionsController → PiInstancesController → tests. Predictable but overly sequential since controllers are independent of each other.

### Hypothesis 2: Group by layer (fixes→concern→controller→tests)
Three milestones: (1) cli_helper fixes + ErrorHandling, (2) both controllers, (3) tests. Clean separation but lumps two independent controllers together.

### Hypothesis 3: Independent controllers with shared prep
Four milestones: (1) fixes + ErrorHandling, (2) ExecutionsController + views, (3) PiInstancesController + views, (4) tests. Maximizes parallelism but controllers are small enough that separate milestones are unnecessary overhead.

### Selected: Hypothesis 2
Both controllers are small (< 60 lines each) and follow identical patterns (delegating to CliHelper, rendering via ErrorHandling concern). Building them together reduces context-switching and lets shared patterns (like `before_action :set_cli_helper`) be applied consistently. Three milestones is the right granularity — each completable in a single pass.

---

## Milestone 1: Fixes and ErrorHandling Concern

**Intent:** Verify/clarify M1 review fixes and add CliHelper-specific error rescue to the ErrorHandling concern so all controllers get proper 502 handling for CLI failures.

### Implementation

#### Backend Work Items
- [ ] `lib/pi_manager/cli_helper.rb`: Verify `rescue => e` is `rescue StandardError => e` (currently line 40 — confirm), verify `keyword_init: true` on Struct (line 6), verify `error: nil` in success hash of `execution_status` (line 100). Fix any that don't match spec.
- [ ] `app/controllers/concerns/error_handling.rb`: Add `rescue_from PiManager::CliHelper` (or custom errors) that renders a 502 JSON error with the CLI's stderr. Add `rescue_from ArgumentError` for validation failures (e.g., blank reject reason). Keep existing `StandardError` rescue as fallback.
- [ ] `app/controllers/application_controller.rb`: Confirm `protect_from_forgery with: :null_session, if: -> { request.format.json? }` is present (currently line 8 — confirm).

#### Frontend Work Items
N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | ErrorHandling concern renders JSON error for CliHelper failures | 502 status with error key in JSON |
| Unit | ErrorHandling concern renders JSON error for ArgumentError | 422 status with error key in JSON |
| Unit | Verify cli_helper.rb uses StandardError not bare rescue | No SyntaxError/Exception caught |

### Verification Criteria
- [ ] `rescue` in cli_helper.rb specifies `StandardError` (not bare `rescue`)
- [ ] `keyword_init: true` present on Result Struct
- [ ] `error: nil` present in execution_status success hash
- [ ] `render_json_error` and `render_json_success` methods exist on ErrorHandling
- [ ] CliHelper errors (timeout, ENOENT, StandardError) are rescued with 502

---

## Milestone 2: Controllers (ExecutionsController + PiInstancesController)

**Intent:** Wire both controllers to CliHelper with all specified actions (HTML + JSON), replacing NotImplementedError stubs. No views exist yet so HTML actions need basic templates.

### Implementation

#### Backend Work Items
- [ ] `app/controllers/executions_controller.rb`: Replace all `NotImplementedError` raises with real implementations:
  - `index` — `@executions = cli_helper.executions`, `@stats = stats_from_executions(@executions)`. Renders HTML.
  - `list` — `render json: cli_helper.executions` (JSON array)
  - `show` — `@execution = cli_helper.execution_status(params[:id])`. Renders HTML.
  - `status` — `render json: cli_helper.execution_status(params[:id])` (JSON single)
  - `logs` — `@logs = cli_helper.logs(params[:id])`. Renders `text/plain` or HTML with `<pre>`. If Turbo Frame, render partial.
  - `approve` — POST. Call `cli_helper.approve(params[:id])`, render JSON success/error.
  - `reject` — POST. Validate reason presence, call `cli_helper.reject(params[:id], params[:reason])`, render JSON success/error. Return 422 on blank reason.
  - Add `before_action :set_cli_helper` private method.
- [ ] `app/controllers/pi_instances_controller.rb`: Replace `NotImplementedError` raises:
  - `index` — `@projects = cli_helper.projects`. Renders HTML.
  - `show` — `@project = cli_helper.projects.find { ... }`. Renders HTML. Return 404 if not found.
  - Add `before_action :set_cli_helper` private method.
- [ ] `app/views/executions/index.html.erb`: Basic table of executions with status dots, commands, and links to show/logs/approve/reject.
- [ ] `app/views/executions/show.html.erb`: Detail view of a single execution with all fields from execution_status.
- [ ] `app/views/executions/logs.html.erb`: Pre-formatted log output wrapped for Turbo Frame.
- [ ] `app/views/pi_instances/index.html.erb`: Basic table of projects/pi instances.
- [ ] `app/views/pi_instances/show.html.erb`: Detail view of a single project.

#### Frontend Work Items
N/A (server-rendered ERB views, no JavaScript changes needed)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Integration | GET /executions returns HTML with execution list | 200, renders index template |
| Integration | GET /executions/list returns JSON array | 200, JSON array of executions |
| Integration | GET /executions/:id/status returns JSON object | 200, JSON with id/status/command keys |
| Integration | POST /executions/:id/approve returns JSON success | 200, `{ success: true }` |
| Integration | POST /executions/:id/reject with blank reason | 422, JSON error |
| Integration | GET /pi_instances returns HTML | 200, renders index template |

### Verification Criteria
- [ ] `rails routes` shows all 10 routes resolving to controller actions
- [ ] `GET /executions` returns HTML with executions table
- [ ] `GET /executions/list` returns JSON array
- [ ] `GET /executions/:id/status` returns JSON object with id, status, command
- [ ] `GET /executions/:id/logs` returns log content
- [ ] `POST /executions/:id/approve` returns JSON success
- [ ] `POST /executions/:id/reject` with reason returns JSON success
- [ ] `POST /executions/:id/reject` with blank reason returns 422 JSON error
- [ ] `GET /pi_instances` returns HTML with projects table
- [ ] `GET /pi_instances/:id` returns HTML with project details
- [ ] No `NotImplementedError` in any controller action

---

## Milestone 3: Controller Tests

**Intent:** Write comprehensive controller tests for all actions using mocked CliHelper. Tests verify HTTP status codes, JSON shapes, error handling, and view rendering.

### Implementation

#### Backend Work Items
- [ ] `test/controllers/executions_controller_test.rb`: Write tests for all 8 actions:
  - `index` — asserts successful HTML response, @executions assigned, @stats assigned
  - `list` — asserts JSON array response
  - `show` — asserts HTML response with execution details
  - `status` — asserts JSON object with correct keys
  - `logs` — asserts text response with log content
  - `approve` — asserts JSON success on mock successful approve
  - `approve` — asserts JSON error on mock failed approve
  - `reject` — asserts JSON success with reason
  - `reject` — asserts 422 on blank reason
  - `reject` — asserts 422 on too-long reason
- [ ] `test/controllers/pi_instances_controller_test.rb`: Write tests for both actions:
  - `index` — asserts HTML response with projects
  - `show` — asserts HTML response with project details
  - `show` — asserts 404 for unknown project
- [ ] Mock `PiManager::CliHelper` methods using `Minitest::Mock` or `stub` to avoid real CLI calls
- [ ] Leverage existing private helper patterns in `test_helper.rb` if needed

#### Frontend Work Items
N/A

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Unit | ExecutionsController#index renders HTML | Response 200, assigns @executions |
| Unit | ExecutionsController#list returns JSON | Response 200, JSON array |
| Unit | ExecutionsController#approve success | Response 200, `{ success: true }` |
| Unit | ExecutionsController#approve failure | Response 502, `{ error: "..." }` |
| Unit | ExecutionsController#reject validation | Response 422, `{ error: "..." }` |
| Unit | PiInstancesController#index renders HTML | Response 200, assigns @projects |
| Unit | PiInstancesController#show not found | Response 404 |

### Verification Criteria
- [ ] `rails test test/controllers/` passes all tests
- [ ] All controller actions have at least one test case
- [ ] Error paths tested: CLI failure, blank reason, not found
- [ ] Mocked CliHelper means tests run without actual CLI binary
