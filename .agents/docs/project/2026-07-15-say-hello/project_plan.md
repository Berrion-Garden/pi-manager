# Project Plan: 2026-07-15-say-hello

## Hypotheses Considered

### Hypothesis 1: Wire existing hello Stimulus controller to root page
The `hello_controller.js` already exists and is registered via Stimulus auto-loading. Adding a `data-controller="hello"` element to the root page (`executions/index`) activates it on page load, displaying "Hello World!" — one file changed, zero new code.

### Hypothesis 2: Create a "/hello" route with a dedicated Rails controller and view
Add a new route, a `HelloController` (Rails), and an ERB view. More ceremony than warranted — three files created when we already have a functioning hello mechanism.

### Hypothesis 3: Use I18n with the existing `hello` locale key
The `en.yml` already defines `hello: "Hello world"`. Add `<%= t("hello") %>` somewhere in a view. Relies on Rails I18n, but the Stimulus approach is already in place and more idiomatic for this project's Hotwire stack.

### Selected: Hypothesis 1
The hello Stimulus controller already exists, is auto-registered, and works — it's just not wired to any element. Adding `data-controller="hello"` to an element on the root page is a one-change activation. No new code, no new routes, no new views. The architecture doc explicitly notes it as "Default Rails stub (unused)" — this plan makes it used with minimal ceremony.

Key assumption: the hello controller's behavior ("Hello World!") is acceptable as-is. If a different message is desired, that's a trivial change to `connect()`.

---

## Milestone 1: Activate Hello Controller on Root Page

**Intent:** Wire the existing (but unused) `hello_controller.js` Stimulus controller to the root page so it displays "Hello World!" on dashboard load. Adds a system test to verify the greeting appears.

### Implementation

#### Backend Work Items
- N/A

#### Frontend Work Items
- [ ] **app/views/executions/index.html.erb**: Add a `<div data-controller="hello">` element in the main content area (e.g., after the header, before the stats bar). This triggers the existing `hello_controller.js` `connect()` method which sets `textContent = "Hello World!"`.
- [ ] **test/system/executions_flow_test.rb**: Add a system test that visits the root path and asserts the hello greeting is visible.

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| System | `test_greeting_displays_on_dashboard` — visit root, assert page.has_content?("Hello World!") | Pass: "Hello World!" visible on dashboard |

### Verification Criteria
- [ ] `bundle exec rails test test/system/executions_flow_test.rb` exits with 0 failures (existing tests + new greeting test all pass)
- [ ] Manual: navigate to root path — "Hello World!" is visible on the dashboard page
- [ ] Manual: check browser console — no JS errors related to hello_controller
