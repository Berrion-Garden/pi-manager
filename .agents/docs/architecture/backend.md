# Backend Architecture

## Directory Layout

```
app/
├── controllers/
│   ├── application_controller.rb       # Base: CSRF, importmap ETag, global error handling
│   └── extensions_controller.rb        # CRUD for extension packages + pi_status
├── helpers/
│   └── extensions_helper.rb            # Badge class helpers for extension display
└── views/
    └── extensions/
        ├── index.html.erb              # Dashboard: extension grid + install form + config panel
        ├── show.html.erb               # Extension detail page
        └── _extension_card.html.erb    # Card partial
```

> **Note:** `jobs/`, `models/`, and `services/` directories exist but are empty — the application has no ActiveRecord models, no jobs, and no service objects.

## Key Modules

- **[CliHelper](backend/cli_helper.md)** — Core CLI wrapper. Parses `pi` subprocess output into structured hashes. Provides caching via `Rails.cache`.
- **[ExtensionsController](backend/extensions_controller.md)** — Single controller. All actions delegate to `CliHelper`, with error handling and flash message responses.
- **[ExtensionsHelper](backend/extensions_helper.md)** — View helper module. Generates Tailwind-styled badge class strings for extension type display.