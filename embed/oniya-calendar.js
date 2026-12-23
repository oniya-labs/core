/*
 * Oniya Calendar — Zero-dependency Month / Week event calendar styled with Oniya OKLCH tokens.
 * Usage: <div data-on-calendar data-view="month" data-events='[{"date":"2026-12-23","title":"Release v0.7.5","variant":"success"}]'></div>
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
    host.innerHTML = "";
    host.appendChild(wrap);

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
            ${editable ? '<button class="on-btn" data-size="sm" type="button" data-cal-add="1">+ Event</button>' : ""}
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
        const title = prompt(`Add event on ${selectedIso}:`, "");
        if (title && title.trim()) {
          const ev = { date: selectedIso, title: title.trim(), variant: "accent" };
          events.push(ev);
          render();
          host.dispatchEvent(new CustomEvent("on:calendar:add", { detail: ev }));
        }
        return;
      }
      const evEl = e.target.closest("[data-cal-ev]");
      if (evEl) {
        e.stopPropagation();
        const [iso, idx] = evEl.getAttribute("data-cal-ev").split(":");
        const list = events.filter((x) => x.date === iso);
        const ev = list[Number(idx)];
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
    getSelectedDate: (el) => el?._onCal?.getSelectedDate() || "",
    goToday: (el) => el?._onCal?.goToday()
  };
})();
