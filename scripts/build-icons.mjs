#!/usr/bin/env node
/**
 * Generates Oniya Icons (208 icons):
 *   - embed/oniya-icons.css       (signature alpha-duotone geometric style)
 *   - embed/oniya-icons-line.css  (clean single-tone outline style)
 *   - embed/icons.json            (metadata for picker UI & MCP agents)
 * Usage: node scripts/build-icons.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const sq = (rx = 6, op = ".12") => `<rect x="3" y="3" width="18" height="18" rx="${rx}" fill="black" fill-opacity="${op}" stroke="none"/>`;
const cr = (op = ".13") => `<circle cx="12" cy="12" r="9" fill="black" fill-opacity="${op}" stroke="none"/>`;
const dot = (cx, cy, r = 1) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="black" stroke="none"/>`;

const ICONS = [
  // 1. Navigation (22)
  ["home", "Navigation", `<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" fill="black" fill-opacity=".16" stroke="none"/><path d="M3 10.5 12 3l9 7.5M5 12v7a1.5 1.5 0 0 0 1.5 1.5H10v-5h4v5h3.5A1.5 1.5 0 0 0 19 19v-7"/>${dot(12, 8.5, ".9")}`],
  ["menu", "Navigation", `<path d="M4 7h11M4 12h16M4 17h7"/>${dot(18.5, 7, 1.2)}${dot(14.5, 17, 1.2)}`],
  ["x", "Navigation", `${sq(6, ".12")}<path d="M16 8 8 16M8 8l8 8"/>`],
  ["arrow-left", "Navigation", `${cr(".12")}<path d="M16 12H8m4-4-4 4 4 4"/>`],
  ["arrow-right", "Navigation", `${cr(".12")}<path d="M8 12h8m-4-4 4 4-4 4"/>`],
  ["arrow-up", "Navigation", `${cr(".12")}<path d="M12 16V8m-4 4 4-4 4 4"/>`],
  ["arrow-down", "Navigation", `${cr(".12")}<path d="M12 8v8m-4-4 4 4 4-4"/>`],
  ["arrow-up-right", "Navigation", `${sq(5, ".12")}<path d="M8.5 15.5 15.5 8.5M9.5 8.5h6v6"/>`],
  ["arrow-down-left", "Navigation", `${sq(5, ".12")}<path d="M15.5 8.5 8.5 15.5M14.5 15.5h-6v-6"/>`],
  ["arrow-left-right", "Navigation", `${sq(5, ".11")}<path d="M7 9h10l-2.5-2.5M17 15H7l2.5 2.5"/>`],
  ["arrow-up-down", "Navigation", `${sq(5, ".11")}<path d="M9 7v10l-2.5-2.5M15 17V7l2.5 2.5"/>`],
  ["chevron-down", "Navigation", `${sq(5, ".11")}<path d="m8 10.5 4 4 4-4"/>`],
  ["chevron-up", "Navigation", `${sq(5, ".11")}<path d="m8 13.5 4-4 4 4"/>`],
  ["chevron-left", "Navigation", `${sq(5, ".11")}<path d="m13.5 8-4 4 4 4"/>`],
  ["chevron-right", "Navigation", `${sq(5, ".11")}<path d="m10.5 8 4 4-4 4"/>`],
  ["chevrons-left", "Navigation", `${sq(5, ".1")}<path d="m12 8-4 4 4 4m4-8-4 4 4 4"/>`],
  ["chevrons-right", "Navigation", `${sq(5, ".1")}<path d="m8 8 4 4-4 4m4-8 4 4-4 4"/>`],
  ["external-link", "Navigation", `<rect x="4" y="7" width="13" height="13" rx="3" fill="black" fill-opacity=".14" stroke="none"/><path d="M14 4h6v6M10 14 20 4M17 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"/>`],
  ["search", "Navigation", `<circle cx="11" cy="11" r="6.5" fill="black" fill-opacity=".14"/><path d="M11 8a3 3 0 0 0-3 3M20 20l-3.8-3.8"/>`],
  ["zoom-in", "Navigation", `<circle cx="11" cy="11" r="6.5" fill="black" fill-opacity=".14"/><path d="M11 8v6M8 11h6M20 20l-3.8-3.8"/>`],
  ["zoom-out", "Navigation", `<circle cx="11" cy="11" r="6.5" fill="black" fill-opacity=".14"/><path d="M8 11h6M20 20l-3.8-3.8"/>`],
  ["sidebar", "Navigation", `<rect x="3" y="4" width="6" height="16" rx="2" fill="black" fill-opacity=".18" stroke="none"/><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>`],

  // 2. Actions (24)
  ["plus", "Actions", `${sq(6, ".14")}<path d="M12 7.5v9M7.5 12h9"/>`],
  ["minus", "Actions", `${sq(6, ".14")}<path d="M7.5 12h9"/>`],
  ["check", "Actions", `${cr(".14")}<path d="m8 12.5 2.8 2.8L16.5 9"/>`],
  ["copy", "Actions", `<rect x="9" y="9" width="11" height="11" rx="3" fill="black" fill-opacity=".16"/><path d="M5 14.5H4.5A1.5 1.5 0 0 1 3 13V5a2 2 0 0 1 2-2h8a1.5 1.5 0 0 1 1.5 1.5V5"/>`],
  ["clipboard", "Actions", `<rect x="5" y="5" width="14" height="16" rx="3" fill="black" fill-opacity=".14"/><rect x="9" y="3" width="6" height="4" rx="1.5"/><path d="M9 12h6M9 16h4"/>`],
  ["trash", "Actions", `<path d="M6.5 7.5h11l-.9 11.5a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z" fill="black" fill-opacity=".14"/><path d="M4 7.5h16M10 11.5v5M14 11.5v5M9.5 7.5v-2a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5v2"/>`],
  ["edit", "Actions", `<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z" fill="black" fill-opacity=".15"/><path d="M14.5 5.5l3 3M13 20h7"/>`],
  ["pen", "Actions", `<path d="M16 4a2.2 2.2 0 0 1 3.1 3.1L8.5 17.7 4 19l1.3-4.5z" fill="black" fill-opacity=".16"/><path d="M14.2 5.8l3.5 3.5"/>`],
  ["download", "Actions", `<rect x="4" y="15" width="16" height="5" rx="2" fill="black" fill-opacity=".16" stroke="none"/><path d="M12 3.5v10.5m0 0-3.8-3.8M12 14l3.8-3.8M4.5 19.5h15"/>`],
  ["upload", "Actions", `<rect x="4" y="15" width="16" height="5" rx="2" fill="black" fill-opacity=".16" stroke="none"/><path d="M12 14V3.5m0 0-3.8 3.8M12 3.5l3.8 3.8M4.5 19.5h15"/>`],
  ["refresh", "Actions", `${cr(".1")}<path d="M19.5 11.5a7.5 7.5 0 1 0-2.1 5.2M19.5 5.5v6h-6"/>`],
  ["rotate-ccw", "Actions", `${cr(".1")}<path d="M4.5 11.5a7.5 7.5 0 1 1 2.1 5.2M4.5 5.5v6h6"/>`],
  ["undo", "Actions", `${sq(5, ".1")}<path d="M8 9H5V6M5.5 9a6.5 6.5 0 1 1 1.5 7.5"/>`],
  ["redo", "Actions", `${sq(5, ".1")}<path d="M16 9h3V6m-.5 3A6.5 6.5 0 1 0 17 16.5"/>`],
  ["send", "Actions", `<path d="m21 3-6.5 18-3.8-8.2L2.5 9z" fill="black" fill-opacity=".15"/><path d="M21 3 10.7 12.8"/>`],
  ["share", "Actions", `${dot(18, 6, 2.5)}${dot(6, 12, 2.5)}${dot(18, 18, 2.5)}<path d="m8.2 10.9 7.6-3.8M8.2 13.1l7.6 3.8"/>`],
  ["save", "Actions", `<path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" fill="black" fill-opacity=".14"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>`],
  ["link", "Actions", `<path d="M10 13.5a4.5 4.5 0 0 0 6.4.4l2.4-2.4a4.5 4.5 0 0 0-6.4-6.4L11 6.5M14 10.5a4.5 4.5 0 0 0-6.4-.4L5.2 12.5a4.5 4.5 0 0 0 6.4 6.4L13 17.5"/>`],
  ["unlink", "Actions", `<path d="m18.8 12.5 1-1a4.2 4.2 0 0 0-6-6l-1 1M5.2 11.5l-1 1a4.2 4.2 0 0 0 6 6l1-1M4 4l16 16"/>`],
  ["bookmark", "Actions", `<path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4z" fill="black" fill-opacity=".16"/>`],
  ["pin", "Actions", `<path d="m15 4 5 5-3 3-1 5-4-4-5 5-1-1 5-5-4-4 5-1z" fill="black" fill-opacity=".16"/>`],
  ["log-in", "Actions", `<rect x="11" y="4" width="9" height="16" rx="2.5" fill="black" fill-opacity=".14"/><path d="M4 12h10m-3.5-3.5L14 12l-3.5 3.5"/>`],
  ["log-out", "Actions", `<rect x="4" y="4" width="9" height="16" rx="2.5" fill="black" fill-opacity=".14"/><path d="M10 12h10m-3.5-3.5L20 12l-3.5 3.5"/>`],
  ["power", "Actions", `${cr(".1")}<path d="M12 4v7M7.8 6.5a7 7 0 1 0 8.4 0"/>`],

  // 3. UI & Layout (24)
  ["sun", "UI & Layout", `<circle cx="12" cy="12" r="4.5" fill="black" fill-opacity=".2"/><path d="M12 2.5v2M12 19.5v2M4.5 12h-2M21.5 12h-2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>`],
  ["moon", "UI & Layout", `<path d="M19.8 14.3A8.2 8.2 0 0 1 9.7 4.2a8.2 8.2 0 1 0 10.1 10.1z" fill="black" fill-opacity=".18"/>${dot(17.5, 6.5, 1)}`],
  ["settings", "UI & Layout", `<circle cx="12" cy="12" r="7.5" fill="black" fill-opacity=".12" stroke="none"/><circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>`],
  ["sliders", "UI & Layout", `<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2" fill="black" fill-opacity=".2"/><circle cx="10" cy="17" r="2.2" fill="black" fill-opacity=".2"/>`],
  ["filter", "UI & Layout", `<path d="M3.5 5.5h17l-6.6 7.4V19l-3.8-1.9v-4.2z" fill="black" fill-opacity=".15"/>`],
  ["grid", "UI & Layout", `<rect x="3" y="3" width="7.5" height="7.5" rx="2.5" fill="black" fill-opacity=".2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2.5" fill="black" fill-opacity=".2"/>`],
  ["list", "UI & Layout", `${dot(4.5, 6.5, 1.4)}${dot(4.5, 12, 1.4)}${dot(4.5, 17.5, 1.4)}<path d="M9 6.5h11M9 12h8M9 17.5h11"/>`],
  ["columns", "UI & Layout", `<rect x="3" y="4" width="8" height="16" rx="2" fill="black" fill-opacity=".16"/><rect x="13" y="4" width="8" height="16" rx="2"/>`],
  ["rows", "UI & Layout", `<rect x="3" y="4" width="18" height="7" rx="2" fill="black" fill-opacity=".16"/><rect x="3" y="13" width="18" height="7" rx="2"/>`],
  ["layout", "UI & Layout", `<rect x="3" y="4" width="18" height="5" rx="2" fill="black" fill-opacity=".16" stroke="none"/><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M9 9v11"/>`],
  ["layers", "UI & Layout", `<path d="m12 3 9 5-9 5-9-5z" fill="black" fill-opacity=".18"/><path d="m3.5 13 8.5 4.7 8.5-4.7M3.5 17.5 12 22l8.5-4.5"/>`],
  ["maximize", "UI & Layout", `${sq(5, ".1")}<path d="M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6"/>`],
  ["minimize", "UI & Layout", `${sq(5, ".1")}<path d="M4 14h6v6M20 10h-6V4M14 10l6-6M10 14l-6 6"/>`],
  ["move", "UI & Layout", `<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>`],
  ["more-h", "UI & Layout", `${dot(5.5, 12, 2)}${dot(12, 12, 2)}${dot(18.5, 12, 2)}`],
  ["more-v", "UI & Layout", `${dot(12, 5.5, 2)}${dot(12, 12, 2)}${dot(12, 18.5, 2)}`],
  ["eye", "UI & Layout", `<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="black" fill-opacity=".14"/>${dot(12, 12, 2.8)}`],
  ["eye-off", "UI & Layout", `<path d="M3 3l18 18M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5M6.5 6.8C4 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.4-.5 4.8-1.3M9.8 5.7A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a15.3 15.3 0 0 1-2.5 3.4"/>`],
  ["palette", "UI & Layout", `<path d="M12 3a9 9 0 0 0 0 18c1.4 0 2.2-1 2.2-2.1 0-.6-.2-1.1-.6-1.5-.3-.4-.5-.9-.5-1.4 0-1.1.9-2 2-2H17a4 4 0 0 0 4-4c0-4-4-7-9-7z" fill="black" fill-opacity=".14"/>${dot(7.5, 11.5, 1.1)}${dot(10, 7.8, 1.1)}${dot(14.5, 7.8, 1.1)}`],
  ["sparkles", "UI & Layout", `<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z" fill="black" fill-opacity=".18"/><path d="M19 4v3M17.5 5.5h3M5 17v3M3.5 18.5h3"/>`],
  ["hash", "UI & Layout", `${sq(6, ".1")}<path d="M5 9.5h14M5 14.5h14M10 4.5 8.5 19.5M15.5 4.5 14 19.5"/>`],
  ["type", "UI & Layout", `${sq(6, ".1")}<path d="M6 7V5h12v2M12 5v14M9 19h6"/>`],
  ["bold", "UI & Layout", `<path d="M7 5h6.5a3.5 3.5 0 0 1 0 7H7zM7 12h7.5a3.5 3.5 0 0 1 0 7H7z" fill="black" fill-opacity=".15"/>`],
  ["italic", "UI & Layout", `<path d="M10 5h8M6 19h8M14 5l-4 14"/>`],

  // 4. Communication (20)
  ["bell", "Communication", `<path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9z" fill="black" fill-opacity=".16"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/>${dot(18, 5.5, 1.5)}`],
  ["bell-off", "Communication", `<path d="M9.4 4.3A6 6 0 0 1 18 9c0 2.5.4 4.4 1 5.6M6.2 9.4c0 4.8-2.7 7.1-2.7 7.1h13M10.3 20a2 2 0 0 0 3.4 0M3 3l18 18"/>`],
  ["mail", "Communication", `<rect x="3" y="5" width="18" height="14" rx="3" fill="black" fill-opacity=".14"/><path d="m4 7.5 8 5.5 8-5.5"/>`],
  ["mail-open", "Communication", `<path d="M3 10.5 12 4l9 6.5V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="black" fill-opacity=".14"/><path d="m3.5 10.5 8.5 5.5 8.5-5.5"/>`],
  ["inbox", "Communication", `<path d="M4 13h4.5l1.5 2.5h4l1.5-2.5H20v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="black" fill-opacity=".16"/><path d="M4 13 6.2 5.5A2 2 0 0 1 8.1 4h7.8a2 2 0 0 1 1.9 1.5L20 13"/>`],
  ["message", "Communication", `<path d="M21 14a3 3 0 0 1-3 3H8l-5 4V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z" fill="black" fill-opacity=".14"/>${dot(8.5, 10.5, ".9")}${dot(12, 10.5, ".9")}${dot(15.5, 10.5, ".9")}`],
  ["messages", "Communication", `<path d="M4 6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8l-4 3z" fill="black" fill-opacity=".15"/><path d="M17 9h2a2 2 0 0 1 2 2v8l-3-2.5h-7a2 2 0 0 1-2-2V14"/>`],
  ["phone", "Communication", `<path d="M6.6 3h3l1.4 4.2-2.1 1.5a12 12 0 0 0 6.4 6.4l1.5-2.1L21 14.4v3a2.6 2.6 0 0 1-2.8 2.6A16.5 16.5 0 0 1 4 5.8 2.6 2.6 0 0 1 6.6 3z" fill="black" fill-opacity=".15"/>`],
  ["video", "Communication", `<rect x="3" y="6" width="13" height="12" rx="3" fill="black" fill-opacity=".15"/><path d="m16 10 5-3v10l-5-3z"/>`],
  ["mic", "Communication", `<rect x="9" y="3" width="6" height="11" rx="3" fill="black" fill-opacity=".16"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3.5M9 21h6"/>`],
  ["info", "Communication", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M12 11.2v4.8"/>${dot(12, 8, ".9")}`],
  ["help", "Communication", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.9.8c0 1.8-2.5 2.2-2.5 3.7"/>${dot(12, 16.8, ".9")}`],
  ["alert", "Communication", `<path d="M12 3.5 21 19.5H3z" fill="black" fill-opacity=".15"/><path d="M12 9.5v4.5"/>${dot(12, 16.8, ".9")}`],
  ["alert-circle", "Communication", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".15"/><path d="M12 7.5v5.5"/>${dot(12, 16.2, ".9")}`],
  ["check-circle", "Communication", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".15"/><path d="m8.2 12.2 2.6 2.6 5-5.2"/>`],
  ["x-circle", "Communication", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".15"/><path d="m9 9 6 6m0-6-6 6"/>`],
  ["clock", "Communication", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M12 7.2v4.8l3.2 2"/>`],
  ["calendar", "Communication", `<path d="M3 9h18v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="black" fill-opacity=".13" stroke="none"/><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v3.5M8 3v3.5M3 9.5h18"/>`],
  ["star", "Communication", `<path d="m12 3 2.7 5.5 6 .9-4.3 4.2 1 6L12 16.8 6.6 19.6l1-6L3.3 9.4l6-.9z" fill="black" fill-opacity=".18"/>`],
  ["heart", "Communication", `<path d="M12 20s-7.5-4.7-8.8-9.2A4.8 4.8 0 0 1 12 6.8a4.8 4.8 0 0 1 8.8 4C19.5 15.3 12 20 12 20z" fill="black" fill-opacity=".18"/>`],

  // 5. Dev & Cloud (24)
  ["code", "Dev & Cloud", `<rect x="3" y="4" width="18" height="16" rx="4" fill="black" fill-opacity=".12" stroke="none"/><path d="m8.5 8.5-3.5 3.5 3.5 3.5M15.5 8.5 19 12l-3.5 3.5M13.2 6.5l-2.4 11"/>`],
  ["terminal", "Dev & Cloud", `<rect x="3" y="4" width="18" height="16" rx="3.5" fill="black" fill-opacity=".14"/><path d="m7 9.5 3 2.5-3 2.5M12.5 14.5h4.5"/>`],
  ["braces", "Dev & Cloud", `${sq(5, ".1")}<path d="M9 5C7.2 5 6.8 6 6.8 7.5v2c0 1.2-.8 2-1.8 2.5 1 .5 1.8 1.3 1.8 2.5v2c0 1.5.4 2.5 2.2 2.5M15 5c1.8 0 2.2 1 2.2 2.5v2c0 1.2.8 2 1.8 2.5-1 .5-1.8 1.3-1.8 2.5v2c0 1.5-.4 2.5-2.2 2.5"/>`],
  ["brackets", "Dev & Cloud", `${sq(5, ".1")}<path d="M9 5H6.5v14H9M15 5h2.5v14H15"/>`],
  ["database", "Dev & Cloud", `<ellipse cx="12" cy="6" rx="7.5" ry="2.8" fill="black" fill-opacity=".2"/><path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>`],
  ["server", "Dev & Cloud", `<rect x="3" y="3.5" width="18" height="7" rx="2.5" fill="black" fill-opacity=".15"/><rect x="3" y="13.5" width="18" height="7" rx="2.5" fill="black" fill-opacity=".15"/>${dot(7.2, 7, 1)}${dot(7.2, 17, 1)}`],
  ["cpu", "Dev & Cloud", `<rect x="6" y="6" width="12" height="12" rx="2.5" fill="black" fill-opacity=".16"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>`],
  ["cloud", "Dev & Cloud", `<path d="M7 18.5h10.5a4 4 0 0 0 .8-7.9A5.8 5.8 0 0 0 7 9.2a4.6 4.6 0 0 0 0 9.3z" fill="black" fill-opacity=".16"/>`],
  ["cloud-upload", "Dev & Cloud", `<path d="M6.8 17.5A4.2 4.2 0 0 1 7 9.2a5.8 5.8 0 0 1 11.2 1.4 3.8 3.8 0 0 1-.4 7" fill="black" fill-opacity=".14"/><path d="M12 20v-7m-3 3 3-3 3 3"/>`],
  ["cloud-download", "Dev & Cloud", `<path d="M6.8 17.5A4.2 4.2 0 0 1 7 9.2a5.8 5.8 0 0 1 11.2 1.4 3.8 3.8 0 0 1-.4 7" fill="black" fill-opacity=".14"/><path d="M12 13v7m-3-3 3 3 3-3"/>`],
  ["git-branch", "Dev & Cloud", `<circle cx="6.5" cy="6" r="2.3" fill="black" fill-opacity=".2"/><circle cx="17.5" cy="6" r="2.3" fill="black" fill-opacity=".2"/><circle cx="6.5" cy="18" r="2.3" fill="black" fill-opacity=".2"/><path d="M6.5 8.3v7.4M17.5 8.3c0 4.2-4.8 4.2-11 4.2"/>`],
  ["git-commit", "Dev & Cloud", `<circle cx="12" cy="12" r="3.5" fill="black" fill-opacity=".2"/><path d="M3 12h5.5M15.5 12H21"/>`],
  ["git-merge", "Dev & Cloud", `<circle cx="6.5" cy="6" r="2.3" fill="black" fill-opacity=".2"/><circle cx="6.5" cy="18" r="2.3" fill="black" fill-opacity=".2"/><circle cx="17.5" cy="15" r="2.3" fill="black" fill-opacity=".2"/><path d="M6.5 8.3v7.4M8.8 7.5c4.5 1.5 6.8 3 8.2 5.2"/>`],
  ["git-pr", "Dev & Cloud", `<circle cx="6.5" cy="6" r="2.3" fill="black" fill-opacity=".2"/><circle cx="6.5" cy="18" r="2.3" fill="black" fill-opacity=".2"/><circle cx="17.5" cy="18" r="2.3" fill="black" fill-opacity=".2"/><path d="M6.5 8.3v7.4M17.5 15.7V8a2 2 0 0 0-2-2h-3m0 0 2-2m-2 2 2 2"/>`],
  ["bug", "Dev & Cloud", `<rect x="7" y="7" width="10" height="13" rx="5" fill="black" fill-opacity=".16"/><path d="M9.5 7V5.5a2.5 2.5 0 0 1 5 0V7M3 12h4M17 12h4M4.5 7.5 7 9M19.5 7.5 17 9M4.5 17.5 7 16M19.5 17.5 17 16"/>`],
  ["webhook", "Dev & Cloud", `${dot(12, 6.5, 2.6)}${dot(6.5, 17, 2.6)}${dot(17.5, 17, 2.6)}<path d="m10.8 8.8-3 5.9M13.2 8.8l3 5.9M9.1 17h5.8"/>`],
  ["zap", "Dev & Cloud", `<path d="M13 2.5 4.5 13.5h6.7l-.9 8 9.2-11.5h-6.8z" fill="black" fill-opacity=".18"/>`],
  ["globe", "Dev & Cloud", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".13"/><path d="M3.5 12h17M12 3a12.5 12.5 0 0 1 0 18M12 3a12.5 12.5 0 0 0 0 18"/>`],
  ["wifi", "Dev & Cloud", `<path d="M2.5 9a15 15 0 0 1 19 0M5.8 12.5a10 10 0 0 1 12.4 0M9 16a5.5 5.5 0 0 1 6 0"/>${dot(12, 19, 1.4)}`],
  ["bluetooth", "Dev & Cloud", `<path d="m7 7 10 10-5 4V3l5 4-10 10"/>`],
  ["package", "Dev & Cloud", `<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" fill="black" fill-opacity=".14"/><path d="M12 12 20 7.5M12 12v9M12 12 4 7.5M8 5.2l8 4.5"/>`],
  ["box", "Dev & Cloud", `<rect x="4" y="5" width="16" height="14" rx="3" fill="black" fill-opacity=".14"/><path d="M4 10h16M10 14h4"/>`],
  ["container", "Dev & Cloud", `<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" fill="black" fill-opacity=".13"/><path d="M8 10v5M12 12v5M16 10v5"/>`],
  ["bot", "Dev & Cloud", `<rect x="4" y="7" width="16" height="12" rx="4" fill="black" fill-opacity=".15"/><path d="M12 3v4M2 13h2M20 13h2"/>${dot(9.2, 12.8, 1.2)}${dot(14.8, 12.8, 1.2)}<path d="M9.5 16h5"/>`],

  // 6. Files & Folders (20)
  ["file", "Files", `<path d="M6 3.5h8l5 5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5A1.5 1.5 0 0 1 6.5 3.5z" fill="black" fill-opacity=".14"/><path d="M14 3.5V8.5h5"/>`],
  ["file-text", "Files", `<path d="M6.5 3.5H14l5 5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z" fill="black" fill-opacity=".14"/><path d="M14 3.5V8.5h5M8.5 13h7M8.5 16.5h5"/>`],
  ["file-code", "Files", `<path d="M6.5 3.5H14l5 5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z" fill="black" fill-opacity=".14"/><path d="M14 3.5V8.5h5m-9 4-2 2 2 2m4-4 2 2-2 2"/>`],
  ["file-plus", "Files", `<path d="M6.5 3.5H14l5 5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z" fill="black" fill-opacity=".14"/><path d="M14 3.5V8.5h5M12 11.5v5M9.5 14h5"/>`],
  ["file-check", "Files", `<path d="M6.5 3.5H14l5 5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z" fill="black" fill-opacity=".14"/><path d="M14 3.5V8.5h5m-9.5 5.8 1.8 1.8 3.5-3.6"/>`],
  ["file-x", "Files", `<path d="M6.5 3.5H14l5 5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z" fill="black" fill-opacity=".14"/><path d="M14 3.5V8.5h5m-9 3.5 4 4m0-4-4 4"/>`],
  ["folder", "Files", `<path d="M3 7a2.5 2.5 0 0 1 2.5-2.5H9.5l2 2h7A2.5 2.5 0 0 1 21 9v8.5A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z" fill="black" fill-opacity=".15"/>`],
  ["folder-open", "Files", `<path d="M3 7a2 2 0 0 1 2-2h4.2l1.8 2H18a2 2 0 0 1 2 2v1H6l-2.5 7.5A1.5 1.5 0 0 1 2 16V7z" fill="black" fill-opacity=".12"/><path d="M5 10h16l-2 8.5a2 2 0 0 1-2 1.5H5.5a2 2 0 0 1-1.9-2.5z" fill="black" fill-opacity=".18"/>`],
  ["folder-plus", "Files", `<path d="M3 7a2.5 2.5 0 0 1 2.5-2.5H9.5l2 2h7A2.5 2.5 0 0 1 21 9v8.5A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z" fill="black" fill-opacity=".15"/><path d="M12 10.5v5M9.5 13h5"/>`],
  ["archive", "Files", `<rect x="3" y="4" width="18" height="4.5" rx="1.5" fill="black" fill-opacity=".18"/><path d="M5 8.5v9.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5M10 13h4"/>`],
  ["paperclip", "Files", `<path d="m20 11.5-8.5 8.5a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.6 1.6 0 0 1-2.3-2.3l7.8-7.8"/>`],
  ["image", "Files", `<rect x="3" y="4" width="18" height="16" rx="3" fill="black" fill-opacity=".14"/><circle cx="8.5" cy="9.5" r="1.6" fill="black" stroke="none"/><path d="m3.5 17.5 5-5 4 4 3.5-3.5 4.5 4.5"/>`],
  ["book", "Files", `<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v16H6.5A1.5 1.5 0 0 0 5 20.5z" fill="black" fill-opacity=".14"/><path d="M5 20.5V4.5M19 19v2H6.5A1.5 1.5 0 0 1 5 19.5"/>`],
  ["book-open", "Files", `<path d="M12 6a4 4 0 0 0-4-2H3v14h5a4 4 0 0 1 4 2 4 4 0 0 1 4-2h5V4h-5a4 4 0 0 0-4 2z" fill="black" fill-opacity=".14"/><path d="M12 6v14"/>`],
  ["note", "Files", `<rect x="4" y="4" width="16" height="16" rx="3" fill="black" fill-opacity=".14"/><path d="M8 9h8M8 13h8M8 17h4.5"/>`],
  ["tag", "Files", `<path d="M3 12.2V5.5A2.5 2.5 0 0 1 5.5 3h6.7L21 11.8l-9.2 9.2z" fill="black" fill-opacity=".15"/>${dot(8, 8, 1.3)}`],
  ["tags", "Files", `<path d="M4 11V5a2 2 0 0 1 2-2h6l7.5 7.5-7.5 7.5z" fill="black" fill-opacity=".15"/>${dot(8.5, 7.5, 1.2)}<path d="M20.5 13 13 20.5"/>`],
  ["printer", "Files", `<rect x="6" y="13" width="12" height="7" rx="1.5" fill="black" fill-opacity=".16"/><path d="M6 17H4a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M6 9V4h12v5"/>`],
  ["table", "Files", `<rect x="3" y="4" width="18" height="4.5" rx="1.5" fill="black" fill-opacity=".18" stroke="none"/><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M3 14.5h18M9.5 9v11"/>`],
  ["kanban", "Files", `<rect x="3" y="4" width="5" height="15" rx="1.5" fill="black" fill-opacity=".16"/><rect x="9.5" y="4" width="5" height="10" rx="1.5" fill="black" fill-opacity=".16"/><rect x="16" y="4" width="5" height="13" rx="1.5" fill="black" fill-opacity=".16"/>`],

  // 7. Media & Devices (20)
  ["play", "Media", `<path d="M7 5v14l11.5-7z" fill="black" fill-opacity=".2"/>`],
  ["pause", "Media", `<rect x="6" y="4.5" width="4.5" height="15" rx="1.5" fill="black" fill-opacity=".2"/><rect x="13.5" y="4.5" width="4.5" height="15" rx="1.5" fill="black" fill-opacity=".2"/>`],
  ["stop", "Media", `<rect x="5" y="5" width="14" height="14" rx="3" fill="black" fill-opacity=".2"/>`],
  ["skip-back", "Media", `<path d="M18 5.5 9 12l9 6.5z" fill="black" fill-opacity=".18"/><path d="M6 5.5v13"/>`],
  ["skip-forward", "Media", `<path d="M6 5.5 15 12l-9 6.5z" fill="black" fill-opacity=".18"/><path d="M18 5.5v13"/>`],
  ["volume", "Media", `<path d="M11 5 6.5 9H3v6h3.5L11 19z" fill="black" fill-opacity=".16"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>`],
  ["volume-off", "Media", `<path d="M11 5 6.5 9H3v6h3.5L11 19z" fill="black" fill-opacity=".16"/><path d="m16 9.5 5 5m0-5-5 5"/>`],
  ["music", "Media", `<path d="M9 17.5V6l11-2.5V15"/><circle cx="6.5" cy="17.5" r="2.5" fill="black" fill-opacity=".2"/><circle cx="17.5" cy="15" r="2.5" fill="black" fill-opacity=".2"/>`],
  ["camera", "Media", `<path d="M4 8h3l1.8-2.5h6.4L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" fill="black" fill-opacity=".14"/><circle cx="12" cy="13.5" r="3.5"/>`],
  ["headphones", "Media", `<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="2" fill="black" fill-opacity=".18"/><rect x="17" y="13" width="4" height="7" rx="2" fill="black" fill-opacity=".18"/>`],
  ["monitor", "Media", `<rect x="2.5" y="4" width="19" height="12.5" rx="2.5" fill="black" fill-opacity=".14"/><path d="M8.5 20.5h7M12 16.5v4"/>`],
  ["laptop", "Media", `<rect x="4" y="5" width="16" height="11" rx="2" fill="black" fill-opacity=".14"/><path d="M2 18.5h20"/>`],
  ["tablet", "Media", `<rect x="5" y="3" width="14" height="18" rx="2.5" fill="black" fill-opacity=".14"/>${dot(12, 17.5, ".9")}`],
  ["smartphone", "Media", `<rect x="6.5" y="2.5" width="11" height="19" rx="2.8" fill="black" fill-opacity=".14"/>${dot(12, 18, ".9")}`],
  ["watch", "Media", `<rect x="6.5" y="6.5" width="11" height="11" rx="3" fill="black" fill-opacity=".16"/><path d="M9 6.5V3h6v3.5M9 17.5V21h6v-3.5M12 10v2.5l1.5 1.5"/>`],
  ["battery", "Media", `<rect x="2.5" y="7" width="17" height="10" rx="2.5" fill="black" fill-opacity=".14"/><path d="M21.5 10v4M6 10v4M9.5 10v4"/>`],
  ["battery-charging", "Media", `<rect x="2.5" y="7" width="17" height="10" rx="2.5" fill="black" fill-opacity=".14"/><path d="M21.5 10v4M12 9l-2.5 3h4L11 15"/>`],
  ["usb", "Media", `<circle cx="10" cy="19" r="2" fill="black" fill-opacity=".2"/><path d="M10 17V5m0 0-2.5 2.5M10 5l2.5 2.5M10 13l5-2.5V8M10 15l-4.5-2.5V10"/>`],
  ["radio", "Media", `<circle cx="12" cy="12" r="2" fill="black" stroke="none"/><path d="M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 19.1a10 10 0 0 1 0-14.2M19.1 4.9a10 10 0 0 1 0 14.2"/>`],
  ["tv", "Media", `<rect x="3" y="6.5" width="18" height="13" rx="2.5" fill="black" fill-opacity=".14"/><path d="m8 3 4 3.5L16 3"/>`],

  // 8. Commerce & Finance (18)
  ["cart", "Commerce", `<path d="M5 7h15l-1.5 8h-12z" fill="black" fill-opacity=".15"/><path d="M2.5 4h2.2l1.6 11h12"/>${dot(8.5, 19.5, 1.5)}${dot(16.5, 19.5, 1.5)}`],
  ["bag", "Commerce", `<path d="M5 8h14l1 12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" fill="black" fill-opacity=".15"/><path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"/>`],
  ["credit-card", "Commerce", `<rect x="2.5" y="5" width="19" height="14" rx="3" fill="black" fill-opacity=".14"/><path d="M2.5 10h19M6.5 15h4"/>`],
  ["wallet", "Commerce", `<path d="M3 7a2.5 2.5 0 0 1 2.5-2.5H19a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H5.5A2.5 2.5 0 0 1 3 18z" fill="black" fill-opacity=".14"/><path d="M16 11.5h4.5v4H16a2 2 0 0 1 0-4z"/>`],
  ["dollar", "Commerce", `${cr(".13")}<path d="M12 5.5v13M15 8.5c-.5-1-1.6-1.5-3-1.5s-2.8.8-2.8 2c0 2.5 5.8 1.5 5.8 4.2 0 1.4-1.2 2.3-3 2.3s-2.5-.6-3-1.5"/>`],
  ["percent", "Commerce", `${cr(".13")}<path d="M16.5 7.5 7.5 16.5"/>${dot(8.5, 8.5, 1.5)}${dot(15.5, 15.5, 1.5)}`],
  ["receipt", "Commerce", `<path d="M5 3.5h14v17l-2.5-1.5L14 20.5 12 19l-2 1.5-2.5-1.5L5 20.5z" fill="black" fill-opacity=".14"/><path d="M8.5 8.5h7M8.5 12.5h5"/>`],
  ["gift", "Commerce", `<rect x="3.5" y="10" width="17" height="10.5" rx="2" fill="black" fill-opacity=".15"/><path d="M3.5 10h17M12 6.5v14M12 6.5H8.8a2.3 2.3 0 0 1 0-4.5c2 0 3.2 4.5 3.2 4.5zm0 0h3.2a2.3 2.3 0 0 0 0-4.5C13.2 2 12 6.5 12 6.5z"/>`],
  ["store", "Commerce", `<path d="M4 10h16v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" fill="black" fill-opacity=".14"/><path d="M3 10 5 4h14l2 6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>`],
  ["truck", "Commerce", `<rect x="2.5" y="6" width="12.5" height="10.5" rx="1.5" fill="black" fill-opacity=".15"/><path d="M15 9.5h3.5L21.5 13v3.5H15z"/>${dot(7, 18.2, 1.8)}${dot(17.5, 18.2, 1.8)}`],
  ["award", "Commerce", `<circle cx="12" cy="9" r="5.5" fill="black" fill-opacity=".18"/><path d="m8.8 13.7-1.3 7.3L12 18.5 16.5 21l-1.3-7.3"/>`],
  ["ticket", "Commerce", `<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4z" fill="black" fill-opacity=".14"/><path d="M14 5.5v13" stroke-dasharray="2 2.5"/>`],
  ["briefcase", "Commerce", `<rect x="3" y="7" width="18" height="13" rx="2.5" fill="black" fill-opacity=".14"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18"/>`],
  ["building", "Commerce", `<rect x="4" y="3.5" width="16" height="17" rx="2" fill="black" fill-opacity=".14"/><path d="M9 8h1M14 8h1M9 12h1M14 12h1M10 20.5v-4.5h4v4.5"/>`],
  ["bank", "Commerce", `<path d="M3 9.5 12 4l9 5.5z" fill="black" fill-opacity=".18"/><path d="M5.5 9.5v8M10 9.5v8M14 9.5v8M18.5 9.5v8M3 20h18"/>`],
  ["coins", "Commerce", `<ellipse cx="9" cy="8.5" rx="5.5" ry="2.5" fill="black" fill-opacity=".18"/><path d="M3.5 8.5v5c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-5M15 11.5c3 .2 5.5 1.3 5.5 2.8v4c0 1.4-2.5 2.5-5.5 2.5-2.3 0-4.2-.6-5-1.6"/>`],
  ["qr-code", "Commerce", `<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.5" fill="black" fill-opacity=".18"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.5" fill="black" fill-opacity=".18"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.5" fill="black" fill-opacity=".18"/><path d="M14 14h2.5v2.5M20 14v2m0 4h-4.5v-2.5M14 20h2"/>`],
  ["barcode", "Commerce", `${sq(4, ".1")}<path d="M6 7v10M9 7v10M11.5 7v10M15 7v10M18 7v10"/>`],

  // 9. Users & Security (18)
  ["user", "Users & Security", `<circle cx="12" cy="8" r="3.8" fill="black" fill-opacity=".2"/><path d="M5 20a7 7 0 0 1 14 0"/>`],
  ["user-plus", "Users & Security", `<circle cx="10" cy="8" r="3.5" fill="black" fill-opacity=".2"/><path d="M3.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/>`],
  ["user-minus", "Users & Security", `<circle cx="10" cy="8" r="3.5" fill="black" fill-opacity=".2"/><path d="M3.5 20a6.5 6.5 0 0 1 13 0M16 11h6"/>`],
  ["user-check", "Users & Security", `<circle cx="10" cy="8" r="3.5" fill="black" fill-opacity=".2"/><path d="M3.5 20a6.5 6.5 0 0 1 13 0m0-9 2 2 3.5-4"/>`],
  ["users", "Users & Security", `<circle cx="9.5" cy="8.5" r="3.2" fill="black" fill-opacity=".2"/><path d="M3.5 19.5a6 6 0 0 1 12 0M16 6.5a3 3 0 0 1 0 5.5M18 14.5a5 5 0 0 1 3 4.8"/>`],
  ["lock", "Users & Security", `<rect x="4" y="11" width="16" height="10" rx="3.5" fill="black" fill-opacity=".16"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>${dot(12, 16, 1.2)}`],
  ["unlock", "Users & Security", `<rect x="4" y="11" width="16" height="10" rx="3.5" fill="black" fill-opacity=".16"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.8"/>${dot(12, 16, 1.2)}`],
  ["key", "Users & Security", `<circle cx="8" cy="14" r="4.2" fill="black" fill-opacity=".18"/><path d="m11 11 9-9M16.5 5.5 19 8M14 8l2 2"/>`],
  ["shield", "Users & Security", `<path d="M12 3 4.5 6v6c0 4.8 3.2 7.8 7.5 9 4.3-1.2 7.5-4.2 7.5-9V6z" fill="black" fill-opacity=".15"/>`],
  ["shield-check", "Users & Security", `<path d="M12 3 4.5 6v6c0 4.8 3.2 7.8 7.5 9 4.3-1.2 7.5-4.2 7.5-9V6z" fill="black" fill-opacity=".15"/><path d="m8.8 12.2 2.2 2.2 4.3-4.5"/>`],
  ["shield-alert", "Users & Security", `<path d="M12 3 4.5 6v6c0 4.8 3.2 7.8 7.5 9 4.3-1.2 7.5-4.2 7.5-9V6z" fill="black" fill-opacity=".15"/><path d="M12 8.5v4"/>${dot(12, 15.5, ".9")}`],
  ["fingerprint", "Users & Security", `<path d="M6.5 8.5a6.5 6.5 0 0 1 11 0M5 13c0-3.9 3.1-7 7-7s7 3.1 7 7M8.5 13.5c0-2 1.6-3.5 3.5-3.5s3.5 1.5 3.5 3.5c0 2.5-.8 4.8-2 6.5M12 13.5c0 2.2-.5 4.2-1.5 6"/>`],
  ["id-card", "Users & Security", `<rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="black" fill-opacity=".14"/><circle cx="8.5" cy="11" r="2" fill="black" fill-opacity=".25"/><path d="M5.5 16a3 3 0 0 1 6 0M14 10h4.5M14 14h3.5"/>`],
  ["badge-check", "Users & Security", `<path d="m12 3 2.5 1.6 3-.1 1 2.8 2.4 1.8-.9 2.9.9 2.9-2.4 1.8-1 2.8-3-.1L12 21l-2.5-1.6-3 .1-1-2.8-2.4-1.8.9-2.9-.9-2.9 2.4-1.8 1-2.8 3 .1z" fill="black" fill-opacity=".16"/><path d="m9 12 2 2 4-4"/>`],
  ["ban", "Users & Security", `${cr(".14")}<path d="M5.8 5.8 18.2 18.2"/>`],
  ["crown", "Users & Security", `<path d="M3 8.5 7.5 12 12 5.5 16.5 12 21 8.5 19 18.5H5z" fill="black" fill-opacity=".18"/>`],
  ["accessibility", "Users & Security", `${cr(".12")}<circle cx="12" cy="7.5" r="1.4" fill="black" stroke="none"/><path d="M7.5 11h9M12 11v4l-2.5 3.5M12 15l2.5 3.5"/>`],
  ["smile", "Users & Security", `${cr(".14")}<path d="M8.5 14.2a4.2 4.2 0 0 0 7 0"/>${dot(9, 10, 1)}${dot(15, 10, 1)}`],

  // 10. Charts, Map & Misc (18)
  ["bar-chart", "Charts & Map", `<rect x="4" y="13" width="4" height="7" rx="1.2" fill="black" fill-opacity=".18"/><rect x="10" y="9" width="4" height="11" rx="1.2" fill="black" fill-opacity=".18"/><rect x="16" y="4.5" width="4" height="15.5" rx="1.2" fill="black" fill-opacity=".18"/>`],
  ["line-chart", "Charts & Map", `<path d="M3.5 19.5V4.5M3.5 19.5h17" /><path d="m6.5 15 4-4.5 3.5 3 5-6"/>${dot(19, 7.5, 1.3)}`],
  ["pie-chart", "Charts & Map", `<path d="M12 3v9h9a9 9 0 0 0-9-9z" fill="black" fill-opacity=".22"/><circle cx="12" cy="12" r="9"/>`],
  ["activity", "Charts & Map", `${sq(5, ".1")}<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>`],
  ["trending-up", "Charts & Map", `${sq(5, ".1")}<path d="m4 16 6-6 4 4 6-6M15.5 8H20v4.5"/>`],
  ["trending-down", "Charts & Map", `${sq(5, ".1")}<path d="m4 8 6 6 4-4 6 6M15.5 16H20v-4.5"/>`],
  ["target", "Charts & Map", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".1"/><circle cx="12" cy="12" r="5"/>${dot(12, 12, 1.6)}`],
  ["map", "Charts & Map", `<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" fill="black" fill-opacity=".14"/><path d="M9 4v13.5M15 6.5V20"/>`],
  ["map-pin", "Charts & Map", `<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" fill="black" fill-opacity=".16"/>${dot(12, 10, 2.2)}`],
  ["compass", "Charts & Map", `${cr(".13")}<path d="m16 8-2.5 5.5L8 16l2.5-5.5z" fill="black" fill-opacity=".2"/>`],
  ["navigation", "Charts & Map", `<path d="m3 11 18-8-8 18-2-8z" fill="black" fill-opacity=".18"/>`],
  ["flag", "Charts & Map", `<path d="M5 4h11l-1.8 4 1.8 4H5z" fill="black" fill-opacity=".18"/><path d="M5 4v17"/>`],
  ["flame", "Charts & Map", `<path d="M12 3s6.5 5 6.5 10.5a6.5 6.5 0 0 1-13 0C5.5 10 8 7.5 8 7.5s.5 2 2 2.5C9.5 7 12 3 12 3z" fill="black" fill-opacity=".18"/>`],
  ["droplet", "Charts & Map", `<path d="M12 3s7 7.2 7 12a7 7 0 0 1-14 0c0-4.8 7-12 7-12z" fill="black" fill-opacity=".18"/>`],
  ["thermometer", "Charts & Map", `<path d="M10 13.8V5a2 2 0 0 1 4 0v8.8a4 4 0 1 1-4 0z" fill="black" fill-opacity=".15"/>${dot(12, 17, 1.5)}`],
  ["wind", "Charts & Map", `<path d="M3 9h11.5a2.5 2.5 0 1 0-2-4M3 13.5h15a2.5 2.5 0 1 1-2 4M3 17.5h6"/>`],
  ["rocket", "Charts & Map", `<path d="M12 2.5c3 2.5 4.5 6.5 4.5 10.5l-4.5 2.5L7.5 13c0-4 1.5-8 4.5-10.5z" fill="black" fill-opacity=".18"/><path d="M7.5 13 4.5 16l3.5.5M16.5 13l3 3-3.5.5M10 18.5 12 21l2-2.5"/>`],
  ["coffee", "Charts & Map", `<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="black" fill-opacity=".15"/><path d="M16 10.5h2a2.5 2.5 0 0 1 0 5h-2M8 3.5v2.5M12 3.5v2.5"/>`],

  // 11. AI & Agentic (16)
  ["brain", "AI & Agentic", `<path d="M9.5 4A3.5 3.5 0 0 0 6 7.5a3 3 0 0 0-2 2.8 3.2 3.2 0 0 0 1.4 2.7A3.2 3.2 0 0 0 6.5 19a3.5 3.5 0 0 0 5.5 0 3.5 3.5 0 0 0 5.5 0 3.2 3.2 0 0 0 1.1-6 3.2 3.2 0 0 0 1.4-2.7 3 3 0 0 0-2-2.8A3.5 3.5 0 0 0 12 4.5 3.5 3.5 0 0 0 9.5 4z" fill="black" fill-opacity=".14"/><path d="M12 4.5v14.5M8.5 9.5h2M13.5 14h2"/>`],
  ["wand", "AI & Agentic", `<path d="m4 20 11-11 2 2-11 11z" fill="black" fill-opacity=".16"/><path d="M15 4v2M14 5h2M19 8v2M18 9h2M19 15v2M18 16h2"/>`],
  ["workflow", "AI & Agentic", `<rect x="3" y="4" width="6" height="6" rx="2" fill="black" fill-opacity=".18"/><rect x="15" y="14" width="6" height="6" rx="2" fill="black" fill-opacity=".18"/><rect x="15" y="4" width="6" height="6" rx="2"/><path d="M9 7h6M6 10v4a3 3 0 0 0 3 3h6"/>`],
  ["agent", "AI & Agentic", `<rect x="4" y="4" width="16" height="16" rx="5" fill="black" fill-opacity=".14"/>${dot(9, 11, 1.3)}${dot(15, 11, 1.3)}<path d="M8.5 15.5c1 1 2.2 1.5 3.5 1.5s2.5-.5 3.5-1.5"/>`],
  ["prompt", "AI & Agentic", `<path d="M4 6a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6v8.5a2.5 2.5 0 0 1-2.5 2.5H9l-5 3.5z" fill="black" fill-opacity=".14"/><path d="m8.5 8.5 2.5 2-2.5 2M12.5 12h3"/>`],
  ["token", "AI & Agentic", `<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="black" fill-opacity=".15"/>${dot(12, 12, 2.2)}`],
  ["model", "AI & Agentic", `<circle cx="12" cy="12" r="3" fill="black" fill-opacity=".22"/><circle cx="5" cy="7" r="2"/><circle cx="19" cy="7" r="2"/><circle cx="5" cy="17" r="2"/><circle cx="19" cy="17" r="2"/><path d="m6.8 8 3 2.5M17.2 8l-3 2.5M6.8 16l3-2.5M17.2 16l-3-2.5"/>`],
  ["memory", "AI & Agentic", `<rect x="4" y="7" width="16" height="10" rx="2" fill="black" fill-opacity=".15"/><path d="M8 7v10M12 7v10M16 7v10M7 4v3M12 4v3M17 4v3M7 17v3M12 17v3M17 17v3"/>`],
  ["tool", "AI & Agentic", `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3-3a5.5 5.5 0 0 1-7.3 7.3L6.6 20.4a2.1 2.1 0 0 1-3-3l6.8-6.8a5.5 5.5 0 0 1 7.3-7.3z" fill="black" fill-opacity=".15"/>`],
  ["pipeline", "AI & Agentic", `<circle cx="5" cy="12" r="2.5" fill="black" fill-opacity=".2"/><circle cx="12" cy="12" r="2.5" fill="black" fill-opacity=".2"/><circle cx="19" cy="12" r="2.5" fill="black" fill-opacity=".2"/><path d="M7.5 12h2M14.5 12h2"/>`],
  ["nodes", "AI & Agentic", `<circle cx="6" cy="6" r="2.3" fill="black" fill-opacity=".2"/><circle cx="18" cy="6" r="2.3" fill="black" fill-opacity=".2"/><circle cx="12" cy="18" r="2.3" fill="black" fill-opacity=".2"/><path d="M8.3 6h7.4M7.2 8l3.7 8M16.8 8l-3.7 8"/>`],
  ["circuit", "AI & Agentic", `<rect x="7" y="7" width="10" height="10" rx="2.5" fill="black" fill-opacity=".16"/><path d="M12 7V3M12 21v-4M7 12H3M21 12h-4"/>${dot(12, 12, 1.5)}`],
  ["radar", "AI & Agentic", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".1"/><circle cx="12" cy="12" r="5"/><path d="m12 12 6.4-6.4"/>${dot(12, 12, 1.3)}`],
  ["scan", "AI & Agentic", `<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M4 16v2a2 2 0 0 0 2 2h2M16 20h2a2 2 0 0 0 2-2v-2M5 12h14"/>`],
  ["cube", "AI & Agentic", `<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" fill="black" fill-opacity=".15"/><path d="M12 12 20 7.5M12 12v9M12 12 4 7.5"/>`],
  ["orbit", "AI & Agentic", `<circle cx="12" cy="12" r="3" fill="black" fill-opacity=".2"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)"/>${dot(19, 8, 1.2)}`],

  // 12. Editor & Text (20)
  ["align-left", "Editor", `${sq(5, ".08")}<path d="M4 6.5h16M4 11h10M4 15.5h14M4 20h8"/>`],
  ["align-center", "Editor", `${sq(5, ".08")}<path d="M4 6.5h16M7 11h10M5 15.5h14M8 20h8"/>`],
  ["align-right", "Editor", `${sq(5, ".08")}<path d="M4 6.5h16M10 11h10M6 15.5h14M12 20h8"/>`],
  ["align-justify", "Editor", `${sq(5, ".08")}<path d="M4 6.5h16M4 11h16M4 15.5h16M4 20h16"/>`],
  ["underline", "Editor", `<path d="M7 4.5v6a5 5 0 0 0 10 0v-6M5 20h14"/>`],
  ["strikethrough", "Editor", `<path d="M4 12h16M16.5 7.5c-.5-1.5-2.1-2.5-4.5-2.5-2.8 0-4.5 1.3-4.5 3 0 .8.4 1.5 1.1 2M7.5 16.5c.6 1.6 2.3 2.5 4.8 2.5 2.9 0 4.7-1.4 4.7-3.2"/>`],
  ["highlighter", "Editor", `<path d="m14 4 6 6-9 9-6-6z" fill="black" fill-opacity=".16"/><path d="M4 20h8M5 13l-1.5 4.5L8 16"/>`],
  ["quote", "Editor", `<path d="M5 9.5A3.5 3.5 0 0 1 8.5 6H10v5.5a5 5 0 0 1-5 5v-2a3 3 0 0 0 3-3H5zM14 9.5A3.5 3.5 0 0 1 17.5 6H19v5.5a5 5 0 0 1-5 5v-2a3 3 0 0 0 3-3h-3z" fill="black" fill-opacity=".18"/>`],
  ["indent", "Editor", `<path d="M11 6.5h9M11 11.5h9M11 16.5h9M4 8.5l3.5 3L4 14.5"/>`],
  ["outdent", "Editor", `<path d="M11 6.5h9M11 11.5h9M11 16.5h9M7.5 8.5 4 11.5l3.5 3"/>`],
  ["list-ordered", "Editor", `<path d="M10 6.5h10M10 12h10M10 17.5h10M4 5.5l1.2-1v4M4 11h2.5L4 14h2.5M4 16.5h2l-.5 1.5.5 1.5H4"/>`],
  ["list-checks", "Editor", `<path d="M11 6.5h9M11 12h9M11 17.5h9m-16.5-11 1.5 1.5 3-3m-4.5 7.5 1.5 1.5 3-3m-4.5 7.5 1.5 1.5 3-3"/>`],
  ["heading-1", "Editor", `<path d="M4 6v12M11 6v12M4 12h7M17 9l2-2v11M17 18h4"/>`],
  ["heading-2", "Editor", `<path d="M4 6v12M11 6v12M4 12h7M15.5 9.5a2.5 2.5 0 0 1 5 0c0 2.5-5 4-5 8.5h5"/>`],
  ["code-inline", "Editor", `<path d="m7.5 8.5-4 3.5 4 3.5M16.5 8.5l4 3.5-4 3.5"/>`],
  ["pilcrow", "Editor", `<path d="M10 12a3.5 3.5 0 0 1 0-7h8M12 5v14M16 5v14"/>`],
  ["superscript", "Editor", `<path d="m4 19 8-9M12 19 4 10M16 6.5a2 2 0 0 1 4 0c0 1.5-4 2.5-4 4.5h4"/>`],
  ["subscript", "Editor", `<path d="m4 15 8-9M12 15 4 6M16 15.5a2 2 0 0 1 4 0c0 1.5-4 2.5-4 4.5h4"/>`],
  ["eraser", "Editor", `<path d="M14.5 4.5 19.5 9.5 9.5 19.5H5L2.5 17z" fill="black" fill-opacity=".16"/><path d="M9.5 19.5H20"/>`],
  ["scissors", "Editor", `<circle cx="6.5" cy="7" r="2.8" fill="black" fill-opacity=".18"/><circle cx="6.5" cy="17" r="2.8" fill="black" fill-opacity=".18"/><path d="M8.8 8.8 19.5 19.5M8.8 15.2 19.5 4.5"/>`],

  // 13. Time & Weather (16)
  ["timer", "Time & Weather", `<circle cx="12" cy="13.5" r="7.5" fill="black" fill-opacity=".14"/><path d="M9.5 3h5M12 3v3M12 13.5l3-3"/>`],
  ["stopwatch", "Time & Weather", `<circle cx="12" cy="13" r="8" fill="black" fill-opacity=".14"/><path d="M9 2.5h6M12 2.5V5M18 6.5l1.5-1.5M12 9.5V13l2.5 1.5"/>`],
  ["alarm", "Time & Weather", `<circle cx="12" cy="13" r="7.5" fill="black" fill-opacity=".14"/><path d="M5.5 4.5 3 7M18.5 4.5 21 7M12 9.5V13l2.5 2M7 19.5l-1.5 1.5M17 19.5l1.5 1.5"/>`],
  ["hourglass", "Time & Weather", `<path d="M6 3.5h12v3l-4.5 5.5L18 17.5v3H6v-3l4.5-5.5L6 6.5z" fill="black" fill-opacity=".14"/><path d="M5 3.5h14M5 20.5h14"/>`],
  ["history", "Time & Weather", `<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4 9.5M4 4.5v5h5M12 8v4l2.8 1.8"/>`],
  ["sunrise", "Time & Weather", `<path d="M12 3v4M5.6 9.6l1.8 1.8M18.4 9.6l-1.8 1.8M3 17h18M7 17a5 5 0 0 1 10 0" fill="black" fill-opacity=".14"/><path d="M5 20.5h14"/>`],
  ["sunset", "Time & Weather", `<path d="M12 10V5m-3 2 3-2 3 2M3 17h18M7 17a5 5 0 0 1 10 0" fill="black" fill-opacity=".14"/><path d="M5 20.5h14"/>`],
  ["cloud-rain", "Time & Weather", `<path d="M7 15h10a3.8 3.8 0 0 0 .6-7.5A5.5 5.5 0 0 0 6.8 8 4 4 0 0 0 7 15z" fill="black" fill-opacity=".15"/><path d="M8.5 18l-1 3M12.5 18l-1 3M16.5 18l-1 3"/>`],
  ["cloud-snow", "Time & Weather", `<path d="M7 15h10a3.8 3.8 0 0 0 .6-7.5A5.5 5.5 0 0 0 6.8 8 4 4 0 0 0 7 15z" fill="black" fill-opacity=".15"/>${dot(8.5, 19, 1)}${dot(12, 20.5, 1)}${dot(15.5, 19, 1)}`],
  ["cloud-lightning", "Time & Weather", `<path d="M7 15h10a3.8 3.8 0 0 0 .6-7.5A5.5 5.5 0 0 0 6.8 8 4 4 0 0 0 7 15z" fill="black" fill-opacity=".15"/><path d="m12.5 13-2.5 4h3.5l-1.5 4"/>`],
  ["umbrella", "Time & Weather", `<path d="M3.5 12a8.5 8.5 0 0 1 17 0z" fill="black" fill-opacity=".16"/><path d="M12 12v6.5a2 2 0 0 1-4 0M12 3.5V2"/>`],
  ["snowflake", "Time & Weather", `<path d="M12 2.5v19M3.5 7.5l17 9M20.5 7.5l-17 9M10 4.5l2 2 2-2M10 19.5l2-2 2 2"/>`],
  ["rainbow", "Time & Weather", `<path d="M3 17a9 9 0 0 1 18 0M6.5 17a5.5 5.5 0 0 1 11 0M10 17a2 2 0 0 1 4 0"/>`],
  ["moon-star", "Time & Weather", `<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" fill="black" fill-opacity=".16"/><path d="M17.5 4v4M15.5 6h4"/>`],
  ["gauge", "Time & Weather", `<path d="M4.5 16.5a8 8 0 1 1 15 0" fill="black" fill-opacity=".12"/><path d="m12 14 4-4"/>${dot(12, 14, 1.5)}`],
  ["sunrise-dot", "Time & Weather", `<circle cx="12" cy="14" r="4" fill="black" fill-opacity=".2"/><path d="M3 18.5h18M12 4.5v3M6 8l1.8 1.8M18 8l-1.8 1.8"/>`],

  // 14. Shapes & Controls (20)
  ["circle", "Shapes", `<circle cx="12" cy="12" r="8.5" fill="black" fill-opacity=".15"/>`],
  ["square", "Shapes", `<rect x="4" y="4" width="16" height="16" rx="3" fill="black" fill-opacity=".15"/>`],
  ["triangle", "Shapes", `<path d="M12 4 21 19.5H3z" fill="black" fill-opacity=".15"/>`],
  ["diamond", "Shapes", `<path d="m12 3 9 9-9 9-9-9z" fill="black" fill-opacity=".15"/>`],
  ["hexagon", "Shapes", `<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" fill="black" fill-opacity=".15"/>`],
  ["pentagon", "Shapes", `<path d="M12 3 20.5 9.2l-3.2 10H6.7L3.5 9.2z" fill="black" fill-opacity=".15"/>`],
  ["octagon", "Shapes", `<path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z" fill="black" fill-opacity=".15"/>`],
  ["plus-circle", "Shapes", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M12 8v8M8 12h8"/>`],
  ["minus-circle", "Shapes", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M8 12h8"/>`],
  ["play-circle", "Shapes", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M10 8.5v7l6-3.5z" fill="black" fill-opacity=".2"/>`],
  ["pause-circle", "Shapes", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><path d="M10 8.5v7M14 8.5v7"/>`],
  ["stop-circle", "Shapes", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".14"/><rect x="9" y="9" width="6" height="6" rx="1" fill="black" fill-opacity=".22"/>`],
  ["toggle-left", "Shapes", `<rect x="2.5" y="7" width="19" height="10" rx="5" fill="black" fill-opacity=".12"/><circle cx="8" cy="12" r="2.8" fill="black" fill-opacity=".28"/>`],
  ["toggle-right", "Shapes", `<rect x="2.5" y="7" width="19" height="10" rx="5" fill="black" fill-opacity=".16"/><circle cx="16" cy="12" r="2.8" fill="black" fill-opacity=".35"/>`],
  ["grip-v", "Shapes", `${dot(9, 6, 1.3)}${dot(15, 6, 1.3)}${dot(9, 12, 1.3)}${dot(15, 12, 1.3)}${dot(9, 18, 1.3)}${dot(15, 18, 1.3)}`],
  ["grip-h", "Shapes", `${dot(6, 9, 1.3)}${dot(12, 9, 1.3)}${dot(18, 9, 1.3)}${dot(6, 15, 1.3)}${dot(12, 15, 1.3)}${dot(18, 15, 1.3)}`],
  ["corner-down-right", "Shapes", `<path d="M5 5v6.5a3 3 0 0 0 3 3h11m-4-4 4 4-4 4"/>`],
  ["corner-up-left", "Shapes", `<path d="M19 19v-6.5a3 3 0 0 0-3-3H5m4-4-4 4 4 4"/>`],
  ["maximize-2", "Shapes", `<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>`],
  ["minimize-2", "Shapes", `<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7"/>`],

  // 15. Social & Tools (20)
  ["at-sign", "Tools & Social", `<circle cx="12" cy="12" r="4" fill="black" fill-opacity=".16"/><path d="M16 12v1.2a2.8 2.8 0 0 0 5.5 0V12a9.5 9.5 0 1 0-4.2 7.9"/>`],
  ["rss", "Tools & Social", `<path d="M4 11a9 9 0 0 1 9 9M4 5a15 15 0 0 1 15 15"/>${dot(5.5, 18.5, 1.8)}`],
  ["podcast", "Tools & Social", `<circle cx="12" cy="11" r="2.5" fill="black" fill-opacity=".22"/><path d="M12 13.5V21M7.8 15.2a6 6 0 1 1 8.4 0M5 17.5a9.5 9.5 0 1 1 14 0"/>`],
  ["megaphone", "Tools & Social", `<path d="m3 11 14-5v12L3 13z" fill="black" fill-opacity=".16"/><path d="M7.5 14.5 9 20h2.5l-1.5-5.5M17 9.5a2.5 2.5 0 0 1 0 5"/>`],
  ["trophy", "Tools & Social", `<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="black" fill-opacity=".18"/><path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1M12 14v4M8.5 20.5h7"/>`],
  ["medal", "Tools & Social", `<circle cx="12" cy="14" r="5.5" fill="black" fill-opacity=".18"/><path d="M8.5 3.5 11 9M15.5 3.5 13 9"/>`],
  ["thumbs-up", "Tools & Social", `<path d="M7 11v9H4.5A1.5 1.5 0 0 1 3 18.5v-6A1.5 1.5 0 0 1 4.5 11zm0 0 4-7a2 2 0 0 1 3.7 1.3L14 11h5a2 2 0 0 1 2 2.4l-1.1 5A2 2 0 0 1 17.9 20H7" fill="black" fill-opacity=".15"/>`],
  ["thumbs-down", "Tools & Social", `<path d="M17 13V4h2.5A1.5 1.5 0 0 1 21 5.5v6a1.5 1.5 0 0 1-1.5 1.5zm0 0-4 7a2 2 0 0 1-3.7-1.3L10 13H5a2 2 0 0 1-2-2.4l1.1-5A2 2 0 0 1 6.1 4H17" fill="black" fill-opacity=".15"/>`],
  ["hand", "Tools & Social", `<path d="M8 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V10m0-3.5a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.3 13a1.5 1.5 0 0 1 2.4-1.8L8 13.5" fill="black" fill-opacity=".14"/>`],
  ["wrench", "Tools & Social", `<path d="M14.5 6.5a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.7-4.7a4.5 4.5 0 0 0 5.8-5.8l-2.8 2.8-3-3z" fill="black" fill-opacity=".16"/>`],
  ["hammer", "Tools & Social", `<path d="m14 4 6 6-2.5 2.5-6-6z" fill="black" fill-opacity=".18"/><path d="M12.5 10.5 4.5 18.5 6 20l8-8"/>`],
  ["paint-bucket", "Tools & Social", `<path d="m11 4 8 8-7.5 7.5a2 2 0 0 1-2.8 0L4.5 15.3a2 2 0 0 1 0-2.8z" fill="black" fill-opacity=".16"/><path d="M19.5 16.5s2 2.2 2 3.5a2 2 0 0 1-4 0c0-1.3 2-3.5 2-3.5z" fill="black" fill-opacity=".24"/>`],
  ["ruler", "Tools & Social", `<path d="M3.5 16.5 16.5 3.5l4 4L7.5 20.5z" fill="black" fill-opacity=".15"/><path d="m8 12 2 2M11 9l2 2M14 6l2 2"/>`],
  ["magnet", "Tools & Social", `<path d="M6 4v7a6 6 0 0 0 12 0V4h-4v7a2 2 0 0 1-4 0V4z" fill="black" fill-opacity=".16"/><path d="M6 8h4M14 8h4"/>`],
  ["paper-plane", "Tools & Social", `<path d="M21 4 3 11l6.5 2.5L12 20z" fill="black" fill-opacity=".16"/><path d="M21 4 9.5 13.5"/>`],
  ["life-buoy", "Tools & Social", `<circle cx="12" cy="12" r="9" fill="black" fill-opacity=".12"/><circle cx="12" cy="12" r="3.5"/><path d="m5.8 5.8 3.7 3.7M18.2 5.8l-3.7 3.7M5.8 18.2l3.7-3.7M18.2 18.2l-3.7-3.7"/>`],
  ["anchor", "Tools & Social", `<circle cx="12" cy="5.5" r="2.2" fill="black" fill-opacity=".2"/><path d="M12 7.7v13M8 10.5h8M5 14a7 7 0 0 0 14 0"/>`],
  ["puzzle", "Tools & Social", `<path d="M6 8h3a2 2 0 1 1 4 0h3a2 2 0 0 1 2 2v2.5a2 2 0 1 1 0 4V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z" fill="black" fill-opacity=".15"/>`],
  ["gamepad", "Tools & Social", `<rect x="2.5" y="7" width="19" height="10.5" rx="4.5" fill="black" fill-opacity=".15"/><path d="M8 10.5v4M6 12.5h4"/>${dot(15.5, 11.2, 1)}${dot(17.5, 13.5, 1)}`],
  ["lightbulb", "Tools & Social", `<path d="M9 17.5h6M9.5 20.5h5M12 3a6 6 0 0 0-3.5 10.9c.7.5 1 1.3 1 2.1h5c0-.8.3-1.6 1-2.1A6 6 0 0 0 12 3z" fill="black" fill-opacity=".16"/>`],
];

const enc = (svg) =>
  svg
    .replace(/"/g, "'")
    .replace(/</g, "%3C")
    .replace(/>/g, "%3E")
    .replace(/#/g, "%23")
    .replace(/\s+/g, " ");

const SCALE_LINE = new Set([
  "x", "plus", "minus", "check",
  "arrow-left", "arrow-right", "arrow-up", "arrow-down",
  "arrow-up-right", "arrow-down-left", "arrow-left-right", "arrow-up-down",
  "chevron-down", "chevron-up", "chevron-left", "chevron-right",
  "chevrons-left", "chevrons-right",
  "dollar", "percent",
]);

// Convert a duotone body into a clean single-tone outline body
// Compact centered glyphs (arrows, chevrons, x, plus, minus, check) are scaled up
// to match the optical 18×18 box of the rest of the icon set with identical stroke weight.
function toLineBody(body, name, targetStroke = 1.55) {
  const stripped = body
    .replace(/<(path|rect|circle|ellipse)\b[^>]*fill-opacity="[^"]*"[^>]*stroke="none"\s*\/>/g, "")
    .replace(/\s*fill="black"\s*fill-opacity="[^"]*"/g, "")
    .trim();
  if (SCALE_LINE.has(name)) {
    const sw = (targetStroke / 1.42).toFixed(2);
    return `<g transform="translate(12 12) scale(1.42) translate(-12 -12)" stroke-width="${sw}">${stripped}</g>`;
  }
  return stripped;
}

const baseCSS = (comment) => [
  comment,
  ".on-icon {",
  "  display: inline-block;",
  "  width: var(--on-icon-size, 1em);",
  "  height: var(--on-icon-size, 1em);",
  "  aspect-ratio: 1 / 1;",
  "  line-height: 1;",
  "  vertical-align: -0.15em;",
  "  flex-shrink: 0;",
  "  background-color: currentColor;",
  "  -webkit-mask-image: var(--on-icon);",
  "  mask-image: var(--on-icon);",
  "  -webkit-mask-repeat: no-repeat;",
  "  mask-repeat: no-repeat;",
  "  -webkit-mask-position: center;",
  "  mask-position: center;",
  "  -webkit-mask-size: 100% 100%;",
  "  mask-size: 100% 100%;",
  "}",
];

const duotoneLines = baseCSS(`/* Oniya Icons (Duotone) — ${ICONS.length} alpha-duotone geometric icons (MIT, zero font files) */`);
const singleLines = baseCSS(`/* Oniya Icons (Single-Tone) — ${ICONS.length} clean outline icons (MIT, zero font files) */`);

const manifest = {
  name: "oniya-icons",
  count: ICONS.length,
  styles: ["line", "light", "duotone"],
  icons: ICONS.map(([name, category, body]) => ({ name, category, class: `on-icon-${name}` })),
};

const liteLine = baseCSS(`/* Oniya Icons Lite (Single-Tone) — ${ICONS.length} icons, stroke 1.55 (MIT, zero font files) */`);
const liteLight = baseCSS(`/* Oniya Icons Lite (Light) — ${ICONS.length} slim icons, stroke 0.85 (MIT, zero font files) */`);
const liteDuo = baseCSS(`/* Oniya Icons Lite (Duotone) — ${ICONS.length} alpha-duotone icons, stroke 1.55 (MIT, zero font files) */`);

for (const [name, , body] of ICONS) {
  const lineBody = toLineBody(body, name, 1.55);
  const lightBody = toLineBody(body, name, 0.85);
  const duoSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.55' stroke-linecap='round' stroke-linejoin='round'>${body}</svg>`;
  const lineSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.55' stroke-linecap='round' stroke-linejoin='round'>${lineBody}</svg>`;
  const lightSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='0.85' stroke-linecap='round' stroke-linejoin='round'>${lightBody}</svg>`;
  liteDuo.push(`.on-icon-${name} { --on-icon: url("data:image/svg+xml,${enc(duoSvg)}"); }`);
  liteLine.push(`.on-icon-${name} { --on-icon: url("data:image/svg+xml,${enc(lineSvg)}"); }`);
  liteLight.push(`.on-icon-${name} { --on-icon: url("data:image/svg+xml,${enc(lightSvg)}"); }`);
}

fs.writeFileSync(path.join(root, "embed", "oniya-icons.css"), liteDuo.join("\n") + "\n");
fs.writeFileSync(path.join(root, "embed", "oniya-icons-line.css"), liteLine.join("\n") + "\n");
fs.writeFileSync(path.join(root, "embed", "oniya-icons-light.css"), liteLight.join("\n") + "\n");
fs.writeFileSync(path.join(root, "embed", "icons.json"), JSON.stringify(manifest, null, 2) + "\n");

// Build optional 1,000-icon Full pack (300 Lite + 700 curated ISC extra icons)
const extraPath = path.join(root, "scripts", "extra-icons.json");
if (fs.existsSync(extraPath)) {
  const extra = JSON.parse(fs.readFileSync(extraPath, "utf8"));
  const FULL = [...ICONS, ...extra];

  // Add subtle duotone tint to first closed shape of extra icons
  const addDuoTint = (body) =>
    body.replace(
      /<(circle|rect|ellipse|polygon)\b([^>]*?)\/>/,
      (m, tag, attrs) => (attrs.includes("fill=") ? m : `<${tag}${attrs} fill="black" fill-opacity=".14"/>`)
    );

  const fullLine = baseCSS(`/* Oniya Icons Full (Single-Tone) — ${FULL.length} icons, stroke 1.55 (MIT + ISC, see ICONS_LICENSE.txt) */`);
  const fullLight = baseCSS(`/* Oniya Icons Full (Light) — ${FULL.length} slim icons, stroke 0.85 (MIT + ISC, see ICONS_LICENSE.txt) */`);
  const fullDuo = baseCSS(`/* Oniya Icons Full (Duotone) — ${FULL.length} alpha-duotone icons, stroke 1.55 (MIT + ISC, see ICONS_LICENSE.txt) */`);

  for (let i = 0; i < FULL.length; i++) {
    const [name, , body] = FULL[i];
    const isLite = i < ICONS.length;
    const lineBody = isLite ? toLineBody(body, name, 1.55) : body;
    const lightBody = isLite ? toLineBody(body, name, 0.85) : body;
    const duoBody = isLite ? body : addDuoTint(body);
    const lineSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.55' stroke-linecap='round' stroke-linejoin='round'>${lineBody}</svg>`;
    const lightSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='0.85' stroke-linecap='round' stroke-linejoin='round'>${lightBody}</svg>`;
    const duoSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.55' stroke-linecap='round' stroke-linejoin='round'>${duoBody}</svg>`;
    fullLine.push(`.on-icon-${name} { --on-icon: url("data:image/svg+xml,${enc(lineSvg)}"); }`);
    fullLight.push(`.on-icon-${name} { --on-icon: url("data:image/svg+xml,${enc(lightSvg)}"); }`);
    fullDuo.push(`.on-icon-${name} { --on-icon: url("data:image/svg+xml,${enc(duoSvg)}"); }`);
  }

  const fullManifest = {
    name: "oniya-icons-full",
    count: FULL.length,
    styles: ["line", "light", "duotone"],
    icons: FULL.map(([name, category]) => ({ name, category, class: `on-icon-${name}` })),
  };

  fs.writeFileSync(path.join(root, "embed", "oniya-icons-full.css"), fullLine.join("\n") + "\n");
  fs.writeFileSync(path.join(root, "embed", "oniya-icons-full-light.css"), fullLight.join("\n") + "\n");
  fs.writeFileSync(path.join(root, "embed", "oniya-icons-full-duotone.css"), fullDuo.join("\n") + "\n");
  fs.writeFileSync(path.join(root, "embed", "icons-full.json"), JSON.stringify(fullManifest) + "\n");
  console.log(`Generated ${ICONS.length} Lite icons & ${FULL.length} Full icons (line, light, duotone)`);
} else {
  console.log(`Generated ${ICONS.length} Lite icons (line, light, duotone)`);
}
