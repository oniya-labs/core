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
  ["home", "Navigation", '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" fill="black" fill-opacity=".16" stroke="none"/><path d="M3 10.5 12 3l9 7.5M5 12v7a1.5 1.5 0 0 0 1.5 1.5H10v-5h4v5h3.5A1.5 1.5 0 0 0 19 19v-7"/><circle cx="12" cy="8.5" r=".9" fill="black" stroke="none"/>'],
  ["menu", "Navigation", '<path d="M4 7h11M4 12h16M4 17h7"/><circle cx="18.5" cy="7" r="1.2" fill="black" stroke="none"/><circle cx="14.5" cy="17" r="1.2" fill="black" stroke="none"/>'],
  ["x", "Navigation", '<rect x="3" y="3" width="18" height="18" rx="6" fill="black" fill-opacity=".12" stroke="none"/><path d="M16 8 8 16M8 8l8 8"/>'],
  ["arrow-left", "Navigation", '<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".12" stroke="none"/><path d="M16 12H8m4-4-4 4 4 4"/>'],
  ["arrow-right", "Navigation", '<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".12" stroke="none"/><path d="M8 12h8m-4-4 4 4-4 4"/>'],
  ["chevron-down", "Navigation", '<rect x="4" y="4" width="16" height="16" rx="5" fill="black" fill-opacity=".12" stroke="none"/><path d="m8 10.5 4 4 4-4"/>'],
  ["chevron-right", "Navigation", '<rect x="4" y="4" width="16" height="16" rx="5" fill="black" fill-opacity=".12" stroke="none"/><path d="m10.5 8 4 4-4 4"/>'],
  ["external-link", "Navigation", '<rect x="4" y="7" width="13" height="13" rx="3" fill="black" fill-opacity=".14" stroke="none"/><path d="M14 4h6v6M10 14 20 4M17 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"/>'],
  ["search", "Navigation", '<circle cx="11" cy="11" r="6.5" fill="black" fill-opacity=".14"/><path d="M11 8a3 3 0 0 0-3 3M20 20l-3.8-3.8"/>'],
  ["sidebar", "Navigation", '<rect x="3" y="4" width="6" height="16" rx="2" fill="black" fill-opacity=".18" stroke="none"/><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>'],

  // Actions
  ["plus", "Actions", '<rect x="3" y="3" width="18" height="18" rx="6" fill="black" fill-opacity=".14" stroke="none"/><path d="M12 7.5v9M7.5 12h9"/>'],
  ["minus", "Actions", '<rect x="3" y="3" width="18" height="18" rx="6" fill="black" fill-opacity=".14" stroke="none"/><path d="M7.5 12h9"/>'],
  ["check", "Actions", '<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14" stroke="none"/><path d="m8 12.5 2.8 2.8L16.5 9"/>'],
  ["copy", "Actions", '<rect x="9" y="9" width="11" height="11" rx="3" fill="black" fill-opacity=".16"/><path d="M5 14.5H4.5A1.5 1.5 0 0 1 3 13V5a2 2 0 0 1 2-2h8a1.5 1.5 0 0 1 1.5 1.5V5"/>'],
  ["trash", "Actions", '<path d="M6.5 7.5h11l-.9 11.5a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z" fill="black" fill-opacity=".14"/><path d="M4 7.5h16M10 11.5v5M14 11.5v5M9.5 7.5v-2a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5v2"/>'],
  ["edit", "Actions", '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z" fill="black" fill-opacity=".15"/><path d="M14.5 5.5l3 3M13 20h7"/>'],
  ["download", "Actions", '<rect x="4" y="15" width="16" height="5" rx="2" fill="black" fill-opacity=".16" stroke="none"/><path d="M12 3.5v10.5m0 0-3.8-3.8M12 14l3.8-3.8M4.5 19.5h15"/>'],
  ["upload", "Actions", '<rect x="4" y="15" width="16" height="5" rx="2" fill="black" fill-opacity=".16" stroke="none"/><path d="M12 14V3.5m0 0-3.8 3.8M12 3.5l3.8 3.8M4.5 19.5h15"/>'],
  ["refresh", "Actions", '<circle cx="12" cy="12" r="8.5" fill="black" fill-opacity=".1" stroke="none"/><path d="M19.5 11.5a7.5 7.5 0 1 0-2.1 5.2M19.5 5.5v6h-6"/>'],
  ["send", "Actions", '<path d="m21 3-6.5 18-3.8-8.2L2.5 9z" fill="black" fill-opacity=".15"/><path d="M21 3 10.7 12.8"/>'],

  // UI & Layout
  ["sun", "UI & Layout", '<circle cx="12" cy="12" r="4.5" fill="black" fill-opacity=".2"/><path d="M12 2.5v2M12 19.5v2M4.5 12h-2M21.5 12h-2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>'],
  ["moon", "UI & Layout", '<path d="M19.8 14.3A8.2 8.2 0 0 1 9.7 4.2a8.2 8.2 0 1 0 10.1 10.1z" fill="black" fill-opacity=".18"/><circle cx="17.5" cy="6.5" r="1" fill="black" stroke="none"/>'],
  ["settings", "UI & Layout", '<circle cx="12" cy="12" r="7.5" fill="black" fill-opacity=".12" stroke="none"/><circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>'],
  ["filter", "UI & Layout", '<path d="M3.5 5.5h17l-6.6 7.4V19l-3.8-1.9v-4.2z" fill="black" fill-opacity=".15"/>'],
  ["grid", "UI & Layout", '<rect x="3" y="3" width="7.5" height="7.5" rx="2.5" fill="black" fill-opacity=".2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2.5" fill="black" fill-opacity=".2"/>'],
  ["list", "UI & Layout", '<circle cx="4.5" cy="6.5" r="1.4" fill="black" stroke="none"/><circle cx="4.5" cy="12" r="1.4" fill="black" stroke="none"/><circle cx="4.5" cy="17.5" r="1.4" fill="black" stroke="none"/><path d="M9 6.5h11M9 12h8M9 17.5h11"/>'],
  ["layers", "UI & Layout", '<path d="m12 3 9 5-9 5-9-5z" fill="black" fill-opacity=".18"/><path d="m3.5 13 8.5 4.7 8.5-4.7M3.5 17.5 12 22l8.5-4.5"/>'],
  ["eye", "UI & Layout", '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="black" fill-opacity=".14"/><circle cx="12" cy="12" r="2.8" fill="black" stroke="none"/>'],
  ["lock", "UI & Layout", '<rect x="4" y="11" width="16" height="10" rx="3.5" fill="black" fill-opacity=".16"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/><circle cx="12" cy="16" r="1.2" fill="black" stroke="none"/>'],
  ["unlock", "UI & Layout", '<rect x="4" y="11" width="16" height="10" rx="3.5" fill="black" fill-opacity=".16"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.8"/><circle cx="12" cy="16" r="1.2" fill="black" stroke="none"/>'],

  // Communication & Status
  ["bell", "Communication", '<path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9z" fill="black" fill-opacity=".16"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/><circle cx="18" cy="5.5" r="1.5" fill="black" stroke="none"/>'],
  ["mail", "Communication", '<rect x="3" y="5" width="18" height="14" rx="3" fill="black" fill-opacity=".14"/><path d="m4 7.5 8 5.5 8-5.5"/>'],
  ["message", "Communication", '<path d="M21 14a3 3 0 0 1-3 3H8l-5 4V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z" fill="black" fill-opacity=".14"/><circle cx="8.5" cy="10.5" r=".9" fill="black" stroke="none"/><circle cx="12" cy="10.5" r=".9" fill="black" stroke="none"/><circle cx="15.5" cy="10.5" r=".9" fill="black" stroke="none"/>'],
  ["info", "Communication", '<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M12 11.2v4.8"/><circle cx="12" cy="8" r=".9" fill="black" stroke="none"/>'],
  ["alert", "Communication", '<path d="M12 3.5 21 19.5H3z" fill="black" fill-opacity=".15"/><path d="M12 9.5v4.5"/><circle cx="12" cy="16.8" r=".9" fill="black" stroke="none"/>'],
  ["check-circle", "Communication", '<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".15"/><path d="m8.2 12.2 2.6 2.6 5-5.2"/>'],
  ["x-circle", "Communication", '<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".15"/><path d="m9 9 6 6m0-6-6 6"/>'],
  ["clock", "Communication", '<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M12 7.2v4.8l3.2 2"/>'],
  ["calendar", "Communication", '<path d="M3 9h18v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="black" fill-opacity=".13" stroke="none"/><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v3.5M8 3v3.5M3 9.5h18"/>'],
  ["star", "Communication", '<path d="m12 3 2.7 5.5 6 .9-4.3 4.2 1 6L12 16.8 6.6 19.6l1-6L3.3 9.4l6-.9z" fill="black" fill-opacity=".18"/>'],

  // Dev & Cloud
  ["code", "Dev & Cloud", '<rect x="3" y="4" width="18" height="16" rx="4" fill="black" fill-opacity=".12" stroke="none"/><path d="m8.5 8.5-3.5 3.5 3.5 3.5M15.5 8.5 19 12l-3.5 3.5M13.2 6.5l-2.4 11"/>'],
  ["terminal", "Dev & Cloud", '<rect x="3" y="4" width="18" height="16" rx="3.5" fill="black" fill-opacity=".14"/><path d="m7 9.5 3 2.5-3 2.5M12.5 14.5h4.5"/>'],
  ["database", "Dev & Cloud", '<ellipse cx="12" cy="6" rx="7.5" ry="2.8" fill="black" fill-opacity=".2"/><path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>'],
  ["server", "Dev & Cloud", '<rect x="3" y="3.5" width="18" height="7" rx="2.5" fill="black" fill-opacity=".15"/><rect x="3" y="13.5" width="18" height="7" rx="2.5" fill="black" fill-opacity=".15"/><circle cx="7.2" cy="7" r="1" fill="black" stroke="none"/><circle cx="7.2" cy="17" r="1" fill="black" stroke="none"/>'],
  ["cloud", "Dev & Cloud", '<path d="M7 18.5h10.5a4 4 0 0 0 .8-7.9A5.8 5.8 0 0 0 7 9.2a4.6 4.6 0 0 0 0 9.3z" fill="black" fill-opacity=".16"/>'],
  ["zap", "Dev & Cloud", '<path d="M13 2.5 4.5 13.5h6.7l-.9 8 9.2-11.5h-6.8z" fill="black" fill-opacity=".18"/>'],
  ["globe", "Dev & Cloud", '<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".13"/><path d="M3.5 12h17M12 3a12.5 12.5 0 0 1 0 18M12 3a12.5 12.5 0 0 0 0 18"/>'],
  ["user", "Dev & Cloud", '<circle cx="12" cy="8" r="3.8" fill="black" fill-opacity=".2"/><path d="M5 20a7 7 0 0 1 14 0"/>'],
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
