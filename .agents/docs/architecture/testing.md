# Testing Strategy

## Overview

Test suite uses **Minitest** with **parallel execution** (workers: `:number_of_processors`). Final count: **124 tests, 383 assertions, 0 failures** (80 unit + 44 system).

## Test Files

### Unit Tests

| File | Tests | Coverage Area |
|------|-------|---------------|
| `test/lib/pi_manager/cli_helper_test.rb` | ~32 | CLI parsing, caching, error handling, cancel/launch |
| `test/helpers/executions_helper_test.rb` | ~16 | Status dot/badge/label mappings |
| `test/controllers/executions_controller_test.rb` | ~18 | All controller actions (HTML + JSON) |
| `test/controllers/pi_instances_controller_test.rb | — | Instance listing/detail |
| `test/services/execution_stats_service_test.rb` | — | Stats aggregation |

### System Tests

| File | Tests | Coverage Area |
|------|-------|---------------|
| `test/system/executions_flow_test.rb` | ~10 | Dashboard UI, navigation, empty states |
| `test/system/detail_pages_test.rb` | — | Execution detail pages |

## Stubbing Policy

### CLI Mocking

- **CliHelper tests**: Stub `Open3.capture3` at the singleton method level. Helper methods: `stub_open3`, `stub_open3_raise`, `stub_open3_and_capture_args`.
- **Controller tests**: Stub `PiManager::CliHelper.new` via `define_singleton_method(:new)`. Yields a mock object that the test configures with `define_singleton_method` for each method.
- **Cache tests**: Use `Minitest::Mock` with `expect(:read)` and `expect(:write)` to verify cache key names, TTL values, and cache hit/miss behavior.

### Cache in Tests

The test environment uses `:null_store` for `Rails.cache`, which bypasses caching entirely for functional tests. Cache-specific tests inject mock caches via the `cache:` constructor parameter.

## Test Helper Configuration

- `ENV["RAILS_ENV"] = "test"`
- Parallel execution enabled
- Fixtures loaded (though no database tables exist, so fixtures are effectively empty)

## Notable Test Additions (M4)

- **7 cache tests**: Key name verification, cli_path discriminator, TTL values, cache hit behavior, accessor override.
- **4 cancel/launch tests**: Success and failure paths for cancel and launch operations.
