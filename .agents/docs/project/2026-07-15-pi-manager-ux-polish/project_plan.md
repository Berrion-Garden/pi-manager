# Project Plan: 2026-07-15-pi-manager-ux-polish

## Hypotheses Considered

### Hypothesis 1: Single-pass sequential sweep
Tackle all 10 issues in one monolithic pass, working file-by-file through templates, JS controllers, CSS, and tests. Risk: large surface area makes debugging hard — if a single change breaks something, isolating the cause requires bisecting the entire commit.

### Hypothesis 2: Feature-grouped milestones (selected)
Group issues by component responsibility into 4 milestones: (1) template cleanup + nav fixes, (2) fleet controller improvements, (3) card controller in-place updates, (4) CSS polish + skeleton UI. Each milestone touches a boundary-separated set of files with independent verifiability.

### Hypothesis 3: All-JS-then-all-template
Split by file type — all JS controller changes first, then all template/CSS changes, then tests. Risk: JS controller changes (especially card_controller in-place updates) are coupled to the HTML structure produced by card_renderer.js and should be verified together with the templates they affect.

### Hypothesis 4: Dependency-ordered by risk
Start with the lowest-risk, highest-visibility changes first (nav fixes, Hello World removal) to build momentum, then escalate to higher-risk JS refactors (card in-place update, fleet listener cleanup). Risk: forces a serial execution that could overrun time budget.

### Selected: Hypothesis 2

Feature grouping respects Stimulus controller boundaries (fleet vs card vs launch), keeps each milestone completable in a single development pass, and allows parallel work. The milestones are ordered: M1 (template cleanup) runs first because it establishes baseline correctness; M2, M3, M4 are independent of each other and can follow in any order.

---

## Milestone 1: Template Cleanup & Nav Fixes

**Intent:** Remove the Hello World scaffolding, fix the "New Task" nav link to scroll to the launch form instead of opening the gate modal, and add a "New Task" nav link to both instance pages. This is the lowest-risk milestone and establishes a clean baseline.

### Implementation

#### Backend Work Items
- N/A (all template changes)

#### Frontend Work Items
- [ ] `app/views/executions/index.html.erb`: Change "New Task" nav link from `click->fleet#openGateManager` to `click->fleet#scrollToLaunch`; remove the `<div data-controller="hello" ...>` line
- [ ] `app/javascript/controllers/fleet_controller.js`: Add `scrollToLaunch()` method that finds the launch form container (`[data-controller="launch"]`) and calls `.scrollIntoView({ behavior: 'smooth', block: 'center' })`, then focuses the command select (`[data-launch-target="command"]`)
- [ ] `app/javascript/controllers/hello_controller.js`: DELETE file
- [ ] `app/views/pi_instances/index.html.erb`: Add `<%= link_to "New Task", executions_path, ... %>` nav link alongside Dashboard/Instances links
- [ ] `app/views/pi_instances/show.html.erb`: Add `<%= link_to "New Task", executions_path, ... %>` nav link in the header
- [ ] `test/system/executions_flow_test.rb`: Remove the "greeting displays on dashboard" test (lines 77-80)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | Dashboard loads without Hello World | No "Hello World!" text on page |
| System | Click "New Task" on dashboard | Page scrolls smoothly to launch form, command select is focused |
| System | Click "New Task" on instances index | Navigates to dashboard root, launch form visible |
| System | Click "New Task" on instance show | Navigates to dashboard root, launch form visible |
| System | "Greeting displays" test removed | Full test suite passes |

### Verification Criteria
- [ ] `hello_controller.js` file deleted, no imports reference it
- [ ] Dashboard page has no "Hello World!" text
- [ ] "New Task" link on dashboard scrolls to launch form and focuses command select
- [ ] Both instance pages have "New Task" link that navigates to dashboard root
- [ ] All system and controller tests pass (`bin/rails test test/system/executions_flow_test.rb test/controllers/executions_controller_test.rb`)

---

## Milestone 2: Fleet Controller Improvements

**Intent:** Add Escape key to close the gate modal, convert gate modal approve/reject to AJAX (fetch) calls, fix event listener cleanup in `disconnect()`, and implement the `scrollToLaunch` method (if not done in M1). This makes the fleet controller robust and the gate modal modern.

