<p align="left"><img src="embed/logo.svg" alt="Oniya" width="180" /></p>

# Oniya Core (`@oniya-labs/ui`)

A **polyglot, low-RAM, agent-native UI framework** for web apps, SaaS, docs, admin tools, and IoT—built with Tailwind v4 OKLCH tokens, **36 grouped zero-JS components**, **6 color themes + custom hex palettes**, a **production Markdown UI compiler (`.oniya.md`)**, **6 runnable full-page templates**, and a single-binary **Go** CLI & MCP server.

Plug-and-play with **AGY, Codex, Claude**, and any MCP-compatible AI agent.

- **Docs & Live Demos:** https://oniya-labs.github.io/core/
- **Components (32):** https://oniya-labs.github.io/core/components.html
- **Templates (6 full-page apps):** https://oniya-labs.github.io/core/templates.html
- **Markdown UI Playground:** https://oniya-labs.github.io/core/markdown.html
- **npm:** https://www.npmjs.com/package/@oniya-labs/ui

---

## Highlights

- **Tiny, zero-JS core CSS (`embed/oniya.css`)** — ~6.4 KB gzipped for all 36 grouped components, 6 OKLCH palettes (`zinc`, `blue`, `emerald`, `violet`, `amber`, `rose`) + custom hex codes, DM Sans typography, 12-column responsive grid, and color/spacing utilities.
- **Ultra-slim IoT mode (`embed/oniya-lite.css`)** — **632 B gzipped** for Termux, Raspberry Pi, Chromebooks, and ESP32 web UIs.
- **Tailwind v4 `@theme` preset (`embed/theme.css`)** — Drop directly into React, Vue, Svelte, or Laravel Vite builds.
- **Production Markdown UI (`.oniya.md`)** — Write compact screens (with `layout: shell`, `:::nav`, `:::grid-2/3/4`, `:::stat`, `:::card`, `:::callout`, `:::form`, `:::input`, `:::textarea`, `:::switch`, `:::progress`, pipe tables, and strict URL sanitization). Compiles to zero-JS HTML via `oniya render` or MCP `render_md`.
- **6 Runnable Templates (`--template`)** — `saas`, `admin`, `cms`, `kanban` (drag & drop), `todo`, `listing`.
- **Polyglot Recipes (`--ui` / `--backend`)** — Mix `html`, `md`, `react`, `vue`, `svelte`, `blade` with `go`, `rust`, `node`, `bun`, or `python` behind `oniya dev`.
- **Single-Binary Go CLI & MCP** — Zero external Go dependencies, ~5–15 MB RAM, cross-compiled for 7 targets.

---

## Quick Start

### via `npx` (JS/TS developers)

```sh
# Interactive scaffold (UI + Backend + .mcp.json + AGENTS.md)
npx @oniya-labs/ui init

# Start with a Markdown UI app + Go backend
npx @oniya-labs/ui init --name my-app --ui md --backend go

# Start with a full-page runnable template
npx @oniya-labs/ui init --name my-saas --template saas --backend go

# Run unified dev server & reverse proxy from oniya.toml
cd my-app && npx @oniya-labs/ui dev
```

### Other CLI Commands

```sh
oniya add --list                                        # List 36 grouped components & patterns
oniya add tool-call                                     # Print component HTML + a11y note
oniya render -o web/index.html pages/index.oniya.md     # Compile .oniya.md -> standalone HTML
oniya mock --port 4000                                  # Zero-config mock REST/form API (/api/<resource>)
oniya validate .                                        # Catch unknown on-* classes
oniya doctor                                            # Detect local toolchains & Termux/ARM
oniya mcp                                               # Run built-in stdio MCP server
```

### Tailwind v4 Usage

```css
@import "tailwindcss";
@import "@oniya-labs/ui/theme.css";
```

### JS / TypeScript SDK (`@oniya-labs/ui`)

```ts
import { renderMarkdown, validateMarkup, palettes } from "@oniya-labs/ui";
import manifest from "@oniya-labs/ui/manifest.json" with { type: "json" };

const { html, palette } = renderMarkdown(`
---
palette: emerald
---
# Hello Oniya
:::stat label="Users" value="1,284" badge="+18%" variant="success"
`);

const check = validateMarkup(html, manifest); // { valid: true, issues: [] }
```

### Events & Theming (`oniya.js` — 1.0 KB gzipped)

```js
Oniya.setTheme("dark");      // "light" | "dark" | null (system auto)
Oniya.setPalette("emerald"); // zinc | blue | emerald | violet | amber | rose
const off = Oniya.on("click", ".on-btn", (e, el) => Oniya.toast(el.textContent));
```

---

## MCP Integration (`.mcp.json`)

```json
{
  "mcpServers": {
    "oniya": {
      "command": "npx",
      "args": ["@oniya-labs/ui", "mcp"]
    }
  }
}
```

Exposes: `get_manifest`, `get_tokens`, `get_css`, `validate_ui`, and `render_md`.

---

## Build From Source (Go 1.22+)

```sh
go test ./...
go build -ldflags="-s -w" -o bin/oniya ./cmd/oniya

# Cross-compile for Chromebook, Termux, Raspberry Pi & IoT
CGO_ENABLED=0 GOOS=linux   GOARCH=amd64          go build -ldflags="-s -w" -o dist/oniya-linux-amd64 ./cmd/oniya
CGO_ENABLED=0 GOOS=linux   GOARCH=arm64          go build -ldflags="-s -w" -o dist/oniya-linux-arm64 ./cmd/oniya
CGO_ENABLED=0 GOOS=linux   GOARCH=arm   GOARM=7  go build -ldflags="-s -w" -o dist/oniya-linux-armv7 ./cmd/oniya
CGO_ENABLED=0 GOOS=android GOARCH=arm64          go build -ldflags="-s -w" -o dist/oniya-android-arm64 ./cmd/oniya
```

## License

MIT — © 2026 Oniya Labs
