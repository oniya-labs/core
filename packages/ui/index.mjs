// @oniya-labs/ui — Zero-dependency JS/TS SDK for Oniya Markdown UI & validation.
// Works in Node.js, Bun, Deno, Edge Workers, and modern browsers.

export const palettes = ["zinc", "blue", "emerald", "violet", "amber", "rose"];

/**
 * Computes inline CSS custom properties for a hex palette (`#RGB` or `#RRGGBB`).
 * Returns an empty string for named presets or invalid values.
 * @param {string} val
 */
export function hexPaletteStyle(val) {
  const s = String(val || "").trim();
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return "";
  const h = (s.length === 4 ? s[1] + s[1] + s[2] + s[2] + s[3] + s[3] : s.slice(1)).toLowerCase();
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const hover = "#" + [r, g, b].map((c) => Math.floor(c * 0.88).toString(16).padStart(2, "0")).join("");
  const fg = (r * 299 + g * 587 + b * 114) / 1000 > 165 ? "#0f172a" : "#fff";
  return `--on-brand:#${h};--on-accent:#${h};--on-accent-fg:${fg};--on-accent-hover:${hover};`;
}

const UTILITY_CLASSES = [
  "on-stack", "on-row", "on-between", "on-center", "on-wrap",
  "on-gap-1", "on-gap-2", "on-gap-4", "on-gap-6",
  "on-p-2", "on-p-4", "on-p-6",
  "on-grid", "on-grid-1", "on-grid-2", "on-grid-3", "on-grid-4", "on-grid-12",
  "on-col-span-2", "on-col-span-3", "on-col-span-4", "on-col-span-6", "on-col-span-8", "on-col-span-full",
  "on-hide",
  "on-sm-grid-2", "on-sm-grid-3", "on-sm-row", "on-sm-show", "on-sm-hide",
  "on-md-grid-2", "on-md-grid-3", "on-md-grid-4", "on-md-row", "on-md-show", "on-md-hide",
  "on-lg-grid-3", "on-lg-grid-4", "on-lg-row", "on-lg-show", "on-lg-hide",
  "on-text-fg", "on-text-muted", "on-text-accent", "on-text-brand", "on-text-success", "on-text-warning", "on-text-danger",
  "on-bg-base", "on-bg-surface", "on-bg-muted", "on-bg-accent", "on-bg-brand", "on-bg-success", "on-bg-warning", "on-bg-danger",
  "on-border", "on-border-brand", "on-border-success", "on-border-warning", "on-border-danger",
  "on-rounded-sm", "on-rounded-md", "on-rounded-lg", "on-rounded-full",
  "on-w-full", "on-muted", "on-mono", "on-bold", "on-text-xs", "on-text-sm", "on-text-lg",
  "on-truncate", "on-sr-only", "on-toast", "on-toast-region",
];

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Allow only safe navigation schemes and relative paths. */
export function safeURL(raw) {
  const u = String(raw || "").trim();
  if (!u) return "#";
  const low = u.toLowerCase();
  if (
    low.startsWith("http://") ||
    low.startsWith("https://") ||
    low.startsWith("mailto:") ||
    u.startsWith("/") ||
    u.startsWith("./") ||
    u.startsWith("../") ||
    u.startsWith("#")
  ) {
    return u;
  }
  return "#";
}

