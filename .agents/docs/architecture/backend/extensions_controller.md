# ExtensionsController (`app/controllers/extensions_controller.rb`)

## Purpose

Single controller for all extension management operations. Handles HTML views and CLI interactions for the full extension lifecycle, plus a JSON status endpoint.

## Actions

| Action | HTTP Method | Route | Description |
|--------|-------------|-------|-------------|
| `index` | GET | `/extensions` (root) | Dashboard: list all extensions, version, stats, config, CLI availability |
| `show` | GET | `/extensions/:id` | Extension detail page |
| `create` | POST | `/extensions` | Install a new extension (requires `source` param) |
| `destroy` | DELETE | `/extensions/:id` | Remove an extension |
| `update_extension` | POST | `/extensions/:id/update_extension` | Update an extension |
| `pi_status` | GET | `/pi_status` | JSON endpoint: `{ version, cli_available, extension_count }` |

## Routes

```ruby
Rails.application.routes.draw do
  root "extensions#index"

  resources :extensions, only: [ :index, :show, :create, :destroy ] do
    post :update_extension, on: :member
  end

  get "pi_status" => "extensions#pi_status"
  get "up" => "rails/health#show", as: :rails_health_check
end
```

## Error Handling

The controller uses `rescue_from` for two error classes defined in `CliHelper`:

```ruby
rescue_from PiManager::CliHelper::CliNotAvailableError do |e|
  # → HTML: redirect to extensions_path with alert
  # → JSON: 503 with { error: "Pi CLI unavailable" }
end

rescue_from PiManager::CliHelper::PiExitError do |e|
  # → HTML: redirect to extensions_path with alert (e.message)
  # → JSON: 422 with { error: e.message }
end
```

These are caught *before* the global `ApplicationController#rescue_from StandardError` handler, ensuring graceful error responses.

## Input Validation

- **Missing source** (create with blank source): Redirects to `extensions_path` with alert `"Extension source is required"`.
- **Blank extension ID** (update_extension with nil id): Redirects to `extensions_path` with alert `"Extension ID is required"`.
- **Extension not found** (show with unknown id): Redirects to `extensions_path` with alert `"Extension '#{id}' not found"`.

## CLI Availability Guard

A `before_action :check_cli_available` applies only to write actions (`create`, `destroy`, `update_extension`). If the CLI is unavailable, the user is redirected to the root path with an alert. Read actions (`index`, `show`) do NOT have this guard — instead, `@cli_available` is set and the views render a "Pi CLI Not Available" banner when it is false.

## Instance Variables (index)

| Variable | Type | Description |
|----------|------|-------------|
| `@cli_available` | Boolean | Result of `cli.cli_available?` |
| `@extensions` | Array<Hash> | Parsed extension list from `cli.extensions` |
| `@pi_version` | String | Version string from `cli.version` (or "unknown") |
| `@stats` | Hash | Extension statistics hash with `total`, `user_count`, `system_count`, `by_type` |
| `@config` | Hash | Parsed configuration hash from `cli.config` (or empty hash) |

## Dependencies

- `@cli` — memoized `PiManager::CliHelper.new` instance via private `cli` method.
- `Rails.cache` — cache is explicitly invalidated after write operations (`install`, `remove`, `update_extension`) via `Rails.cache.delete("cli/extensions")`.