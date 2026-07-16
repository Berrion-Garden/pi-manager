# Testing Strategy

## Overview

Test suite uses **Minitest** with **parallel execution**. Final count: **29 tests, 87 assertions, 0 failures** (19 unit/integration + 10 system).

## Test Files

### Unit & Integration Tests

| File | Tests | Coverage Area |
|------|-------|---------------|
| `test/lib/pi_manager/cli_helper_test.rb` | 8 | CLI parsing, error handling, timeout, install, remove, update, update with target, caching |
| `test/controllers/extensions_controller_test.rb` | 11 | All controller actions: index, empty state, show, show redirect, create, create blank, destroy, update_extension, and 3 failure-mode tests |

### System Tests

| File | Tests | Coverage Area |
|------|-------|---------------|
| `test/system/extensions_flow_test.rb` | 10 | Dashboard UI, extension cards, empty state, install form, remove, update, detail page, back link, unknown redirect |

## Stubbing Policy

### CLI Mocking

- **CliHelper tests**: Stub `Open3.capture3` at the singleton method level with the return value `[stdout, stderr, OpenStruct]`.
- **Controller tests**: Most tests stub `Open3.capture3` directly. Failure-mode tests stub `PiManager::CliHelper.new` via `define_singleton_method(:new)` with a mock that raises `StandardError`.
- **System tests**: Stub `Open3.capture3` at the class level (rack_test runs in-process, so stubs hold across Capybara sessions).

### OpenStruct Requirement

`require "ostruct"` is present in:
- `test/test_helper.rb` (before `require_relative "../config/environment"`)
- `test/controllers/extensions_controller_test.rb`
- `test/system/extensions_flow_test.rb`

### Parallel Execution

- CliHelperTest: `parallelize(workers: 1)` — single worker to prevent Open3 stub collisions
- ExtensionsControllerTest: `parallelize(workers: 1)` — same reason
- ExtensionsFlowTest: inherits default parallelization from `ApplicationSystemTestCase`

## Test Helper Configuration

- `ENV["RAILS_ENV"] = "test"`
- Parallel execution enabled (default: `:number_of_processors`)
- `require "ostruct"` before Rails environment boot
- Fixtures loaded (though no database tables exist, so fixtures are effectively empty)
