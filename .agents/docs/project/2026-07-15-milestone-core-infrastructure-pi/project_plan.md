# Project Plan: 2026-07-15-milestone-core-infrastructure-pi

## Hypotheses Considered

### Hypothesis 1: Sequential bottom-up
Install Gemfile/Tailwind first, then CLI helper, then routes/controllers, then JS bootstrap. Safe but serial — each step waits on the prior even though several components have no real dependency on each other.

### Hypothesis 2: Two parallel tracks (frontend infra + backend infra)
Split into two independent milestones: Frontend (Gemfile, Tailwind, Importmap, JS bootstrap, Layout) and Backend (CLI Helper, Routes, Controllers, Helper). These tracks have zero real dependencies on each other — the layout references a stylesheet tag that exists before Tailwind is installed, and controllers don't need JS. Doubles throughput.

### Hypothesis 3: Three granular milestones
M1: Gemfile + Tailwind (dependency foundation). M2: CLI Helper + JS bootstrap (independent components). M3: Routes + Controllers + Layout + Helper (wiring). Finer-grained but creates artificial ordering between M1→M3 that isn't needed.

### Selected: Hypothesis 2
Frontend infrastructure and backend infrastructure are genuinely independent workstreams. The layout doesn't need controllers to exist; CLI helper doesn't need Tailwind. Executing them in parallel is the most efficient approach. The only cross-cutting concern is that `tailwindcss-rails` gem installation creates files that both tracks may touch — but that happens in the frontend track and the backend track doesn't touch those files.

---

## Milestone 1: Frontend Infrastructure Bootstrap

**Intent:** Set up the CSS pipeline (Tailwind), JavaScript pipeline (Importmap + Stimulus + Turbo), and application layout so the app has a rendered dark-themed shell regardless of what controllers exist.

### Implementation

#### Backend Work Items
- [ ] **Gemfile**: Add `gem "tailwindcss-rails"` to the main group, run `bundle install`
- [ ] Run `rails tailwindcss:install` — this creates `config/tailwind.config.js`, `app/assets/tailwind/application.css`, updates `app/assets/stylesheets/application.css`, and creates `Procfile.dev`
- [ ] **config/importmap.rb**: Create with pins for `@hotwired/turbo-rails`, `@hotwired/stimulus`, `stimulus-autoloader` (`@hotwired/stimulus-autoloader`), and `controllers/application`
- [ ] **bin/dev**: Update to use foreman-style `Procfile.dev` (the `tailwindcss:install` generator may already handle this)

#### Frontend Work Items
- [ ] **app/javascript/application.js**: Create entry point with `import "@hotwired/turbo-rails"` and `import "controllers"`
- [ ] **app/javascript/controllers/index.js**: Create Stimulus manifest that eager-loads `./**/*_controller.js`
- [ ] **app/javascript/controllers/application.js**: Create Stimulus application instance (`import { Application } from "@hotwired/stimulus"`)
- [ ] **app/views/layouts/application.html.erb**: Add dark theme body classes (`bg-slate-950 text-slate-100`), Tailwind stylesheet tag, and Stimulus importmap tags (`javascript_importmap_tags`, `stimulus_importmap_tags`)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Manual | `bin/dev` boots without JS errors in console | No 404s, no TypeError |
| Manual | Page renders with dark background (bg-slate-950) | Body has correct background color |
| Manual | Tailwind utility classes work on a test element | `text-red-500` renders red text |

### Verification Criteria
- [ ] `bin/dev` starts without JavaScript console errors
- [ ] Browser shows dark-themed background (`bg-slate-950`)
- [ ] `javascript_importmap_tags` and `stimulus_importmap_tags` render in page source
- [ ] Tailwind CSS compiles (check for `tailwindcss` process in `Procfile.dev` output)

---

## Milestone 2: Backend Infrastructure (CLI Helper, Routes, Controllers, Helpers)

**Intent:** Create the `PiManager::CliHelper` module that wraps `bob_26` CLI interactions, define all application routes, implement stub controllers for every route, and create the executions helper with status formatting utilities.

### Implementation

#### Backend Work Items
- [ ] **lib/pi_manager/cli_helper.rb**: Create `PiManager::CliHelper` module with:
  - `cli_path` class accessor (default `"bob_26"`)
  - `execute(command, *args)` — runs `<cli_path> <command>` via `Open3.capture3`, returns struct with `stdout`, `stderr`, `status` (exitstatus), and `success?`
  - `executions` — parses `bob_26 executions` output into array of hashes with keys: `id`, `status`, `command`, `project`, `timestamp`, `graph_name`, `working_directory`, `active_node` (regex-based, robust)
  - `execution_status(id)` — runs `bob_26 execution status <id>`, parses into hash
  - `approve(id)` — runs `bob_26 execution approve <id>`, returns result struct
  - `reject(id, reason)` — runs `bob_26 execution reject <id> <reason>`, returns result struct
  - `logs(id)` — runs `bob_26 execution logs <id>`, returns stdout text
  - `projects` — parses `bob_26 projects` into array of hashes with keys: `name`, `path`, `execution_count`, `latest_status`
  - `doctor` — runs `bob_26 doctor`, returns stdout text
  - All methods rescue `Errno::ENOENT` (CLI not found) and `Open3` errors gracefully, returning error structs
- [ ] **config/routes.rb**: Define RESTful routes:
  - `resources :executions, only: [:index]` with collection routes `list`, `status`, `logs` and member routes `approve`, `reject`
  - `resources :pi_instances, only: [:index, :show]`
  - `root "executions#index"`
- [ ] **app/controllers/executions_controller.rb**: Stub controller with all actions (`index`, `list`, `status`, `logs`, `approve`, `reject`) — each renders minimal plain text or empty JSON matching its purpose
- [ ] **app/controllers/pi_instances_controller.rb**: Stub controller with `index` and `show` — same stub pattern
- [ ] **app/helpers/executions_helper.rb**: Create helper with:
  - `status_dot_class(status)` — returns Tailwind color class string
  - `status_label(status)` — human-readable status mapping
  - `format_timestamp(ts)` — wraps `time_ago_in_words` with nil guard
  - `stats_from_executions(executions)` — computes `{ gates, errors, running, total }` hash from executions array

#### Frontend Work Items
- N/A (all backend work)

### Testing
| Test Type | What to Test | Expected Result |
|-----------|-------------|-----------------|
| Manual | `rails routes` shows all defined routes | 8+ routes visible including root, executions, pi_instances |
| Manual | `rails console` → `PiManager::CliHelper` loads | Module is accessible, constants resolve |
| Manual | `PiManager::CliHelper.cli_path` returns `"bob_26"` | Default value present |
| Manual | `PiManager::CliHelper.execute("help")` is callable | No `NameError`, graceful handling if `bob_26` absent |
| Unit | TBD — `test/lib/pi_manager/cli_helper_test.rb` | Parsing methods handle edge cases |
| Unit | TBD — `test/helpers/executions_helper_test.rb` | Status mapping and stats computation correct |

### Verification Criteria
- [ ] `rails routes` outputs all expected routes (`executions#index`, `executions#list`, `executions#status`, `executions#logs`, `executions#approve`, `executions#reject`, `pi_instances#index`, `pi_instances#show`, root → `executions#index`)
- [ ] `PiManager::CliHelper` constant resolves in `rails console` without error
- [ ] GET `/executions` returns a 200 response (stub)
- [ ] GET `/pi_instances` returns a 200 response (stub)
- [ ] All CliHelper methods exist and are callable (gracefully handle missing `bob_26` binary)
