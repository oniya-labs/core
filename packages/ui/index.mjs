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

      if (["grid", "grid-2", "grid-3", "grid-4"].includes(name)) {
        out.push(`<div class="on-${name} on-gap-4">`);
        stack.push("</div>");
      } else if (name === "card") {
        out.push(`<section class="on-card on-stack on-gap-2">${attrs.title ? `<h2 class="on-card-title">${escapeHtml(attrs.title)}</h2>` : ""}${attrs.desc ? `<p class="on-card-desc">${escapeHtml(attrs.desc)}</p>` : ""}`);
        stack.push("</section>");
      } else if (name === "form") {
        out.push(`<form class="on-card on-stack on-gap-4" action="${escapeHtml(safeURL(attrs.action))}" method="${attrs.method === "get" ? "get" : "post"}">`);
        stack.push("</form>");
      } else if (name === "input") {
        const nm = escapeHtml(attrs.name || "field");
        out.push(`<div class="on-field"><label class="on-label" for="${nm}">${escapeHtml(attrs.label || nm)}</label><input id="${nm}" name="${nm}" class="on-input" type="${escapeHtml(attrs.type || "text")}" placeholder="${escapeHtml(attrs.placeholder || "")}"${attrs.required === "true" ? " required" : ""} /></div>`);
      } else if (name === "textarea") {
        const nm = escapeHtml(attrs.name || "notes");
        out.push(`<div class="on-field"><label class="on-label" for="${nm}">${escapeHtml(attrs.label || nm)}</label><textarea id="${nm}" name="${nm}" class="on-textarea" placeholder="${escapeHtml(attrs.placeholder || "")}"></textarea></div>`);
      } else if (name === "switch") {
        out.push(`<label class="on-row" style="cursor:pointer"><input type="checkbox" role="switch" class="on-switch" name="${escapeHtml(attrs.name || "")}"${attrs.checked === "true" ? " checked" : ""} /><span class="on-text-sm">${escapeHtml(attrs.label || "")}</span></label>`);
      } else if (name === "progress") {
        const val = escapeHtml(attrs.value || "0");
        const max = escapeHtml(attrs.max || "100");
        out.push(`<div class="on-stack on-gap-1"><div class="on-between on-text-xs"><span>${escapeHtml(attrs.label || "")}</span><span class="on-mono">${val}%</span></div><progress class="on-progress" value="${val}" max="${max}"></progress></div>`);
      } else if (name === "callout") {
        out.push(`<div class="on-callout"${v}>${attrs.title ? `<span class="on-callout-title">${escapeHtml(attrs.title)}</span>` : ""}`);
        stack.push("</div>");
      } else if (name === "alert") {
        out.push(`<div class="on-alert"${v}>${inline(attrs.text || "")}</div>`);
      } else if (name === "stat") {
        out.push(`<div class="on-stat"><span class="on-stat-label">${escapeHtml(attrs.label || "")}</span><span class="on-stat-value">${escapeHtml(attrs.value || "")}</span>${attrs.badge ? `<span class="on-badge"${v}>${escapeHtml(attrs.badge)}</span>` : ""}</div>`);
      } else if (name === "badge") {
        out.push(`<span class="on-badge"${v}>${escapeHtml(attrs.label || "")}</span>`);
      } else if (name === "button") {
        out.push(attrs.href ? `<a class="on-btn"${v} href="${escapeHtml(safeURL(attrs.href))}">${escapeHtml(attrs.label || "Button")}</a>` : `<button class="on-btn"${v} type="${escapeHtml(attrs.type || "button")}">${escapeHtml(attrs.label || "Button")}</button>`);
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

  return { html: out.join("\n"), title, palette, theme, layout, lite };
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

export function extractEndpoints(src) {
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
    let path = (attrs.path || "/api/hello").trim();
    if (!path.startsWith("/")) path = "/" + path;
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
    endpoints.push({
      method,
      path,
      status,
      response,
      store: (attrs.store || "").trim(),
      required: (attrs.required || attrs.validate || "").trim(),
      auth: (attrs.auth || "").trim().toLowerCase(),
      cache: parseInt(attrs.cache || "0", 10) || 0,
      rate: parseInt(attrs.rate || "0", 10) || 0,
      stream: attrs.stream === "true" || attrs.stream === "1",
      headers: (attrs.headers || "").trim(),
      summary: (attrs.summary || "").trim(),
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
  const imports = extractImports(src);
  const endpoints = extractEndpoints(src);
  const lines = [
    "// Generated by Oniya from .oniya.md (:::endpoint)",
    "// Universal Web-standard fetch(request) handler — runs in Mobile Service Workers, Cloudflare Workers, Deno, Bun & Node.",
    ...imports.map((imp) => `import ${imp.spec} from ${JSON.stringify(imp.from)};`),
    ...(imports.length ? [""] : []),
    "const _stores = Object.create(null);",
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
      lines.push("        if (!_stores[key]) _stores[key] = [];");
      if (ep.method === "GET") {
        if (hasId) {
          lines.push("        const found = _stores[key].find((x) => x.id === params.id);");
          lines.push(`        return found ? _json(found, 200, ${hdrExpr}) : _json({ error: "Not Found" }, 404);`);
        } else {
          lines.push(`        return _json(_stores[key], 200, ${hdrExpr});`);
        }
      } else if (ep.method === "POST") {
        lines.push("        let body = {}; try { body = await request.json(); } catch {}");
        if (ep.required) {
          lines.push(`        const missing = ${JSON.stringify(ep.required.split(","))}.map((f) => f.trim()).filter((f) => f && (body[f] === undefined || body[f] === ""));`);
          lines.push('        if (missing.length) return _json({ error: "Missing required field(s)", fields: missing }, 400);');
        }
        lines.push("        const item = { id: String(Date.now()), ...body };");
        lines.push("        _stores[key].push(item);");
        lines.push(`        return _json(item, ${ep.status}, ${hdrExpr});`);
      } else if (ep.method === "PUT" || ep.method === "PATCH") {
        lines.push("        let body = {}; try { body = await request.json(); } catch {}");
        if (hasId) {
          lines.push("        const idx = _stores[key].findIndex((x) => x.id === params.id);");
          lines.push('        if (idx === -1) return _json({ error: "Not Found" }, 404);');
          lines.push("        _stores[key][idx] = { ..._stores[key][idx], ...body, id: params.id };");
          lines.push(`        return _json(_stores[key][idx], 200, ${hdrExpr});`);
        } else {
          lines.push(`        return _json(body, 200, ${hdrExpr});`);
        }
      } else if (ep.method === "DELETE") {
        if (hasId) {
          lines.push("        const prev = _stores[key].length;");
          lines.push("        _stores[key] = _stores[key].filter((x) => x.id !== params.id);");
          lines.push(`        return _stores[key].length < prev ? _json({ deleted: params.id }, 200, ${hdrExpr}) : _json({ error: "Not Found" }, 404);`);
        } else {
          lines.push("        _stores[key] = [];");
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
  return JSON.stringify({ openapi: "3.1.0", info: { title: "Oniya API", version: "0.5.2" }, paths }, null, 2) + "\n";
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
