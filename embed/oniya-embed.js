/*
 * Oniya Embed v0.5.3 — Zero-dependency copy-paste embed runtime for .oniya.md
 * Renders <script type="text/oniya-md"> blocks and [data-oniya-md-src] containers
 * directly inside any existing web app without a build step.
 * MIT License — Oniya Labs
 */
(() => {
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const safeURL = (raw) => {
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
  };

  const inline = (s) =>
    esc(s)
      .replace(/`([^`]+)`/g, '<code class="on-mono">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => `<a href="${esc(safeURL(url))}">${label}</a>`);

  const parseAttrs = (s) => {
    const out = {};
    s.replace(/([a-zA-Z0-9_-]+)="([^"]*)"/g, (_, k, v) => {
      out[k] = v;
    });
    return out;
  };

  function compile(src) {
    let body = String(src || "").replace(/\r\n/g, "\n").trimStart();
    let palette = "";
    let theme = "";
    if (body.startsWith("---\n")) {
      const end = body.indexOf("\n---", 4);
      if (end !== -1) {
        const meta = body.slice(4, end);
        body = body.slice(end + 4).replace(/^\n/, "");
        const p = meta.match(/^palette:\s*["']?(#[0-9a-fA-F]{3,6}|[a-zA-Z]+)["']?/m);
        if (p) palette = p[1].toLowerCase();
        const t = meta.match(/^theme:\s*(\w+)/m);
        if (t) theme = t[1].toLowerCase();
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
        const v = attrs.variant ? ` data-variant="${esc(attrs.variant)}"` : "";

        if (["grid", "grid-2", "grid-3", "grid-4"].includes(name)) {
          out.push(`<div class="on-${name} on-gap-4">`);
          stack.push("</div>");
        } else if (name === "card") {
          out.push(`<section class="on-card on-stack on-gap-2">${attrs.title ? `<h2 class="on-card-title">${esc(attrs.title)}</h2>` : ""}${attrs.desc ? `<p class="on-card-desc">${esc(attrs.desc)}</p>` : ""}`);
          stack.push("</section>");
        } else if (name === "form") {
          const action = esc(safeURL(attrs.action));
          const method = attrs.method === "get" ? "get" : "post";
          out.push(`<form class="on-card on-stack on-gap-4" action="${action}" method="${method}">`);
          stack.push("</form>");
        } else if (name === "input") {
          const nm = esc(aOr(attrs.name, "field"));
          out.push(`<div class="on-field"><label class="on-label" for="on-e-${nm}">${esc(attrs.label || nm)}</label><input id="on-e-${nm}" name="${nm}" class="on-input" type="${esc(attrs.type || "text")}" placeholder="${esc(attrs.placeholder || "")}"${attrs.required === "true" ? " required" : ""} /></div>`);
        } else if (name === "textarea") {
          const nm = esc(aOr(attrs.name, "notes"));
          out.push(`<div class="on-field"><label class="on-label" for="on-e-${nm}">${esc(attrs.label || nm)}</label><textarea id="on-e-${nm}" name="${nm}" class="on-textarea" placeholder="${esc(attrs.placeholder || "")}"></textarea></div>`);
        } else if (name === "switch") {
          out.push(`<label class="on-row" style="cursor:pointer"><input type="checkbox" role="switch" class="on-switch" name="${esc(attrs.name || "")}"${attrs.checked === "true" ? " checked" : ""} /><span class="on-text-sm">${esc(attrs.label || "")}</span></label>`);
        } else if (name === "progress") {
          const val = esc(attrs.value || "0"), max = esc(attrs.max || "100");
          out.push(`<div class="on-stack on-gap-1"><div class="on-between on-text-xs"><span>${esc(attrs.label || "")}</span><span class="on-mono">${val}%</span></div><progress class="on-progress" value="${val}" max="${max}"></progress></div>`);
        } else if (name === "callout") {
          out.push(`<div class="on-callout"${v}>${attrs.title ? `<span class="on-callout-title">${esc(attrs.title)}</span>` : ""}`);
          stack.push("</div>");
        } else if (name === "alert") {
          out.push(`<div class="on-alert"${v}>${inline(attrs.text || "")}</div>`);
        } else if (name === "stat") {
          out.push(`<div class="on-stat"><span class="on-stat-label">${esc(attrs.label || "")}</span><span class="on-stat-value">${esc(attrs.value || "")}</span>${attrs.badge ? `<span class="on-badge"${v}>${esc(attrs.badge)}</span>` : ""}</div>`);
        } else if (name === "badge") {
          out.push(`<span class="on-badge"${v}>${esc(attrs.label || "")}</span>`);
        } else if (name === "icon") {
          const ic = String(attrs.name || "").trim().toLowerCase();
          if (ic) {
            const st = [attrs.color ? `color:${esc(attrs.color)}` : "", attrs.size ? `--on-icon-size:${esc(attrs.size)}` : ""].filter(Boolean).join(";");
            out.push(`<i class="on-icon on-icon-${esc(ic)}"${st ? ` style="${st}"` : ""} aria-hidden="true"></i>`);
          }
        } else if (name === "button") {
          out.push(attrs.href ? `<a class="on-btn"${v} href="${esc(safeURL(attrs.href))}" style="width:fit-content">${esc(attrs.label || "Button")}</a>` : `<button class="on-btn"${v} type="${esc(attrs.type || "button")}" style="width:fit-content">${esc(attrs.label || "Button")}</button>`);
        } else if (name === "sep") {
          out.push('<hr class="on-sep" />');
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

    return { html: out.join("\n"), palette, theme };
  }

  function aOr(val, fallback) {
    return val && val.trim() ? val.trim() : fallback;
  }

  function applyPalette(el, val) {
    if (!val || val === "zinc") return;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(val)) {
      const h = val.length === 4 ? val[1]+val[1]+val[2]+val[2]+val[3]+val[3] : val.slice(1);
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      const hover = "#" + [r, g, b].map((c) => Math.floor(c * 0.88).toString(16).padStart(2, "0")).join("");
      const fg = (r * 299 + g * 587 + b * 114) / 1000 > 165 ? "#0f172a" : "#fff";
      const s = el.style;
      s.setProperty("--on-brand", "#" + h);
      s.setProperty("--on-accent", "#" + h);
      s.setProperty("--on-accent-fg", fg);
      s.setProperty("--on-accent-hover", hover);
    } else {
      el.setAttribute("data-on-palette", val);
    }
  }

  function mount(target, mdText) {
    const res = compile(mdText);
    const wrap = document.createElement("div");
    wrap.className = "oniya-scope on-stack on-gap-4";
    applyPalette(wrap, res.palette);
    if (res.theme === "light" || res.theme === "dark") wrap.setAttribute("data-on-theme", res.theme);
    wrap.innerHTML = res.html;
    target.replaceChildren(wrap);
  }

  function scan() {
    document.querySelectorAll('script[type="text/oniya-md"]').forEach((el) => {
      if (el.dataset.oniyaMounted) return;
      el.dataset.oniyaMounted = "1";
      const host = document.createElement("div");
      mount(host, el.textContent || "");
      el.after(host);
    });

    document.querySelectorAll("[data-oniya-md-src]").forEach((el) => {
      if (el.dataset.oniyaMounted) return;
      el.dataset.oniyaMounted = "1";
      const src = el.getAttribute("data-oniya-md-src");
      if (!src) return;
      fetch(safeURL(src))
        .then((r) => r.text())
        .then((text) => mount(el, text))
        .catch(() => {
          el.innerHTML = '<div class="on-alert" data-variant="danger">Failed to load Oniya Markdown embed.</div>';
        });
    });
  }

  window.OniyaEmbed = { compile, mount, scan };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan);
  } else {
    scan();
  }
})();
