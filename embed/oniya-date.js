/*
 * Oniya Date v0.7.5 — Zero-dependency Moment-style date helpers & custom Oniya Date/Time Picker.
 * JS: OniyaDate.format(d, fmt), fromNow(d), add(d, n, unit), diff(a, b, unit)
 * HTML: <time data-on-date="..." data-on-format="relative|YYYY-MM-DD HH:mm"> and <input data-on-picker="date|datetime|time">
 */
(() => {
  const pad = (n) => String(n).padStart(2, "0");
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const toDate = (d) => (d instanceof Date ? new Date(d.getTime()) : new Date(d || Date.now()));

  const format = (input, fmt = "YYYY-MM-DD") => {
    const d = toDate(input);
    if (Number.isNaN(d.getTime())) return "";
    const h24 = d.getHours();
    const h12 = h24 % 12 || 12;
    return fmt
      .replace(/YYYY/g, String(d.getFullYear()))
      .replace(/MMM/g, MONTHS[d.getMonth()])
      .replace(/MM/g, pad(d.getMonth() + 1))
      .replace(/DD/g, pad(d.getDate()))
      .replace(/ddd/g, DAYS[d.getDay()])
      .replace(/HH/g, pad(h24))
      .replace(/hh/g, pad(h12))
      .replace(/mm/g, pad(d.getMinutes()))
      .replace(/ss/g, pad(d.getSeconds()))
      .replace(/\bA\b/g, h24 >= 12 ? "PM" : "AM");
  };

  const fromNow = (input) => {
    const d = toDate(input);
    const sec = Math.round((d.getTime() - Date.now()) / 1000);
    const abs = Math.abs(sec);
    if (abs < 45) return "just now";
    const rtf = typeof Intl !== "undefined" && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat(document.documentElement.lang || "en", { numeric: "auto" }) : null;
    const pick = abs < 3600 ? [Math.round(sec / 60), "minute"] : abs < 86400 ? [Math.round(sec / 3600), "hour"] : abs < 2592000 ? [Math.round(sec / 86400), "day"] : [Math.round(sec / 2592000), "month"];
    return rtf ? rtf.format(pick[0], pick[1]) : `${Math.abs(pick[0])} ${pick[1]}(s) ${sec < 0 ? "ago" : "from now"}`;
  };

  const add = (input, n, unit = "day") => {
    const d = toDate(input);
    if (unit === "minute") d.setMinutes(d.getMinutes() + n);
    else if (unit === "hour") d.setHours(d.getHours() + n);
    else if (unit === "month") d.setMonth(d.getMonth() + n);
    else d.setDate(d.getDate() + n);
    return d;
  };

  const diff = (a, b, unit = "day") => {
    const ms = toDate(a).getTime() - toDate(b).getTime();
    if (unit === "minute") return Math.round(ms / 60000);
    if (unit === "hour") return Math.round(ms / 3600000);
    return Math.round(ms / 86400000);
  };

  let openPop = null;
  const closePop = () => { if (openPop) { openPop.hidden = true; openPop = null; } };
  document.addEventListener("click", (e) => {
    if (openPop && !openPop.contains(e.target) && !e.target.closest?.("[data-on-picker]")) closePop();
  });

  const enhancePickers = (root = document) => {
    root.querySelectorAll("input[data-on-picker]").forEach((inp) => {
      if (inp.dataset.onPickerReady) return;
      inp.dataset.onPickerReady = "1";
      const mode = inp.dataset.onPicker || "date";
      inp.type = "text";
      inp.readOnly = true;
      inp.style.cursor = "pointer";
      if (!inp.placeholder) inp.placeholder = mode === "datetime" ? "YYYY-MM-DD HH:mm" : mode === "time" ? "HH:mm" : "YYYY-MM-DD";

      const wrap = document.createElement("div");
      wrap.style.cssText = "position:relative;display:flex;align-items:center;width:100%";
      inp.parentNode.insertBefore(wrap, inp);
      wrap.appendChild(inp);
      inp.style.paddingRight = "2.25rem";

      const ico = document.createElement("i");
      ico.className = `on-icon ${mode === "time" ? "on-icon-clock" : "on-icon-calendar"}`;
      ico.setAttribute("aria-hidden", "true");
      ico.style.cssText = "position:absolute;right:0.75rem;pointer-events:none;color:var(--on-fg-muted)";
      wrap.appendChild(ico);

      const pop = document.createElement("div");
      pop.className = "on-card on-stack on-gap-2";
      pop.hidden = true;
      pop.style.cssText = "position:fixed;z-index:90;width:18.5rem;padding:0.8rem;background:var(--on-surface);box-shadow:var(--on-shadow-md)";
      document.body.appendChild(pop);

      const positionPop = () => {
        const r = inp.getBoundingClientRect();
        const ph = pop.offsetHeight || 290;
        const top = (r.bottom + ph + 8 > window.innerHeight && r.top > ph + 8) ? r.top - ph - 6 : r.bottom + 6;
        pop.style.top = `${Math.max(8, top)}px`;
        pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - 304))}px`;
      };

      let sel = inp.value ? toDate(inp.value) : new Date();
      if (Number.isNaN(sel.getTime())) sel = new Date();
      let viewY = sel.getFullYear(), viewM = sel.getMonth();

      const commit = (d) => {
        sel = d;
        inp.value = mode === "datetime" ? format(d, "YYYY-MM-DD HH:mm") : mode === "time" ? format(d, "HH:mm") : format(d, "YYYY-MM-DD");
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
      };

      const renderPop = () => {
        const parts = [];
        if (mode !== "time") {
          parts.push(`<div class="on-between"><button class="on-btn" data-size="sm" type="button" data-nav="-1">&lt;</button><strong class="on-text-sm">${MONTHS[viewM]} ${viewY}</strong><button class="on-btn" data-size="sm" type="button" data-nav="1">&gt;</button></div>`);
          parts.push(`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:0.2rem;text-align:center;font-size:0.7rem;color:var(--on-fg-muted)">${["Su","Mo","Tu","We","Th","Fr","Sa"].map((d) => `<span>${d}</span>`).join("")}</div>`);
          const first = new Date(viewY, viewM, 1).getDay();
          const daysInM = new Date(viewY, viewM + 1, 0).getDate();
          const cells = [];
          for (let i = 0; i < first; i++) cells.push(`<span></span>`);
          const curStr = inp.value ? format(sel, "YYYY-MM-DD") : "";
          const todayStr = format(new Date(), "YYYY-MM-DD");
          for (let day = 1; day <= daysInM; day++) {
            const ds = `${viewY}-${pad(viewM + 1)}-${pad(day)}`;
            const isSel = ds === curStr;
            const isToday = ds === todayStr;
            cells.push(`<button class="on-btn" data-size="sm" type="button" data-day="${day}" data-variant="${isSel ? "primary" : "ghost"}" style="padding:0.25rem 0;justify-content:center;${isToday && !isSel ? "border-color:var(--on-accent)" : ""}">${day}</button>`);
          }
          parts.push(`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:0.2rem">${cells.join("")}</div>`);
        }
        if (mode === "datetime" || mode === "time") {
          const hrs = Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${sel.getHours() === h ? "selected" : ""}>${pad(h)}</option>`).join("");
          const mins = Array.from({ length: 12 }, (_, i) => i * 5).map((m) => `<option value="${m}" ${Math.floor(sel.getMinutes() / 5) * 5 === m ? "selected" : ""}>${pad(m)}</option>`).join("");
          parts.push(`<div class="on-row on-gap-2" style="align-items:center"><span class="on-text-xs on-muted">Time</span><select class="on-select" data-hr style="width:auto;height:1.9rem;padding:0 1.5rem 0 0.5rem">${hrs}</select><span>:</span><select class="on-select" data-min style="width:auto;height:1.9rem;padding:0 1.5rem 0 0.5rem">${mins}</select></div>`);
        }
        parts.push(`<div class="on-between on-gap-1"><div class="on-row on-gap-1"><button class="on-btn" data-size="sm" type="button" data-q="0">Today</button><button class="on-btn" data-size="sm" type="button" data-q="7">+7d</button></div><button class="on-btn" data-variant="ghost" data-size="sm" type="button" data-clr>Clear</button></div>`);
        pop.innerHTML = parts.join("");
      };

      pop.addEventListener("click", (e) => {
        e.stopPropagation();
        const nav = e.target.closest("[data-nav]");
        if (nav) {
          viewM += Number(nav.dataset.nav);
          if (viewM < 0) { viewM = 11; viewY--; } else if (viewM > 11) { viewM = 0; viewY++; }
          return renderPop();
        }
        const dayBtn = e.target.closest("[data-day]");
        if (dayBtn) {
          const next = new Date(viewY, viewM, Number(dayBtn.dataset.day), sel.getHours(), sel.getMinutes());
          commit(next);
          if (mode === "date") closePop(); else renderPop();
          return;
        }
        const q = e.target.closest("[data-q]");
        if (q) {
          const next = add(new Date(), Number(q.dataset.q), "day");
          viewY = next.getFullYear(); viewM = next.getMonth();
          commit(next);
          if (mode === "date") closePop(); else renderPop();
          return;
        }
        if (e.target.closest("[data-clr]")) { inp.value = ""; closePop(); }
      });

      pop.addEventListener("change", () => {
        const h = pop.querySelector("[data-hr]")?.value;
        const m = pop.querySelector("[data-min]")?.value;
        if (h !== undefined || m !== undefined) {
          const next = new Date(sel);
          if (h !== undefined) next.setHours(Number(h));
          if (m !== undefined) next.setMinutes(Number(m));
          commit(next);
        }
      });

      inp.addEventListener("click", (e) => {
        e.stopPropagation();
        if (openPop && openPop !== pop) closePop();
        pop.hidden = !pop.hidden;
        openPop = pop.hidden ? null : pop;
        if (!pop.hidden) { renderPop(); positionPop(); }
      });
    });
  };

  const applyDates = (root = document) => {
    root.querySelectorAll("[data-on-date]").forEach((el) => {
      const raw = el.getAttribute("data-on-date");
      const fmt = el.getAttribute("data-on-format") || "YYYY-MM-DD";
      el.textContent = fmt === "relative" ? fromNow(raw) : format(raw, fmt);
    });
    enhancePickers(root);
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => applyDates());
  else applyDates();

  window.OniyaDate = { format, fromNow, add, diff, apply: applyDates };
})();
