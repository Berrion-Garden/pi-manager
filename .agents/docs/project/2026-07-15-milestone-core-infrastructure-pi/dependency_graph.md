# Dependency Graph

## Execution Order
1. Milestone 1: Frontend Infrastructure Bootstrap (no dependencies)
2. Milestone 2: Backend Infrastructure (no dependencies)

## Notes
- Milestones 1 and 2 have **no real dependencies on each other** and can execute in parallel.
- The layout in M1 references `javascript_importmap_tags` which is provided by the `importmap-rails` gem (already in Gemfile). Controllers referenced in the layout's routes don't need to exist for the layout to render.
- The CLI helper in M2 doesn't touch any frontend files; it's pure Ruby in `lib/`.
- If executed sequentially, order doesn't matter — either can go first.
- The `tailwindcss-rails` gem install (M1, backend work item) creates `Procfile.dev` and Tailwind config files. M2 doesn't touch those files, so no merge conflicts.
