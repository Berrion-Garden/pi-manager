# Pi Agent Manager — Requirements

## Product Vision
Pi Agent Manager is a browser-based control panel for developers who run Pi AI coding assistant agents locally. Instead of using the `bob_26` CLI, users can view all Pi instances, monitor running executions in real time, approve or reject gated tasks, launch new agent tasks, and review logs — all from a single dark-themed dashboard that stays current through live polling.

## User Roles

| Role | Description |
|------|-------------|
| Developer | Primary user who runs Pi agents locally, monitors their progress, manages gates, launches tasks, and reviews logs |

## Functional Requirements

### FR-1: View Pi Server Health
**As a** developer, **I want** to see whether the Pi web server is running and healthy, **so that** I know the system is available before attempting any operations.

**Acceptance Criteria:**
- The dashboard displays a health indicator (healthy/degraded/unreachable)
- Health status updates automatically on page load
- When unhealthy, the dashboard shows an error message indicating the Pi server is not responding

**Edge Cases:**
- Pi server is not running at all
- Pi server is running but unresponsive (timeout)
- Pi server health endpoint returns unexpected response format

---

### FR-2: View Pi Instances Overview
**As a** developer, **I want** to see a list of all registered Pi instances (projects), **so that** I can understand what projects are connected to my Pi server.

**Acceptance Criteria:**
- Each instance displays: project name, file system path, execution count, and latest execution status
- Instances are loaded live from the Pi server (not cached)
- Instances can be refreshed manually
- Clicking an instance navigates to the instance detail page

**Edge Cases:**
- No instances registered (empty state shown)
- Instance path is very long (truncated with tooltip)
- An instance has no executions yet

---

### FR-3: View All Executions Dashboard
**As a** developer, **I want** to see all running and recent executions across every Pi instance in one place, **so that** I can monitor everything at a glance.

**Acceptance Criteria:**
- All executions are displayed as cards showing: status indicator (colored dot), instance name, command type, elapsed time
- Status colors: running = emerald, failed = red, awaiting_input = violet, pending = amber, completed = static emerald, cancelled = slate
- Running status dots pulse with animation (respects reduced-motion preference)
- The dashboard auto-refreshes every 5 seconds
- A stats bar shows counts: total, running, awaiting_input (gates), failed

**Edge Cases:**
- No executions exist (empty state shown)
- Many executions (scrollable or paginated)
- An execution's status changes between polls
- Elapsed time reaches very large values (displayed in hours)

---

### FR-4: Filter and Search Executions
**As a** developer, **I want** to filter executions by status and search by name or command, **so that** I can find the execution I care about quickly.

**Acceptance Criteria:**
- Status filter dropdown lets me show only specific statuses (all, running, failed, awaiting_input, pending, completed, cancelled)
- Search input filters by instance name, command, or project name
- Filters can be combined (status + search)
- Results update immediately as filters change

**Edge Cases:**
- No results match current filters (empty state shown)
- Search with special characters
- Filter applied while auto-refresh is updating data

---

### FR-5: View Execution Detail
**As a** developer, **I want** to see detailed information about a specific execution including its logs, **so that** I can diagnose what the agent is doing.

**Acceptance Criteria:**
- Navigate to execution detail from the executions dashboard or instance detail
- Shows execution metadata: status, command, graph name, project, working directory, elapsed time, active node
- Displays log entries for the execution
- Logs can be refreshed manually
- Cancel button is available for running executions

**Edge Cases:**
- Execution has no log entries yet
- Logs are very long (scrollable container)
- Execution is deleted or no longer exists
- Cancel fails because execution already completed

---

### FR-6: Manage Gates (Approve / Reject)
**As a** developer, **I want** to approve or reject gated executions from the dashboard, **so that** I can control when agents proceed past checkpoints.

**Acceptance Criteria:**
- Executions in `awaiting_input` status display approve and reject actions
- Approving an execution advances it past the gate
- Rejecting opens a feedback input for entering rejection reason
- After approve or reject, the card updates to reflect the new status
- Actions provide visual feedback (success/error message)

