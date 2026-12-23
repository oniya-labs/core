/*
 * Oniya Split — Zero-dependency resizable horizontal/vertical split panes with localStorage persistence.
 * Usage: <div data-on-split="horizontal" data-initial="40" data-min="15" data-persist="ide-split"><div>Left</div><div>Right</div></div>
 */
(() => {
  const ensureStyles = () => {
    if (document.getElementById("on-split-style")) return;
    const style = document.createElement("style");
    style.id = "on-split-style";
    style.textContent = `
      .on-split { display: flex; width: 100%; overflow: hidden; border: 1px solid var(--on-border); border-radius: var(--on-radius-md); background: var(--on-surface); }
      .on-split[data-dir="vertical"] { flex-direction: column; }
      .on-split-pane { overflow: auto; min-width: 0; min-height: 0; }
      .on-split-bar {
        flex: 0 0 8px; background: var(--on-surface-muted); display: grid; place-items: center;
        cursor: col-resize; touch-action: none; user-select: none; position: relative;
        transition: background .12s ease;
      }
      .on-split[data-dir="vertical"] > .on-split-bar { cursor: row-resize; }
      .on-split-bar:hover, .on-split-bar:focus-visible { background: color-mix(in oklch, var(--on-accent) 22%, var(--on-surface-muted)); outline: none; }
      .on-split-bar::after { content: ""; width: 2px; height: 22px; border-radius: 99px; background: var(--on-border); }
      .on-split[data-dir="vertical"] > .on-split-bar::after { width: 22px; height: 2px; }
    `;
    document.head.appendChild(style);
  };

  const initSplit = (host) => {
    if (!host || host.dataset.onSplitReady) return;
    const panes = Array.from(host.children).filter((c) => !c.classList.contains("on-split-bar"));
    if (panes.length < 2) return;
    host.dataset.onSplitReady = "1";
    ensureStyles();

    const dir = host.getAttribute("data-on-split") === "vertical" ? "vertical" : "horizontal";
    const initPct = Math.max(10, Math.min(90, parseFloat(host.getAttribute("data-initial") || "50") || 50));
    const minPct = Math.max(5, Math.min(45, parseFloat(host.getAttribute("data-min") || "15") || 15));
    const persistKey = host.getAttribute("data-persist") || "";

    let pct = initPct;
    if (persistKey) {
      try {
        const saved = parseFloat(localStorage.getItem(`on-split:${persistKey}`));
        if (!Number.isNaN(saved)) pct = saved;
      } catch (e) {}
    }

    host.classList.add("on-split");
    host.setAttribute("data-dir", dir);
    const p1 = panes[0], p2 = panes[1];
    p1.classList.add("on-split-pane");
    p2.classList.add("on-split-pane");
    p2.style.flex = "1 1 0%";

    const bar = document.createElement("div");
    bar.className = "on-split-bar";
    bar.tabIndex = 0;
    bar.setAttribute("role", "separator");
    bar.setAttribute("aria-orientation", dir);
    bar.setAttribute("aria-valuemin", String(minPct));
    bar.setAttribute("aria-valuemax", String(100 - minPct));
    host.insertBefore(bar, p2);

    const setRatio = (next) => {
      pct = Math.max(minPct, Math.min(100 - minPct, next));
      p1.style.flex = `0 0 calc(${pct.toFixed(2)}% - 4px)`;
      bar.setAttribute("aria-valuenow", String(Math.round(pct)));
      if (persistKey) {
        try { localStorage.setItem(`on-split:${persistKey}`, String(pct.toFixed(2))); } catch (e) {}
      }
      host.dispatchEvent(new CustomEvent("on:split:change", { detail: { ratio: pct } }));
    };

    let dragging = false;
    bar.addEventListener("pointerdown", (e) => { dragging = true; bar.setPointerCapture(e.pointerId); });
    bar.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const r = host.getBoundingClientRect();
      const raw = dir === "horizontal" ? ((e.clientX - r.left) / r.width) * 100 : ((e.clientY - r.top) / r.height) * 100;
      setRatio(raw);
    });
    bar.addEventListener("pointerup", () => { dragging = false; });
    bar.addEventListener("dblclick", () => setRatio(initPct));
    bar.addEventListener("keydown", (e) => {
      if ((dir === "horizontal" && e.key === "ArrowLeft") || (dir === "vertical" && e.key === "ArrowUp")) { e.preventDefault(); setRatio(pct - 4); }
      if ((dir === "horizontal" && e.key === "ArrowRight") || (dir === "vertical" && e.key === "ArrowDown")) { e.preventDefault(); setRatio(pct + 4); }
    });

    setRatio(pct);
    host._onSplit = { setRatio };
  };

  const refresh = (root = document) => root.querySelectorAll("[data-on-split]").forEach(initSplit);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => refresh());
  else refresh();

  window.OniyaSplit = {
    init: initSplit,
    refresh,
    setRatio: (el, pct) => el?._onSplit?.setRatio(pct)
  };
})();
