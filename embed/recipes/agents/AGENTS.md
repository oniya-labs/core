# Agent Instructions ({{NAME}})

This project uses **Oniya UI** (`@oniya-labs/ui`) — a polyglot, low-RAM, agent-native UI framework.

## Rules for AGY, Codex, Claude & MCP Agents
1. Use the `oniya` MCP server (`oniya mcp`) before inventing UI classes or tokens.
2. Prefer semantic tokens (`--on-bg`, `--on-surface`, `--on-border`, `--on-fg`, `--on-accent`, etc.) or the Tailwind v4 `@theme` preset (`theme.css`).
3. Use canonical `on-*` component classes from `oniya/manifest.json` (`on-shell`, `on-btn`, `on-card`, `on-badge`, `on-field`, `on-table`, `on-tabs`, `on-dialog`, `on-alert`, `on-empty`).
4. Run `oniya validate <file>` after editing HTML/templates to catch unknown classes, missing ARIA hints, or bad variants.
5. For IoT / Termux / ultra-light screens, use `oniya/oniya-lite.css`.