**Edge Cases:**
- Gate is resolved by another action while the user is deciding
- Reject without feedback text (button disabled until feedback entered)
- Approve/reject fails due to server error

---

### FR-7: View Gate Manager Modal
**As a** developer, **I want** a centralized modal showing all open gates across all instances, **so that** I can batch-review pending approvals efficiently.

**Acceptance Criteria:**
- A button/link opens the gate manager overlay from the executions dashboard
- Modal lists all `awaiting_input` executions with: agent name, execution ID, command, and a log preview
- Each gate has approve and reject actions within the modal
- Reject shows a feedback textarea inline
- Modal closes automatically when no gates remain
- Modal refreshes its list when opened

**Edge Cases:**
- No gates are open (modal shows empty state)
- Multiple gates from the same instance
- A gate resolves while the modal is open

---

### FR-8: Launch New Task
**As a** developer, **I want** to launch a new Pi agent task from the web interface, **so that** I don't need to use the CLI to start work.

**Acceptance Criteria:**
- A form is available from the dashboard and from the instance detail page
- Form includes: command type selector (chat, research, debug, plan, build, design), target Pi instance selector, and a prompt textarea
- Submitting the form launches the task via the Pi server
- After launch, the user is redirected to the execution detail page for the new task
- Form validation prevents submission with empty prompt or missing instance

**Edge Cases:**
- No instances available to target
- Prompt is extremely long
- Task launch fails (server error, missing directory)
- Instance path does not exist on disk

---

### FR-9: View Pi Instance Detail
**As a** developer, **I want** a focused page for a single Pi instance, **so that** I can manage all activity for that project in one view.

**Acceptance Criteria:**
- Shows instance metadata: name, path, project ID
- Shows active execution panel with status and controls (cancel, view logs)
- Shows execution history for this instance
- Includes a "Launch New Task" form pre-filled with this instance as target
- Links back to the overview dashboard

**Edge Cases:**
- Instance has no active execution
- Instance has no execution history
- Instance is removed from Pi server while viewing its detail page

---

### FR-10: Cancel Execution
**As a** developer, **I want** to cancel a running execution, **so that** I can stop an agent that is stuck or no longer needed.

**Acceptance Criteria:**
- A cancel button is available on execution cards and the execution detail page for running executions
- Clicking cancel stops the execution and updates the status to cancelled
- Visual feedback confirms the cancellation
- Cancel button is hidden or disabled for non-running executions

**Edge Cases:**
- Execution finishes or is cancelled by another means before the user clicks cancel
- Cancel command fails due to server error
- Execution is in a non-cancelable state (already completed/failed)

---

## Non-Functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-1 | Auto-refresh interval for execution data is 5 seconds |
| NFR-2 | Dark theme throughout: bg-slate-950 background, bg-slate-900 cards, slate-800 borders |
| NFR-3 | Responsive layout: 1 column on mobile, 2 on tablet, 3+ on desktop |
| NFR-4 | Animations respect prefers-reduced-motion |
| NFR-5 | All execution data fetched live from the Pi server CLI — no database caching of execution state |
| NFR-6 | Database stores only the Pi instance registry (project name, path, status) |
| NFR-7 | Hover overlays on execution cards reveal action buttons (approve, reject, cancel, view logs) |
| NFR-8 | The application uses Pi-first terminology: "Pi agents", "Pi instances", "Pi executions" — never exposes internal engine names to users |
| NFR-9 | Initial page loads render meaningful content without relying on JavaScript (progressive enhancement) |

## Out of Scope
- Multi-user authentication or role-based access control
- Remote Pi server management (localhost only)
- Execution data persistence or historical analytics
- WebSocket-based real-time updates (polling only)
- Notifications outside the browser
- Mobile-native application (responsive web only)
- Integration with version control systems
- Scheduling or cron-based task launching
- Pi server configuration or administration
