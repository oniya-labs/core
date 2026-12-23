<p align="left"><img src="embed/logo.svg" alt="Oniya" width="180" /></p>

# Oniya Core (`@oniya-labs/ui`)

A **polyglot, low-RAM, agent-native UI framework** for web apps, PWA, mobile, email, docs, and IoT — built with Tailwind v4 OKLCH tokens, **72 core web components**, **72 opt-in Mobile UI components**, **300 Lite / 1,000 Full icons** (Single-Tone, Light/Slim, Duotone), **6 color themes + custom hex palettes**, a **production Markdown UI compiler (`.oniya.md`)** with **`--email` & `--data`**, **12 runnable full-page templates**, and a single-binary **Go** CLI & MCP server.

Plug-and-play with **AGY, Codex, Claude**, and any MCP-compatible AI agent.

## Live Pages

| Page | Link |
| --- | --- |
| Home | https://oniya-labs.github.io/core/ |
| Get Started | https://oniya-labs.github.io/core/start.html |
| Components (72) | https://oniya-labs.github.io/core/components.html |
| Mobile UI (72) | https://oniya-labs.github.io/core/mobile.html |
| Icons (300 Lite / 1,000 Full) | https://oniya-labs.github.io/core/icons.html |
| Templates (12 full-page apps) | https://oniya-labs.github.io/core/templates.html |
| Theme Builder (OKLCH) | https://oniya-labs.github.io/core/theme.html |
| Markdown UI + Email | https://oniya-labs.github.io/core/markdown.html |
| Full Spec | https://oniya-labs.github.io/core/spec.html |
| Deploy (Docker / Static / IoT) | https://oniya-labs.github.io/core/deploy.html |
| Apps & Mobile (SPA/MPA/PWA/Tauri/Cap) | https://oniya-labs.github.io/core/guides.html |
| npm Package | https://www.npmjs.com/package/@oniya-labs/ui |

---

## Highlights

- **Tiny, zero-JS core CSS (`embed/oniya.css`)** — **`< 10 KB` gzipped** for all 72 core components, 6 OKLCH palettes + custom hex codes, DM Sans typography, 12-column responsive grid, motion utilities, and semantic toast popups.
- **Dedicated Mobile UI (`embed/oniya-mobile.css`)** — **`3.4 KB` gzipped** for 72 opt-in mobile-app components (appbar, tabbar, bottom sheet, popup spinner, swipe row, PIN input, toggles, modals, press highlights & safe-area utilities).
- **Oniya Icons (`oniya-icons-*.css`)** — **300 Lite (`11.2 KB` gz)** & **1,000 Full** CSS SVG mask icons in **Single-Tone (`1.55px`)**, **Light/Slim (`0.85px`)**, and **Duotone** — zero font files, zero JS.
- **Ultra-slim IoT mode (`embed/oniya-lite.css`)** — **632 B gzipped** for Termux, Raspberry Pi, Chromebooks, and ESP32 web UIs.
- **Production Markdown UI (`.oniya.md`)** — `:::appbar`, `:::search`, `:::segmented`, `:::list`, `:::toggle`, `:::spinner`, `:::timeline`, `:::tabbar`, `:::tabs`, `:::accordion`, `:::modal`, `:::sheet`, `:::fab`, `:::icon`, `:::image`, `:::box`, `{{var}}` data substitution, and native **`--email`** table-safe inline HTML mode.
- **12 Runnable Templates (`--template`)** — `admin`, `chat`, `cms`, `docs`, `ecommerce`, `kanban` (drag & drop), `landing`, `listing`, `mobile`, `router`, `saas`, `todo`.
- **One-Command Packaging** — `oniya pwa`, `oniya tauri`, and `oniya capacitor`.
- **Single-Binary Go CLI & MCP** — Pure Go (including pure-Go SQLite via `modernc.org/sqlite`, zero CGO, **zero Node.js required** for `oniya dev`, `oniya db`, `oniya render`, `oniya validate`, and `oniya mcp`), ~5–15 MB RAM, cross-compiled for 7 targets.
- **Zero-`npm` Browser ESM (`unpkg`)** — Load `@oniya-labs/ui` or any npm package in Markdown APIs via `:::use pkg="..."` directly from `unpkg` with zero `node_modules`.

## Docker

```sh
# Build minimal static Go binary image (~8 MB, FROM scratch)
docker build -t oniya .

# Run CLI commands
docker run --rm -v "$PWD":/work oniya render --email -o welcome.html welcome.oniya.md

# Or run dev server + mock API via Docker Compose
docker compose up
```

---

- **Universal Database & Markdown API (`@oniya-labs/ui/db` + Pure-Go Runtime):** Supports `sqlite` (pure Go), `turso`, `upstash`, `mongodb`, `postgres`, and `d1` with `oniya db check | migrate | inspect | seed | env`, `oniya init --db`, `schema:`/`index:` directives, `?q=` full-text search, `?sort=`, and `include` relations.

## Quick Start

### Zero-Node CLI (Pure Go + `unpkg`)

```sh
# Install single binary (Go 1.22+)
go install github.com/oniya-labs/core/cmd/oniya@latest

# Scaffold a project with DB config (turso | mongodb | postgres | sqlite | upstash)
oniya init --name my-app --ui md --db turso

# Check DB, migrate tables/indexes, inspect counts, and start pure-Go dev server
cd my-app && oniya db check && oniya db migrate && oniya dev
```

### via `install.sh` (Zero Node — Recommended)

```sh
# macOS / Linux / Termux
curl -fsSL https://oniya-labs.github.io/core/install.sh | sh

# Windows PowerShell:
# irm https://oniya-labs.github.io/core/install.ps1 | iex

# Interactive scaffold (UI + Backend + .mcp.json + AGENTS.md)
oniya init

# Start with a Markdown UI app + Go backend
oniya init --name my-app --ui md --backend go

# Start with a full-page runnable template
oniya init --name my-saas --template saas --backend go

# Run unified dev server & reverse proxy from oniya.toml
cd my-app && oniya dev
```

### Other CLI Commands

```sh
oniya add --list                                        # List 72 grouped components & patterns
oniya add tool-call                                     # Print component HTML + a11y note
oniya db check | migrate | inspect | seed               # Manage SQLite/Turso/Upstash/Postgres/MongoDB
oniya render -o web/index.html pages/index.oniya.md     # Compile .oniya.md -> standalone HTML
oniya mock --port 4000                                  # Zero-config mock REST/form API (/api/<resource>)
oniya validate .                                        # Catch unknown on-* classes
oniya doctor                                            # Detect local toolchains & DB config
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
