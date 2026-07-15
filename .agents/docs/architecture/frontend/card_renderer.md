# CardRenderer (`app/javascript/controllers/card_renderer.js`)

## Purpose

Stateless utility class that builds execution card HTML from JSON data. Designed to be completely XSS-safe — no user-controlled data is interpolated into the template string.

## Usage

```javascript
import CardRenderer from './card_renderer'

const html = CardRenderer.buildCardHtml({
  id: "42",
  status: "running",
  command: "deploy",
  project: "web-app",
  elapsed_time: "5m 30s",
  active_node: "build"
})
```

Returns a string of HTML (`card.outerHTML`).

## XSS Safety Model

The rendering pipeline is split into two phases:

### Phase 1: Template Structure

A `<template>` element is created with `innerHTML` containing the card structure. **No user data is interpolated** into this template string. The only dynamic elements are:
- `${dotColor}` — a pre-defined CSS class name from `CardRenderer.dotColors` (e.g., `dot-running`)
- `${badgeColor}` — a pre-defined CSS class name from `CardRenderer.badgeColors` (e.g., `badge-failed`)
- `${CSRF_TOKEN}` — the Rails CSRF meta tag content (not user-controlled)
- Conditional blocks for `activeNode`, gate actions, and cancel button (controlled by status, not user data)

### Phase 2: Safe Data Injection

After extracting the card element from the template, user-controlled data is set via:
- `.textContent` — for display text (id, project, command, elapsed, active node, label)
- `.dataset` — for data attributes (id, project, command, status)
- `.href` — for link URLs (property assignment escapes values)
- `.action` — for form action URLs (property assignment escapes values)

## Status Color Mapping

| Status | Dot Class | Badge Class | Label |
|--------|-----------|-------------|-------|
| `running` | `dot-running` | `badge-running` | Running |
| `completed` | `dot-completed` | `badge-completed` | Completed |
| `failed` | `dot-failed` | `badge-failed` | Failed |
| `awaiting_input` | `dot-awaiting` | `badge-awaiting` | Awaiting Input |
| `pending` | `dot-pending` | `badge-pending` | Pending |
| `cancelled` | `dot-cancelled` | `badge-cancelled` | Cancelled |
| `error` | `dot-error` | `badge-error` | Error |
| unknown | `dot-unknown` | `badge-unknown` | (raw status string) |

## CSRF Token

Read once at module level:

```javascript
const CSRF_TOKEN = document.querySelector('meta[name=csrf-token]')?.content || ''
```

Used in approve and reject form hidden inputs. Safe because the meta tag is set by Rails and not user-controlled.

## Key Decisions (M2/M4 Remediation)

- **maxlength 500** on rejection reason input (matches CliHelper validation limit)
- **No `_method` hidden inputs** — forms default to POST, these were redundant
- **Status/label via `.textContent`** — original implementation interpolated `${status}` and `${label}` into `innerHTML` (XSS gap found during review, fixed in M4)
- **Status/label via `.dataset`/`.textContent`** — set on the badge element after template extraction
