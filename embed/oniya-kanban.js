/* oniya-kanban.js — Zero-Dependency Drag & Drop Kanban Board (MIT) */
(function (root) {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function create(el, opts) {
    if (typeof el === "string") el = document.querySelector(el);
    if (!el) return null;
    if (el._onKanban) el._onKanban.destroy();

    opts = opts || {};
    var persistKey = opts.persistKey || el.dataset.persist || "";
    var columns = opts.columns;
    if (!columns && persistKey) {
      try { columns = JSON.parse(localStorage.getItem(persistKey) || "null"); } catch (e) { columns = null; }
    }
    if (!columns && el.dataset.columns) {
      try { columns = JSON.parse(el.dataset.columns); } catch (e) { columns = null; }
    }
    columns = Array.isArray(columns) ? clone(columns) : [];

    var dragInfo = null;

    function saveAndEmit(moved) {
      if (persistKey) {
        try { localStorage.setItem(persistKey, JSON.stringify(columns)); } catch (e) {}
      }
      el.dispatchEvent(new CustomEvent("on:kanban:change", { detail: { columns: clone(columns), moved: moved || null } }));
    }

    function moveCard(cardId, toColId, targetIdx) {
      var found = null, fromCol = null;
      for (var i = 0; i < columns.length; i++) {
        var list = columns[i].cards || (columns[i].cards = []);
        for (var j = 0; j < list.length; j++) {
          if (String(list[j].id) === String(cardId)) {
            found = list.splice(j, 1)[0];
            fromCol = columns[i].id;
            break;
          }
        }
        if (found) break;
      }
      if (!found) return false;
      var dest = columns.find(function (c) { return String(c.id) === String(toColId); });
      if (!dest) return false;
      dest.cards = dest.cards || [];
      if (typeof targetIdx === "number" && targetIdx >= 0 && targetIdx <= dest.cards.length) {
        dest.cards.splice(targetIdx, 0, found);
      } else {
        dest.cards.push(found);
      }
      render();
      saveAndEmit({ card: found, from: fromCol, to: toColId });
      return true;
    }

    function addCard(colId, card) {
      var col = columns.find(function (c) { return String(c.id) === String(colId); });
      if (!col || !card || !card.title) return null;
      col.cards = col.cards || [];
      var item = {
        id: card.id || ("c-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6)),
        title: String(card.title),
        tag: card.tag ? String(card.tag) : "",
        priority: card.priority ? String(card.priority) : ""
      };
      col.cards.push(item);
      render();
      saveAndEmit({ card: item, to: colId });
      return item;
    }

    function removeCard(cardId) {
      for (var i = 0; i < columns.length; i++) {
        var list = columns[i].cards || [];
        var idx = list.findIndex(function (c) { return String(c.id) === String(cardId); });
        if (idx !== -1) {
          var removed = list.splice(idx, 1)[0];
          render();
          saveAndEmit({ removed: removed, from: columns[i].id });
          return true;
        }
      }
      return false;
    }

    function render() {
      el.innerHTML = "";
      var board = document.createElement("div");
      board.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0.85rem;align-items:start";

      columns.forEach(function (col) {
        var cards = col.cards || (col.cards = []);
        var overLimit = col.limit && cards.length > col.limit;
        var colEl = document.createElement("section");
        colEl.className = "on-card on-stack on-gap-2";
        colEl.style.background = "var(--on-surface-muted)";
        colEl.setAttribute("data-col-id", col.id);

        var head = document.createElement("div");
        head.className = "on-between";
        head.innerHTML = "<strong>" + esc(col.title) + "</strong>" +
          '<span class="on-badge"' + (overLimit ? ' data-variant="danger"' : "") + ">" +
          cards.length + (col.limit ? "/" + col.limit : "") + "</span>";
        colEl.appendChild(head);

        var listEl = document.createElement("div");
        listEl.className = "on-stack on-gap-2";
        listEl.style.minHeight = "3rem";

        listEl.addEventListener("dragover", function (e) { e.preventDefault(); listEl.style.outline = "2px dashed var(--on-primary)"; });
        listEl.addEventListener("dragleave", function () { listEl.style.outline = ""; });
        listEl.addEventListener("drop", function (e) {
          e.preventDefault();
          listEl.style.outline = "";
          if (dragInfo) moveCard(dragInfo.id, col.id);
        });

        cards.forEach(function (card) {
          var cardEl = document.createElement("article");
          cardEl.className = "on-card on-stack on-gap-1";
          cardEl.draggable = true;
          cardEl.style.cursor = "grab";
          cardEl.style.padding = "0.65rem 0.75rem";

          cardEl.addEventListener("dragstart", function (e) {
            dragInfo = { id: card.id, from: col.id };
            cardEl.style.opacity = "0.5";
            if (e.dataTransfer) e.dataTransfer.setData("text/plain", String(card.id));
          });
          cardEl.addEventListener("dragend", function () {
            dragInfo = null;
            cardEl.style.opacity = "1";
          });

          var top = document.createElement("div");
          top.className = "on-between";
          top.style.alignItems = "flex-start";
          top.innerHTML = '<span class="on-text-sm" style="font-weight:500">' + esc(card.title) + "</span>";

          var del = document.createElement("button");
          del.type = "button";
          del.className = "on-btn";
          del.setAttribute("data-size", "sm");
          del.setAttribute("aria-label", "Remove card");
          del.textContent = "×";
          del.style.padding = "0 0.35rem";
          del.addEventListener("click", function () { removeCard(card.id); });
          top.appendChild(del);
          cardEl.appendChild(top);

          if (card.tag || card.priority) {
            var meta = document.createElement("div");
            meta.className = "on-row on-gap-1";
            if (card.tag) meta.innerHTML += '<span class="on-badge">' + esc(card.tag) + "</span>";
            if (card.priority) {
              var v = card.priority === "high" ? ' data-variant="danger"' : card.priority === "med" ? ' data-variant="accent"' : "";
              meta.innerHTML += '<span class="on-badge"' + v + ">" + esc(card.priority) + "</span>";
            }
            cardEl.appendChild(meta);
          }
          listEl.appendChild(cardEl);
        });
        colEl.appendChild(listEl);

        var form = document.createElement("form");
        form.className = "on-row on-gap-1";
        var inp = document.createElement("input");
        inp.className = "on-input";
        inp.placeholder = "+ Add card...";
        inp.style.flex = "1";
        inp.style.minWidth = "0";
        inp.setAttribute("aria-label", "Add card to " + col.title);
        var addBtn = document.createElement("button");
        addBtn.type = "submit";
        addBtn.className = "on-btn";
        addBtn.setAttribute("data-size", "sm");
        addBtn.textContent = "Add";
        form.appendChild(inp);
        form.appendChild(addBtn);
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var val = inp.value.trim();
          if (!val) return;
          addCard(col.id, { title: val });
        });
        colEl.appendChild(form);
        board.appendChild(colEl);
      });

      el.appendChild(board);
    }

    render();

    var api = {
      getState: function () { return clone(columns); },
      setColumns: function (next) { columns = Array.isArray(next) ? clone(next) : []; render(); saveAndEmit(); },
      addCard: addCard,
      moveCard: moveCard,
      removeCard: removeCard,
      refresh: render,
      destroy: function () { delete el._onKanban; }
    };
    el._onKanban = api;
    return api;
  }

  function refresh(scope) {
    (scope || document).querySelectorAll("[data-on-kanban]").forEach(function (el) {
      if (!el._onKanban) create(el);
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { refresh(); });
    else refresh();
    document.addEventListener("on:refresh", function (e) { refresh(e.target); });
  }

  root.OniyaKanban = { create: create, refresh: refresh };
})(typeof window !== "undefined" ? window : globalThis);