function inline(s) {
  return escapeHtml(s)
    .replace(/`([^`]+)`/g, '<code class="on-mono">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => `<a href="${escapeHtml(safeURL(url))}">${label}</a>`);
}

function parseAttrs(s) {
  const out = {};
  s.replace(/([a-zA-Z0-9_-]+)="([^"]*)"/g, (_, k, v) => {
    out[k] = v;
  });
  s.replace(/([a-zA-Z0-9_-]+)='([^']*)'/g, (_, k, v) => {
    out[k] = v;
  });
  return out;
}

/**
 * Compile compact Oniya Markdown UI (.oniya.md) into HTML + extracted frontmatter.
 * @param {string} src
 */
export function renderMarkdown(src, options = {}) {
  let raw = String(src || "").replace(/\r\n/g, "\n").trimStart();
  if (options && options.data && typeof options.data === "object") {
    raw = raw.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, key) => {
      const val = key.split(".").reduce((acc, k) => (acc && typeof acc === "object" && k in acc ? acc[k] : undefined), options.data);
      return val === undefined ? match : String(val);
    });
  }
  let body = raw;
  let title = "";
  let palette = "";
  let theme = "";
  let preset = "";
  let layout = "";
  let lite = false;

  if (body.startsWith("---\n")) {
    const end = body.indexOf("\n---", 4);
    if (end !== -1) {
      const meta = body.slice(4, end);
      body = body.slice(end + 4).replace(/^\n/, "");
      for (const line of meta.split("\n")) {
        const idx = line.indexOf(":");
        if (idx === -1) continue;
        const k = line.slice(0, idx).trim().toLowerCase();
        const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
        if (k === "title") title = v;
        if (k === "palette") palette = v.toLowerCase();
        if (k === "theme") theme = v.toLowerCase();
        if (k === "preset") preset = v.toLowerCase();
        if (k === "layout") layout = v.toLowerCase();
        if (k === "lite") lite = v === "true" || v === "1";
      }
    }
  }

  const out = [];
  const stack = [];
  let inList = false;
  let inTable = false;
  const closeList = () => { if (inList) { out.push("</ul>"); inList = false; } };
  const closeTable = () => { if (inTable) { out.push("</tbody></table></div>"); inTable = false; } };

  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) { closeList(); closeTable(); continue; }
    if (line === ":::") { closeList(); closeTable(); if (stack.length) out.push(stack.pop()); continue; }

    if (line.startsWith("|") && line.endsWith("|")) {
      closeList();
      const inner = line.replace(/^\||\|$/g, "");
      if (/^[\s\-:|]+$/.test(inner) && inner.includes("-")) continue;
      const cells = inner.split("|").map((c) => c.trim());
      if (!inTable) {
        out.push(`<div class="on-table-wrap"><table class="on-table"><thead><tr>${cells.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>`);
        inTable = true;
      } else {
        out.push(`<tr>${cells.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`);
      }
      continue;
    } else if (inTable) {
      closeTable();
    }

    if (line.startsWith(":::")) {
      closeList();
      const rest = line.slice(3).trim();
      const sp = rest.indexOf(" ");
      const name = (sp === -1 ? rest : rest.slice(0, sp)).toLowerCase();
      const attrs = parseAttrs(sp === -1 ? "" : rest.slice(sp + 1));
      const v = attrs.variant ? ` data-variant="${escapeHtml(attrs.variant)}"` : "";
      const idAttr = attrs.id ? ` id="${escapeHtml(attrs.id)}"` : "";
      const szAttr = attrs.size ? ` data-size="${escapeHtml(attrs.size)}"` : "";

      if (["grid", "grid-2", "grid-3", "grid-4"].includes(name)) {
        out.push(`<div class="on-${name} on-gap-4"${idAttr}>`);
        stack.push("</div>");
      } else if (name === "row" || name === "between") {
        out.push(`<div class="on-${name} on-gap-2 on-wrap"${idAttr}>`);
        stack.push("</div>");
      } else if (name === "card") {
        out.push(`<section class="on-card on-stack on-gap-2"${idAttr}>${attrs.title ? `<h2 class="on-card-title">${escapeHtml(attrs.title)}</h2>` : ""}${attrs.desc ? `<p class="on-card-desc">${escapeHtml(attrs.desc)}</p>` : ""}`);
        stack.push("</section>");
      } else if (name === "collapse") {
        const isOpen = attrs.open === "true" || attrs.open === "";
        out.push(`<details class="on-collapse"${idAttr}${isOpen ? " open" : ""}><summary>${escapeHtml(attrs.title || "Details")}</summary><div class="on-collapse-body on-stack on-gap-3">`);
        stack.push("</div></details>");
      } else if (name === "dialog") {
        out.push(`<dialog class="on-dialog"${idAttr} style="max-width:36rem;width:calc(100vw - 2rem)"><div class="on-stack on-gap-3"><div class="on-between"><strong class="on-text-lg">${escapeHtml(attrs.title || "Details")}</strong><button class="on-btn" data-size="sm" data-variant="ghost" type="button" onclick="this.closest('dialog').close()" aria-label="Close"><i class="on-icon on-icon-x" aria-hidden="true"></i></button></div>`);
        stack.push("</div></dialog>");
      } else if (name === "form") {
        out.push(`<form class="on-stack on-gap-3"${idAttr} action="${escapeHtml(safeURL(attrs.action))}" method="${attrs.method === "get" ? "get" : "post"}">`);
        stack.push("</form>");
      } else if (name === "input") {
        const nm = escapeHtml(attrs.name || "field");
        const elId = escapeHtml(attrs.id || nm);
        const lbl = attrs.label ? `<label class="on-label" for="${elId}">${escapeHtml(attrs.label)}</label>` : "";
        out.push(`<div class="on-field">${lbl}<input id="${elId}" name="${nm}" class="on-input" type="${escapeHtml(attrs.type || "text")}" placeholder="${escapeHtml(attrs.placeholder || "")}"${attrs.required === "true" ? " required" : ""} /></div>`);
      } else if (name === "select") {
        const nm = escapeHtml(attrs.name || "select");
        const elId = escapeHtml(attrs.id || nm);
        const lbl = attrs.label ? `<label class="on-label" for="${elId}">${escapeHtml(attrs.label)}</label>` : "";
        const opts = (attrs.options || "").split(",").map((o) => o.trim()).filter(Boolean).map((o) => {
          const [val, txt] = o.includes(":") ? o.split(":").map((s) => s.trim()) : [o, o];
          return `<option value="${escapeHtml(val)}">${escapeHtml(txt)}</option>`;
        }).join("");
        out.push(`<div class="on-field">${lbl}<select id="${elId}" name="${nm}" class="on-select">${opts}</select></div>`);
      } else if (name === "textarea") {
        const nm = escapeHtml(attrs.name || "notes");
        const elId = escapeHtml(attrs.id || nm);
        out.push(`<div class="on-field"><label class="on-label" for="${elId}">${escapeHtml(attrs.label || nm)}</label><textarea id="${elId}" name="${nm}" class="on-textarea" placeholder="${escapeHtml(attrs.placeholder || "")}"></textarea></div>`);
      } else if (name === "switch") {
        const swId = attrs.id ? ` id="${escapeHtml(attrs.id)}"` : "";
        out.push(`<label class="on-between on-text-xs" style="cursor:pointer;padding:0.15rem 0.25rem"><span class="on-muted">${escapeHtml(attrs.label || "")}</span><input${swId} type="checkbox" role="switch" class="on-switch" name="${escapeHtml(attrs.name || "")}"${attrs.checked === "true" ? " checked" : ""} /></label>`);
      } else if (name === "progress") {
        const val = escapeHtml(attrs.value || "0");
        const max = escapeHtml(attrs.max || "100");
        out.push(`<div class="on-stack on-gap-1"${idAttr}><div class="on-between on-text-xs"><span>${escapeHtml(attrs.label || "")}</span><span class="on-mono">${val}%</span></div><progress class="on-progress" value="${val}" max="${max}"></progress></div>`);
      } else if (name === "callout") {
        out.push(`<div class="on-callout"${v}${idAttr}>${attrs.title ? `<span class="on-callout-title">${escapeHtml(attrs.title)}</span>` : ""}`);
        stack.push("</div>");
      } else if (name === "alert") {
        out.push(`<div class="on-alert"${v}${idAttr}>${inline(attrs.text || "")}</div>`);
      } else if (name === "stat") {
        out.push(`<div class="on-stat"${idAttr}><span class="on-stat-label">${escapeHtml(attrs.label || "")}</span><span class="on-stat-value">${escapeHtml(attrs.value || "")}</span>${attrs.badge ? `<span class="on-badge"${v}>${escapeHtml(attrs.badge)}</span>` : ""}</div>`);
      } else if (name === "badge") {
        out.push(`<span class="on-badge"${v}${idAttr}>${escapeHtml(attrs.label || "")}</span>`);
      } else if (name === "button") {
        const ic = attrs.icon ? `<i class="on-icon on-icon-${escapeHtml(attrs.icon)}" aria-hidden="true"></i>` : "";
        const lbl = attrs.label !== undefined ? escapeHtml(attrs.label) : (ic ? "" : "Button");
        const content = ic && lbl ? `${ic} ${lbl}` : `${ic}${lbl}`;
        out.push(attrs.href ? `<a class="on-btn"${v}${szAttr}${idAttr} href="${escapeHtml(safeURL(attrs.href))}">${content}</a>` : `<button class="on-btn"${v}${szAttr}${idAttr} type="${escapeHtml(attrs.type || "button")}">${content}</button>`);
      } else if (name === "mount") {
        out.push(`<div${idAttr} class="on-stack on-gap-2">${attrs.placeholder ? `<p class="on-muted on-text-sm">${escapeHtml(attrs.placeholder)}</p>` : ""}</div>`);
      } else if (name === "shell") {
        out.push(`<div class="app-shell"${idAttr}>`);
        stack.push("</div>");
      } else if (name === "sidebar") {
        out.push(`<aside class="app-sidebar"${idAttr}>`);
        stack.push("</aside>");
      } else if (name === "drawer") {
        out.push(`<div class="sb-drawer"${idAttr}>`);
        stack.push("</div>");
      } else if (name === "nav") {
        out.push(`<nav class="app-nav"${idAttr} aria-label="${escapeHtml(attrs.label || "Navigation")}">`);
        stack.push("</nav>");
      } else if (name === "nav-item") {
        const ic = attrs.icon ? `<i class="on-icon on-icon-${escapeHtml(attrs.icon)}" aria-hidden="true"></i>` : "";
        const badge = attrs.badge || attrs["badge-id"]
          ? `<span${attrs["badge-id"] ? ` id="${escapeHtml(attrs["badge-id"])}"` : ""} class="on-badge"${attrs["badge-variant"] ? ` data-variant="${escapeHtml(attrs["badge-variant"])}"` : ""}>${escapeHtml(attrs.badge || "")}</span>`
          : "";
        const inner = `<span class="on-row on-gap-2">${ic}${escapeHtml(attrs.label || "")}</span>${badge}`;
        if (attrs.href) {
          const linkAttr = attrs.link ? ` data-on-link="${escapeHtml(attrs.link)}"` : "";
          out.push(`<a class="on-btn" data-variant="ghost" data-size="sm" href="${escapeHtml(safeURL(attrs.href))}"${linkAttr}${idAttr}>${inner}</a>`);
        } else {
          const qvAttr = attrs["quick-view"] ? ` data-quick-view="${escapeHtml(attrs["quick-view"])}"` : "";
          out.push(`<button class="on-btn" data-variant="ghost" data-size="sm" type="button"${qvAttr}${idAttr}>${inner}</button>`);
        }
      } else if (name === "tabbar") {
        out.push(`<nav class="on-tabbar mobile-tabbar"${idAttr} aria-label="${escapeHtml(attrs.label || "Mobile Navigation")}">`);
        stack.push("</nav>");
      } else if (name === "tab") {
        const ic = attrs.icon ? `<i class="on-icon on-icon-${escapeHtml(attrs.icon)}" aria-hidden="true"></i>` : "";
        const linkAttr = attrs.link ? ` data-on-link="${escapeHtml(attrs.link)}"` : "";
        out.push(`<a class="on-tabbar-item" href="${escapeHtml(safeURL(attrs.href || "#/") )}"${linkAttr}${idAttr}>${ic}<span>${escapeHtml(attrs.label || "")}</span></a>`);
      } else if (name === "fab") {
        const ic = `<i class="on-icon on-icon-${escapeHtml(attrs.icon || "plus")}" aria-hidden="true"></i>`;
        out.push(`<button class="on-fab mobile-fab"${idAttr} type="button" aria-label="${escapeHtml(attrs.label || "Action")}">${ic}</button>`);
      } else if (name === "router-view") {
        out.push(`<div class="app-content"><main${idAttr || ' id="router-view"'} class="app-main"></main></div>`);
      } else if (name === "each") {
        out.push(`<div${idAttr} class="on-stack on-gap-2" data-on-each="${escapeHtml(attrs.items || "")}"></div>`);
      } else if (name === "icon") {
        const sz = attrs.size ? ` style="--on-icon-size:${escapeHtml(attrs.size)}"` : "";
        out.push(`<i class="on-icon on-icon-${escapeHtml(attrs.name || "sparkles")}"${sz}${idAttr} aria-hidden="true"></i>`);
      } else if (name === "kbd") {
        out.push(`<kbd class="on-kbd"${idAttr}>${escapeHtml(attrs.key || "")}</kbd>`);
      } else if (name === "preset-select") {
        const presets = ["default", "minimal", "swiss", "obsidian", "nordic", "classic", "platinum", "espresso", "matcha", "ocean", "brutal", "blueprint", "newspaper", "glass", "pastel", "arcade", "comic", "cyberpunk", "terminal"];
        const opts = presets.map((p) => `<option value="${p}">${p[0].toUpperCase() + p.slice(1)}</option>`).join("");
        out.push(`<select${idAttr || ' id="preset-select"'} class="on-select" aria-label="Preset" style="flex:1;height:2rem;padding:0 1.75rem 0 0.6rem;font-size:0.8125rem" onchange="Oniya.setPreset(this.value);try{localStorage.setItem('on-preset',this.value);}catch(e){}">${opts}</select>`);
      } else if (name === "theme-toggle") {
        out.push(`<button class="on-btn" data-size="sm" data-on-theme-toggle${idAttr} type="button">${escapeHtml(attrs.label || "Theme")}</button>`);
      } else if (name === "sep") {
        out.push('<hr class="on-sep" />');
      } else if (name === "endpoint" || name === "use") {
        // Handled by renderAPI(); omitted from HTML body
      }
      continue;
    }

    if (line.startsWith("### ")) { closeList(); out.push(`<h3>${inline(line.slice(4))}</h3>`); continue; }
    if (line.startsWith("## ")) { closeList(); out.push(`<h2>${inline(line.slice(3))}</h2>`); continue; }
    if (line.startsWith("# ")) { closeList(); out.push(`<h1 style="margin:0;letter-spacing:-0.03em">${inline(line.slice(2))}</h1>`); continue; }
    if (line.startsWith("- ")) {
      if (!inList) { out.push('<ul class="on-stack on-gap-1" style="margin:0;padding-left:1.25rem">'); inList = true; }
      out.push(`<li>${inline(line.slice(2))}</li>`);
      continue;
    }
    closeList();
    out.push(`<p class="on-text-sm" style="margin:0">${inline(line)}</p>`);
  }

  closeList();
  closeTable();
  while (stack.length) out.push(stack.pop());

  return { html: out.join("\n"), title, palette, theme, preset, layout, lite };
}

