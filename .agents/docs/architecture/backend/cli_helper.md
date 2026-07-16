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

## Caching Details

- Single cache key `cli/extensions` (no `cli_path` discriminator — always `pi`).
- Cache reads use `@cache.read(key)` — returns `nil` on miss, triggering a fresh CLI call.
- **CLI failures do NOT cache** — if `execute` raises, `extensions` returns `[]` without writing to cache.
- Cache TTL is 10 seconds.
- Cache is explicitly invalidated after `install`, `remove`, and `update` operations via `Rails.cache.delete("cli/extensions")` in the controller.

## Security

- **Shell injection prevention:** `Open3.capture3(*cmd)` uses array form, never shell strings.
- **Timeout protection:** 30-second `Timeout.timeout` wrapper on all subprocess calls.
- **Error handling:** ENOENT, timeout, and non-zero exit are caught; CLI failures log and return empty array (extensions) or raise with descriptive message (install/remove/update).
