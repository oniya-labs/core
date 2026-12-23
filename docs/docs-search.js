(() => {
  if (window.__oniyaDocsSearch) return;
  window.__oniyaDocsSearch = true;

  const isSub = /\/(stacks|mobile-stacks)\//.test(location.pathname);
  const base = isSub ? "../" : "./";

  const PAGES = [
    { t: "Home", u: "index.html", d: "Oniya UI overview, metrics, quick start & live demos" },
    { t: "Get Started", u: "start.html", d: "Install Oniya CLI, scaffold projects, and quick start" },
    { t: "Components (72)", u: "components.html", d: "Browse all 72 core web components & live previews" },
    { t: "Mobile UI (72)", u: "mobile.html", d: "Appbar, tabbar, bottom sheet, swipe row, PIN input, toggles" },
    { t: "Icons (300 / 1,000)", u: "icons.html", d: "CSS SVG mask icons in Single-Tone, Light/Slim & Duotone" },
    { t: "Templates (12)", u: "templates.html", d: "Runnable full-page SaaS, Kanban, Admin, Chat, CMS templates" },
    { t: "Examples", u: "examples.html", d: "Copy-paste recipes, dashboards & component patterns" },
    { t: "Polyglot Stacks", u: "polyglot.html", d: "Use Oniya with Go, Python, Rust, Node, NioJS, Ruby on Rails, PHP, HTMX, React, Vue, Svelte" },
    { t: "NioJS Stack Guide", u: "stacks/nio-js.html", d: "Zero-Node TypeScript + Rust worker runtime with Oniya UI & SSE" },
    { t: "Ruby on Rails Stack Guide", u: "stacks/rails.html", d: "ERB layouts & ActionController::Live SSE streaming with Oniya UI" },
    { t: "Markdown UI (.oniya.md)", u: "markdown.html", d: "Compile .oniya.md to zero-JS HTML & --email templates" },
    { t: "Markdown API (api.oniya.md)", u: "api.html", d: "Universal fetch API, store:, schema:, index:, ?q=, OpenAPI 3.1" },
    { t: "Router (oniya-router.js)", u: "router.html", d: "Client-side hash/history router with native view transitions" },
    { t: "Bind (oniya-bind.js)", u: "bind.html", d: "Opt-in reactive directives: data-on-let, model, for, persist, fetch" },
    { t: "Alpine.js + Oniya", u: "alpine.html", d: "Use Alpine.js (x-data, x-model, x-for, @click) via unpkg with Oniya CSS" },
    { t: "Motion (oniya-motion.js)", u: "motion.html", d: "Scroll reveals (data-on-reveal), stagger delays & CSS keyframes" },
    { t: "i18n (oniya-i18n.js)", u: "i18n.html", d: "Declarative localization, RTL support & localStorage persistence" },
    { t: "Date & Time (oniya-date.js)", u: "date.html", d: "Moment-style date helpers, relative time & date/time picker" },
    { t: "Charts (oniya-charts.js)", u: "charts.html", d: "Zero-dep 21 SVG chart types including bar, line, spline, donut, gauge, radar, heatmap, scatter, bubble, bullet, waterfall, lollipop & combo" },
  { t: "Smart DataGrid (oniya-table.js)", u: "table.html", d: "Live search, column sorting, pagination, row selection, CSV & JSON export" },
  { t: "QR & Barcode (oniya-qr.js)", u: "qr.html", d: "Zero-dep SVG QR code & Code 128-B barcode generator" },
  { t: "WYSIWYG Editor (oniya-editor.js)", u: "editor.html", d: "Zero-dep rich text & Markdown WYSIWYG editor with HTML source & form sync" },
  { t: "Live Markdown (oniya-markdown.js)", u: "markdown-js.html", d: "Client-side Markdown renderer + syntax highlighting, GFM tables & live preview" },
  { t: "Upload Queue (oniya-upload.js)", u: "upload.html", d: "Multi-file dropzone with image thumbnails, size validation & XHR progress" },
  { t: "Image Cropper (oniya-crop.js)", u: "crop.html", d: "Pointer avatar/image cropper with zoom, rotate & circle/square export" },
  { t: "Split Panes (oniya-split.js)", u: "split.html", d: "Resizable horizontal/vertical split panes with localStorage persistence" },
  { t: "Event Calendar (oniya-calendar.js)", u: "calendar.html", d: "Month & Week event calendar with Today highlight & event chips" },
  { t: "Auth UX (oniya-auth.js)", u: "auth.html", d: "6-digit OTP inputs, password strength + toggle, countdown & passkeys" },
  { t: "WebSocket Client (oniya-ws.js)", u: "ws.html", d: "Auto-reconnect, exponential backoff, heartbeat ping, offline queue & data-on-ws" },
  { t: "Virtual Scroller (oniya-virtual.js)", u: "virtual.html", d: "Render 100,000+ rows at 60fps with viewport windowing & data-on-virtual" },
  { t: "PDF & Print Export (oniya-pdf.js)", u: "pdf.html", d: "Zero-dep A4/Letter invoice & report PDF/print builder with data-on-pdf" },
  { t: "Media Player (oniya-media.js)", u: "media.html", d: "Custom Audio & Video player with speed, seek, chapters & PiP" },
  { t: "Kanban Board (oniya-kanban.js)", u: "kanban.html", d: "Drag-and-drop Kanban board with WIP limits, inline add & JSON state" },
  { t: "Searchable Select (oniya-select.js)", u: "select.html", d: "Multi-select combobox, creatable tags, async options & data-on-select" },
  { t: "Input Mask (oniya-mask.js)", u: "mask.html", d: "Cursor-safe phone, card, currency & custom pattern input masking" },
    { t: "Database (@oniya-labs/ui/db)", u: "db.html", d: "SQLite, Turso, MongoDB, Postgres, Upstash & pure-Go oniya db CLI" },
    { t: "Plugins Marketplace", u: "plugins.html", d: "Router, Bind, Validate, Motion, Stream, Spec & DB micro-plugins" },
    { t: "Theme Builder (18 Presets)", u: "theme.html", d: "OKLCH palettes, custom hex colors & 18 signature theme presets" },
    { t: "Forms & Validation", u: "forms.html", d: "Inputs, selects, switches, dropzones, input groups & validation" },
    { t: "Config (oniya.toml)", u: "config.html", d: "Project configuration, [db], [router], [build], [ui] & services" },
    { t: "Deploy (Docker / Static / IoT)", u: "deploy.html", d: "Deploy with Docker, static hosts, Termux, Raspberry Pi & ESP32" },
    { t: "Mobile Build & Deploy (iOS / Android)", u: "mobile-deploy.html", d: "Capacitor, Tauri v2 Mobile, PWA & oniya build --wasm" },
    { t: "App Guides", u: "guides.html", d: "SPA, MPA, PWA, Tauri & Capacitor architecture guides" },
    { t: "Full Spec", u: "spec.html", d: "Complete machine-readable spec for core, mobile & tokens" },
    { t: "AI, MCP & Prompt Builder", u: "ai.html", d: "MCP server, llms.txt, AGENTS.md & Coding Agent Prompt Builder" },
    { t: "llms.txt", u: "llms.txt", d: "Compact LLM context cheat sheet" },
  ];

  if (!document.getElementById("on-docs-mobile-fix")) {
    const st = document.createElement("style");
    st.id = "on-docs-mobile-fix";
    st.textContent = `.on-grid>*,.on-card{min-width:0}pre.on-code{max-width:100%;overflow-x:auto}@media(max-width:640px){.on-search-label,.on-search-kbd{display:none}}`;
    document.head.appendChild(st);
  }

  let items = PAGES.map((p) => ({ ...p, k: "Page" }));
  let idx = 0;

  // Inject Search button with Ctrl+K hint into header
  const headerActions = document.querySelector(".site-header .on-row, .site-header .nav-bar");
  const themeBtn = document.querySelector("[data-on-theme-toggle]");
  if (themeBtn) {
    themeBtn.style.cssText = "width:2rem;height:2rem;padding:0;display:inline-flex;align-items:center;justify-content:center;--on-icon-size:1rem";
    const syncThemeIcon = () => {
      const dark = document.documentElement.getAttribute("data-on-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-on-theme") && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
      themeBtn.innerHTML = `<i class="on-icon ${dark ? "on-icon-sun" : "on-icon-moon"}" aria-hidden="true"></i>`;
      themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
      themeBtn.setAttribute("title", dark ? "Switch to light theme" : "Switch to dark theme");
    };
    syncThemeIcon();
    themeBtn.addEventListener("click", () => setTimeout(syncThemeIcon, 0));
  }
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "on-btn";
  btn.setAttribute("data-size", "sm");
  btn.setAttribute("aria-label", "Search documentation");
  btn.style.cssText = "height:2rem";
  btn.innerHTML = `<i class="on-icon on-icon-search" aria-hidden="true"></i><span class="on-search-label">Search</span><kbd class="on-kbd on-search-kbd">Ctrl+K</kbd>`;
  if (themeBtn && themeBtn.parentElement) {
    themeBtn.parentElement.insertBefore(btn, themeBtn);
  } else if (headerActions) {
    headerActions.appendChild(btn);
  }

  // Remove page-local #docs-cmd so only one global search dialog exists
  document.getElementById("docs-cmd")?.remove();

  // Create native command dialog
  const dlg = document.createElement("dialog");
  dlg.id = "docs-cmd";
  dlg.className = "on-cmd";
  dlg.setAttribute("aria-label", "Search Oniya Docs");
  dlg.innerHTML = `<input class="on-cmd-input" type="search" placeholder="Search docs, components, CLI, mobile..." aria-label="Search docs" /><div class="on-cmd-list"></div>`;
  document.body.appendChild(dlg);

  const input = dlg.querySelector(".on-cmd-input");
  const list = dlg.querySelector(".on-cmd-list");

  function render(q = "") {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = items.filter((it) => {
      const hay = `${it.t} ${it.d} ${it.k}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    }).slice(0, 14);
    if (idx >= matches.length) idx = 0;
    list.innerHTML = matches.length
      ? matches.map((it, i) => `<a class="on-cmd-item" href="${base}${it.u}" ${i === idx ? 'aria-selected="true" style="background:var(--on-surface-muted)"' : ""}><span><strong>${it.t}</strong> <span class="on-text-xs on-muted">— ${it.d}</span></span><span class="on-badge">${it.k}</span></a>`).join("")
      : `<div class="on-empty on-text-xs">No matching docs or components.</div>`;
  }

  function syncActive(links) {
    links.forEach((a, i) => {
      const active = i === idx;
      a.setAttribute("aria-selected", active ? "true" : "false");
      a.style.background = active ? "var(--on-surface-muted)" : "";
    });
    links[idx]?.scrollIntoView({ block: "nearest" });
  }

  function openSearch() {
    idx = 0;
    input.value = "";
    render("");
    if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
    requestAnimationFrame(() => input.focus());
  }

  btn.addEventListener("click", openSearch);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  input.addEventListener("input", () => { idx = 0; render(input.value); });
  input.addEventListener("keydown", (e) => {
    const links = list.querySelectorAll("a.on-cmd-item");
    if (!links.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); idx = (idx + 1) % links.length; syncActive(links); }
    else if (e.key === "ArrowUp") { e.preventDefault(); idx = (idx - 1 + links.length) % links.length; syncActive(links); }
    else if (e.key === "Enter") { e.preventDefault(); links[idx]?.click(); }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      e.stopImmediatePropagation();
      dlg.open ? dlg.close() : openSearch();
    }
  }, true);

  // Upgrade mobile-nav hamburger into a clean action sheet (.on-sheet) with .on-accordion
  const mobNav = document.querySelector("details.mobile-nav");
  if (mobNav) {
    const mobSum = mobNav.querySelector("summary");
    const sheet = document.createElement("dialog");
    sheet.className = "on-sheet";
    sheet.setAttribute("aria-label", "Navigation menu");
    sheet.style.maxHeight = "85dvh";
    sheet.style.overflowY = "auto";
    const mkLinks = (arr) => arr.map(([label, href, ext]) =>
      `<a class="on-btn" data-size="sm" style="justify-content:flex-start" href="${ext ? href : base + href}">${label}</a>`
    ).join("");
    sheet.innerHTML = `
      <div class="on-sheet-handle" aria-hidden="true"></div>
      <div class="on-between" style="margin-bottom:0.85rem">
        <strong class="on-text-sm">Oniya Navigation</strong>
        <button class="on-btn" data-variant="ghost" data-size="sm" type="button" data-sheet-close aria-label="Close menu"><i class="on-icon on-icon-x" aria-hidden="true"></i></button>
      </div>
      <div class="on-grid on-grid-2 on-gap-2" style="margin-bottom:0.85rem">
        ${mkLinks([["Home", "index.html"], ["Components (72)", "components.html"], ["Templates (12)", "templates.html"], ["Plugins", "plugins.html"]])}
      </div>
      <div class="on-accordion">
        <details class="on-accordion-item" open>
          <summary>Build</summary>
          <div class="on-accordion-body on-grid on-grid-2 on-gap-2">
            ${mkLinks([
              ["Examples", "examples.html"], ["Polyglot", "polyglot.html"],
              ["Markdown UI", "markdown.html"], ["Markdown API", "api.html"],
              ["Alpine.js", "alpine.html"], ["Motion", "motion.html"],
              ["i18n", "i18n.html"], ["Date & Time", "date.html"], ["Charts", "charts.html"], ["Database (DB)", "db.html"], ["Theme Builder", "theme.html"],
              ["Forms", "forms.html"], ["Icons", "icons.html"],
              ["Mobile UI (72)", "mobile.html"], ["Prompt Builder", "ai.html#prompt-builder"]
            ])}
          </div>
        </details>
        <details class="on-accordion-item">
          <summary>Docs &amp; Deploy</summary>
          <div class="on-accordion-body on-grid on-grid-2 on-gap-2">
            ${mkLinks([
              ["Get Started", "start.html"], ["oniya.toml", "config.html"],
              ["AI & MCP", "ai.html"], ["Full Spec", "spec.html"],
              ["Deploy", "deploy.html"], ["Apps & Mobile", "guides.html"],
              ["Mobile Build & Deploy", "mobile-deploy.html"], ["GitHub", "https://github.com/oniya-labs/core", true]
            ])}
          </div>
        </details>
      </div>`;
    document.body.appendChild(sheet);
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet || e.target.closest("[data-sheet-close]")) sheet.close();
    });
    mobSum?.addEventListener("click", (e) => {
      e.preventDefault();
      mobNav.open = false;
      if (typeof sheet.showModal === "function" && !sheet.open) sheet.showModal();
    });
  }

  // Floating Inspect & Get Code FAB (.on-fab)
  const fab = document.createElement("button");
  fab.type = "button";
  fab.className = "on-fab";
  fab.setAttribute("aria-label", "Inspect component and get code");
  fab.setAttribute("title", "Inspect component & get code");
  fab.style.cssText = "position:fixed;right:1.25rem;bottom:1.25rem;z-index:45;width:2.85rem;height:2.85rem";
  fab.innerHTML = `<i class="on-icon on-icon-code" aria-hidden="true"></i>`;
  document.body.appendChild(fab);

  const inspTag = document.createElement("span");
  inspTag.className = "on-badge";
  inspTag.setAttribute("data-variant", "accent");
  inspTag.style.cssText = "position:fixed;z-index:46;pointer-events:none;display:none;font-family:var(--on-font-mono);font-size:0.72rem";
  document.body.appendChild(inspTag);

  const inspDlg = document.createElement("dialog");
  inspDlg.className = "on-dialog";
  inspDlg.style.maxWidth = "44rem";
  inspDlg.setAttribute("aria-label", "Inspect Oniya Component");
  inspDlg.innerHTML = `
    <div class="on-between" style="margin-bottom:0.65rem">
      <div class="on-row on-gap-2"><strong class="on-text-sm">Component Code</strong><span class="on-badge on-mono" id="on-insp-cls"></span></div>
      <button class="on-btn" data-variant="ghost" data-size="sm" type="button" data-insp-close>Close</button>
    </div>
    <pre class="on-code on-text-xs on-m-0" style="max-height:22rem;overflow:auto"><code id="on-insp-code"></code></pre>
    <div class="on-between on-wrap on-gap-2" style="margin-top:0.85rem">
      <button class="on-btn" data-size="sm" type="button" id="on-insp-again">Inspect Another</button>
      <button class="on-btn" data-variant="primary" data-size="sm" type="button" id="on-insp-copy">Copy HTML</button>
    </div>`;
  document.body.appendChild(inspDlg);

  let inspecting = false;
  let hovered = null;
  const clearHover = () => {
    if (hovered) { hovered.style.outline = ""; hovered.style.outlineOffset = ""; hovered = null; }
    inspTag.style.display = "none";
  };
  const setInspect = (on) => {
    inspecting = on;
    document.body.style.cursor = on ? "crosshair" : "";
    fab.style.outline = on ? "3px solid var(--on-brand)" : "";
    if (!on) clearHover();
    else window.Oniya?.toast("Inspect mode: click any component to get code (Esc to exit)");
  };

  fab.addEventListener("click", () => setInspect(!inspecting));
  document.addEventListener("mousemove", (e) => {
    if (!inspecting) return;
    const t = e.target?.closest?.('[class*="on-"]');
    if (!t || t === fab || fab.contains(t) || inspDlg.contains(t) || t === document.body) { clearHover(); return; }
    if (hovered !== t) {
      clearHover();
      hovered = t;
      hovered.style.outline = "2px dashed var(--on-brand)";
      hovered.style.outlineOffset = "2px";
    }
    const cls = [...t.classList].filter((c) => c.startsWith("on-")).slice(0, 3).map((c) => "." + c).join(" ");
    inspTag.textContent = cls || "<" + t.tagName.toLowerCase() + ">";
    inspTag.style.display = "inline-flex";
    inspTag.style.left = Math.min(window.innerWidth - 180, e.clientX + 12) + "px";
    inspTag.style.top = Math.max(8, e.clientY - 26) + "px";
  });

  document.addEventListener("click", (e) => {
    if (!inspecting) return;
    if (e.target === fab || fab.contains(e.target) || inspDlg.contains(e.target)) return;
    const t = e.target?.closest?.('[class*="on-"]');
    if (!t) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    clearHover();
    setInspect(false);
    const clone = t.cloneNode(true);
    clone.style.outline = "";
    clone.style.outlineOffset = "";
    if (!clone.getAttribute("style")) clone.removeAttribute("style");
    document.getElementById("on-insp-cls").textContent = [...t.classList].filter((c) => c.startsWith("on-")).slice(0, 3).map((c) => "." + c).join(" ");
    document.getElementById("on-insp-code").textContent = clone.outerHTML;
    inspDlg.showModal();
  }, true);

  inspDlg.addEventListener("click", (e) => {
    if (e.target === inspDlg || e.target.closest("[data-insp-close]")) inspDlg.close();
  });
  document.getElementById("on-insp-copy")?.addEventListener("click", () => {
    navigator.clipboard?.writeText(document.getElementById("on-insp-code")?.textContent || "");
    window.Oniya?.toast("Copied component HTML", { variant: "success" });
  });
  document.getElementById("on-insp-again")?.addEventListener("click", () => {
    inspDlg.close();
    setInspect(true);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && inspecting) setInspect(false); });

  // Enrich with live manifest.json + mobile.json components
  Promise.all([
    fetch(base + "assets/manifest.json").then((r) => r.json()).catch(() => ({ components: [] })),
    fetch(base + "assets/mobile.json").then((r) => r.json()).catch(() => ({ components: [] })),
  ]).then(([core, mob]) => {
    const coreItems = (core.components || []).map((c) => ({ t: c.name, u: `components.html#${c.name}`, d: `${c.class} — ${c.summary || ""}`, k: "Core" }));
    const mobItems = (mob.components || []).map((c) => ({ t: c.name, u: `mobile.html#${c.name}`, d: `${c.class} — ${c.summary || ""}`, k: "Mobile" }));
    items = [...PAGES.map((p) => ({ ...p, k: "Page" })), ...coreItems, ...mobItems];
  });
})();
