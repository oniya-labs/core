/* oniya-mask.js — Zero-Dependency Input Masking & Currency Formatter (MIT) */
(function (root) {
  "use strict";

  var PRESETS = {
    phone: "(###) ###-####",
    card: "#### #### #### ####",
    date: "##/##/####",
    time: "##:##"
  };

  var RULES = {
    "#": /[0-9]/,
    "A": /[a-zA-Z]/,
    "*": /[a-zA-Z0-9]/
  };

  function formatCurrency(val, symbol) {
    var clean = String(val || "").replace(/[^0-9.]/g, "");
    if (!clean) return "";
    var parts = clean.split(".");
    var intPart = parts[0].replace(/^0+(?=\d)/, "");
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var out = (symbol || "$") + (intPart || "0");
    if (parts.length > 1) out += "." + parts[1].slice(0, 2);
    return out;
  }

  function applyPattern(raw, pattern) {
    var out = "", rawOut = "", ri = 0;
    var clean = String(raw || "");
    for (var pi = 0; pi < pattern.length && ri < clean.length; pi++) {
      var pch = pattern.charAt(pi);
      var rule = RULES[pch];
      if (rule) {
        while (ri < clean.length && !rule.test(clean.charAt(ri))) ri++;
        if (ri < clean.length) {
          var ch = clean.charAt(ri++);
          out += ch;
          rawOut += ch;
        }
      } else {
        out += pch;
        if (clean.charAt(ri) === pch) ri++;
      }
    }
    return { formatted: out, raw: rawOut };
  }

  function attach(el, opts) {
    if (typeof el === "string") el = document.querySelector(el);
    if (!el) return null;
    if (el._onMask) el._onMask.destroy();

    opts = opts || {};
    var spec = opts.mask || el.getAttribute("data-on-mask") || "";
    var pattern = PRESETS[spec] || spec;
    var isCurrency = spec === "currency";
    var symbol = opts.symbol || el.dataset.symbol || "$";

    function update() {
      var oldVal = el.value;
      var pos = el.selectionStart || 0;
      var rawBefore = oldVal.slice(0, pos).replace(/[^a-zA-Z0-9.]/g, "").length;
      var res;

      if (isCurrency) {
        var fmt = formatCurrency(oldVal, symbol);
        var rawNum = fmt.replace(/[^0-9.]/g, "");
        res = { formatted: fmt, raw: rawNum };
      } else {
        res = applyPattern(oldVal, pattern);
      }

      el.value = res.formatted;
      el.dataset.rawValue = res.raw;

      if (document.activeElement === el && el.setSelectionRange) {
        var seen = 0, nextPos = res.formatted.length;
        for (var i = 0; i < res.formatted.length; i++) {
          if (/[a-zA-Z0-9.]/.test(res.formatted.charAt(i))) seen++;
          if (seen >= rawBefore) { nextPos = i + 1; break; }
        }
        if (rawBefore === 0) nextPos = isCurrency && res.formatted ? 1 : 0;
        try { el.setSelectionRange(nextPos, nextPos); } catch (e) {}
      }

      el.dispatchEvent(new CustomEvent("on:mask:change", { detail: res }));
    }

    el.addEventListener("input", update);
    if (el.value) update();

    var api = {
      getRaw: function () { return el.dataset.rawValue || ""; },
      setValue: function (v) { el.value = String(v == null ? "" : v); update(); },
      destroy: function () { el.removeEventListener("input", update); delete el._onMask; }
    };
    el._onMask = api;
    return api;
  }

  function refresh(scope) {
    (scope || document).querySelectorAll("[data-on-mask]").forEach(function (el) {
      if (!el._onMask) attach(el);
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { refresh(); });
    else refresh();
    document.addEventListener("on:refresh", function (e) { refresh(e.target); });
  }

  root.OniyaMask = { attach: attach, refresh: refresh, applyPattern: applyPattern };
})(typeof window !== "undefined" ? window : globalThis);
