/* oniya-pdf.js — Zero-Dependency Print & PDF Export Builder (MIT) */
(function (root) {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function collectStyles() {
    var out = "";
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(function (node) {
      if (node.tagName === "LINK") {
        var href = node.getAttribute("href");
        if (href) {
          try { out += '<link rel="stylesheet" href="' + esc(new URL(href, location.href).href) + '">\n'; } catch (e) {}
        }
      } else {
        out += "<style>" + node.textContent + "</style>\n";
      }
    });
    return out;
  }

  function resolveBody(target) {
    if (!target) return document.body.innerHTML;
    if (typeof target === "string") {
      var trim = target.trim();
      if (trim.charAt(0) === "<") return trim;
      var el = document.querySelector(trim);
      return el ? el.outerHTML : trim;
    }
    return target.outerHTML || target.innerHTML || "";
  }

  function buildHTML(target, opts) {
    opts = opts || {};
    var title = opts.title || document.title || "Document";
    var size = opts.size || "A4";
    var orient = opts.orientation || "portrait";
    var margin = opts.margin || "14mm";
    var copyStyles = opts.copyStyles !== false;
    var dateStr = new Date().toLocaleDateString();
    var fmt = function (s) {
      return String(s || "").replace(/\{title\}/g, esc(title)).replace(/\{date\}/g, esc(dateStr));
    };

    var headerHtml = opts.header ? '<header class="on-pdf-header">' + fmt(opts.header) + "</header>" : "";
    var footerHtml = opts.footer ? '<footer class="on-pdf-footer">' + fmt(opts.footer) + "</footer>" : "";

    var baseCSS =
      "@page { size: " + size + " " + orient + "; margin: " + margin + "; }\n" +
      "html, body { background: #fff !important; color: #111 !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }\n" +
      ".on-pdf-shell { width: 100%; box-sizing: border-box; }\n" +
      ".on-pdf-header { display: flex; justify-content: space-between; align-items: center; padding-bottom: 8px; margin-bottom: 12px; border-bottom: 1px solid #d4d4d8; font-size: 12px; color: #52525b; }\n" +
      ".on-pdf-footer { display: flex; justify-content: space-between; align-items: center; padding-top: 8px; margin-top: 16px; border-top: 1px solid #d4d4d8; font-size: 11px; color: #71717a; }\n" +
      ".on-page-break { page-break-before: always; break-before: page; }\n" +
      ".on-no-break { page-break-inside: avoid; break-inside: avoid; }\n" +
      "@media print { .on-no-print { display: none !important; } }\n";

    return "<!doctype html><html><head><meta charset=\"utf-8\"><title>" + esc(title) + "</title>" +
      (copyStyles ? collectStyles() : "") +
      "<style>" + baseCSS + (opts.css || "") + "</style>" +
      "</head><body><div class=\"on-pdf-shell\">" +
      headerHtml + resolveBody(target) + footerHtml +
      "</div></body></html>";
  }

  function print(target, opts) {
    opts = opts || {};
    var html = buildHTML(target, opts);
    var frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(frame);

    var doc = frame.contentDocument || frame.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    var done = false;
    function runPrint() {
      if (done) return;
      done = true;
      var win = frame.contentWindow;
      win.focus();
      win.print();
      setTimeout(function () {
        frame.remove();
        if (typeof opts.onAfterPrint === "function") opts.onAfterPrint();
      }, 600);
    }

    frame.onload = function () { setTimeout(runPrint, 120); };
    setTimeout(runPrint, 500);
    return true;
  }

  function preview(target, opts) {
    var html = buildHTML(target, opts);
    var win = root.open("", "_blank");
    if (!win) return null;
    win.document.open();
    win.document.write(html);
    win.document.close();
    return win;
  }

  function bindTrigger(el) {
    if (!el || el._onPdfBound) return;
    el._onPdfBound = true;
    el.addEventListener("click", function () {
      var sel = el.getAttribute("data-on-pdf");
      var opts = {
        title: el.dataset.title || undefined,
        size: el.dataset.size || undefined,
        orientation: el.dataset.orientation || undefined,
        margin: el.dataset.margin || undefined,
        header: el.dataset.header || undefined,
        footer: el.dataset.footer || undefined
      };
      if (el.dataset.preview === "true") preview(sel, opts);
      else print(sel, opts);
    });
  }

  function refresh(scope) {
    (scope || document).querySelectorAll("[data-on-pdf]").forEach(bindTrigger);
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { refresh(); });
    else refresh();
    document.addEventListener("on:refresh", function (e) { refresh(e.target); });
  }

  root.OniyaPDF = { print: print, preview: preview, buildHTML: buildHTML, refresh: refresh };
})(typeof window !== "undefined" ? window : globalThis);
