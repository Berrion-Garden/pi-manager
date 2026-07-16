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
| Turbo | `turbo-rails` (pages use Turbo for navigation, forms use `data-turbo="false"` for AJAX) |

## Directory Layout

```
app/javascript/controllers/
├── application.js          # Stimulus Application starter
├── card_controller.js      # Per-card interactions (approve/reject/cancel)
├── card_renderer.js        # XSS-safe card HTML builder (used by fleet_controller)
├── filter_controller.js    # Client-side search + status filter chips
├── fleet_controller.js     # Dashboard: polling, stats, gate manager modal
├── index.js                # Controller registry (auto-import pattern)
├── launch_controller.js    # New task launch form validation + submission
└── status_config.js        # Shared status config (dotClass, badgeClass, label, pulse)
```

## Controllers

- **[FleetController](frontend/fleet_controller.md)** — Top-level dashboard controller. Polls `/executions.list.json` every 5 seconds, updates stats bar, renders execution cards via CardRenderer, manages gate manager modal.
- **[CardRenderer](frontend/card_renderer.md)** — Stateless utility class. Builds execution card HTML from JSON data using XSS-safe DOM patterns (textContent, .dataset). No Stimulus controller — imported and used by FleetController.
- **[CardController](frontend/card_controller.md)** — Per-card Stimulus controller. Handles approve/reject form interactions, cancel button, message display.
- **[FilterController](frontend/filter_controller.md)** — Client-side filtering by status chip and free-text search.
- **[LaunchController](frontend/launch_controller.md)** — New task launch form: validates inputs, submits via fetch, redirects on success.
- **`status_config.js`** — Shared status configuration module. Exports `statusConfig`, `dotColors`, `badgeColors`, and `labels` maps. Single source of truth for status-to-color mappings used by both `card_controller.js` and `card_renderer.js` to ensure bidirectional consistency. Introduced during final hardening (M4 review remediation) to eliminate duplicate status configuration.

## CSS Safelist

Tailwind v4 JIT compiler cannot detect dynamic class names. The CardRenderer uses pre-defined CSS class names (e.g., `dot-running`, `badge-failed`) that are explicitly safelisted in `app/assets/stylesheets/application.css` with raw hex color values. No `@apply` directives are used.
