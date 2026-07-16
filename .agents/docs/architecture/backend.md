# Backend Architecture

## Directory Layout

```
app/
├── controllers/
│   ├── application_controller.rb       # Base controller: CSRF, global error handling
│   └── extensions_controller.rb        # CRUD for extension packages
└── views/
    └── extensions/
        ├── index.html.erb              # Dashboard: extension grid + install form
        ├── show.html.erb               # Extension detail page
        └── _extension_card.html.erb    # Card partial

lib/
└── pi_manager/
    └── cli_helper.rb                   # CLI subprocess wrapper + caching
```

> **Note:** `jobs/`, `models/`, `helpers/`, and `services/` directories exist but are empty — the application has no ActiveRecord models, no jobs, no helpers, and no service objects. These are leftover Rails scaffolding.

## Key Modules

- **[CliHelper](backend/cli_helper.md)** — Core CLI wrapper. Parses `pi` subprocess output into structured hashes. Provides caching via `Rails.cache`.
- **[ExtensionsController](backend/extensions_controller.md)** — Single controller. All actions delegate to `CliHelper`, with error handling and flash message responses.
