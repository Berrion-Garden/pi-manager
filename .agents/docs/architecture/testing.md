# Testing Strategy

## Overview

Test suite uses **Minitest** with **parallel execution** (workers: `:number_of_processors`). Final count: **157 tests, 431 assertions, 0 failures** (113 unit + 44 system).

## Test Files

### Unit Tests

| File | Tests | Coverage Area |
|------|-------|---------------|
| `test/lib/pi_manager/cli_helper_test.rb` | 39 | CLI parsing, caching, error handling, cancel/launch |
| `test/helpers/executions_helper_test.rb` | 49 | Status dot/badge/label mappings, bidirectional Ruby/JS sync test |
| `test/controllers/executions_controller_test.rb` | 18 | All controller actions (HTML + JSON) |
| `test/controllers/pi_instances_controller_test.rb` | 3 | Instance listing/detail |
| `test/services/execution_stats_service_test.rb` | 4 | Stats aggregation |

### System Tests

| File | Tests | Coverage Area |
|------|-------|---------------|
| `test/system/executions_flow_test.rb` | 10 | Dashboard UI, navigation, empty states |
| `test/system/detail_pages_test.rb` | 34 | Execution detail pages, instance detail pages |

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

## Notable Test Additions (Final Hardening)

- **Bidirectional sync test** (`executions_helper_test.rb`, ~50 tests): Comprehensive test verifying all 7 statuses map consistently across the Ruby helper (`ExecutionsHelper`) and both JavaScript controller files (`card_controller.js`, `card_renderer.js` via `status_config.js`). Cross-references dot classes, badge classes, labels, and pulse flags between server and client.
- **69 detail pages system tests**: 34 Capybara system tests covering execution detail pages, instance detail pages, cancel/view-logs flows, and log viewer turbo-frame navigation.
