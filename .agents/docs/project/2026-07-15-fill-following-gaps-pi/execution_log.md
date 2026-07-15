# Execution Log: 2026-07-15-fill-following-gaps-pi

## Milestone 1: Health Indicator (FR-1)
- Status: COMPLETE
- Attempt: 1
- Summary: Added health dot to dashboard header in fleet_controller.js and executions/index.html.erb. Dot shows green (emerald) on successful fetch, red with pulse animation on fetch failure.
- Test Results: PASS — 75 unit tests, 44 system tests, 0 failures, 0 errors
- Commit: ccbd983

## Milestone 2: Instance Detail Improvements (FR-9)
- Status: COMPLETE
- Attempt: 1
- Summary: Updated pi_instances_controller#show to match by :id in addition to :name, added filtered @executions. Added Instance ID card, Active Execution panel with cancel and view-logs actions, and filtered execution history on show page.
- Test Results: PASS — 75 unit tests, 44 system tests, 0 failures, 0 errors
- Commit: ccbd983

## Milestone 3: Cancel via Stimulus (FR-10)
- Status: COMPLETE
- Attempt: 1
- Summary: Replaced form-based cancel buttons (button_to/<form>) with Stimulus data-action buttons using card#cancel in _execution_card.html.erb, show.html.erb, and fleet_controller.js buildCardHtml. Added card_controller.js.
- Test Results: PASS — 75 unit tests, 44 system tests, 0 failures, 0 errors. System test assertions updated in 36f5bd4 for new data-action button structure.
- Commit: ccbd983 (test fixes: 36f5bd4)

## Milestone 4: Launch Form — Pass Directory from Instance
- Status: COMPLETE
- Attempt: 1
- Summary: Added data-directory attributes to instance select options in _launch_task_form.html.erb, added hidden directory field to form. Updated launch_controller.js submit() to read data-directory and append to FormData.
- Test Results: PASS — 75 unit tests, 44 system tests, 0 failures, 0 errors
- Commit: ccbd983

## Milestone 5: Remediation — Review Feedback Fixes
- Status: PENDING
- Attempt: 0
- Summary: Addresses critical and major fixes identified during review
- Test Results:
- Commit:

### Review Findings
- **Critical:** `execution_stats_service.rb` GATE_STATUSES contains placeholder value `"gates"` instead of real CLI status values
- **Critical:** `pi_instances_controller.rb` find block missing `p[:id] == params[:id]` match
- **Major:** `fleet_controller.js` needs refactoring — split buildCardHtml, extract matchesFilter, target 200 lines
- **Major:** `executions_helper.rb` has unused `stats_from_executions` method
- **Major:** `error_handling.rb` has unused `render_json_error` and `render_json_success` methods
- **Major:** `pi_instances_controller.rb` calls `@cli_helper.projects` twice
- **Major:** `executions_controller.rb` uses bare `rescue []` instead of explicit rescue
- **Major:** `fleet_controller.js` lacks exponential backoff on consecutive failures
- **Major:** `card_controller.js` uses `console.error` instead of visible error element
- **Major:** `executions_controller_test.rb` missing Turbo Stream code path coverage
- **Major:** `Gemfile.lock.bak` stale file needs deletion
