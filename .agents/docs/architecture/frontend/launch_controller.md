# LaunchController (`app/javascript/controllers/launch_controller.js`)

## Purpose

Handles the "Launch New Task" form: validates inputs, submits a new execution via fetch, and redirects to the new execution detail page on success.

## Mounting

Attached to the launch task form section in `index.html.erb`:

```erb
<div data-controller="launch">
```

## Targets

| Target | Element | Description |
|--------|---------|-------------|
| `form` | Form | The launch form element |
| `command` | Select | Command type dropdown |
| `instance` | Select | Pi instance dropdown (options have `data-directory`) |
| `prompt` | Textarea | Prompt text |
| `submitBtn` | Input | Submit button |
| `error` | Div | Error message display |
| `directory` | Hidden input | Working directory (auto-populated from instance selection) |

## Validation

On connect and on every input change:
- Form is valid only when command, instance, and prompt (non-empty after trim) are all set.
- Submit button is disabled when form is invalid.

## Submit Flow

1. Prevent default form submission.
2. Validate all fields via FormData.
3. Read `data-directory` from selected instance option, populate hidden directory input.
4. POST to form action (`/executions/launch.json`) with CSRF header.
5. On redirect response: follow redirect to execution detail page.
6. On success JSON with `id` field: navigate to `/executions/{id}`.
7. On error: display error message, re-enable submit button.
