# Dependency Graph

## Execution Order

```
1. Milestone 1 (no dependencies)
   ├── Removes dead code: format_timestamp, doctor, _method inputs, tests
   │
   └── Milestone 2 (depends on: Milestone 1)
       ├── Rewrites card_renderer.js with XSS-safe textContent + CSS class safelist
       │   (Runs after M1 to ensure card_renderer.js starts from clean state)
       │
       └── Milestone 3 (depends on: nothing — logically independent)
           Adds CLI caching, fixes controller comparison, documents route
```

## Rationale
- **M1 must precede M2** because the CardRenderer files touched in M1 (fleet_controller.js) set a precedent for the `_method` input removal pattern, and running M1 first ensures no dead-code artifacts contaminate the rewrite review.
- **M3 is independent** of both M1 and M2 — the CLI caching and controller fix share no files with the dead code removal or CardRenderer rewrite. M3 could run in parallel with M1 or M2, but sequential execution is safer (avoid merge conflicts on cli_helper.rb if the doctor removal and caching touch adjacent lines).