/**
 * Extract :::endpoint directives from an .oniya.md source string.
 * @param {string} src
 */
/**
 * Extract :::use directives importing npm packages via unpkg/ESM URLs.
 * @param {string} src
 */
export function extractImports(src) {
  const normalized = String(src || "").replace(/\r\n/g, "\n");
  let body = normalized;
  if (normalized.startsWith("---\n")) {
    const end = normalized.indexOf("\n---\n", 4);
    if (end !== -1) body = normalized.slice(end + 5);
  }
  const imports = [];
  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line.startsWith(":::")) continue;
    const rest = line.slice(3).trim();
    const sp = rest.indexOf(" ");
    if (sp === -1 || rest.slice(0, sp).toLowerCase() !== "use") continue;
    const attrs = parseAttrs(rest.slice(sp + 1));
    const pkg = (attrs.pkg || "").trim();
    const from = (attrs.from || "").trim() || (pkg ? `https://unpkg.com/${pkg}?module` : "");
    if (!from) continue;
    let spec = (attrs.import || attrs.name || "").trim();
    if (!spec && pkg) {
      spec = pkg.split("@")[0].split("/").pop().replace(/-/g, "_");
    }
    if (spec) imports.push({ spec, from });
  }
  return imports;
}

function parseAPIDefaults(src) {
  const defaults = { base: "", auth: "", rate: 0, cache: 0, persist: false };
  const normalized = String(src || "").replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) return defaults;
  const end = normalized.indexOf("\n---", 4);
  if (end === -1) return defaults;
  for (const line of normalized.slice(4, end).split("\n")) {
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim().replace(/^["']|["']$/g, "");
    if (key === "base") defaults.base = val;
    else if (key === "auth") defaults.auth = val.toLowerCase();
    else if (key === "rate") defaults.rate = parseInt(val, 10) || 0;
    else if (key === "cache") defaults.cache = parseInt(val, 10) || 0;
    else if (key === "persist") defaults.persist = val === "true" || val === "1";
  }
  return defaults;
}

function joinBasePath(base, path) {
  let p = path.startsWith("/") ? path : "/" + path;
  let b = (base || "").trim();
  if (!b || b === "/") return p;
  if (!b.startsWith("/")) b = "/" + b;
  b = b.replace(/\/+$/, "");
  if (p === b || p.startsWith(b + "/")) return p;
  return b + p;
}

export function extractEndpoints(src) {
  const defaults = parseAPIDefaults(src);
  const normalized = String(src || "").replace(/\r\n/g, "\n");
  let body = normalized;
  if (normalized.startsWith("---\n")) {
    const end = normalized.indexOf("\n---\n", 4);
    if (end !== -1) body = normalized.slice(end + 5);
  }
  const endpoints = [];
  const lines = body.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith(":::")) continue;
    const rest = line.slice(3).trim();
    const sp = rest.indexOf(" ");
    const name = (sp === -1 ? rest : rest.slice(0, sp)).toLowerCase();
    if (name !== "endpoint") continue;
    const attrs = parseAttrs(sp === -1 ? "" : rest.slice(sp + 1));
    const method = (attrs.method || "GET").trim().toUpperCase();
    const path = joinBasePath(defaults.base, (attrs.path || "/api/hello").trim());
    const parsedStatus = parseInt(attrs.status || "", 10);
    const status = parsedStatus >= 100 && parsedStatus <= 599 ? parsedStatus : method === "POST" ? 201 : 200;
    const response = (attrs.response || '{"ok":true}').trim();
    const codeLines = [];
    if (i + 1 < lines.length) {
      const next = lines[i + 1].trim();
      if (/^```(js|javascript|ts)\b/i.test(next)) {
        i += 2;
        while (i < lines.length && lines[i].trim() !== "```") {
          codeLines.push(lines[i]);
          i++;
        }
      }
    }
    const persist = attrs.persist !== undefined ? (attrs.persist === "true" || attrs.persist === "1") : defaults.persist;
    endpoints.push({
      method,
      path,
      status,
      response,
      store: (attrs.store || "").trim(),
      persist,
      required: (attrs.required || attrs.validate || "").trim(),
      auth: (attrs.auth || defaults.auth || "").trim().toLowerCase(),
      cache: attrs.cache !== undefined ? (parseInt(attrs.cache, 10) || 0) : defaults.cache,
      rate: attrs.rate !== undefined ? (parseInt(attrs.rate, 10) || 0) : defaults.rate,
      stream: attrs.stream === "true" || attrs.stream === "1",
      headers: (attrs.headers || "").trim(),
      summary: (attrs.summary || "").trim(),
      schema: (attrs.schema || "").trim(),
      index: (attrs.index || "").trim(),
      code: codeLines.join("\n"),
    });
  }
  return endpoints;
}

