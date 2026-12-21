# Oniya Recipe Specification (v1 Draft)

This document defines the contract for community **UI** and **backend** recipes compatible with `@oniya-labs/ui` and `oniya init`.

## Directory Layout

Every recipe lives in its own directory with a `recipe.json` manifest and one or more template files:

```text
my-recipe/
  recipe.json
  files/
    index.html        # or main.go, server.mjs, App.tsx, etc.
```

## `recipe.json` Schema

```json
{
  "schema": "oniya-recipe/v1",
  "name": "astro-blog",
  "kind": "ui",
  "version": "0.1.0",
  "summary": "Minimal Astro blog styled with Oniya UI and OKLCH tokens.",
  "author": "oniya-labs",
  "license": "MIT",
  "requires": {
    "oniya": ">=0.3.2"
  },
  "files": [
    { "src": "files/index.html", "dest": "web/index.html" }
  ],
  "config": {
    "serviceType": "html",
    "mount": "/",
    "dir": "./web",
    "dev": "npm run dev",
    "proxy": "http://127.0.0.1:4321"
  },
  "assets": ["oniya.css", "oniya.js", "tokens.json"]
}
```

### Fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `schema` | string | yes | Must be `"oniya-recipe/v1"`. |
| `name` | string | yes | Lowercase kebab-case identifier (`[a-z0-9-]+`). |
| `kind` | string | yes | Either `"ui"` or `"backend"`. |
| `version` | string | yes | SemVer string. |
| `summary` | string | yes | Short one-line description shown in pickers and docs. |
| `files` | array | yes | List of `{ "src": "...", "dest": "..." }` mappings. Paths must be relative (no `..`). |
| `config` | object | no | Optional `[[service]]` defaults written to `oniya.toml`. |
| `assets` | string[] | no | Subset of embedded Oniya assets to copy into `<project>/oniya/`. |

## Template Tokens

Files listed under `files` may use these placeholder tokens:

- `{{NAME}}` — target project directory/name passed to `oniya init --name`.
- `{{VERSION}}` — current Oniya CLI version.

## Validation Rules

Before publishing or loading a recipe:
1. `schema` must equal `"oniya-recipe/v1"`.
2. Every `src` path must exist inside the recipe directory and must not escape via `..`.
3. Every `dest` path must be relative and must not overwrite `.git/` or `oniya/`.
4. All HTML/JSX/Vue/Svelte templates must pass `oniya validate <dir>` with 0 errors.
5. Recipes must never bundle executable binaries or run arbitrary install scripts automatically.
