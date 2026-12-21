# Oniya Core — Roadmap to v1.0.0

This roadmap defines the engineering bar for taking **`@oniya-labs/ui`** and **`oniya-labs/core`** from early releases to a rock-solid **`v1.0.0`** LTS foundation for humans and AI agents.

---

## v0.1.x — Foundation ✅
- 32 grouped zero-JS components (`@layer`, OKLCH light/dark, DM Sans, ~6 KB gzipped)
- 6 built-in color palettes (`zinc`, `blue`, `emerald`, `violet`, `amber`, `rose`)
- Dedicated 12-column grid, mobile-first breakpoints (`sm`, `md`, `lg`), and semantic color/border/radius utilities
- Ultra-slim `oniya-lite.css` (632 B gzipped) for Termux, Raspberry Pi, and ESP32/IoT
- Host-safe `oniya-widget.css` + zero-dep `oniya-embed.js` for drop-in `.oniya.md` embeds
- Production `.oniya.md` compiler (`oniya render`, `oniya watch`, `safeURL` sanitization, tables, forms, `layout: shell`)
- Single-binary Go CLI (`init`, `add`, `dev`, `render`, `watch`, `mock`, `validate`, `doctor`, `mcp`)
- 6 dedicated full-page interactive templates (`saas`, `admin`, `cms`, `kanban`, `todo`, `listing`)
- 7 static cross-compiled release binaries + automated npm publishing (`@oniya-labs/ui`)

## v0.2.0 — Accessibility, Polish & Custom Domains ✅
- [x] Automated WCAG AA contrast verification across all 6 palettes (light & dark) — `scripts/check-contrast.mjs`
- [x] Keyboard navigation parity across tabs (`ArrowLeft`/`ArrowRight`), dropdown menus (`Escape`/click-outside), and command palette (`Cmd/Ctrl+K`)
- [x] Complete ARIA & variant checks inside `oniya validate` (`data-variant`, `<img alt>`, `<th scope>`)
- [x] Always-on CI workflow (`.github/workflows/ci.yml`) with automated gzipped asset size budget gate
- [ ] Custom domain setup (`oniyalabs.com` / `docs.oniyalabs.com`) for GitHub Pages

## v0.3.0 — Real-Browser E2E & Framework Adapters
- [ ] Playwright CI suite verifying all 6 templates, live docs, dark mode, palette scoping, and `oniya-embed.js`
- [ ] First-class generated TypeScript types & thin wrapper packages for React, Vue, and Svelte
- [ ] Expanded SaaS & app blocks (pricing toggle, auth screens, filter bars, pagination, empty/error states)
- [ ] `oniya init` interactive TTY picker + CI smoke tests across Linux, macOS, Windows, and ARM64

## v0.4.0 — Ecosystem & Dogfooding (SaaS #1)
- [ ] Ship Oniya Labs' first real open-source SaaS product built entirely on `@oniya-labs/ui` + `.oniya.md`
- [ ] Theme builder UI (export custom OKLCH CSS tokens & Tailwind v4 `@theme` presets)
- [ ] Plugin/recipe spec allowing community UI & backend recipes
- [ ] MCP Apps (`mcp-ui`) live preview resource support inside `oniya mcp`

## v1.0.0 — Stable API & LTS Contract
- [ ] Frozen class/token naming contract (`--on-*`, `.on-*`, `data-on-*`) with SemVer guarantees
- [ ] Frozen `.oniya.md` specification v1.0 with schema validation and migration tooling
- [ ] Frozen MCP tool contract (`get_manifest`, `get_tokens`, `get_css`, `validate_ui`, `render_md`)
- [ ] Zero critical/high accessibility or security issues across all components & templates
- [ ] Complete contributor guide, changelog, and release checklist
