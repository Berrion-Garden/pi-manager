# Pi Agent Configuration

The `.pi/agent` directory — the configuration hub for the [Pi](https://github.com/earendil-works/pi-coding-agent) AI coding assistant CLI. Defines models, providers, extensions, agents, sandbox policy, and system prompts.

## What's here

| File | Purpose |
|------|---------|
| `settings.json` | Extension registry, package pins, feature flags |
| `models.json` | Model definitions mapped to providers |
| `providers.json` | API provider configuration |
| `subagents.json` | Agent definitions — primary agents and subagents |
| `sandbox.json` | Landstrip sandbox policy |
| `SYSTEM.md` | Base system prompt injected into every session |
| `agents/` | Per-agent system prompts |
| `extensions/` | Local Pi extensions (bob, a2a, lifecycle, vault, watchdog) |
| `package.json` | Pi agent runtime dependencies |
| `npm/` | Extension package lockfile |
| `tests/` | Agent integration tests |

## Quick Start

```bash
cd ~/.pi/agent
npm install
```

All configuration is hot-reloaded — no restart needed.

## Agent models

| Model | Role |
|-------|------|
| `coder` | Feature implementation, bug fixes |
| `code_reviewer` | Code review, style checks |
| `orchestrator` | System architecture, planning |
| `tool_caller` | Tool integration, automation |
| `architect` | Architecture, design |
| `summarizer` | Summarization, documentation |
