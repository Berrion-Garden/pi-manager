# CliHelper (`lib/pi_manager/cli_helper.rb`)

## Purpose

Core wrapper around the `pi` CLI tool. Executes subprocess commands, parses structured output, and provides a caching layer to reduce redundant CLI invocations.

## Interface

### Constructor

```ruby
PiManager::CliHelper.new(cli_path: "pi", cache: Rails.cache)
```

Both parameters have defaults. The `cache` parameter defaults to `Rails.cache` which is a `:null_store` in the test environment (bypassing cache automatically).

### Methods

| Method | Description | Cache? | Cache Key | TTL |
|--------|-------------|--------|-----------|-----|
| `extensions` | Parse `pi list` output into array of hashes | Yes | `cli/extensions` | 10s |
| `install(source)` | `pi install {source}`, returns stdout string | No | — | — |
| `remove(source)` | `pi remove {source}`, returns stdout string | No | — | — |
| `update(target = nil)` | `pi update {target}` (or `pi update`), returns stdout string | No | — | — |
| `version` | `pi --version`, returns version string | Yes | `cli/version` | 60s |
| `config` | `pi config` output → hash; falls back to settings.json | Yes | `cli/config` | 30s |
| `extension_stats` | Computed stats from `extensions()` | No (uses cached extensions) | — | — |
| `cli_available?` | Checks if `pi` is on PATH or at absolute path | No | — | — |

### Error Classes

| Class | Inherits From | Trigger |
|-------|---------------|---------|
| `CliNotAvailableError` | `StandardError` | `pi` binary not found (ENOENT in `execute`) |
| `PiExitError` | `RuntimeError` | Non-zero exit status or timeout in `execute` |

### Extension Hash Structure

```ruby
{
  name: "npm:@tintinweb/pi-subagents",  # Full package identifier
  type: "npm",                           # Package type (npm, git, local)
  source: "user",                        # Source category (user, system)
  path: "/home/user/.pi/agent/npm/..."  # Filesystem path (may be nil)
}
```

### Parsing Logic

`parse_extension_list(output)` processes `pi list` output format:

```
User packages:
  npm:@tintinweb/pi-subagents
    /home/user/.pi/agent/npm/node_modules/@tintinweb/pi-subagents
  npm:cc-safety-net
    /home/user/.pi/agent/npm/node_modules/cc-safety-net
System packages:
  npm:pi-core
    /usr/lib/pi/node_modules/pi-core
```

- Lines matching `^[A-Za-z]+\s+packages:\s*$` set the current source category (`user`, `system`)
- Indented lines (2 spaces) are extension names — parsed for name and type (prefix before `:`)
- Deeply indented lines (4 spaces) are filesystem paths — assigned to the last extension
- Malformed lines are logged as warnings and skipped (never raise)

### Version Method

Caches `pi --version` output with 60s TTL. Returns `"unknown"` string on any failure (no crash).

### Config Method

Two-tier fallback:
1. Parse `pi config` text output with `parse_config_output` (supports `KEY: VALUE` and `KEY=VALUE` formats).
2. If that raises, fall back to `JSON.parse(File.read(~/.pi/agent/settings.json))`.
3. If both fail, return empty hash `{}` with a warning log.

### Extension Stats Method

Computed from `extensions()` (uses cached data):
```ruby
{
  total: ext_list.size,
  user_count: ext_list.count { |e| e[:source] == "user" },
  system_count: ext_list.count { |e| e[:source] == "system" },
  by_type: ext_list.group_by { |e| e[:type] }.transform_values(&:size)
}
```

### CLI Availability Check

Does NOT use cache — always reflects current state:
- If `cli_path` starts with `/`, checks `File.executable?(cli_path)`.
- Otherwise, runs `which <cli_path>` via `Open3.capture3` and checks status success.

### Execution Method (`execute`)

Private method used by all write operations:
1. Builds array command: `[ @cli_path, *args ]`.
2. Logs debug message with joined command.
3. Wraps `Open3.capture3(*cmd)` in `Timeout.timeout(30)`.
4. On success: returns `stdout`.
5. On non-zero exit: raises `PiExitError` with exit status and stderr.
6. On `Timeout::Error`: raises `PiExitError` with timeout message.
7. On `Errno::ENOENT`: raises `CliNotAvailableError`.

## Caching Details

| Key | Method | TTL |
|-----|--------|-----|
| `cli/extensions` | `extensions` | 10 seconds |
| `cli/version` | `version` | 60 seconds |
| `cli/config` | `config` | 30 seconds |

- Cache reads use `@cache.read(key)` — returns `nil` on miss, triggering a fresh CLI call.
- **CLI failures do NOT cache** — if `execute` raises, `extensions` returns `[]` without writing to cache.
- Cache is explicitly invalidated after `install`, `remove`, and `update` operations via `Rails.cache.delete("cli/extensions")` in the controller.

## Security

- **Shell injection prevention:** `Open3.capture3(*cmd)` uses array form, never shell strings.
- **Timeout protection:** 30-second `Timeout.timeout` wrapper on all subprocess calls.
- **Error handling:** ENOENT, timeout, and non-zero exit are caught and converted to domain-specific error classes.