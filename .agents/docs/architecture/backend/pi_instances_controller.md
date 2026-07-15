# PiInstancesController (`app/controllers/pi_instances_controller.rb`)

## Purpose

Manages Pi instance (project) listing and detail pages. Delegates to `CliHelper` for data fetching.

## Actions

| Action | HTTP Method | Route | Description |
|--------|-------------|-------|-------------|
| `index` | GET | `/pi_instances` | List all projects/instances |
| `show` | GET | `/pi_instances/:id` | Show instance detail with associated executions |

## Instance Matching

The `show` action matches `params[:id]` against both `p[:name]` and `p[:id]` from the projects array:

```ruby
@instances.find { |p| p[:name] == params[:id] || p[:id] == params[:id] }
```

This dual matching was simplified from a redundant `.to_s` comparison during M3.

## Error Handling

- CLI unreachable: Returns `@cli_error` banner in view with empty project list.
- General errors: Logs and redirects to index with alert.
