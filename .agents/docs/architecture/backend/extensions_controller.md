# ExtensionsController (`app/controllers/extensions_controller.rb`)

## Purpose

Single controller for all extension management operations. Handles HTML views and CLI interactions for the full extension lifecycle.

## Actions

| Action | HTTP Method | Route | Description |
|--------|-------------|-------|-------------|
| `index` | GET | `/extensions` | Dashboard: list all extensions |
| `show` | GET | `/extensions/:id` | Extension detail page |
| `create` | POST | `/extensions` | Install a new extension (requires `source` param) |
| `destroy` | DELETE | `/extensions/:id` | Remove an extension |
| `update_extension` | POST | `/extensions/:id/update_extension` | Update an extension (or pi itself) |

## Routes

```ruby
root "extensions#index"

resources :extensions, only: [ :index, :show, :create, :destroy ] do
  post :update_extension, on: :member
end
```

## Error Handling

- **Missing source** (create with blank source): Redirects to `extensions_path` with alert `"Extension source is required"`.
- **Extension not found** (show with unknown id): Redirects to `extensions_path` with alert `"Extension '#{id}' not found"`.
- **CLI failure** (install/remove/update raises): Redirects to `extensions_path` with alert prefixed by operation name (e.g., `"Install failed: ..."`, `"Remove failed: ..."`).

## Dependencies

- `@cli` — memoized `PiManager::CliHelper.new` instance, created via private `cli` method.
- `Rails.cache` — cache is explicitly invalidated after write operations (`install`, `remove`, `update_extension`) via `Rails.cache.delete("cli/extensions")`.
