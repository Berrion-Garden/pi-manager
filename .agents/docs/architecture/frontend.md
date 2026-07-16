# Frontend Architecture

## Overview

The frontend uses **Stimulus** controllers registered via **importmap-rails**. No build step, no bundler — JavaScript is served directly from `app/javascript/`. Styling uses **Tailwind CSS v4** with a dark theme (slate color palette).

## Framework Stack

| Layer | Technology |
|-------|-----------|
| Framework | Stimulus (via `stimulus-rails`) |
| Import Maps | `importmap-rails` |
| CSS | Tailwind CSS v4 (`@import "tailwindcss"`) |
| Asset Pipeline | Propshaft |
| Turbo | `turbo-rails` (pages use Turbo for navigation, button submission feedback) |
| PWA | `rails/pwa` (manifest + service worker) |

## Directory Layout

```
app/javascript/controllers/
├── application.js               # Stimulus Application starter (exports `application`)
├── extensions_controller.js     # Dashboard polling + refresh + status fetch
├── index.js                     # Controller registry (eagerLoadControllersFrom)
└── install_controller.js        # Install form validation + submission
```

## Controllers

### ExtensionsController (`extensions_controller.js`)

Stimulus controller for the dashboard page grid. Manages the polling loop, grid refresh, and status fetching.

**Targets:**

| Target | Element | Description |
|--------|---------|-------------|
| `grid` | Grid div | Extension cards container |
| `refreshIcon` | SVG icon | Refresh button icon (animated during fetch) |
| `count` | Span | Extension count display (updated by status fetch) |
| `flashes` | Div | Flash messages container (updated on refresh) |

**Data Attributes:**

| Attribute | Value | Purpose |
|-----------|-------|---------|
| `data-extensions-path` | `/extensions` | Base URL for refresh fetch |
| `data-pi-status-path` | `/pi_status` | URL for status JSON fetch |
| `data-extensions-poll-interval-value` | `30000` | Poll interval in ms (30s) |

**Behavior:**

1. On `connect()`, starts polling loop and initial status fetch.
2. Each 30-second poll cycle:
   - Calls `refresh()` — fetches `/extensions`, parses via DOMParser, replaces grid and flash content.
   - Calls `fetchStatus()` — fetches `/pi_status` JSON, updates count display.
3. On `disconnect()`, clears poll timer.
4. The refresh icon toggles `animate-spin` class during fetch.
5. No error handling on fetch failure — failures are silent (no retry logic).

### InstallController (`install_controller.js`)

Handles the "Install Extension" form: validates input, provides visual feedback on submit.

**Targets:**

| Target | Element | Description |
|--------|---------|-------------|
| `form` | Form | The install form element |
| `input` | Text field | Extension source input |
| `submit` | Submit button | Install button |
| `message` | Paragraph | Error/status message display |

**Behavior:**

1. `validateInput()` — called on every input change; disables submit button when input is empty.
2. `submit()` — on form submit: prevents default if blank (shows amber error), disables button, changes text to "Installing...", hides previous messages. Form submits via standard Rails form submission with Turbo.

## CSS

Custom CSS in `app/assets/stylesheets/application.css`:

- `card-fade-in` — @keyframes for extension card fade-in animation on grid refresh
- `animate-spin` — custom spin animation for refresh button
- `slide-down` — flash message slide-in animation
- `::-webkit-scrollbar` — dark theme custom scrollbar
- `@media (prefers-reduced-motion: reduce)` — disables all animations when user prefers reduced motion

All other styling is handled by Tailwind CSS utility classes directly in ERB templates.

## Layout

The base layout (`layouts/application.html.erb`) provides:

- PWA meta tags and manifest link
- CSP meta tag
- Tailwind stylesheet via importmap
- Dark theme body background (`bg-slate-950 text-slate-100 antialiased`)
- `yield` for page content