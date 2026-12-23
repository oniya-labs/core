/*
 * Oniya Date v0.7.5 — Zero-dependency Moment-style date helpers & date/time picker.
 * JS: OniyaDate.format(d, fmt), fromNow(d), add(d, n, unit), diff(a, b, unit)
 * HTML: <time data-on-date="2026-12-23" data-on-format="relative|YYYY-MM-DD HH:mm"> and <input data-on-picker="date|datetime|time">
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

  const enhancePickers = (root = document) => {
    root.querySelectorAll("input[data-on-picker]").forEach((inp) => {
      if (inp.dataset.onPickerReady) return;
      inp.dataset.onPickerReady = "1";
      const mode = inp.dataset.onPicker || "date";
      if (inp.type === "text") inp.type = mode === "datetime" ? "datetime-local" : mode === "time" ? "time" : "date";
      const bar = document.createElement("div");
      bar.className = "on-row on-wrap on-gap-1";
      bar.style.marginTop = "0.35rem";
      const presets = mode === "time"
        ? [["Now", 0, "minute"], ["+1h", 1, "hour"], ["+3h", 3, "hour"]]
        : [["Today", 0, "day"], ["Tomorrow", 1, "day"], ["+7d", 7, "day"]];
      for (const [label, n, unit] of presets) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "on-btn";
        b.setAttribute("data-size", "sm");
        b.textContent = label;
        b.addEventListener("click", () => {
          const val = add(new Date(), n, unit);
          inp.value = mode === "datetime" ? format(val, "YYYY-MM-DDTHH:mm") : mode === "time" ? format(val, "HH:mm") : format(val, "YYYY-MM-DD");
          inp.dispatchEvent(new Event("input", { bubbles: true }));
          inp.dispatchEvent(new Event("change", { bubbles: true }));
        });
        bar.appendChild(b);
      }
      inp.insertAdjacentElement("afterend", bar);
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
