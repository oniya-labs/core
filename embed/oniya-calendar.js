/*
 * Oniya Calendar — Zero-dependency Month / Week event calendar with Add & Detail modals.
 * Usage: <div data-on-calendar data-view="month" data-editable="true" data-events='[{"date":"2026-12-23","title":"Release v0.7.5","variant":"success","notes":"Ship to production"}]'></div>
 */
(() => {
  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const pad2 = (n) => String(n).padStart(2, "0");
  const isoDate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DAYS_SUN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DAYS_MON = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const COLORS = { accent: "var(--on-accent)", success: "var(--on-success)", warning: "var(--on-warning)", danger: "var(--on-danger)" };

  const ensureStyles = () => {
    if (document.getElementById("on-cal-style")) return;
    const style = document.createElement("style");
    style.id = "on-cal-style";
    style.textContent = `
      .on-cal { border: 1px solid var(--on-border); border-radius: var(--on-radius-md); background: var(--on-surface); overflow: hidden; }
      .on-cal-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.65rem 0.85rem; border-bottom: 1px solid var(--on-border); background: var(--on-surface-muted); }
      .on-cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
      .on-cal-dow { padding: 0.4rem 0.5rem; font-size: 0.72rem; font-weight: 600; color: var(--on-fg-muted); text-align: center; border-bottom: 1px solid var(--on-border); }
      .on-cal-cell { min-height: 4.8rem; padding: 0.35rem; border-right: 1px solid var(--on-border); border-bottom: 1px solid var(--on-border); cursor: pointer; display: flex; flex-direction: column; gap: 0.2rem; background: transparent; transition: background .12s; }
      .on-cal-cell:nth-child(7n) { border-right: 0; }
      .on-cal-cell:hover { background: color-mix(in oklch, var(--on-accent) 6%, transparent); }
      .on-cal-cell[data-muted="true"] { opacity: 0.42; }
      .on-cal-cell[data-selected="true"] { box-shadow: inset 0 0 0 2px var(--on-accent); }
      .on-cal-num { font-size: 0.75rem; font-weight: 600; width: 1.45rem; height: 1.45rem; display: inline-grid; place-items: center; border-radius: 9999px; }
      .on-cal-cell[data-today="true"] .on-cal-num { background: var(--on-accent); color: var(--on-accent-fg, #fff); }
      .on-cal-ev { font-size: 0.68rem; line-height: 1.25; padding: 0.14rem 0.35rem; border-radius: 4px; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }
      @media (max-width: 600px) { .on-cal-cell { min-height: 3.4rem; padding: 0.2rem; } }
    `;
    document.head.appendChild(style);
  };

  const parseEvents = (host) => {
    const attr = host.getAttribute("data-events");
    if (attr) { try { return JSON.parse(attr); } catch (e) {} }
    const scr = host.querySelector('script[type="application/json"]');
    if (scr) { try { return JSON.parse(scr.textContent); } catch (e) {} }
    return [];
  };

  const initCal = (host) => {
    if (!host || host.dataset.onCalReady) return;
    host.dataset.onCalReady = "1";
    ensureStyles();

    let events = parseEvents(host);
    let view = host.getAttribute("data-view") === "week" ? "week" : "month";
    const editable = host.getAttribute("data-editable") === "true";
    const weekStart = parseInt(host.getAttribute("data-week-start") || "0", 10) === 1 ? 1 : 0;
    const today = new Date();
    let cur = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    let selectedIso = isoDate(today);

    const wrap = document.createElement("div");
    wrap.className = "on-cal";

    const addDlg = document.createElement("dialog");
    addDlg.className = "on-dialog";
    addDlg.style.cssText = "max-width:26rem;width:92vw";
    addDlg.innerHTML = `
      <form class="on-stack on-gap-4">
        <div class="on-between"><strong>Add Event</strong><button class="on-btn" data-size="sm" type="button" data-cal-close>Close</button></div>
        <div class="on-field"><label class="on-label">Title</label><input class="on-input" name="title" required placeholder="e.g. Launch v0.8" /></div>
        <div class="on-field"><label class="on-label">Date</label><input class="on-input" name="date" type="date" required /></div>
        <div class="on-field"><label class="on-label">Color</label><select class="on-select" name="variant"><option value="accent">Accent</option><option value="success">Success</option><option value="warning">Warning</option><option value="danger">Danger</option></select></div>
        <div class="on-field"><label class="on-label">Notes</label><textarea class="on-textarea" name="notes" rows="2" placeholder="Optional details..."></textarea></div>
        <div class="on-row on-gap-2" style="justify-content:flex-end">
          <button class="on-btn" data-size="sm" type="button" data-cal-close>Cancel</button>
          <button class="on-btn" data-variant="primary" data-size="sm" type="submit">Save Event</button>
        </div>
      </form>
    `;

    const detDlg = document.createElement("dialog");
    detDlg.className = "on-dialog";
    detDlg.style.cssText = "max-width:25rem;width:92vw";

    host.innerHTML = "";
    host.append(wrap, addDlg, detDlg);

    const openAddModal = (dateStr) => {
      const f = addDlg.querySelector("form");
      f.reset();
      f.elements.date.value = dateStr || selectedIso;
      addDlg.showModal();
      f.elements.title.focus();
    };

    const openDetailModal = (ev) => {
      const badgeVar = ev.variant === "success" || ev.variant === "danger" ? ev.variant : "accent";
      detDlg.innerHTML = `
        <div class="on-stack on-gap-4">
          <div class="on-between on-gap-2">
            <div class="on-row on-gap-2"><strong>${esc(ev.title)}</strong><span class="on-badge" data-variant="${badgeVar}">${esc(ev.variant || "accent")}</span></div>
            <button class="on-btn" data-size="sm" type="button" data-cal-close>Close</button>
          </div>
          <div class="on-text-xs on-muted">Date: <strong>${esc(ev.date)}</strong></div>
          <p class="on-text-sm on-m-0">${ev.notes ? esc(ev.notes) : '<span class="on-muted">No additional notes.</span>'}</p>
          <div class="on-row on-gap-2" style="justify-content:flex-end">
            ${editable ? '<button class="on-btn" data-variant="danger" data-size="sm" type="button" data-cal-del>Delete</button>' : ""}
            <button class="on-btn" data-size="sm" type="button" data-cal-close>Done</button>
          </div>
        </div>
      `;
      detDlg.querySelectorAll("[data-cal-close]").forEach((b) => b.addEventListener("click", () => detDlg.close()));
      detDlg.querySelector("[data-cal-del]")?.addEventListener("click", () => {
        const idx = events.indexOf(ev);
        if (idx >= 0) events.splice(idx, 1);
        detDlg.close();
        render();
        host.dispatchEvent(new CustomEvent("on:calendar:remove", { detail: ev }));
        window.Oniya?.toast(`Removed "${ev.title}"`, { variant: "success" });
      });
      detDlg.showModal();
    };

    addDlg.querySelectorAll("[data-cal-close]").forEach((b) => b.addEventListener("click", () => addDlg.close()));
    addDlg.addEventListener("click", (e) => { if (e.target === addDlg) addDlg.close(); });
    detDlg.addEventListener("click", (e) => { if (e.target === detDlg) detDlg.close(); });

    addDlg.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const ev = {
        title: f.elements.title.value.trim(),
        date: f.elements.date.value,
        variant: f.elements.variant.value,
        notes: f.elements.notes.value.trim()
      };
      if (!ev.title || !ev.date) return;
      events.push(ev);
      selectedIso = ev.date;
      addDlg.close();
      render();
      host.dispatchEvent(new CustomEvent("on:calendar:add", { detail: ev }));
      window.Oniya?.toast(`Added "${ev.title}"`, { variant: "success" });
    });

    const render = () => {
      const todayIso = isoDate(new Date());
      const byDate = {};
      events.forEach((ev) => {
        if (!ev?.date) return;
        (byDate[ev.date] ||= []).push(ev);
      });

      const dows = weekStart === 1 ? DAYS_MON : DAYS_SUN;
      const cells = [];
      if (view === "month") {
        const first = new Date(cur.getFullYear(), cur.getMonth(), 1);
        const offset = (first.getDay() - weekStart + 7) % 7;
        const start = new Date(first);
        start.setDate(first.getDate() - offset);
        for (let i = 0; i < 42; i++) {
          const d = new Date(start);
          d.setDate(start.getDate() + i);
          cells.push({ date: d, muted: d.getMonth() !== cur.getMonth() });
        }
      } else {
        const offset = (cur.getDay() - weekStart + 7) % 7;
        const start = new Date(cur);
        start.setDate(cur.getDate() - offset);
        for (let i = 0; i < 7; i++) {
          const d = new Date(start);
          d.setDate(start.getDate() + i);
          cells.push({ date: d, muted: false });
        }
      }

      const title = `${MONTHS[cur.getMonth()]} ${cur.getFullYear()}`;
      const dowHTML = dows.map((d) => `<div class="on-cal-dow">${d}</div>`).join("");
      const cellsHTML = cells.map(({ date, muted }) => {
        const iso = isoDate(date);
        const evs = (byDate[iso] || []).map((ev, idx) => {
          const bg = COLORS[ev.variant] || ev.color || COLORS.accent;
          return `<div class="on-cal-ev" data-cal-ev="${esc(iso)}:${idx}" style="background:${esc(bg)}" title="${esc(ev.title)}">${esc(ev.title)}</div>`;
        }).join("");
        return `<div class="on-cal-cell" data-cal-date="${iso}" data-muted="${muted}" data-today="${iso === todayIso}" data-selected="${iso === selectedIso}"><span class="on-cal-num">${date.getDate()}</span>${evs}</div>`;
      }).join("");

      wrap.innerHTML = `
        <div class="on-cal-head">
          <div class="on-row on-gap-2" style="align-items:center">
            <strong>${title}</strong>
            <div class="on-row on-gap-1">
              <button class="on-btn" data-size="sm" type="button" data-cal-nav="-1" aria-label="Previous">‹</button>
              <button class="on-btn" data-size="sm" type="button" data-cal-nav="0">Today</button>
              <button class="on-btn" data-size="sm" type="button" data-cal-nav="1" aria-label="Next">›</button>
            </div>
          </div>
          <div class="on-row on-gap-1">
            ${editable ? '<button class="on-btn" data-variant="primary" data-size="sm" type="button" data-cal-add="1">+ Event</button>' : ""}
            <button class="on-btn" data-size="sm" type="button" data-cal-view="month" ${view === "month" ? 'data-variant="primary"' : ""}>Month</button>
            <button class="on-btn" data-size="sm" type="button" data-cal-view="week" ${view === "week" ? 'data-variant="primary"' : ""}>Week</button>
          </div>
        </div>
        <div class="on-cal-grid">${dowHTML}${cellsHTML}</div>
      `;
    };

    wrap.addEventListener("click", (e) => {
      const navBtn = e.target.closest("[data-cal-nav]");
      if (navBtn) {
        const dir = parseInt(navBtn.getAttribute("data-cal-nav"), 10);
        if (dir === 0) cur = new Date();
        else if (view === "month") cur = new Date(cur.getFullYear(), cur.getMonth() + dir, 1);
        else cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + dir * 7);
        render();
        return;
      }
      const viewBtn = e.target.closest("[data-cal-view]");
      if (viewBtn) {
        view = viewBtn.getAttribute("data-cal-view");
        render();
        return;
      }
      const addBtn = e.target.closest("[data-cal-add]");
      if (addBtn) {
        openAddModal(selectedIso);
        return;
      }
      const evEl = e.target.closest("[data-cal-ev]");
      if (evEl) {
        e.stopPropagation();
        const [iso, idx] = evEl.getAttribute("data-cal-ev").split(":");
        const list = events.filter((x) => x.date === iso);
        const ev = list[Number(idx)];
        if (ev) openDetailModal(ev);
        host.dispatchEvent(new CustomEvent("on:calendar:event", { detail: ev }));
        return;
      }
      const cell = e.target.closest("[data-cal-date]");
      if (cell) {
        selectedIso = cell.getAttribute("data-cal-date");
        render();
        host.dispatchEvent(new CustomEvent("on:calendar:select", { detail: { date: selectedIso, events: events.filter((x) => x.date === selectedIso) } }));
      }
    });

    host._onCal = {
      setEvents: (next) => { events = Array.isArray(next) ? next : []; render(); },
      addEvent: (ev) => { if (ev?.date && ev?.title) { events.push(ev); render(); } },
      openAdd: (d) => openAddModal(d),
      openDetail: (ev) => openDetailModal(ev),
      getSelectedDate: () => selectedIso,
      goToday: () => { cur = new Date(); selectedIso = isoDate(cur); render(); }
    };
    render();
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-calendar]").forEach(initCal);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaCalendar = {
    init: initCal,
    refresh,
    setEvents: (el, evs) => el?._onCal?.setEvents(evs),
    addEvent: (el, ev) => el?._onCal?.addEvent(ev),
    openAdd: (el, d) => el?._onCal?.openAdd(d),
    openDetail: (el, ev) => el?._onCal?.openDetail(ev),
    getSelectedDate: (el) => el?._onCal?.getSelectedDate() || "",
    goToday: (el) => el?._onCal?.goToday()
  };
})();