function pathMatcherJS(pattern) {
  if (!pattern.includes(":")) return `pathname === ${JSON.stringify(pattern)} ? {} : null`;
  const reStr = "^/" + pattern.replace(/^\/|\/$/g, "").split("/").map((seg) => (seg.startsWith(":") ? `(?<${seg.slice(1)}>[^/]+)` : seg)).join("/") + "$";
  return `(pathname.match(new RegExp(${JSON.stringify(reStr)}))?.groups || null)`;
}

/**
 * Compile :::endpoint directives from .oniya.md into a universal Web-standard fetch(request) handler (api.js).
 * @param {string} src
 */
export function renderAPI(src) {
  const normalized = String(src || "").replace(/\r\n/g, "\n");
  let dbDriver = "cache";
  let dbName = "";
  if (normalized.startsWith("---\n")) {
    const end = normalized.indexOf("\n---", 4);
    if (end !== -1) {
      for (const line of normalized.slice(4, end).split("\n")) {
        const idx = line.indexOf(":");
        if (idx === -1) continue;
        const k = line.slice(0, idx).trim().toLowerCase();
        const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
        if (k === "db") dbDriver = v.toLowerCase();
        if (k === "db_name") dbName = v;
      }
    }
  }
  const imports = extractImports(src);
  const endpoints = extractEndpoints(src);
  const hasPersist = endpoints.some((ep) => ep.persist && ep.store);
  const hasSchema = endpoints.some((ep) => ep.schema);
  const indexPairs = endpoints.flatMap((ep) => (ep.index && ep.store ? ep.index.split(",").map((f) => f.trim()).filter(Boolean).map((f) => `${ep.store}:${f}`) : []));
  const useDbAdapter = dbDriver && dbDriver !== "cache" && dbDriver !== "memory";
  const lines = [
    "// Generated by Oniya from .oniya.md (:::endpoint)",
    "// Universal Web-standard fetch(request) handler — runs in Mobile Service Workers, Cloudflare Workers, Deno, Bun & Node.",
    ...imports.map((imp) => `import ${imp.spec} from ${JSON.stringify(imp.from)};`),
    ...(imports.length ? [""] : []),
    "const _stores = Object.create(null);",
    ...(useDbAdapter ? [
      "let _dbInst = null, _dbChecked = false;",
      "const _getDB = async () => {",
      "  if (_dbChecked) return _dbInst;",
      "  _dbChecked = true;",
      '  const env = typeof process !== "undefined" ? process.env : {};',
      ...(dbDriver === "auto"
        ? ['  if (!env.ONIYA_DB && !env.MONGODB_URI && !env.TURSO_DATABASE_URL && !env.DATABASE_URL && !env.UPSTASH_REDIS_REST_URL) return null;']
        : []),
      "  try {",
      '    const mod = await import("@oniya-labs/ui/db").catch(() => import("../../core/packages/ui/db.mjs"));',
      `    _dbInst = mod.createDB({${dbDriver !== "auto" ? ` driver: ${JSON.stringify(dbDriver)},` : ""}${dbName ? ` dbName: ${JSON.stringify(dbName)}` : ""} });`,
      "  } catch {}",
      "  return _dbInst;",
      "};",
    ] : []),
    ...(hasPersist ? [
      "const _loaded = Object.create(null);",
      "const _loadStore = async (key) => {",
      "  if (_loaded[key]) return _stores[key];",
      "  _loaded[key] = true;",
      ...(useDbAdapter ? [
        "  const db = await _getDB();",
        ...(indexPairs.length ? [`  if (db) { for (const p of ${JSON.stringify(indexPairs)}) { const [s, f] = p.split(":"); if (s === key) await db.collection(key).ensureIndex(f).catch(() => {}); } }`] : []),
        "  if (db) { _stores[key] = await db.collection(key).list(); return _stores[key]; }",
      ] : []),
      '  if (typeof caches !== "undefined") {',
      "    try {",
      '      const c = await caches.open("oniya-store-v1");',
      '      const hit = await c.match("https://oniya.store/" + encodeURIComponent(key));',
      "      if (hit) { _stores[key] = await hit.json(); return _stores[key]; }",
      "    } catch {}",
      "  }",
      "  if (!_stores[key]) _stores[key] = [];",
      "  return _stores[key];",
      "};",
      "const _saveStore = async (key) => {",
      ...(useDbAdapter ? [
        "  const db = await _getDB();",
        "  if (db) {",
        "    const col = db.collection(key);",
        "    await col.clear();",
        "    for (const item of (_stores[key] || [])) await col.insert(item);",
        "    return;",
        "  }",
      ] : []),
      '  if (typeof caches !== "undefined") {',
      "    try {",
      '      const c = await caches.open("oniya-store-v1");',
      '      await c.put("https://oniya.store/" + encodeURIComponent(key), new Response(JSON.stringify(_stores[key] || []), { headers: { "content-type": "application/json" } }));',
      "    } catch {}",
      "  }",
      "};",
    ] : []),
    ...(hasSchema ? [
      "const _validateSchema = (body, schemaStr, isCreate) => {",
      "  const issues = [];",
      '  for (const part of schemaStr.split(",")) {',
      "    const spec = part.trim(); if (!spec) continue;",
      '    const [rawName, rawType = "string"] = spec.split(":").map((s) => s.trim());',
      '    const req = rawType.endsWith("!");',
      "    const typ = req ? rawType.slice(0, -1).toLowerCase() : rawType.toLowerCase();",
      "    const val = body[rawName];",
      '    if ((val === undefined || val === null || val === "") && isCreate && req) { issues.push(rawName + " is required"); continue; }',
      "    if (val === undefined || val === null) continue;",
      '    if (typ === "number" && typeof val !== "number") issues.push(rawName + " must be number");',
      '    else if (typ === "boolean" && typeof val !== "boolean") issues.push(rawName + " must be boolean");',
      '    else if (typ === "string" && typeof val !== "string") issues.push(rawName + " must be string");',
      '    else if (typ === "array" && !Array.isArray(val)) issues.push(rawName + " must be array");',
      '    else if (typ === "object" && (typeof val !== "object" || Array.isArray(val))) issues.push(rawName + " must be object");',
      "  }",
      "  return issues;",
      "};",
    ] : []),
    "const _rates = Object.create(null);",
    "const _json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {",
    "  status,",
    '  headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", ...extra }',
    "});",
    "const _rateOk = (key, maxPerMin) => {",
    "  const now = Date.now();",
    "  const win = (_rates[key] || []).filter((t) => now - t < 60000);",
    "  if (win.length >= maxPerMin) return false;",
    "  win.push(now); _rates[key] = win; return true;",
    "};",
    "",
    "export default {",
    "  async fetch(request) {",
    '    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS", "access-control-allow-headers": "content-type,authorization,x-api-key" } });',
    '    const url = new URL(request.url, "http://localhost");',
    "    const { pathname } = url;",
    "    const query = Object.fromEntries(url.searchParams.entries());",
    "    const method = request.method.toUpperCase();",
    "",
  ];
  endpoints.forEach((ep, i) => {
    lines.push(`    if (method === ${JSON.stringify(ep.method)}) {`);
    lines.push(`      const params = ${pathMatcherJS(ep.path)};`);
    lines.push("      if (params) {");
    if (ep.auth === "bearer") lines.push('        if (!(request.headers.get("authorization") || "").startsWith("Bearer ")) return _json({ error: "Unauthorized" }, 401);');
    else if (ep.auth === "key") lines.push('        if (!request.headers.get("x-api-key")) return _json({ error: "Missing x-api-key" }, 401);');
    if (ep.rate > 0) lines.push(`        if (!_rateOk("r${i}", ${ep.rate})) return _json({ error: "Too Many Requests" }, 429);`);
    const hdrParts = [];
    if (ep.cache > 0) hdrParts.push(`"cache-control":"public, max-age=${ep.cache}"`);
    if (ep.headers && ep.headers.startsWith("{")) hdrParts.push(`...(${ep.headers})`);
    const hdrExpr = `{${hdrParts.join(",")}}`;

    if (ep.code) {
      for (const cl of ep.code.split("\n")) lines.push("        " + cl);
    } else if (ep.stream) {
      lines.push("        const enc = new TextEncoder();");
      lines.push("        const stream = new ReadableStream({ async start(c) {");
      lines.push('          c.enqueue(enc.encode(\'event: thinking\\ndata: {"label":"Streaming from Oniya API"}\\n\\n\'));');
      lines.push(`          c.enqueue(enc.encode('event: token\\ndata: ' + JSON.stringify(${ep.response}) + '\\n\\n'));`);
      lines.push("          c.enqueue(enc.encode('event: done\\ndata: {}\\n\\n')); c.close();");
      lines.push("        } });");
      lines.push('        return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream", "cache-control": "no-cache", "access-control-allow-origin": "*" } });');
    } else if (ep.store) {
      const hasId = ep.path.includes(":id");
      lines.push(`        const key = ${JSON.stringify(ep.store)};`);
      lines.push(ep.persist ? "        await _loadStore(key);" : "        if (!_stores[key]) _stores[key] = [];");
      if (ep.method === "GET") {
        if (hasId) {
          lines.push("        const found = _stores[key].find((x) => x.id === params.id);");
          lines.push(`        return found ? _json(found, 200, ${hdrExpr}) : _json({ error: "Not Found" }, 404);`);
        } else {
          lines.push("        let items = _stores[key].slice();");
          lines.push("        for (const [qk, qv] of Object.entries(query)) {");
          lines.push('          if (["limit","_limit","offset","_offset","sort","q","_q","search","include"].includes(qk) || qv === "") continue;');
          lines.push('          items = items.filter((x) => String(x?.[qk] ?? "") === qv);');
          lines.push("        }");
          lines.push('        const qStr = String(query.q ?? query._q ?? query.search ?? "").trim().toLowerCase();');
          lines.push('        if (qStr) { const terms = qStr.split(/\\s+/); items = items.filter((x) => { const s = JSON.stringify(Object.values(x || {})).toLowerCase(); return terms.every((t) => s.includes(t)); }); }');
          lines.push('        if (query.sort) { const desc = query.sort.startsWith("-"); const sf = desc ? query.sort.slice(1) : query.sort; items.sort((a, b) => { const c = typeof a?.[sf] === "number" && typeof b?.[sf] === "number" ? a[sf] - b[sf] : String(a?.[sf] ?? "").localeCompare(String(b?.[sf] ?? "")); return desc ? -c : c; }); }');
          lines.push('        const off = Math.max(0, parseInt(query._offset ?? query.offset ?? "0", 10) || 0);');
          lines.push('        const lim = parseInt(query._limit ?? query.limit ?? "0", 10) || 0;');
          lines.push("        if (off > 0 || lim > 0) items = items.slice(off, lim > 0 ? off + lim : undefined);");
          lines.push(`        return _json(items, 200, ${hdrExpr});`);
        }
      } else if (ep.method === "POST") {
        lines.push("        let body = {}; try { body = await request.json(); } catch {}");
        if (ep.required) {
          lines.push(`        const missing = ${JSON.stringify(ep.required.split(","))}.map((f) => f.trim()).filter((f) => f && (body[f] === undefined || body[f] === ""));`);
          lines.push('        if (missing.length) return _json({ error: "Missing required field(s)", fields: missing }, 400);');
        }
        if (ep.schema) {
          lines.push(`        const issues = _validateSchema(body, ${JSON.stringify(ep.schema)}, true);`);
          lines.push('        if (issues.length) return _json({ error: "Validation failed", issues }, 400);');
        }
        lines.push("        const item = { id: String(Date.now()), ...body };");
        lines.push("        _stores[key].push(item);");
        if (ep.persist) lines.push("        await _saveStore(key);");
        lines.push(`        return _json(item, ${ep.status}, ${hdrExpr});`);
      } else if (ep.method === "PUT" || ep.method === "PATCH") {
        lines.push("        let body = {}; try { body = await request.json(); } catch {}");
        if (ep.schema) {
          lines.push(`        const issues = _validateSchema(body, ${JSON.stringify(ep.schema)}, false);`);
          lines.push('        if (issues.length) return _json({ error: "Validation failed", issues }, 400);');
        }
        if (hasId) {
          lines.push("        const idx = _stores[key].findIndex((x) => x.id === params.id);");
          lines.push('        if (idx === -1) return _json({ error: "Not Found" }, 404);');
          lines.push("        _stores[key][idx] = { ..._stores[key][idx], ...body, id: params.id };");
          if (ep.persist) lines.push("        await _saveStore(key);");
          lines.push(`        return _json(_stores[key][idx], 200, ${hdrExpr});`);
        } else {
          lines.push(`        return _json(body, 200, ${hdrExpr});`);
        }
      } else if (ep.method === "DELETE") {
        if (hasId) {
          lines.push("        const prev = _stores[key].length;");
          lines.push("        _stores[key] = _stores[key].filter((x) => x.id !== params.id);");
          if (ep.persist) lines.push("        if (_stores[key].length < prev) await _saveStore(key);");
          lines.push(`        return _stores[key].length < prev ? _json({ deleted: params.id }, 200, ${hdrExpr}) : _json({ error: "Not Found" }, 404);`);
        } else {
          lines.push("        _stores[key] = [];");
          if (ep.persist) lines.push("        await _saveStore(key);");
          lines.push(`        return _json({ cleared: true }, 200, ${hdrExpr});`);
        }
      }
    } else {
      if (ep.required && ["POST", "PUT", "PATCH"].includes(ep.method)) {
        lines.push("        let body = {}; try { body = await request.json(); } catch {}");
        lines.push(`        const missing = ${JSON.stringify(ep.required.split(","))}.map((f) => f.trim()).filter((f) => f && (body[f] === undefined || body[f] === ""));`);
        lines.push('        if (missing.length) return _json({ error: "Missing required field(s)", fields: missing }, 400);');
      }
      if (ep.response.startsWith("{") || ep.response.startsWith("[")) {
        lines.push(`        return _json(${ep.response}, ${ep.status}, ${hdrExpr});`);
      } else {
        lines.push(`        return _json({ message: ${JSON.stringify(ep.response)} }, ${ep.status}, ${hdrExpr});`);
      }
    }
    lines.push("      }", "    }", "");
  });
  lines.push('    return _json({ error: "Not Found", path: pathname }, 404);');
  lines.push("  }");
  lines.push("};");
  return lines.join("\n") + "\n";
}

