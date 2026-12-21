# Oniya Core (`@oniya-labs/ui`)

A **polyglot, low-RAM, agent-native UI framework** with Tailwind v4 `@theme` tokens, standalone zero-JS CSS (including `oniya-lite.css` for Termux/IoT), composable stack recipes, and a built-in single-binary **Go** CLI & MCP server.

Plug-and-play with **AGY, Codex, Claude**, and any MCP-compatible AI agent.

## Features
- **Zero-JS Core CSS (`embed/oniya.css`)** — Works in React, Vue, Svelte, Go, Rust, Laravel, HTMX, and plain HTML.
- **Ultra-Slim IoT Mode (`embed/oniya-lite.css`)** — Tiny CSS for Termux, Chromebooks, Raspberry Pi, and ESP32 web dashboards.
- **Tailwind v4 `@theme` Preset (`embed/theme.css`)** — Semantic OKLCH light/dark tokens agents generate accurately.
- **Single-Binary Go CLI & MCP (`cmd/oniya`)** — Zero external Go dependencies, ~5–15 MB RAM, effortless static cross-compilation.
- **Composable Recipes (`embed/recipes/`)** — Mix UI (`html`, `react`, `vue`, `svelte`, `blade`) + Backend (`go`, `rust`, `node`, `bun`, `python`) + Agent configs (`.mcp.json`, `AGENTS.md`).
- **Unified Dev Proxy (`oniya dev`)** — Run multiple UIs and backends declared in `oniya.toml` behind one port with `/oniya/*` served automatically.

## Build

Requires **Go 1.22+**:

```sh
go build -o bin/oniya ./cmd/oniya
```

### Cross-compile (Chromebook, Termux, Raspberry Pi, IoT)

```sh
# Linux x64 / Chromebook
GOOS=linux GOARCH=amd64 go build -o bin/oniya-linux-amd64 ./cmd/oniya
# Linux ARM64 (Raspberry Pi 4/5, ARM Chromebooks, servers)
GOOS=linux GOARCH=arm64 go build -o bin/oniya-linux-arm64 ./cmd/oniya
# Linux ARMv7 (older Raspberry Pi / IoT SBCs)
GOOS=linux GOARCH=arm GOARM=7 go build -o bin/oniya-linux-armv7 ./cmd/oniya
# Android ARM64 (Termux)
GOOS=android GOARCH=arm64 go build -o bin/oniya-android-arm64 ./cmd/oniya
```

## Quick Start

### via `npx` (JS/TS developers)

```sh
npx @oniya-labs/ui doctor
npx @oniya-labs/ui init --name my-saas --ui html --backend go
```

### via standalone Go binary (no Node needed)

```sh
# Check local toolchains & device environment
./bin/oniya doctor

# Scaffold a new polyglot project
./bin/oniya init --name my-saas --ui html --backend go

# List or print ready-to-use component snippets
./bin/oniya add --list
./bin/oniya add button

# Run unified dev server & reverse proxy from oniya.toml
cd my-saas && ../bin/oniya dev

# Validate HTML/JSX/Vue/Svelte/Blade templates against manifest.json
../bin/oniya validate .

# Compile a compact Markdown UI file (.oniya.md) to standalone HTML
../bin/oniya render examples/dashboard.oniya.md -o web/dashboard.html

# Run the built-in stdio MCP server (used by .mcp.json)
../bin/oniya mcp
```

## Tailwind v4 Usage

```css
@import "tailwindcss";
@import "@oniya-labs/ui/theme.css";
```

## License

MIT — © 2026 Oniya Labs
