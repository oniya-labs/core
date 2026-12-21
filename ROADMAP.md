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

## v0.3.x — Mobile UI, Icons, Email, Docker & Spec ✅
- [x] Dedicated Mobile UI pack (`oniya-mobile.css`, `46` components, `mobile` runnable template)
- [x] Oniya Icons (`300` Lite embedded + `1,000` Full CDN; Single-Tone, Light/Slim, Duotone)
- [x] Built-in component motion, progress sheen, and typography/display/layout utilities
- [x] `.oniya.md` compiler upgrades: `:::icon`, `:::image`, `:::box`, Mobile directives, `--email` & `--data`
- [x] `oniya pwa`, `oniya tauri`, `oniya capacitor` commands & `FROM scratch` Docker image
- [x] Live searchable Full Spec page (`docs/spec.html`) & unified 4-item navbar with mobile menu

## v0.4.x — E2E, Types, Adapters, Router, Bind & Theme Builder (In Progress)
- [x] Adjusted CI gzipped budget headroom (`oniya.css` 10 KB, `oniya-mobile.css` 5 KB, `oniya.js` 3 KB)
- [x] Playwright CI suite verifying templates, live docs, dark mode, palette scoping, and `oniya-embed.js`
- [x] First-class TypeScript types (`.d.ts`) & expanded zero-dep adapters for React, Vue, and Svelte
- [x] 52 core components (added `pagination`, `drawer`, `input-group`, `dropzone`, `timeline`, `banner`, `diff-view`, `tooltip`)
- [x] 12 runnable templates (`admin`, `chat`, `cms`, `docs`, `ecommerce`, `kanban`, `landing`, `listing`, `mobile`, `router`, `saas`, `todo`)
- [x] Opt-in client router (`oniya-router.js`), micro-reactivity (`oniya-bind.js`), and `[router]` in `oniya.toml`
- [x] `oniya init` interactive numbered picker + `mobile` template support
- [x] Plugin/recipe spec (`RECIPE_SPEC.md`) for community UI & backend recipes
- [x] MCP Apps (`mcp-ui`) live preview resource support inside `oniya mcp`
- [x] Interactive OKLCH Theme Builder (`docs/theme.html`) exporting CSS variables, Tailwind v4 `@theme`, and `oniya.toml`
- [ ] Ship Oniya Labs' first real open-source SaaS product built entirely on `@oniya-labs/ui` + `.oniya.md`

## v1.0.0 — Stable API & LTS Contract
- [ ] Frozen class/token naming contract (`--on-*`, `.on-*`, `data-on-*`) with SemVer guarantees
- [ ] Frozen `.oniya.md` specification v1.0 with schema validation and migration tooling
- [ ] Frozen MCP tool contract (`get_manifest`, `get_tokens`, `get_css`, `validate_ui`, `render_md`)
- [ ] Zero critical/high accessibility or security issues across all components & templates
- [ ] Complete contributor guide, changelog, and release checklist