/** Generate OpenAPI 3.1 JSON from :::endpoint directives. */
export function renderOpenAPI(src) {
  const endpoints = extractEndpoints(src);
  const paths = {};
  for (const ep of endpoints) {
    let oaPath = ep.path;
    const params = [];
    for (const seg of ep.path.replace(/^\/|\/$/g, "").split("/")) {
      if (seg.startsWith(":") && seg.length > 1) {
        const name = seg.slice(1);
        oaPath = oaPath.replace(`:${name}`, `{${name}}`);
        params.push({ name, in: "path", required: true, schema: { type: "string" } });
      }
    }
    paths[oaPath] ||= {};
    const op = { responses: { [String(ep.status)]: { description: "Success" } } };
    if (ep.summary) op.summary = ep.summary;
    if (params.length) op.parameters = params;
    if (ep.auth) op.security = [{ [ep.auth]: [] }];
    paths[oaPath][ep.method.toLowerCase()] = op;
  }
  return JSON.stringify({ openapi: "3.1.0", info: { title: "Oniya API", version: "0.5.3" }, paths }, null, 2) + "\n";
}

function clientFnName(ep, used) {
  let prefix = ep.method.toLowerCase();
  if (ep.method === "POST") prefix = "create";
  else if (ep.method === "PATCH" || ep.method === "PUT") prefix = "update";
  else if (ep.method === "DELETE") prefix = "delete";
  const parts = [];
  const paramNames = [];
  for (const seg of ep.path.replace(/^\/|\/$/g, "").split("/")) {
    if (!seg || seg === "api" || (seg.startsWith("v") && seg.length <= 3)) continue;
    if (seg.startsWith(":") && seg.length > 1) {
      const p = seg.slice(1);
      paramNames.push(p[0].toUpperCase() + p.slice(1));
      continue;
    }
    for (const w of seg.replace(/[-_]/g, " ").trim().split(/\s+/)) {
      if (w) parts.push(w[0].toUpperCase() + w.slice(1));
    }
  }
  let name = prefix + parts.join("");
  if (paramNames.length) name += "By" + paramNames.join("And");
  if (name === prefix) name += "Root";
  used[name] = (used[name] || 0) + 1;
  if (used[name] > 1) name += used[name];
  return name;
}

