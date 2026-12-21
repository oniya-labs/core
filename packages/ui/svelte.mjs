// @oniya-labs/ui/svelte — Zero-dependency Svelte actions & class helpers for Oniya UI.
// Usage:
//   <div use:oniyaTheme={{ theme: "dark", palette: "#0ea5e9" }}>...</div>
//   <div use:oniyaMarkdown={{ source, data }}></div>

import { hexPaletteStyle, renderMarkdown } from "./index.mjs";

export function oniyaTheme(node, opts = {}) {
  function apply(next = {}) {
    if (next.theme) node.setAttribute("data-on-theme", next.theme);
    else node.removeAttribute("data-on-theme");

    const hex = hexPaletteStyle(next.palette);
    if (hex) {
      node.removeAttribute("data-on-palette");
      for (const pair of hex.split(";").filter(Boolean)) {
        const [k, v] = pair.split(":");
        node.style.setProperty(k, v);
      }
    } else if (next.palette) {
      node.setAttribute("data-on-palette", next.palette);
    } else {
      node.removeAttribute("data-on-palette");
    }
  }
  apply(opts);
  return { update: apply };
}

export function oniyaMarkdown(node, opts = {}) {
  function apply(next = {}) {
    const res = renderMarkdown(next.source || "", { data: next.data });
    node.classList.add("on-stack", "on-gap-4");
    node.innerHTML = res.html;
    if (next.theme || res.theme) node.setAttribute("data-on-theme", next.theme || res.theme);
    const p = next.palette || res.palette;
    const hex = hexPaletteStyle(p);
    if (hex) {
      for (const pair of hex.split(";").filter(Boolean)) {
        const [k, v] = pair.split(":");
        node.style.setProperty(k, v);
      }
    } else if (p) {
      node.setAttribute("data-on-palette", p);
    }
  }
  apply(opts);
  return { update: apply };
}

export function oniyaBtnClass({ full, className } = {}) {
  return ["on-btn", full && "on-btn-full", className].filter(Boolean).join(" ");
}

export function oniyaCardClass({ className } = {}) {
  return ["on-card", className].filter(Boolean).join(" ");
}

export function oniyaBadgeClass({ className } = {}) {
  return ["on-badge", className].filter(Boolean).join(" ");
}

export function oniyaBannerClass({ className } = {}) {
  return ["on-banner", className].filter(Boolean).join(" ");
}

export function oniyaDropzone(node, opts = {}) {
  const onOver = (e) => {
    e.preventDefault();
    node.setAttribute("data-drag", "true");
  };
  const onLeave = () => node.removeAttribute("data-drag");
  const onDrop = (e) => {
    e.preventDefault();
    node.removeAttribute("data-drag");
    if (opts.onFiles && e.dataTransfer?.files) opts.onFiles(Array.from(e.dataTransfer.files));
  };
  node.addEventListener("dragover", onOver);
  node.addEventListener("dragleave", onLeave);
  node.addEventListener("drop", onDrop);
  return {
    update(next = {}) {
      opts = next;
    },
    destroy() {
      node.removeEventListener("dragover", onOver);
      node.removeEventListener("dragleave", onLeave);
      node.removeEventListener("drop", onDrop);
    },
  };
}
