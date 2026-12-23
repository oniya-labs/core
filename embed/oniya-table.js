/*
 * Oniya Table — Zero-dependency Smart DataGrid for <table data-on-table>.
 * Features: live search, column sorting, pagination, row selection, CSV & JSON export.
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

  const tableToRows = (table) => {
    const headers = Array.from(table.querySelectorAll("thead th"))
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

  const initTable = (table) => {
    if (!table || table.dataset.onTableReady) return;
    table.dataset.onTableReady = "1";

    const tbody = table.tBodies[0];
    if (!tbody) return;
    const allRows = Array.from(tbody.rows);
    const hasSearch = table.getAttribute("data-search") !== "false";
    const hasSort = table.getAttribute("data-sort") !== "false";
    const hasExport = table.getAttribute("data-export") === "true";
    const hasSelect = table.getAttribute("data-select") === "true";
    const pageSize = Math.max(0, parseInt(table.getAttribute("data-page-size") || "0", 10) || 0);

    let query = "";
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
              if (cb) cb.checked = allCb.checked;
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
        cb.addEventListener("change", updateSelBadge);
        td.appendChild(cb);
        tr.insertBefore(td, tr.firstChild);
      });
    }

    const wrap = table.closest(".on-table-wrap") || table;
    const host = document.createElement("div");
    host.className = "on-stack on-gap-3";
    wrap.parentNode.insertBefore(host, wrap);

    const toolbar = document.createElement("div");
    toolbar.className = "on-between on-wrap on-gap-2";
    const leftBar = document.createElement("div");
    leftBar.className = "on-row on-gap-2";
    const rightBar = document.createElement("div");
    rightBar.className = "on-row on-gap-2";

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
      inp.style.maxWidth = "16rem";
      inp.addEventListener("input", () => {
        query = inp.value.trim().toLowerCase();
        page = 1;
        render();
      });
      leftBar.appendChild(inp);
    }

    if (hasExport) {
      const csvBtn = document.createElement("button");
      csvBtn.type = "button";
      csvBtn.className = "on-btn";
      csvBtn.setAttribute("data-size", "sm");
      csvBtn.textContent = "Export CSV";
      csvBtn.addEventListener("click", () => exportCSV(table));

      const jsonBtn = document.createElement("button");
      jsonBtn.type = "button";
      jsonBtn.className = "on-btn";
      jsonBtn.setAttribute("data-size", "sm");
      jsonBtn.textContent = "Export JSON";
      jsonBtn.addEventListener("click", () => exportJSON(table));

      rightBar.append(csvBtn, jsonBtn);
    }

    if (leftBar.children.length || rightBar.children.length) {
      toolbar.append(leftBar, rightBar);
      host.appendChild(toolbar);
    }
    host.appendChild(wrap);

    let pager = null;
    let infoEl = null;
    let prevBtn = null;
    let nextBtn = null;
    if (pageSize > 0) {
      pager = document.createElement("div");
      pager.className = "on-between on-wrap on-gap-2 on-text-xs on-muted";
      infoEl = document.createElement("span");
      const btns = document.createElement("div");
      btns.className = "on-row on-gap-1";
      prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "on-btn";
      prevBtn.setAttribute("data-size", "sm");
      prevBtn.textContent = "Prev";
      prevBtn.addEventListener("click", () => { if (page > 1) { page--; render(); } });
      nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "on-btn";
      nextBtn.setAttribute("data-size", "sm");
      nextBtn.textContent = "Next";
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

    const ths = Array.from(table.querySelectorAll("thead th"));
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
      const matched = allRows.filter((tr) => !query || tr.textContent.toLowerCase().includes(query));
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

    render();
  };

  const refresh = (root = document) => root.querySelectorAll("table[data-on-table]").forEach(initTable);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaTable = { init: initTable, refresh, exportCSV, exportJSON };
})();