/** Generate zero-dependency ESM client helper (client.js) from :::endpoint directives. */
export function renderClient(src) {
  const endpoints = extractEndpoints(src);
  const lines = [
    "// Generated by Oniya from .oniya.md (:::endpoint)",
    "// Zero-dependency ESM client for Oniya Mobile, Web & Agentic UIs.",
    "",
    'export function createClient(baseUrl = "", defaultHeaders = {}) {',
    "  async function request(method, path, body, opts = {}) {",
    "    const headers = { ...defaultHeaders, ...(opts.headers || {}) };",
    "    const init = { method, headers };",
    '    if (body !== undefined && body !== null && method !== "GET" && method !== "HEAD") {',
    '      if (!headers["content-type"]) headers["content-type"] = "application/json";',
    '      init.body = typeof body === "string" ? body : JSON.stringify(body);',
    "    }",
    "    const res = await fetch(baseUrl + path, init);",
    '    const ct = res.headers.get("content-type") || "";',
    '    const data = ct.includes("application/json") ? await res.json() : await res.text();',
    "    if (!res.ok) throw Object.assign(new Error(data?.error || res.statusText), { status: res.status, data });",
    "    return data;",
    "  }",
    "",
    "  return {",
    "    request,",
  ];
  const used = Object.create(null);
  for (const ep of endpoints) {
    const fn = clientFnName(ep, used);
    const paramArgs = [];
    let jsPath = ep.path;
    for (const seg of ep.path.replace(/^\/|\/$/g, "").split("/")) {
      if (seg.startsWith(":") && seg.length > 1) {
        const p = seg.slice(1);
        paramArgs.push(p);
        jsPath = jsPath.replace(`:${p}`, `\${encodeURIComponent(${p})}`);
      }
    }
    const hasBody = ep.method === "POST" || ep.method === "PUT" || ep.method === "PATCH";
    const args = [...paramArgs, ...(hasBody ? ["body = {}"] : []), "opts = {}"];
    if (ep.summary) lines.push(`    /** ${ep.summary} (${ep.method} ${ep.path}) */`);
    lines.push(`    ${fn}: (${args.join(", ")}) => request(${JSON.stringify(ep.method)}, \`${jsPath}\`, ${hasBody ? "body" : "undefined"}, opts),`);
  }
  lines.push("  };", "}", "", "export const api = createClient();");
  return lines.join("\n") + "\n";
}

