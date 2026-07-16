# Testing Strategy

## Overview

Test suite uses **Minitest** with **parallel execution**. Final count: **55 tests, 0 failures** across 4 test files:

| Category | File | Tests |
|----------|------|-------|
| Unit | `test/lib/pi_manager/cli_helper_test.rb` | 20 |
| Integration | `test/controllers/extensions_controller_test.rb` | 18 |
| System | `test/system/extensions_flow_test.rb` | 13 |
| Helper | `test/helpers/extensions_helper_test.rb` | 4 |

## Test Files

### Unit Tests — CliHelper (`test/lib/pi_manager/cli_helper_test.rb`)

| Test | Coverage Area |
|------|---------------|
| `lists extensions from pi list output` | Happy-path parsing of `pi list` output |
| `returns empty array on cli error` | ENOENT → empty array (no cache write) |
| `returns empty array on timeout` | Timeout::Error → empty array |
| `install calls pi install` | `execute("install", source)` → `Open3.capture3` stub |
| `remove calls pi remove` | `execute("remove", source)` → `Open3.capture3` stub |
| `update calls pi update` | `execute("update")` with nil target |
| `update with target calls pi update target` | `execute("update", target)` with target |
| `version returns version string` | Happy-path `pi --version` parsing |
| `version returns unknown on failure` | Failure returns "unknown" |
| `extension_stats returns correct counts` | Stats hash from test data |
| `extension_stats returns zeros for empty list` | Stats hash with all zeros |
| `config parses pi config output` | KEY: VALUE parsing |
| `config falls back to settings file when cli fails` | JSON.parse fallback |
| `config returns empty hash when cli and file are unavailable` | Both sources fail → {} |
| `cli_available? returns true when pi is on PATH` | which command succeeds |
| `cli_available? returns false when pi is not on PATH` | which command fails |
| `cli_available? returns true when absolute path is executable` | File.executable? |
| `cli_available? returns false when absolute path is not executable` | File.executable? = false |
| `handles malformed pi list output gracefully` | Parsing error → warning logged, continues |
| `caches extension list` | Two calls → second reads from cache |

> **Note:** Lambda stubs for Timeout::Error and Errno::ENOENT (`stub(method) { |*| raise ... }`) are confirmed correct Minitest behavior — stubbed lambdas are invoked as callables and exceptions are raised inside the stub context.

### Integration Tests — ExtensionsController (`test/controllers/extensions_controller_test.rb`)

| Test | Coverage Area |
|------|---------------|
| `index lists all extensions` | Happy-path index with extensions |
| `index shows empty state` | Empty extensions array → empty state |
| `index shows version badge` | @pi_version rendered in header |
| `index shows stats bar with counts` | @stats rendered correctly |
| `index shows config panel with values` | @config rendered in panel |
| `index shows configuration unavailable when config is empty` | Empty @config → "unavailable" message |
| `show displays extension detail` | Found extension renders detail |
| `show redirects for unknown extension` | Not found → redirect with alert |
| `create installs extension and redirects` | Valid source → install → redirect |
| `create fails without source` | Blank source → redirect with alert |
| `destroy removes extension` | Valid name → remove → redirect |
| `update_extension updates target` | Valid name → update → redirect |
| `create redirects with alert when install fails` | PiExitError → alert |
| `destroy redirects with alert when remove fails` | PiExitError → alert |
| `update_extension redirects with alert when id is blank` | Blank ID → alert "Extension ID is required" |
| `update_extension redirects with alert when update fails` | PiExitError → alert |
| `pi_status returns JSON with version and count` | JSON response verified |
| `index shows error when pi CLI unavailable` | CliNotAvailableError → view banner |

### System Tests — ExtensionsFlow (`test/system/extensions_flow_test.rb`)

| Test | Coverage Area |
|------|---------------|
| `dashboard loads with dark theme and header` | Page loads, dark classes present, header renders |
| `dashboard shows version and stats` | Version badge + stats bar rendered |
| `extension cards render with details and action buttons` | Cards show name, type, source, Remove/Update |
| `empty state renders when no extensions` | "No extensions installed" message |
| `install form submits valid source` | Submit → success → extension appears |
| `install form rejects blank source` | Blank → amber error message |
| `remove button removes extension` | Click Remove → confirm → extension gone |
| `update button updates extension` | Click Update → redirect → success flash |
| `show page displays extension detail` | Detail page renders with type, source, path |
| `show page has back link to index` | Back link goes to /extensions |
| `show page redirects for unknown extension` | Unknown → redirect with alert |
| `dashboard shows config panel` | Config panel rendered with values |
| `dashboard shows cli unavailable error` | CLI unavailable → error banner shown |

### Helper Tests — ExtensionsHelper (`test/helpers/extensions_helper_test.rb`)

| Test | Coverage Area |
|------|---------------|
| `extension_type_badge_class returns npm lg badge` | npm + :lg → blue, rounded-lg, text-sm |
| `extension_type_badge_class returns npm sm badge` | npm + :sm → blue, rounded, text-xs |
| `extension_type_badge_class returns other lg badge` | non-npm + :lg → amber, rounded-lg, text-sm |
| `extension_type_badge_class returns other sm badge` | non-npm + :sm → amber, rounded, text-xs |

## Stubbing Policy

### CLI Mocking

- **CliHelper tests:** Stub `Open3.capture3` at the singleton method level with the return value `[stdout, stderr, OpenStruct]`.
- **Controller tests:** Most tests stub `Open3.capture3` directly. Failure-mode tests stub `PiManager::CliHelper.new` via `define_singleton_method(:new)` with a mock that raises `PiManager::CliHelper::PiExitError`. The `CliNotAvailableError` is tested by stubbing `Open3.capture3` to return a failing status, which causes the `extensions` method to return an empty array, triggering the unavailable state in the view.
- **System tests:** Stub `Open3.capture3` at the class level (rack_test runs in-process, so stubs hold across Capybara sessions).

### OpenStruct Requirement

`require "ostruct"` is present in:
- `test/test_helper.rb` (before `require_relative "../config/environment"`)
- `test/controllers/extensions_controller_test.rb`
- `test/system/extensions_flow_test.rb`

### Parallel Execution

- CliHelperTest: `parallelize(workers: 1)` — single worker to prevent Open3 stub collisions
- ExtensionsControllerTest: `parallelize(workers: 1)` — same reason
- ExtensionsFlowTest: inherits default parallelization from `ApplicationSystemTestCase`
- ExtensionsHelperTest: inherits default parallelization

## Test Helper Configuration

- `ENV["RAILS_ENV"] = "test"`
- Parallel execution enabled (default: `:number_of_processors`)
- `require "ostruct"` before Rails environment boot
- Fixtures loaded (though no database tables exist, so fixtures are effectively empty)