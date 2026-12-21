// @oniya-labs/ui/vue — Zero-dependency Vue 3 adapter factory for Oniya UI.
// Usage:
//   import { h } from "vue";
//   import { createOniyaVue } from "@oniya-labs/ui/vue";
//   export const { OnButton, OnCard, OnBadge, OnAlert, OnStat, OnIcon } = createOniyaVue(h);

import { hexPaletteStyle, renderMarkdown } from "./index.mjs";

export function createOniyaVue(h) {
  if (typeof h !== "function") {
    throw new TypeError("createOniyaVue requires Vue's h() render function");
  }

  const OnButton = {
    name: "OnButton",
    props: {
      variant: String,
      size: String,
      full: Boolean,
      type: { type: String, default: "button" },
    },
    setup(props, { slots, attrs }) {
      return () =>
        h(
          "button",
          {
            ...attrs,
            type: props.type,
            class: ["on-btn", props.full && "on-btn-full", attrs.class],
            "data-variant": props.variant || undefined,
            "data-size": props.size || undefined,
          },
          slots.default ? slots.default() : undefined
        );
    },
  };

  const OnCard = {
    name: "OnCard",
    props: { title: String, desc: String },
    setup(props, { slots, attrs }) {
      return () =>
        h("section", { ...attrs, class: ["on-card", attrs.class] }, [
          props.title ? h("h2", { class: "on-card-title" }, props.title) : null,
          props.desc ? h("p", { class: "on-card-desc" }, props.desc) : null,
          slots.default ? slots.default() : null,
        ]);
    },
  };

  const OnBadge = {
    name: "OnBadge",
    props: { variant: String },
    setup(props, { slots, attrs }) {
      return () =>
        h(
          "span",
          { ...attrs, class: ["on-badge", attrs.class], "data-variant": props.variant || undefined },
          slots.default ? slots.default() : undefined
        );
    },
  };

  const OnAlert = {
    name: "OnAlert",
    props: { variant: String },
    setup(props, { slots, attrs }) {
      return () =>
        h(
          "div",
          { ...attrs, role: "status", class: ["on-alert", attrs.class], "data-variant": props.variant || undefined },
          slots.default ? slots.default() : undefined
        );
    },
  };

  const OnStat = {
    name: "OnStat",
    props: { label: String, value: [String, Number], badge: String, variant: String },
    setup(props, { attrs }) {
      return () =>
        h("div", { ...attrs, class: ["on-stat", attrs.class] }, [
          h("span", { class: "on-stat-label" }, props.label),
          h("span", { class: "on-stat-value" }, String(props.value ?? "")),
          props.badge ? h("span", { class: "on-badge", "data-variant": props.variant || undefined }, props.badge) : null,
        ]);
    },
  };

  const OnIcon = {
    name: "OnIcon",
    props: { name: { type: String, required: true } },
    setup(props, { attrs }) {
      return () => h("i", { ...attrs, class: ["on-icon", `on-icon-${props.name}`, attrs.class], "aria-hidden": "true" });
    },
  };

  const OnMarkdown = {
    name: "OnMarkdown",
    props: { source: { type: String, required: true }, data: Object, palette: String, theme: String },
    setup(props, { attrs }) {
      return () => {
        const res = renderMarkdown(props.source, { data: props.data });
        const p = props.palette || res.palette;
        const hex = hexPaletteStyle(p);
        return h("div", {
          ...attrs,
          class: ["on-stack on-gap-4", attrs.class],
          "data-on-theme": props.theme || res.theme || undefined,
          "data-on-palette": !hex && p ? p : undefined,
          style: hex || attrs.style,
          innerHTML: res.html,
        });
      };
    },
  };

  return { OnButton, OnCard, OnBadge, OnAlert, OnStat, OnIcon, OnMarkdown };
}
