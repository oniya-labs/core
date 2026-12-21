/*
 * Oniya Spec v0.5.2 — Zero-dependency JSON-to-UI (A2UI) renderer for AI agents.
 * Safely renders validated JSON UI trees into Oniya components with zero raw innerHTML.
 * Usage:
 *   OniyaSpec.render({ type: "card", title: "Status", children: [...] }, "#app");
 *   or <script type="application/json" data-on-spec-for="#app">{ ... }</script>
 */
(() => {
  const safeURL = (u) => {
    const s = String(u || "").trim();
    if (!s) return "#";
    if (s.startsWith("/") || s.startsWith("#") || s.startsWith("./") || s.startsWith("../")) return s;
    try {
      const parsed = new URL(s, location.href);
      return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol) ? s : "#";
    } catch {
      return "#";
    }
  };

  const el = (tag, attrs = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "text") node.textContent = String(v);
      else if (k === "class") node.className = String(v);
      else if (k === "style" && typeof v === "string") node.setAttribute("style", v);
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
      else if (v === true) node.setAttribute(k, "");
      else node.setAttribute(k, String(v));
    }
    kids.flat().forEach((c) => {
      if (c == null || c === false) return;
      node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    });
    return node;
  };

  function build(spec) {
    if (spec == null || spec === false) return null;
    if (typeof spec === "string" || typeof spec === "number") return document.createTextNode(String(spec));
    if (Array.isArray(spec)) {
      const frag = document.createDocumentFragment();
      spec.forEach((item) => {
        const n = build(item);
        if (n) frag.appendChild(n);
      });
      return frag;
    }

    const children = (spec.children || []).map(build).filter(Boolean);
    const t = String(spec.type || "text").toLowerCase();
    const extra = spec.class ? ` ${spec.class}` : "";
    const gap = spec.gap ? ` on-gap-${spec.gap}` : " on-gap-4";

    switch (t) {
      case "page":
      case "stack":
        return el("div", { class: `on-stack${gap}${extra}`, "data-on-preset": spec.preset }, ...children);
      case "row":
        return el("div", { class: `on-row on-wrap${spec.gap ? ` on-gap-${spec.gap}` : ""}${extra}` }, ...children);
      case "grid":
        return el(
          "div",
          { class: `on-grid on-grid-1 on-md-grid-${Math.min(4, Math.max(1, Number(spec.cols) || 2))}${gap}${extra}` },
          ...children
        );
      case "card":
        return el(
          "section",
          { class: `on-card on-stack on-gap-2${extra}`, "data-on-preset": spec.preset },
          spec.title ? el("h2", { class: "on-card-title", text: spec.title }) : null,
          spec.desc ? el("p", { class: "on-card-desc", text: spec.desc }) : null,
          ...children
        );
      case "heading":
        return el("h1", { class: `on-heading${extra}`, text: spec.text });
      case "subheading":
        return el("h2", { class: `on-subheading${extra}`, text: spec.text });
      case "text":
        return el("p", { class: `on-text${extra}`, text: spec.text });
      case "caption":
        return el("span", { class: `on-caption${extra}`, text: spec.text });
      case "badge":
        return el("span", { class: `on-badge${extra}`, "data-variant": spec.variant, text: spec.text });
      case "button": {
        const b = el("button", {
          type: spec.submit ? "submit" : "button",
          class: `on-btn${extra}`,
          "data-variant": spec.variant,
          "data-size": spec.size,
          "data-on-open": spec.open,
          "data-on-close": spec.close ? true : null,
          text: spec.text || spec.label,
        });
        if (spec.toast) {
          b.addEventListener("click", () => window.Oniya?.toast(String(spec.toast), { variant: spec.variant }));
        }
        return b;
      }
      case "link":
        return el("a", {
          class: spec.button ? `on-btn${extra}` : spec.class || null,
          "data-variant": spec.variant,
          "data-size": spec.size,
          href: safeURL(spec.href),
          text: spec.text || spec.label || spec.href,
        });
      case "alert": {
        const v = spec.variant === "success" || spec.variant === "danger" ? spec.variant : undefined;
        return el("div", { class: `on-alert${extra}`, "data-variant": v, role: v === "danger" ? "alert" : "status", text: spec.text }, ...children);
      }
      case "banner":
        return el(
          "div",
          { class: `on-banner${extra}`, "data-variant": spec.variant || "info", role: "status" },
          el("span", { text: spec.text }),
          children.length ? el("div", { class: "on-banner-actions" }, ...children) : null
        );
      case "stat":
        return el(
          "div",
          { class: `on-stat${extra}` },
          el("span", { class: "on-stat-label", text: spec.label }),
          el("span", { class: "on-stat-value", text: spec.value }),
          spec.badge ? el("span", { class: "on-badge", "data-variant": spec.variant, text: spec.badge }) : null
        );
      case "input":
        return el(
          "div",
          { class: `on-field${extra}` },
          spec.label ? el("label", { class: "on-label", text: spec.label }) : null,
          el("input", { class: "on-input", type: spec.inputType || "text", placeholder: spec.placeholder, value: spec.value, "aria-label": spec.label || spec.placeholder || "Input" })
        );
      case "textarea":
        return el(
          "div",
          { class: `on-field${extra}` },
          spec.label ? el("label", { class: "on-label", text: spec.label }) : null,
          el("textarea", { class: "on-textarea", placeholder: spec.placeholder, "aria-label": spec.label || spec.placeholder || "Textarea" }, spec.value || "")
        );
      case "select":
        return el(
          "div",
          { class: `on-field${extra}` },
          spec.label ? el("label", { class: "on-label", text: spec.label }) : null,
          el(
            "select",
            { class: "on-select", "aria-label": spec.label || "Select" },
            ...(spec.options || []).map((o) =>
              typeof o === "string"
                ? el("option", { value: o, text: o })
                : el("option", { value: o.value, text: o.label || o.value, selected: o.selected })
            )
          )
        );
      case "progress":
        return el("progress", { class: `on-progress${extra}`, value: spec.value ?? 0, max: spec.max ?? 100, "aria-label": spec.label || "Progress" });
      case "skeleton":
        return el("span", { class: `on-skeleton${extra}`, style: spec.height ? `height:${spec.height}` : null });
      case "empty":
        return el("div", { class: `on-empty${extra}` }, spec.text ? el("p", { class: "on-m-0", text: spec.text }) : null, ...children);
      case "diff":
        return el(
          "div",
          { class: `on-diff${extra}` },
          spec.header ? el("div", { class: "on-diff-head", text: spec.header }) : null,
          ...(spec.lines || []).map((line) => {
            const s = String(line);
            const cls = s.startsWith("+") ? "on-diff-line on-diff-add" : s.startsWith("-") ? "on-diff-line on-diff-del" : "on-diff-line";
            return el("span", { class: cls, text: s });
          })
        );
      case "timeline":
        return el(
          "ol",
          { class: `on-timeline${extra}` },
          ...(spec.items || []).map((it) =>
            el(
              "li",
              { class: "on-timeline-item" },
              el("span", { class: "on-timeline-dot", "aria-hidden": "true" }),
              it.time ? el("span", { class: "on-timeline-time", text: it.time }) : null,
              el("div", { class: "on-timeline-body", text: it.body || it.text })
            )
          )
        );
      case "table": {
        const cols = spec.columns || [];
        const rows = spec.rows || [];
        return el(
          "div",
          { class: "on-table-wrap" },
          el(
            "table",
            { class: `on-table${extra}` },
            cols.length ? el("thead", {}, el("tr", {}, ...cols.map((c) => el("th", { scope: "col", text: c })))) : null,
            el("tbody", {}, ...rows.map((r) => el("tr", {}, ...r.map((cell) => el("td", { text: cell })))))
          )
        );
      }
      case "divider":
        return el("hr", { class: "on-sep" });
      case "icon":
        return el("i", { class: `on-icon on-icon-${spec.name}${extra}`, "aria-hidden": "true" });
      default:
        return el("div", { class: `on-text${extra}`, text: spec.text }, ...children);
    }
  }

  function render(spec, target) {
    const root = typeof target === "string" ? document.querySelector(target) : target;
    if (!root) return null;
    root.innerHTML = "";
    const node = build(spec);
    if (node) root.appendChild(node);
    return root;
  }

  function boot() {
    document.querySelectorAll('script[type="application/json"][data-on-spec-for]').forEach((s) => {
      try {
        const spec = JSON.parse(s.textContent || "{}");
        render(spec, s.dataset.onSpecFor);
      } catch (err) {
        console.warn("[OniyaSpec] invalid JSON spec:", err);
      }
    });
  }

  window.OniyaSpec = { render, build, safeURL };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
