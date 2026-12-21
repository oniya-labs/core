/*
 * Oniya UI v0.2.0 — Micro progressive-enhancement JS (Zero dependencies, Light DOM)
 * Handles native <dialog>, tabs (with arrow-key nav), dropdown Escape/click-outside,
 * Cmd/Ctrl+K command palette, theme/palette toggles, toasts, and delegated Oniya.on().
 */
(() => {
  const getRegion = () => {
    let el = document.querySelector(".on-toast-region");
    if (!el) {
      el = document.createElement("div");
      el.className = "on-toast-region";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    return el;
  };

  const activateTab = (tab) => {
    const list = tab.closest(".on-tabs");
    if (list) {
      list.querySelectorAll(".on-tab").forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    }
    const group = tab.dataset.onGroup;
    if (group && tab.dataset.onPanel) {
      document.querySelectorAll(`[data-on-tabpanel="${group}"]`).forEach((p) => {
        p.hidden = p.id !== tab.dataset.onPanel;
      });
    }
  };

  window.Oniya = {
    toast(message, ms = 3000) {
      const item = document.createElement("div");
      item.className = "on-toast";
      item.textContent = message;
      getRegion().appendChild(item);
      setTimeout(() => item.remove(), ms);
    },
    setTheme(theme) {
      if (theme === "light" || theme === "dark") {
        document.documentElement.setAttribute("data-on-theme", theme);
      } else {
        document.documentElement.removeAttribute("data-on-theme");
      }
    },
    setPalette(palette) {
      if (!palette || palette === "zinc") {
        document.documentElement.removeAttribute("data-on-palette");
      } else {
        document.documentElement.setAttribute("data-on-palette", palette);
      }
    },
    on(eventName, selector, handler) {
      const listener = (event) => {
        const target = event.target && event.target.closest ? event.target.closest(selector) : null;
        if (target) handler(event, target);
      };
      document.addEventListener(eventName, listener);
      return () => document.removeEventListener(eventName, listener);
    },
  };

  document.addEventListener("click", (e) => {
    // Close open dropdown menus when clicking outside
    document.querySelectorAll("details.on-menu[open]").forEach((menu) => {
      if (!menu.contains(e.target)) menu.removeAttribute("open");
    });

    const openBtn = e.target.closest("[data-on-open]");
    if (openBtn) {
      const target = document.getElementById(openBtn.dataset.onOpen);
      if (target && typeof target.showModal === "function") target.showModal();
      return;
    }

    const closeBtn = e.target.closest("[data-on-close]");
    if (closeBtn) {
      const dialog = closeBtn.closest("dialog");
      if (dialog) dialog.close();
      return;
    }

    const tab = e.target.closest(".on-tab[data-on-panel]");
    if (tab) {
      activateTab(tab);
      return;
    }

    const themeBtn = e.target.closest("[data-on-theme-toggle]");
    if (themeBtn) {
      const cur = document.documentElement.getAttribute("data-on-theme");
      const next = cur === "dark" ? "light" : "dark";
      window.Oniya.setTheme(next);
    }
  });

  document.addEventListener("keydown", (e) => {
    // Cmd/Ctrl + K opens first command palette on the page
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      const cmd = document.querySelector("dialog.on-cmd");
      if (cmd && typeof cmd.showModal === "function") {
        e.preventDefault();
        if (cmd.open) cmd.close();
        else cmd.showModal();
      }
      return;
    }

    // Escape closes open dropdown menus
    if (e.key === "Escape") {
      document.querySelectorAll("details.on-menu[open]").forEach((menu) => menu.removeAttribute("open"));
      return;
    }

    // Arrow key navigation on .on-tabs
    const tab = e.target.closest && e.target.closest(".on-tab");
    if (tab && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      const tabs = [...tab.closest(".on-tabs").querySelectorAll(".on-tab")];
      const idx = tabs.indexOf(tab);
      if (idx === -1) return;
      e.preventDefault();
      const next = tabs[(idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
      next.focus();
      activateTab(next);
    }
  });
})();
