# InstallController (`app/javascript/controllers/install_controller.js`)

## Purpose

Handles the "Install Extension" form: validates input, provides visual feedback on submit.

## Mounting

Attached to the install form section in `index.html.erb`:

```erb
<div data-controller="install">
```

## Targets

| Target | Element | Description |
|--------|---------|-------------|
| `form` | Form | The install form element |
| `input` | Text field | Extension source input |
| `submit` | Submit button | Install button |
| `message` | Paragraph | Error/status message display |

## Validation

- `validateInput()` is called on every input change: submit button is disabled when input is empty (after trim).
- `submit()` checks for blank input: if blank, prevents default submission and shows "Extension source is required" message in amber.

## Submit Flow

1. `submit()` is called on form submit.
2. If source is blank (after trim), prevent default, show error message, return.
3. Disable submit button and change its text to "Installing...".
4. Hide any previous message.
5. Form submits normally (no AJAX — uses standard Rails form submission with Turbo).
6. Success/failure is handled server-side via redirect with flash messages.
