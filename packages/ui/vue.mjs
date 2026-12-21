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

  const OnField = {
    name: "OnField",
    props: { label: String, hint: String, for: String },
    setup(props, { slots, attrs }) {
      return () =>
        h("div", { ...attrs, class: ["on-field", attrs.class] }, [
          props.label ? h("label", { class: "on-label", for: props.for }, props.label) : null,
          slots.default ? slots.default() : null,
          props.hint ? h("span", { class: "on-caption" }, props.hint) : null,
        ]);
    },
  };

  const OnInputGroup = {
    name: "OnInputGroup",
    props: { prefix: String, suffix: String },
    setup(props, { slots, attrs }) {
      return () =>
        h("div", { ...attrs, class: ["on-input-group", attrs.class] }, [
          props.prefix ? h("span", { class: "on-input-addon" }, props.prefix) : null,
          slots.default ? slots.default() : null,
          props.suffix ? h("span", { class: "on-input-addon" }, props.suffix) : null,
        ]);
    },
  };

  const OnBanner = {
    name: "OnBanner",
    props: { variant: { type: String, default: "info" } },
    setup(props, { slots, attrs }) {
      return () =>
        h(
          "div",
          {
            ...attrs,
            role: props.variant === "danger" || props.variant === "warning" ? "alert" : "status",
            class: ["on-banner", attrs.class],
            "data-variant": props.variant,
          },
          [
            h("span", null, slots.default ? slots.default() : null),
            slots.actions ? h("div", { class: "on-banner-actions" }, slots.actions()) : null,
          ]
        );
    },
  };

  const OnPagination = {
    name: "OnPagination",
    props: { page: { type: Number, default: 1 }, totalPages: { type: Number, default: 1 }, meta: String },
    emits: ["update:page"],
    setup(props, { emit, attrs }) {
      return () =>
        h("nav", { ...attrs, class: ["on-pagination", attrs.class], "aria-label": "Pagination" }, [
          h("button", { type: "button", class: "on-page-btn", disabled: props.page <= 1, onClick: () => emit("update:page", Math.max(1, props.page - 1)) }, "Prev"),
          ...Array.from({ length: props.totalPages }, (_, i) => {
            const n = i + 1;
            return h("button", { type: "button", class: "on-page-btn", "aria-current": n === props.page ? "page" : undefined, onClick: () => emit("update:page", n) }, String(n));
          }),
          h("button", { type: "button", class: "on-page-btn", disabled: props.page >= props.totalPages, onClick: () => emit("update:page", Math.min(props.totalPages, props.page + 1)) }, "Next"),
          props.meta ? h("span", { class: "on-page-meta" }, props.meta) : null,
        ]);
    },
  };

  const OnDrawer = {
    name: "OnDrawer",
    props: { title: String, side: String, open: Boolean },
    setup(props, { slots, attrs }) {
      return () =>
        h("dialog", { ...attrs, open: props.open || undefined, class: ["on-drawer", attrs.class], "data-side": props.side || undefined, "aria-label": props.title || "Drawer" }, [
          props.title
            ? h("div", { class: "on-drawer-head" }, [
                h("span", null, props.title),
                h("button", { type: "button", class: "on-btn", "data-variant": "ghost", "data-size": "sm", "data-on-close": "" }, "Close"),
              ])
            : null,
          h("div", { class: "on-drawer-body" }, slots.default ? slots.default() : null),
          slots.footer ? h("div", { class: "on-drawer-foot" }, slots.footer()) : null,
        ]);
    },
  };

  const OnTimeline = {
    name: "OnTimeline",
    props: { items: { type: Array, default: () => [] } },
    setup(props, { attrs }) {
      return () =>
        h(
          "ol",
          { ...attrs, class: ["on-timeline", attrs.class] },
          props.items.map((item) =>
            h("li", { class: "on-timeline-item" }, [
              h("span", { class: "on-timeline-dot", "aria-hidden": "true" }),
              item.time ? h("span", { class: "on-timeline-time" }, item.time) : null,
              h("div", { class: "on-timeline-body" }, item.body),
            ])
          )
        );
    },
  };

  const OnDiffView = {
    name: "OnDiffView",
    props: { header: String, lines: { type: Array, default: () => [] } },
    setup(props, { attrs }) {
      return () =>
        h("div", { ...attrs, class: ["on-diff", attrs.class] }, [
          props.header ? h("div", { class: "on-diff-head" }, props.header) : null,
          ...props.lines.map((line) => {
            const text = typeof line === "string" ? line : line.text;
            const kind = typeof line === "string" ? (text.startsWith("+") ? "add" : text.startsWith("-") ? "del" : "") : line.kind;
            return h("span", { class: ["on-diff-line", kind === "add" && "on-diff-add", kind === "del" && "on-diff-del"] }, text);
          }),
        ]);
    },
  };

  const OnTooltip = {
    name: "OnTooltip",
    props: { text: { type: String, required: true } },
    setup(props, { slots, attrs }) {
      return () => h("span", { ...attrs, class: ["on-tip", attrs.class], "data-tip": props.text }, slots.default ? slots.default() : undefined);
    },
  };

  const OnEmpty = {
    name: "OnEmpty",
    props: { title: String },
    setup(props, { slots, attrs }) {
      return () =>
        h("div", { ...attrs, class: ["on-empty", attrs.class] }, [
          props.title ? h("p", { style: "margin:0 0 0.75rem" }, props.title) : null,
          slots.default ? slots.default() : null,
        ]);
    },
  };

  const OnProgress = {
    name: "OnProgress",
    props: { value: Number, max: { type: Number, default: 100 }, label: String },
    setup(props, { attrs }) {
      return () => h("progress", { ...attrs, class: ["on-progress", attrs.class], value: props.value, max: props.max, "aria-label": props.label || "Progress" });
    },
  };

  const OnSkeleton = {
    name: "OnSkeleton",
    props: { width: String, height: String },
    setup(props, { attrs }) {
      const style = [props.width && `width:${props.width}`, props.height && `height:${props.height}`].filter(Boolean).join(";");
      return () => h("span", { ...attrs, class: ["on-skeleton", attrs.class], style: style || attrs.style });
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

  return {
    OnButton,
    OnCard,
    OnBadge,
    OnAlert,
    OnStat,
    OnIcon,
    OnField,
    OnInputGroup,
    OnBanner,
    OnPagination,
    OnDrawer,
    OnTimeline,
    OnDiffView,
    OnTooltip,
    OnEmpty,
    OnProgress,
    OnSkeleton,
    OnMarkdown,
  };
}