### Implementation

#### Backend Work Items
- N/A

#### Frontend Work Items
- [ ] `app/javascript/controllers/fleet_controller.js`:
  - Add `scrollToLaunch()` method (only if not added in M1)
  - In `openGateManager()`: add `keydown` listener on `document` that calls `closeGateManager()` on Escape; store handler reference as `this._escapeHandler`
  - In `disconnect()`: remove the Escape keydown listener using stored reference
  - In `loadGates()`: replace `<form>` HTML with buttons that use `data-action` for approve/reject; build `fetch`-based approve and reject methods on the fleet controller
    - `approveGate(event)`: POST to `/executions/:id/approve`, on success remove the gate DOM element from the list, update gate badge count, dispatch `cards:updated`; on failure show inline error
    - `rejectGate(event)`: POST to `/executions/:id/reject` with reason from a nearby input, on success remove gate from list; on failure show inline error
  - In `disconnect()`: also remove the `cards:updated` event listener — store the handler reference from `startPolling()` (note: currently the listener is in `filter_controller.js`, but fleet controller dispatches the event; the fleet controller does not listen for it, so this applies only to confirming the filter controller handles its own cleanup — actual cleanup needed is for the Escape handler)
  - Add `removeGateElement(gateId)` helper: remove the gate DOM element from gateList, decrement gateCountTarget, and if no gates remain, show "no open gates" message
- [ ] `app/views/executions/_gate_manager_modal.html.erb`: Remove the `<form>` elements in the initial "Loading gates..." state (no changes needed — gates are dynamically rendered by JS; the initial state just shows loading text)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Integration | Approve gate via AJAX | POST returns 200, gate removed from modal, gate count decremented |
| Integration | Reject gate via AJAX | POST returns 200 with reason, gate removed from modal |
| Integration | Escape key closes modal | Keydown on Escape calls closeGateManager, modal hidden |
| System | Gate modal opens/closes | Clicking Gates button and Escape both work |
| Controller | approve/reject endpoints return JSON | Existing controller tests still pass |

### Verification Criteria
- [ ] Pressing Escape closes the gate manager modal
- [ ] Approving a gate in the modal sends a `fetch` POST (no full page reload)
- [ ] Rejecting a gate with a reason sends a `fetch` POST (no full page reload)
- [ ] Successfully approved/rejected gates are removed from the modal DOM
- [ ] Gate badge count updates when gates are approved/rejected
- [ ] `disconnect()` cleans up both the Escape keydown listener and polling timer
- [ ] All controller tests for approve/reject still pass

---

## Milestone 3: Card Controller In-Place Updates

**Intent:** Replace `window.location.reload()` in `card_controller.js` with in-place DOM updates that change the card's visual state (dot color, badge text, button visibility) without a full page reload. This eliminates the jarring full-page refresh after every approve/reject/cancel action on the dashboard.

### Implementation

#### Backend Work Items
- N/A

#### Frontend Work Items
- [ ] `app/javascript/controllers/card_controller.js`:
  - In `approve()`: on success, update card's `dataset.cardStatusValue` to `"running"`, dataset.status to `"running"`, swap dot class to `dot-running` and add `status-dot-pulse`, swap badge class/text to `"Running"`, update `badgeColors` class, hide approve/reject buttons, show cancel button (if not present), dispatch `cards:updated` event, and call `showMessage("Approved ✓", ...)` — remove the `setTimeout` + `window.location.reload()`
  - In `reject()`: on success, update status to `"failed"`, dot to `dot-failed`, badge to `"Failed"`, hide approve/reject/cancel buttons, dispatch `cards:updated`, call `showMessage("Rejected", ...)` — remove reload
  - In `cancel()`: on success, update status to `"cancelled"`, dot to `dot-cancelled`, badge to `"Cancelled"`, hide cancel/approve/reject buttons, dispatch `cards:updated`, call `showMessage("Cancelled", ...)` — remove reload
  - Add `updateCardStatus(element, newStatus)` helper: swaps dot class (remove all `dot-*`, add correct one), swaps badge class and text (remove all `badge-*`, add correct one), updates `dataset.cardStatusValue` and `dataset.status`, toggles `status-dot-pulse` class based on `newStatus === "running"`
  - Add `updateCardActions(element, newStatus)` helper: shows/hides action buttons based on new status
  - On `showMessage()`: after 2s timeout, remove the flash message element (already done — ensure `remove()` is called rather than just `hidden`)