/**
 * Build the set of allowed Oniya CSS classes from a manifest object.
 * @param {{ components?: Array<{ class: string; parts?: string[] }> }} manifest
 */
export function getAllowedClasses(manifest) {
  const allowed = new Set(UTILITY_CLASSES);
  for (const c of manifest?.components || []) {
    if (c.class) allowed.add(c.class);
    for (const p of c.parts || []) allowed.add(p);
  }
  return allowed;
}

/**
 * Validate HTML/JSX markup for unknown `on-*` classes against a manifest.
 * @param {string} markup
 * @param {{ components?: Array<{ class: string; parts?: string[] }> }} manifest
 */
export function validateMarkup(markup, manifest) {
  const allowed = getAllowedClasses(manifest);
  const issues = [];
  const seen = new Set();
  const classAttrRe = /class(?:Name)?="([^"]+)"/g;
  const onClassRe = /\bon-[a-z0-9-]+/g;

  let m;
  while ((m = classAttrRe.exec(String(markup || ""))) !== null) {
    let cm;
    while ((cm = onClassRe.exec(m[1])) !== null) {
      const cls = cm[0];
      if (!allowed.has(cls) && !seen.has(cls)) {
        seen.add(cls);
        issues.push({ message: `unknown Oniya class "${cls}"` });
      }
    }
  }
  return { valid: issues.length === 0, issues };
}
