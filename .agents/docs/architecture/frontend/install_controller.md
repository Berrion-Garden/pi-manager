# InstallController (`app/javascript/controllers/install_controller.js`)

## Purpose

Handles the "Install Extension" form: validates input, provides visual feedback on submit.

## Mounting

Attached to the install form section in `index.html.erb`:

```erb
<div class="mb-8 p-6 rounded-xl bg-slate-900/50 border border-slate-800" data-controller="install">
  <%= form_with url: extensions_path, method: :post,
        data: { action: "install#submit", install_target: "form" } do |f| %>
    <%= f.text_field :source,
          data: { install_target: "input", action: "install#validateInput" } %>
    <%= f.submit "Install",
          data: { install_target: "submit", disable_with: "Installing..." } %>
  <% end %>
  <p data-install-target="message" class="mt-2 text-xs text-slate-500 hidden"></p>
</div>
```

## Targets

| Target | Element | Description |
|--------|---------|-------------|
| `form` | Form | The install form element |
| `input` | Text field | Extension source input |
| `submit` | Submit button | Install button |
| `message` | Paragraph | Error/status message display |

## Events

| Event | Target | Handler | Purpose |
|-------|--------|---------|---------|
| `input` | input | `install#validateInput` | Validate on every keystroke |
| `submit` | form | `install#submit` | Submit handler |

## Validation

- `validateInput()` is called on every input change: submit button is disabled when input is empty (after trim).

## Submit Flow

1. `submit()` is called on form submit.
2. If source is blank (after trim), prevent default, show "Extension source is required" message in amber (`text-amber-400`).
3. Disable submit button and change its text to "Installing...".
4. Hide any previous message.
5. Form submits normally (no AJAX — uses standard Rails form submission with Turbo).
6. Success/failure is handled server-side via redirect with flash messages.

## Message Helpers

| Method | Parameters | Purpose |
|--------|------------|---------|
| `showMessage(text, className)` | text, CSS class | Display a message with specified color |
| `hideMessage()` | — | Hide the message element |