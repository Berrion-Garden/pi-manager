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
| Turbo | `turbo-rails` (pages use Turbo for navigation) |

## Directory Layout

```
app/javascript/controllers/
├── application.js               # Stimulus Application starter
├── extensions_controller.js     # Dashboard polling + refresh
├── index.js                     # Controller registry (auto-import pattern)
└── install_controller.js        # Install form validation + submission
```

## Controllers

- **[ExtensionsController](frontend/extensions_controller.md)** — Dashboard controller. Polls `/extensions` every 30 seconds, re-renders the grid and flash messages via DOMParser.
- **[InstallController](frontend/install_controller.md)** — Install form controller. Validates input (non-blank source), provides visual feedback during submission.

## CSS

Custom CSS in `app/assets/stylesheets/application.css`:
- Card fade-in animation on the grid
- Spin animation for refresh button
- Flash message slide-down animation
- Custom scrollbar styling (dark theme)
- `prefers-reduced-motion` respect for all animations

All other styling is handled by Tailwind CSS utility classes directly in ERB templates.
