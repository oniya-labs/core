/*
 * Oniya Table — Zero-dependency Best-in-Class Smart DataGrid for <table data-on-table>.
 * Features: custom colors/backgrounds/themes, striped/bordered/hover/sticky-header, density switcher,
 * global search, per-column filters, smart sorting, column visibility toggle, inline editing,
 * pagination + page-size selector, row selection, CSV/JSON export & print.
 */
(() => {
  const escCsv = (v) => {
    const s = String(v ?? "").replace(/\r?\n/g, " ").trim();
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const downloadFile = (name, content, type) => {
    const blob = new Blob([content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const ensureStyles = () => {
    if (document.getElementById("on-table-pro-style")) return;
    const style = document.createElement("style");
    style.id = "on-table-pro-style";
    style.textContent = `
      .on-tbl-host {
        background: var(--on-tbl-bg, transparent);
        color: var(--on-tbl-fg, inherit);
        border-radius: var(--on-tbl-radius, var(--on-radius-md));
      }
      .on-tbl-host .on-table { color: var(--on-tbl-fg, inherit); background: transparent; }
      .on-tbl-host .on-table th,
      .on-tbl-host .on-table td {
        padding: var(--on-tbl-pad, 0.65rem 0.85rem);
        border-color: var(--on-tbl-border, var(--on-border));
      }
      .on-tbl-host .on-table thead th {
        background: var(--on-tbl-head-bg, var(--on-surface-muted));
        color: var(--on-tbl-head-fg, var(--on-fg));
      }
      .on-tbl-host[data-sticky="true"] .on-table-wrap { overflow-y: auto; max-height: var(--on-tbl-max-h, 24rem); }
      .on-tbl-host[data-sticky="true"] .on-table thead th { position: sticky; top: 0; z-index: 2; }
      .on-tbl-host[data-striped="true"] .on-table tbody tr:nth-child(even) { background: var(--on-tbl-stripe, color-mix(in oklch, var(--on-fg) 4%, transparent)); }
      .on-tbl-host[data-hover="true"] .on-table tbody tr:hover { background: var(--on-tbl-hover, color-mix(in oklch, var(--on-tbl-accent, var(--on-accent)) 9%, transparent)); }
      .on-tbl-host[data-bordered="true"] .on-table th,
      .on-tbl-host[data-bordered="true"] .on-table td { border: 1px solid var(--on-tbl-border, var(--on-border)); }
      .on-tbl-host .on-table tbody tr[data-selected="true"] { background: color-mix(in oklch, var(--on-tbl-accent, var(--on-accent)) 14%, transparent); }
      .on-tbl-host[data-density="compact"] { --on-tbl-pad: 0.32rem 0.6rem; }
      .on-tbl-host[data-density="normal"]  { --on-tbl-pad: 0.65rem 0.85rem; }
      .on-tbl-host[data-density="relaxed"] { --on-tbl-pad: 0.95rem 1.1rem; }
      .on-tbl-col-filter { width: 100%; min-width: 4.5rem; padding: 0.25rem 0.45rem; font-size: 0.75rem; border: 1px solid var(--on-border); border-radius: var(--on-radius-sm); background: var(--on-surface); color: var(--on-fg); }
      .on-tbl-editing { outline: 2px solid var(--on-tbl-accent, var(--on-accent)); outline-offset: -2px; background: var(--on-surface); }
    `;
    document.head.appendChild(style);
  };

  const applyTheme = (table) => {
    const host = table?.closest(".on-tbl-host");
    if (!host) return;
    const map = [
      ["data-bg", "--on-tbl-bg"],
      ["data-color", "--on-tbl-fg"],
      ["data-accent", "--on-tbl-accent"],
      ["data-header-bg", "--on-tbl-head-bg"],
      ["data-header-color", "--on-tbl-head-fg"],
      ["data-stripe-bg", "--on-tbl-stripe"],
      ["data-hover-bg", "--on-tbl-hover"],
      ["data-border-color", "--on-tbl-border"],
      ["data-radius", "--on-tbl-radius"],
      ["data-max-height", "--on-tbl-max-h"]
    ];
    map.forEach(([attr, cssVar]) => {
      const val = table.getAttribute(attr);
      if (val) host.style.setProperty(cssVar, val);
      else host.style.removeProperty(cssVar);
    });
    host.setAttribute("data-striped", table.getAttribute("data-striped") === "true" ? "true" : "false");
    host.setAttribute("data-hover", table.getAttribute("data-hover") !== "false" ? "true" : "false");
    host.setAttribute("data-bordered", table.getAttribute("data-bordered") === "true" ? "true" : "false");
    host.setAttribute("data-sticky", table.getAttribute("data-sticky-header") === "true" ? "true" : "false");
    host.setAttribute("data-density", table.getAttribute("data-density") || (table.getAttribute("data-compact") === "true" ? "compact" : "normal"));
  };

  const tableToRows = (table) => {
    const headers = Array.from(table.querySelectorAll("thead tr:first-child th"))
      .filter((th) => !th.hasAttribute("data-on-sel-col"))
      .map((th) => th.getAttribute("data-label") || th.textContent.replace(/[▲▼⇅]/g, "").trim());
    const rows = Array.from(table.querySelectorAll("tbody tr")).map((tr) => {
      const cells = Array.from(tr.children).filter((td) => !td.hasAttribute("data-on-sel-col"));
      return cells.map((td) => td.textContent.trim());
    });
    return { headers, rows };
  };

  const exportCSV = (table, filename = "table-export.csv") => {
    const { headers, rows } = tableToRows(table);
    const lines = [headers.map(escCsv).join(","), ...rows.map((r) => r.map(escCsv).join(","))];
    downloadFile(filename, lines.join("\n"), "text/csv;charset=utf-8");
    window.Oniya?.toast("Exported CSV", { variant: "success" });
  };

  const exportJSON = (table, filename = "table-export.json") => {
    const { headers, rows } = tableToRows(table);
    const data = rows.map((r) => Object.fromEntries(headers.map((h, i) => [h || `col_${i + 1}`, r[i] ?? ""])));
    downloadFile(filename, JSON.stringify(data, null, 2), "application/json");
    window.Oniya?.toast("Exported JSON", { variant: "success" });
  };

  const printTable = (table) => {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) { window.print(); return; }
    win.document.write(`<!doctype html><html><head><title>Print Table</title><style>body{font-family:system-ui,sans-serif;padding:24px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #d4d4d8;padding:8px 10px;text-align:left}th{background:#f4f4f5}</style></head><body>${table.outerHTML}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const initTable = (table) => {
    if (!table || table.dataset.onTableReady) return;
    table.dataset.onTableReady = "1";
    ensureStyles();

    const tbody = table.tBodies[0];
    if (!tbody) return;
    const allRows = Array.from(tbody.rows);
    const hasSearch = table.getAttribute("data-search") !== "false";
    const hasSort = table.getAttribute("data-sort") !== "false";
    const hasExport = table.getAttribute("data-export") === "true";
    const hasSelect = table.getAttribute("data-select") === "true";
    const hasColToggle = table.getAttribute("data-col-toggle") === "true";
    const hasDensityToggle = table.getAttribute("data-density-toggle") === "true";
    const hasColFilters = table.getAttribute("data-col-filters") === "true";
    const isEditable = table.getAttribute("data-editable") === "true";
    let pageSize = Math.max(0, parseInt(table.getAttribute("data-page-size") || "0", 10) || 0);
    const pageSizes = (table.getAttribute("data-page-sizes") || "").split(",").map((n) => parseInt(n.trim(), 10)).filter((n) => n > 0);

    let query = "";
    const colQueries = {};
    const hiddenCols = new Set();
    let sortCol = -1;
    let sortDir = 1;
    let page = 1;

    if (hasSelect) {
      const headTr = table.tHead?.rows[0];
      if (headTr) {
        const th = document.createElement("th");
        th.setAttribute("scope", "col");
        th.setAttribute("data-on-sel-col", "1");
        th.style.width = "2.25rem";
        const allCb = document.createElement("input");
        allCb.type = "checkbox";
        allCb.setAttribute("aria-label", "Select all rows");
        allCb.addEventListener("change", () => {
          allRows.forEach((tr) => {
            if (tr.style.display !== "none") {
              const cb = tr.querySelector('input[data-on-row-cb="1"]');
              if (cb) {
                cb.checked = allCb.checked;
                tr.setAttribute("data-selected", allCb.checked ? "true" : "false");
              }
            }
          });
          updateSelBadge();
        });
        th.appendChild(allCb);
        headTr.insertBefore(th, headTr.firstChild);
      }
      allRows.forEach((tr) => {
        const td = document.createElement("td");
        td.setAttribute("data-on-sel-col", "1");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.setAttribute("data-on-row-cb", "1");
        cb.setAttribute("aria-label", "Select row");
        cb.addEventListener("change", () => {
          tr.setAttribute("data-selected", cb.checked ? "true" : "false");
          updateSelBadge();
        });
        td.appendChild(cb);
        tr.insertBefore(td, tr.firstChild);
      });
    }

    const wrap = table.closest(".on-table-wrap") || table;
    const host = document.createElement("div");
    host.className = "on-tbl-host on-stack on-gap-3";
    if (table.getAttribute("data-bg")) host.style.padding = "0.85rem";
    wrap.parentNode.insertBefore(host, wrap);

    const toolbar = document.createElement("div");
    toolbar.className = "on-between on-wrap on-gap-2";
    const leftBar = document.createElement("div");
    leftBar.className = "on-row on-wrap on-gap-2";
    const rightBar = document.createElement("div");
    rightBar.className = "on-row on-wrap on-gap-2";

    let selBadge = null;
    if (hasSelect) {
      selBadge = document.createElement("span");
      selBadge.className = "on-badge";
      selBadge.textContent = "0 selected";
      leftBar.appendChild(selBadge);
    }

    if (hasSearch) {
      const inp = document.createElement("input");
      inp.type = "search";
      inp.className = "on-input";
      inp.placeholder = table.getAttribute("data-search-placeholder") || "Filter rows...";
      inp.style.maxWidth = "15rem";
      inp.addEventListener("input", () => {
        query = inp.value.trim().toLowerCase();
        page = 1;
        render();
      });
      leftBar.appendChild(inp);
    }

    const ths = Array.from(table.querySelectorAll("thead tr:first-child th"));
    if (hasColToggle) {
      const det = document.createElement("details");
      det.className = "on-menu";
      const sum = document.createElement("summary");
      sum.className = "on-btn";
      sum.setAttribute("data-size", "sm");
      sum.textContent = "Columns";
      const panel = document.createElement("div");
      panel.className = "on-menu-panel";
      panel.style.padding = "0.45rem 0.65rem";
      ths.forEach((th, idx) => {
        if (th.hasAttribute("data-on-sel-col")) return;
        const lbl = document.createElement("label");
        lbl.className = "on-row on-gap-2 on-text-xs";
        lbl.style.padding = "0.25rem 0";
        lbl.style.cursor = "pointer";
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = true;
        cb.addEventListener("change", () => {
          if (cb.checked) hiddenCols.delete(idx);
          else hiddenCols.add(idx);
          applyColVisibility();
        });
        const span = document.createElement("span");
        span.textContent = th.getAttribute("data-label") || th.textContent.replace(/[▲▼⇅]/g, "").trim();
        lbl.append(cb, span);
        panel.appendChild(lbl);
      });
      det.append(sum, panel);
      rightBar.appendChild(det);
    }

    if (hasDensityToggle) {
      const sel = document.createElement("select");
      sel.className = "on-select";
      sel.setAttribute("aria-label", "Row density");
      sel.style.width = "auto";
      sel.style.fontSize = "0.78rem";
      [["normal", "Normal"], ["compact", "Compact"], ["relaxed", "Relaxed"]].forEach(([v, t]) => {
        const o = document.createElement("option");
        o.value = v; o.textContent = t;
        if ((table.getAttribute("data-density") || "normal") === v) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener("change", () => {
        table.setAttribute("data-density", sel.value);
        applyTheme(table);
      });
      rightBar.appendChild(sel);
    }

    if (hasExport) {
      const mkBtn = (label, fn) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "on-btn"; b.setAttribute("data-size", "sm");
        b.textContent = label;
        b.addEventListener("click", fn);
        return b;
      };
      rightBar.append(
        mkBtn("CSV", () => exportCSV(table)),
        mkBtn("JSON", () => exportJSON(table)),
        mkBtn("Print", () => printTable(table))
      );
    }

    if (leftBar.children.length || rightBar.children.length) {
      toolbar.append(leftBar, rightBar);
      host.appendChild(toolbar);
    }
    host.appendChild(wrap);

    if (hasColFilters && table.tHead) {
      const fRow = document.createElement("tr");
      ths.forEach((th, idx) => {
        const cell = document.createElement("th");
        if (th.hasAttribute("data-on-sel-col")) { fRow.appendChild(cell); return; }
        const inp = document.createElement("input");
        inp.type = "search";
        inp.className = "on-tbl-col-filter";
        inp.placeholder = "Filter...";
        inp.addEventListener("input", () => {
          colQueries[idx] = inp.value.trim().toLowerCase();
          page = 1;
          render();
        });
        cell.appendChild(inp);
        fRow.appendChild(cell);
      });
      table.tHead.appendChild(fRow);
    }

    if (isEditable) {
      tbody.addEventListener("dblclick", (e) => {
        const td = e.target?.closest("td");
        if (!td || td.hasAttribute("data-on-sel-col") || td.querySelector("input,button,select")) return;
        const prev = td.textContent;
        td.contentEditable = "true";
        td.classList.add("on-tbl-editing");
        td.focus();
        const done = (save) => {
          td.contentEditable = "false";
          td.classList.remove("on-tbl-editing");
          if (!save) td.textContent = prev;
          else table.dispatchEvent(new CustomEvent("on:table:edit", { detail: { td, value: td.textContent.trim(), prev } }));
        };
        td.onblur = () => done(true);
        td.onkeydown = (ev) => {
          if (ev.key === "Enter") { ev.preventDefault(); done(true); }
          if (ev.key === "Escape") { ev.preventDefault(); done(false); }
        };
      });
    }

    let pager = null, infoEl = null, prevBtn = null, nextBtn = null;
    if (pageSize > 0 || pageSizes.length) {
      if (!pageSize && pageSizes.length) pageSize = pageSizes[0];
      pager = document.createElement("div");
      pager.className = "on-between on-wrap on-gap-2 on-text-xs on-muted";
      infoEl = document.createElement("span");
      const btns = document.createElement("div");
      btns.className = "on-row on-gap-1";
      if (pageSizes.length) {
        const pSel = document.createElement("select");
        pSel.className = "on-select";
        pSel.setAttribute("aria-label", "Rows per page");
        pSel.style.width = "auto";
        pSel.style.fontSize = "0.75rem";
        pageSizes.forEach((n) => {
          const o = document.createElement("option");
          o.value = String(n); o.textContent = `${n} / page`;
          if (n === pageSize) o.selected = true;
          pSel.appendChild(o);
        });
        pSel.addEventListener("change", () => { pageSize = parseInt(pSel.value, 10) || 5; page = 1; render(); });
        btns.appendChild(pSel);
      }
      prevBtn = document.createElement("button");
      prevBtn.type = "button"; prevBtn.className = "on-btn"; prevBtn.setAttribute("data-size", "sm"); prevBtn.textContent = "Prev";
      prevBtn.addEventListener("click", () => { if (page > 1) { page--; render(); } });
      nextBtn = document.createElement("button");
      nextBtn.type = "button"; nextBtn.className = "on-btn"; nextBtn.setAttribute("data-size", "sm"); nextBtn.textContent = "Next";
      nextBtn.addEventListener("click", () => { page++; render(); });
      btns.append(prevBtn, nextBtn);
      pager.append(infoEl, btns);
      host.appendChild(pager);
    }

    function updateSelBadge() {
      if (!selBadge) return;
      const count = allRows.filter((tr) => tr.querySelector('input[data-on-row-cb="1"]')?.checked).length;
      selBadge.textContent = `${count} selected`;
      selBadge.setAttribute("data-variant", count > 0 ? "accent" : "");
    }

    function applyColVisibility() {
      Array.from(table.rows).forEach((tr) => {
        Array.from(tr.children).forEach((cell, idx) => {
          cell.style.display = hiddenCols.has(idx) ? "none" : "";
        });
      });
    }

    if (hasSort) {
      ths.forEach((th, idx) => {
        if (th.hasAttribute("data-on-sel-col") || th.getAttribute("data-sort") === "false") return;
        th.style.cursor = "pointer";
        th.style.userSelect = "none";
        if (!th.hasAttribute("data-label")) th.setAttribute("data-label", th.textContent.trim());
        const ind = document.createElement("span");
        ind.className = "on-muted";
        ind.style.marginLeft = "0.3rem";
        ind.style.fontSize = "0.7em";
        ind.textContent = "⇅";
        th.appendChild(ind);
        th.addEventListener("click", () => {
          if (sortCol === idx) sortDir *= -1;
          else { sortCol = idx; sortDir = 1; }
          ths.forEach((h2, j) => {
            const s = h2.querySelector("span.on-muted");
            if (s) s.textContent = j === sortCol ? (sortDir === 1 ? "▲" : "▼") : "⇅";
          });
          page = 1;
          render();
        });
      });
    }

    function render() {
      const matched = allRows.filter((tr) => {
        if (query && !tr.textContent.toLowerCase().includes(query)) return false;
        for (const [ci, q] of Object.entries(colQueries)) {
          if (q && !(tr.children[ci]?.textContent || "").toLowerCase().includes(q)) return false;
        }
        return true;
      });
      if (sortCol >= 0) {
        matched.sort((a, b) => {
          const av = (a.children[sortCol]?.textContent || "").trim();
          const bv = (b.children[sortCol]?.textContent || "").trim();
          const an = parseFloat(av.replace(/[^0-9.-]/g, ""));
          const bn = parseFloat(bv.replace(/[^0-9.-]/g, ""));
          if (!Number.isNaN(an) && !Number.isNaN(bn) && /^[\s$€£+-]?[\d,.]+%?$/.test(av) && /^[\s$€£+-]?[\d,.]+%?$/.test(bv)) {
            return (an - bn) * sortDir;
          }
          return av.localeCompare(bv, undefined, { numeric: true, sensitivity: "base" }) * sortDir;
        });
      }
      matched.forEach((tr) => tbody.appendChild(tr));
      const total = matched.length;
      const pages = pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;
      if (page > pages) page = pages;
      const start = pageSize > 0 ? (page - 1) * pageSize : 0;
      const end = pageSize > 0 ? start + pageSize : total;

      allRows.forEach((tr) => { tr.style.display = "none"; });
      matched.slice(start, end).forEach((tr) => { tr.style.display = ""; });

      if (pager && infoEl) {
        infoEl.textContent = total === 0 ? "No matching rows" : `Showing ${start + 1}–${Math.min(end, total)} of ${total} · Page ${page}/${pages}`;
        prevBtn.disabled = page <= 1;
        nextBtn.disabled = page >= pages;
      }
    }

    applyTheme(table);
    render();
  };

  const refresh = (root = document) => root.querySelectorAll("table[data-on-table]").forEach(initTable);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaTable = { init: initTable, refresh, applyTheme, exportCSV, exportJSON, print: printTable };
})();
