#!/usr/bin/env node
/**
 * Generates embed/icons.json and embed/oniya-icons.css (zero-font CSS SVG mask icons).
 * Usage: node scripts/build-icons.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const ICONS = [
  // Navigation
  ["home", "Navigation", '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/>'],
  ["menu", "Navigation", '<path d="M4 6h16M4 12h16M4 18h16"/>'],
  ["x", "Navigation", '<path d="M18 6 6 18M6 6l12 12"/>'],
  ["arrow-left", "Navigation", '<path d="M19 12H5m6-6-6 6 6 6"/>'],
  ["arrow-right", "Navigation", '<path d="M5 12h14m-6-6 6 6-6 6"/>'],
  ["chevron-down", "Navigation", '<path d="m6 9 6 6 6-6"/>'],
  ["chevron-right", "Navigation", '<path d="m9 6 6 6-6 6"/>'],
  ["external-link", "Navigation", '<path d="M14 4h6v6M10 14 20 4M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>'],
  ["search", "Navigation", '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'],
  ["sidebar", "Navigation", '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>'],

  // Actions
  ["plus", "Actions", '<path d="M12 5v14M5 12h14"/>'],
  ["minus", "Actions", '<path d="M5 12h14"/>'],
  ["check", "Actions", '<path d="m5 12 5 5L20 7"/>'],
  ["copy", "Actions", '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'],
  ["trash", "Actions", '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>'],
  ["edit", "Actions", '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'],
  ["download", "Actions", '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16"/>'],
  ["upload", "Actions", '<path d="M12 15V3m0 0-4 4m4-4 4 4M4 19h16"/>'],
  ["refresh", "Actions", '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>'],
  ["send", "Actions", '<path d="m22 2-7 20-4-9-9-4zM22 2 11 13"/>'],

  // UI & Layout
  ["sun", "UI & Layout", '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'],
  ["moon", "UI & Layout", '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>'],
  ["settings", "UI & Layout", '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>'],
  ["filter", "UI & Layout", '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>'],
  ["grid", "UI & Layout", '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'],
  ["list", "UI & Layout", '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'],
  ["layers", "UI & Layout", '<path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5M3 18l9 5 9-5"/>'],
  ["eye", "UI & Layout", '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
  ["lock", "UI & Layout", '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'],
  ["unlock", "UI & Layout", '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>'],

  // Communication & Status
  ["bell", "Communication", '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 20a2 2 0 0 1-3.4 0"/>'],
  ["mail", "Communication", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'],
  ["message", "Communication", '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'],
  ["info", "Communication", '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'],
  ["alert", "Communication", '<path d="m12 3 9.5 17h-19zM12 10v4M12 17h.01"/>'],
  ["check-circle", "Communication", '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'],
  ["x-circle", "Communication", '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>'],
  ["clock", "Communication", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
  ["calendar", "Communication", '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'],
  ["star", "Communication", '<path d="m12 3 2.7 5.5 6 .9-4.3 4.2 1 6L12 16.8 6.6 19.6l1-6L3.3 9.4l6-.9z"/>'],

  // Dev & Cloud
  ["code", "Dev & Cloud", '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>'],
  ["terminal", "Dev & Cloud", '<path d="m4 17 6-5-6-5M12 19h8"/>'],
  ["database", "Dev & Cloud", '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'],
  ["server", "Dev & Cloud", '<rect x="3" y="3" width="18" height="7" rx="1.5"/><rect x="3" y="14" width="18" height="7" rx="1.5"/><path d="M7 6.5h.01M7 17.5h.01"/>'],
  ["cloud", "Dev & Cloud", '<path d="M6.5 19h11a4.5 4.5 0 0 0 .9-8.9A6 6 0 0 0 6.5 8.5 4 4 0 0 0 6.5 19z"/>'],
  ["zap", "Dev & Cloud", '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'],
  ["globe", "Dev & Cloud", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/>'],
  ["user", "Dev & Cloud", '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>'],
];

const enc = (svg) =>
  svg
    .replace(/"/g, "'")
    .replace(/</g, "%3C")
    .replace(/>/g, "%3E")
    .replace(/#/g, "%23")
    .replace(/\s+/g, " ");

const lines = [
  "/* Oniya Icons — 48 minimal CSS SVG mask icons (MIT, zero font files) */",
  ".on-icon {",
  "  display: inline-block;",
  "  width: var(--on-icon-size, 1em);",
  "  height: var(--on-icon-size, 1em);",
  "  vertical-align: -0.15em;",
  "  flex-shrink: 0;",
  "  background-color: currentColor;",
  "  -webkit-mask: var(--on-icon) no-repeat center / contain;",
  "  mask: var(--on-icon) no-repeat center / contain;",
  "}",
];

const manifest = {
  name: "oniya-icons",
  count: ICONS.length,
  icons: ICONS.map(([name, category, body]) => {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'>${body}</svg>`;
    lines.push(`.on-icon-${name} { --on-icon: url("data:image/svg+xml,${enc(svg)}"); }`);
    return { name, category, class: `on-icon-${name}`, body };
  }),
};

fs.writeFileSync(path.join(root, "embed", "oniya-icons.css"), lines.join("\n") + "\n");
fs.writeFileSync(path.join(root, "embed", "icons.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Generated ${ICONS.length} icons -> embed/oniya-icons.css & embed/icons.json`);