- [ ] `app/javascript/controllers/card_renderer.js`: No changes required — the card HTML structure is already well-built with data attributes; the in-place update code in card_controller targets the same selectors

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | Card approve updates in-place | No page reload; dot becomes green pulsing, badge says "Running" |
| System | Card reject updates in-place | No page reload; dot becomes red, badge says "Failed" |
| System | Card cancel updates in-place | No page reload; dot becomes gray, badge says "Cancelled" |
| System | `cards:updated` event fires after in-place update | Filter controller re-applies filters, card stays visible or hides correctly |

### Verification Criteria
- [ ] After approving a gate card, the card updates its visual state WITHOUT a page reload
- [ ] After rejecting a gate card, the card updates its visual state WITHOUT a page reload
- [ ] After cancelling a running card, the card updates its visual state WITHOUT a page reload
- [ ] The `cards:updated` custom event fires after each in-place update
- [ ] Flash/status messages appear and auto-remove after 2-3 seconds
- [ ] All controller tests for approve/reject/cancel still pass

---

## Milestone 4: CSS Polish & Loading Skeletons

**Intent:** Make card action buttons always visible on touch devices (mobile), add a `@media (hover: hover)` query for desktop hover behavior, add skeleton card placeholders during initial dashboard load, and add the CSS for the skeleton animation.

### Implementation

#### Backend Work Items
- N/A

#### Frontend Work Items
- [ ] `app/assets/stylesheets/application.css`:
  - Change `.execution-card .card-actions` to `opacity: 1` always
  - Wrap the hover lift effect in `@media (hover: hover)`:
    ```css
    .execution-card .card-actions {
      opacity: 1;
      transition: transform 0.2s ease;
    }
    @media (hover: hover) {
      .execution-card .card-actions {
        opacity: 1;
        transform: translateY(0);
      }
      .execution-card:hover .card-actions {
        transform: translateY(-2px);
      }
    }
    ```
  - Add `.skeleton-card` styles: pulsing animation (`@keyframes skeleton-pulse`), gray background (`bg-slate-800`), rounded corners, height matching real cards (~180px)
  - Add `@keyframes skeleton-pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 0.7; } }`
  - Respect `prefers-reduced-motion` for skeleton animation
- [ ] `app/javascript/controllers/fleet_controller.js`:
  - In `connect()`: before calling `this.refresh()`, call a new `showSkeletons()` method that inserts 6 skeleton placeholder cards into the grid
  - Add `showSkeletons()`: creates 6 `<div class="skeleton-card ...">` elements and appends them to `gridTarget`
  - In `refresh()`: after receiving data and before replacing grid.innerHTML, skeleton cards are naturally replaced by real cards (no explicit removal needed since `grid.innerHTML = cardsHtml` overwrites them)
  - Add `hideSkeletons()`: no-op since refresh replaces content; added for clarity/convention

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Manual | Dashboard loads on mobile viewport | Card action buttons (Logs, Details, Approve/Reject) are visible immediately, no hover required |
| Manual | Dashboard loads on desktop | Card action buttons are visible; slight lift effect on hover |
| Manual | Initial dashboard load (slow network) | Skeleton cards appear briefly, then are replaced by real cards |
| System | Dashboard still renders correctly | All existing system tests pass |

### Verification Criteria
- [ ] Card action buttons are always visible (opacity: 1) — no hover needed to see them
- [ ] On desktop with hover support, buttons have a subtle lift animation on hover
- [ ] On touch devices, buttons are always visible (no flash of invisible buttons)
- [ ] Skeleton card placeholders appear during initial load and are replaced by real cards
- [ ] `prefers-reduced-motion` disables skeleton animation
- [ ] All system tests pass
