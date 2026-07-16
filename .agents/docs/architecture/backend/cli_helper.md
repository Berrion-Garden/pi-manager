# CliHelper (`lib/pi_manager/cli_helper.rb`)

## Purpose

Core wrapper around the `bob_26` CLI tool. Executes subprocess commands, parses structured output, and provides a caching layer to reduce redundant CLI invocations.

## Interface

### Constructor

```ruby
PiManager::CliHelper.new(cli_path: "bob_26", cache: Rails.cache)
```

Both parameters have defaults. The `cache` parameter defaults to `Rails.cache` which is a `:null_store` in the test environment (bypassing cache automatically).

### Methods

| Method | Description | Cache? | Cache Key | TTL |
|--------|-------------|--------|-----------|-----|
| `execute(command, *args)` | Raw subprocess invocation via `Open3.capture3` | No | — | — |
| `executions` | Parse `bob_26 executions` output into array of hashes | Yes | `cli/executions/{cli_path}` | 3s |
| `execution_status(id)` | Parse `bob_26 status {id}` into detail hash | No | — | — |
| `approve(id)` | `bob_26 approve {id}`, returns Result with `.approved` flag | No | — | — |
| `reject(id, reason)` | `bob_26 reject {id} {reason}`, validates reason (max 500 chars) | No | — | — |
| `logs(id)` | `bob_26 logs {id}`, returns Result with stdout | No | — | — |
| `projects` | Parse `bob_26 projects` output into array of hashes | Yes | `cli/projects/{cli_path}` | 10s |
| `project_executions(project_name)` | Filter executions by project name, split into all/active | Yes* | inherits from `executions` | 3s |
| `cancel(id)` | `bob_26 cancel {id}` | No | — | — |
| `launch(command:, prompt:, directory: nil)` | `bob_26 run {command} --prompt {prompt} --directory {dir}` | No | — | — |

*\* Indirect — delegates to cached `executions` method, no separate CLI call.*

## Result Type

`PiManager::CliHelper::Result` is a `Struct` with fields: `stdout`, `stderr`, `status`, `success?`, `id`, `approved`, `rejected`, `reason`. The last four are populated by specific methods (`approve`, `reject`).

## Caching Details

- Cache keys include `cli_path` discriminator (e.g., `cli/executions/bob_26`) to prevent key collisions between different CLI installations.
- Cache reads use `@cache.read(key)` — returns `nil` on miss, triggering a fresh CLI call.
- **CLI failures do NOT cache** — if `execute` returns a failed result, an empty array `[]` is returned directly without writing to cache. This prevents transient CLI errors from being cached and masking the real state.
- Test environment uses `:null_store` by default, so cache is bypassed automatically. Tests can inject mock caches via the `cache:` constructor parameter.

## Security

- **Shell injection prevention:** `Open3.capture3(cli_path, command, *args)` uses array form, never shell strings.
- **Timeout protection:** 30-second `Timeout.timeout` wrapper on all subprocess calls.
- **Error structuring:** ENOENT (CLI not found), timeout, and generic errors are caught and returned as structured Result objects with meaningful stderr messages.
