# Agent Instructions ({{NAME}})

This project uses **Oniya UI v0.7.3** (`@oniya-labs/ui`) — a polyglot, low-RAM, agent-native UI framework.

## Reference
- Compact LLM cheat sheet: `https://oniya-labs.github.io/core/llms.txt`
- Zero-install ESM compiler (unpkg): https://unpkg.com/@oniya-labs/ui/index.mjs (`renderMarkdown`, `renderAPI`, `renderOpenAPI`, `validateMarkup`)
- Core manifest (72 components): `oniya/manifest.json`
- Mobile manifest (72 components): `oniya/mobile.json`
- Tokens (OKLCH): `oniya/tokens.json`

## Rules for AGY, Codex, Claude, Cursor & MCP Agents
1. Use the `oniya` MCP server (`oniya mcp`: `get_manifest`, `get_tokens`, `get_css`, `validate_ui`, `fix_ui`, `render_md`, `render_api`, `preview_ui`) before inventing classes or tokens.
2. Prefer zero-JS classes from `oniya/oniya.css` (and opt-in `oniya/oniya-mobile.css` for mobile screens).
3. Opt-in runtime helpers:
   - `oniya/oniya-themes.css` — 18 signature presets via `data-on-preset="minimal|classic|arcade|comic|cyberpunk|glass|pastel|terminal|nordic"`
   - `oniya/oniya-bind.js` — reactive directives (`data-on-scope`, `data-on-let`, `data-on-if/else-if/else`, `data-on-show/hide`, `data-on-model`, `data-on-bind:*`, `data-on-class`, `data-on-style`, `data-on-ev`, `data-on-persist`, `data-on-fetch`, `data-on-for`, `{{ expr }}`)
   - `oniya/oniya-router.js` — SPA/MPA router with transitions (`push`, `slide`, `fade`, `zoom`, `sheet`, `none`)
   - `oniya/oniya-stream.js` — SSE agentic streaming (`data-on-stream="/api/agent/stream"` or `OniyaStream.connect(...)`, renders `thinking`, `token`, `tool`, `step`, `approval`, `error`, `done`)
4. Strict `data-variant` rules (enforced by `oniya validate`):
   - `.on-btn`: `primary`, `ghost`, `danger`
   - `.on-badge`: `accent`, `success`, `danger`
   - `.on-alert`: `success`, `danger` *(omit `data-variant` for default — never `warning` or `accent`)*
   - `.on-banner`: `info`, `success`, `warning`, `danger`
   - `.on-steps`: use `data-status="done|active"` for horizontal **stepper**, `data-state="done|active|error"` for vertical **step-trace**.
   - `<dialog>` components (`.on-dialog`, `.on-drawer`, `.on-cmd`): pair with `<button data-on-open="id">`.
5. Always add `alt` on `<img>` and `scope="col"` on `<th>`.
6. Run `oniya validate .` after editing HTML/templates.
7. For IoT / Termux / ultra-light screens, use `oniya/oniya-lite.css`.
