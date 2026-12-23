/* oniya-virtual.js — Zero-Dependency Virtual Scroller (MIT) */
(function (root) {
  "use strict";

  var MAX_PX = 10000000;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function tplRender(tpl, item, index) {
    return tpl.replace(/\{\{\s*([^}]+)\s*\}\}/g, function (_, key) {
      if (key === "index") return String(index);
      if (key === "index1") return String(index + 1);
      if (key === "item") return esc(typeof item === "object" ? JSON.stringify(item) : item);
      var parts = key.split("."), cur = item;
      for (var i = 0; i < parts.length && cur != null; i++) cur = cur[parts[i]];
      return esc(cur);
    });
  }

  function create(el, opts) {
    if (typeof el === "string") el = document.querySelector(el);
    if (!el) return null;
    if (el._onVirtual) el._onVirtual.destroy();

    opts = opts || {};
    var itemHeight = Math.max(16, Number(opts.itemHeight || el.dataset.itemHeight || 44));
    var overscan = Math.max(1, Number(opts.overscan || el.dataset.overscan || 6));
    var viewHeight = Number(opts.height || el.dataset.height || 0);
    if (viewHeight > 0) el.style.height = viewHeight + "px";
    if (!el.style.height && !el.style.maxHeight) el.style.height = "360px";
    el.style.overflow = "auto";
    el.style.position = "relative";

    var items = Array.isArray(opts.items) ? opts.items : null;
    var count = items ? items.length : Math.max(0, Number(opts.count || el.dataset.count || 0));

    var tplEl = opts.template ? (typeof opts.template === "string" ? document.querySelector(opts.template) : opts.template)
      : (el.dataset.template ? document.querySelector(el.dataset.template) : null);
    var tplStr = tplEl ? tplEl.innerHTML : null;
    var renderItem = typeof opts.renderItem === "function" ? opts.renderItem : function (item, idx) {
      if (tplStr) return tplRender(tplStr, item, idx);
      var label = item && typeof item === "object" ? (item.label || item.name || item.title || JSON.stringify(item)) : ("Row #" + (idx + 1));
      return '<div class="on-row on-between" style="height:100%;padding:0 0.75rem;border-bottom:1px solid var(--on-border);align-items:center">' +
        '<span class="on-text-sm">' + esc(label) + '</span>' +
        '<span class="on-text-xs on-muted on-mono">#' + (idx + 1) + '</span></div>';
    };

    el.innerHTML = "";
    var spacer = document.createElement("div");
    spacer.style.position = "relative";
    spacer.style.width = "100%";
    var slice = document.createElement("div");
    slice.style.position = "absolute";
    slice.style.top = "0";
    slice.style.left = "0";
    slice.style.right = "0";
    slice.style.willChange = "transform";
    spacer.appendChild(slice);
    el.appendChild(spacer);

    var lastStart = -1, lastEnd = -1, raf = 0;

    function metrics() {
      var total = items ? items.length : count;
      var rawH = total * itemHeight;
      var spacerH = rawH > MAX_PX ? MAX_PX : rawH;
      var viewH = el.clientHeight || 360;
      var maxScroll = Math.max(1, spacerH - viewH);
      var maxVirtual = Math.max(0, rawH - viewH);
      return { total: total, rawH: rawH, spacerH: spacerH, viewH: viewH, maxScroll: maxScroll, maxVirtual: maxVirtual };
    }

    function draw(force) {
      var m = metrics();
      spacer.style.height = m.spacerH + "px";
      if (m.total === 0) {
        if (lastStart !== 0 || lastEnd !== 0 || force) {
          lastStart = 0; lastEnd = 0;
          slice.innerHTML = "";
          el.dispatchEvent(new CustomEvent("on:virtual:range", { detail: { start: 0, end: 0, total: 0 } }));
        }
        return;
      }

      var st = el.scrollTop || 0;
      var virtualTop = m.rawH > m.spacerH ? (st / m.maxScroll) * m.maxVirtual : st;
      var firstVisible = Math.floor(virtualTop / itemHeight);
      var start = Math.max(0, firstVisible - overscan);
      var visible = Math.ceil(m.viewH / itemHeight);
      var end = Math.min(m.total, firstVisible + visible + overscan);

      var offsetY = m.rawH > m.spacerH ? (st - (virtualTop - start * itemHeight)) : (start * itemHeight);
      slice.style.transform = "translate3d(0," + Math.round(offsetY) + "px,0)";

      if (!force && start === lastStart && end === lastEnd) return;
      lastStart = start;
      lastEnd = end;

      var frag = document.createDocumentFragment();
      for (var i = start; i < end; i++) {
        var row = document.createElement("div");
        row.style.height = itemHeight + "px";
        row.style.boxSizing = "border-box";
        row.setAttribute("data-virtual-index", String(i));
        var item = items ? items[i] : { index: i, label: "Row #" + (i + 1) };
        var out = renderItem(item, i);
        if (typeof out === "string") row.innerHTML = out;
        else if (out && out.nodeType) row.appendChild(out);
        frag.appendChild(row);
      }
      slice.innerHTML = "";
      slice.appendChild(frag);
      el.dispatchEvent(new CustomEvent("on:virtual:range", { detail: { start: start, end: end, total: m.total } }));
    }

    function onScroll() {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        draw(false);
      });
    }

    el.addEventListener("scroll", onScroll, { passive: true });
    draw(true);

    var api = {
      setItems: function (next) {
        items = Array.isArray(next) ? next : [];
        count = items.length;
        lastStart = -1;
        el.scrollTop = 0;
        draw(true);
      },
      setCount: function (n) {
        items = null;
        count = Math.max(0, Number(n) || 0);
        lastStart = -1;
        el.scrollTop = 0;
        draw(true);
      },
      scrollToIndex: function (idx, behavior) {
        var m = metrics();
        if (!m.total) return;
        var i = Math.max(0, Math.min(m.total - 1, Number(idx) || 0));
        var targetVirtual = Math.min(m.maxVirtual, i * itemHeight);
        var top = m.rawH > m.spacerH && m.maxVirtual > 0 ? (targetVirtual / m.maxVirtual) * m.maxScroll : targetVirtual;
        if (behavior === "smooth") el.scrollTo({ top: top, behavior: "smooth" });
        else el.scrollTop = top;
        draw(true);
      },
      getRange: function () {
        return { start: lastStart, end: lastEnd, total: items ? items.length : count };
      },
      refresh: function () { draw(true); },
      destroy: function () {
        if (raf) cancelAnimationFrame(raf);
        el.removeEventListener("scroll", onScroll);
        delete el._onVirtual;
      }
    };
    el._onVirtual = api;
    return api;
  }

  function init(el) {
    if (!el || el._onVirtual) return el && el._onVirtual;
    var items = null;
    if (el.dataset.items) {
      try { items = JSON.parse(el.dataset.items); } catch (e) { items = null; }
    }
    return create(el, { items: items });
  }

  function refresh(scope) {
    (scope || document).querySelectorAll("[data-on-virtual]").forEach(init);
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { refresh(); });
    else refresh();
    document.addEventListener("on:refresh", function (e) { refresh(e.target); });
  }

  root.OniyaVirtual = { create: create, init: init, refresh: refresh };
})(typeof window !== "undefined" ? window : globalThis);
