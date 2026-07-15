# Pi Manager

A browser-based control panel for managing Pi AI coding assistant agents. View all Pi instances, monitor running executions in real-time, approve or reject gated tasks, launch new agent tasks, and review logs — all from a single dark-themed dashboard.

## Features

- **Dashboard** — Real-time execution monitoring with auto-refresh (5s polling)
- **Execution Cards** — Status dots with pulse animation, hover overlays for actions
- **Gate Manager** — Centralized approve/reject for gated executions
- **Execution Detail** — Metadata panel + turbo-frame log viewer
- **Filter & Search** — Client-side filtering by status and search text
- **Pi Instances** — Browse all registered Pi agent projects
- **Launch Task** — Form to create new agent tasks from the browser
- **Cancel** — Stop running or pending executions

## Prerequisites

- Ruby 3.4.4
- Rails 8.1+
- SQLite3
- `bob_26` CLI on PATH (for live agent data)
- Node.js (for Tailwind CSS build, optional)

## Getting Started

```bash
# Install dependencies
bundle install

# Set up Tailwind CSS
bin/rails tailwindcss:install

# Start the server
bin/dev
# or
bundle exec rails server

# Visit the dashboard
open http://localhost:3000
```

## Running Tests

```bash
# Run all unit and integration tests
bundle exec rails test

# Run system tests (UI flow)
bundle exec rails test:system

# Run everything
bundle exec rails test && bundle exec rails test:system
```

## Architecture

```
Browser (Stimulus controllers)
    ↕ HTTP/JSON polling every 5s
Rails Controllers (ExecutionsController, PiInstancesController)
    ↕ CLI wrapper
PiManager::CliHelper (wraps bob_26 CLI via Open3)
    ↕ subprocess
bob_26 CLI (agent graph execution engine)
```

### Key Components

| Component | Path | Purpose |
|-----------|------|---------|
| CliHelper | `lib/pi_manager/cli_helper.rb` | Wraps `bob_26` CLI commands |
| ExecutionsController | `app/controllers/executions_controller.rb` | 9 actions: index, list, show, status, logs, approve, reject, cancel, launch |
| PiInstancesController | `app/controllers/pi_instances_controller.rb` | Project listing and detail |
| Fleet Controller | `app/javascript/controllers/fleet_controller.js` | Polls JSON endpoint, rebuilds card grid |
| Filter Controller | `app/javascript/controllers/filter_controller.js` | Client-side status/search filtering |
| Card Controller | `app/javascript/controllers/card_controller.js` | Approve/reject/card interactions |
| Launch Controller | `app/javascript/controllers/launch_controller.js` | New task form submission |

### Design System

- Dark theme: `bg-slate-950` background, `bg-slate-900` cards
- Status colors: emerald (running/completed), red (failed/error), violet (awaiting input), amber (pending), slate (cancelled)
- Pulse animation on running status dots (respects `prefers-reduced-motion`)
- Responsive grid: 1 column mobile, 2 tablet, 3 desktop
- Custom CSS: card hover overlays, modal backdrop blur, monospace log viewer

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/executions` | Dashboard HTML |
| GET | `/executions/list` | JSON list of executions |
| GET | `/executions/:id` | Execution detail HTML |
| GET | `/executions/:id/status` | JSON execution status |
| GET | `/executions/:id/logs` | Log viewer (turbo frame) |
| POST | `/executions/:id/approve` | Approve gated execution |
| POST | `/executions/:id/reject` | Reject with reason |
| POST | `/executions/:id/cancel` | Cancel running execution |
| POST | `/executions/launch` | Create new task |
| GET | `/pi_instances` | Pi instances HTML |
| GET | `/pi_instances/:id` | Instance detail HTML |
