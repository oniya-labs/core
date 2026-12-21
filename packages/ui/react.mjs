// @oniya-labs/ui/react — Zero-dependency React adapter factory for Oniya UI.
// Usage:
//   import React from "react";
//   import { createOniyaReact } from "@oniya-labs/ui/react";
//   const { Button, Card, Badge, Alert, Stat, Icon } = createOniyaReact(React);

import { hexPaletteStyle, renderMarkdown } from "./index.mjs";

export function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

export function createOniyaReact(React) {
  if (!React || typeof React.createElement !== "function") {
    throw new TypeError("createOniyaReact requires a React module with createElement()");
  }
  const h = React.createElement;

  const Button = ({ variant, size, full, className, type = "button", ...rest }) =>
    h("button", {
      type,
      className: cx("on-btn", full && "on-btn-full", className),
      "data-variant": variant || undefined,
      "data-size": size || undefined,
      ...rest,
    });

  const Card = ({ title, desc, className, children, ...rest }) =>
    h(
      "section",
      { className: cx("on-card", className), ...rest },
      title ? h("h2", { className: "on-card-title" }, title) : null,
      desc ? h("p", { className: "on-card-desc" }, desc) : null,
      children
    );

  const Badge = ({ variant, className, ...rest }) =>
    h("span", {
      className: cx("on-badge", className),
      "data-variant": variant || undefined,
      ...rest,
    });

  const Alert = ({ variant, className, ...rest }) =>
    h("div", {
      role: "status",
      className: cx("on-alert", className),
      "data-variant": variant || undefined,
      ...rest,
    });

  const Stat = ({ label, value, badge, variant, className, ...rest }) =>
    h(
      "div",
      { className: cx("on-stat", className), ...rest },
      h("span", { className: "on-stat-label" }, label),
      h("span", { className: "on-stat-value" }, value),
      badge ? h("span", { className: "on-badge", "data-variant": variant || undefined }, badge) : null
    );

  const Icon = ({ name, className, ...rest }) =>
    h("i", {
      className: cx("on-icon", name && `on-icon-${name}`, className),
      "aria-hidden": "true",
      ...rest,
    });

  const Field = ({ label, hint, htmlFor, className, children, ...rest }) =>
    h(
      "div",
      { className: cx("on-field", className), ...rest },
      label ? h("label", { className: "on-label", htmlFor }, label) : null,
      children,
      hint ? h("span", { className: "on-caption" }, hint) : null
    );

  const InputGroup = ({ prefix, suffix, className, children, ...rest }) =>
    h(
      "div",
      { className: cx("on-input-group", className), ...rest },
      prefix ? h("span", { className: "on-input-addon" }, prefix) : null,
      children,
      suffix ? h("span", { className: "on-input-addon" }, suffix) : null
    );

  const Textarea = ({ className, ...rest }) =>
    h("textarea", { className: cx("on-textarea", className), ...rest });

  const Select = ({ className, children, ...rest }) =>
    h("select", { className: cx("on-select", className), ...rest }, children);

  const Switch = ({ checked, label, className, ...rest }) =>
    h(
      "label",
      { className: cx("on-switch", className) },
      h("input", { type: "checkbox", checked, ...rest }),
      label ? h("span", null, label) : null
    );

  const Banner = ({ variant = "info", actions, className, children, ...rest }) =>
    h(
      "div",
      {
        role: variant === "danger" || variant === "warning" ? "alert" : "status",
        className: cx("on-banner", className),
        "data-variant": variant,
        ...rest,
      },
      h("span", null, children),
      actions ? h("div", { className: "on-banner-actions" }, actions) : null
    );

  const Pagination = ({ page, totalPages, onPageChange, meta, className, ...rest }) =>
    h(
      "nav",
      { className: cx("on-pagination", className), "aria-label": "Pagination", ...rest },
      h(
        "button",
        {
          type: "button",
          className: "on-page-btn",
          disabled: page <= 1,
          onClick: () => onPageChange && onPageChange(Math.max(1, page - 1)),
        },
        "Prev"
      ),
      ...Array.from({ length: totalPages }, (_, i) => {
        const n = i + 1;
        return h(
          "button",
          {
            key: n,
            type: "button",
            className: "on-page-btn",
            "aria-current": n === page ? "page" : undefined,
            onClick: () => onPageChange && onPageChange(n),
          },
          String(n)
        );
      }),
      h(
        "button",
        {
          type: "button",
          className: "on-page-btn",
          disabled: page >= totalPages,
          onClick: () => onPageChange && onPageChange(Math.min(totalPages, page + 1)),
        },
        "Next"
      ),
      meta ? h("span", { className: "on-page-meta" }, meta) : null
    );

  const Drawer = ({ id, title, side, open, footer, className, children, ...rest }) =>
    h(
      "dialog",
      {
        id,
        open: open || undefined,
        className: cx("on-drawer", className),
        "data-side": side || undefined,
        "aria-label": title || "Drawer",
        ...rest,
      },
      title
        ? h(
            "div",
            { className: "on-drawer-head" },
            h("span", null, title),
            h("button", { type: "button", className: "on-btn", "data-variant": "ghost", "data-size": "sm", "data-on-close": "" }, "Close")
          )
        : null,
      h("div", { className: "on-drawer-body" }, children),
      footer ? h("div", { className: "on-drawer-foot" }, footer) : null
    );

  const Timeline = ({ items = [], className, ...rest }) =>
    h(
      "ol",
      { className: cx("on-timeline", className), ...rest },
      ...items.map((item, i) =>
        h(
          "li",
          { key: i, className: "on-timeline-item" },
          h("span", { className: "on-timeline-dot", "aria-hidden": "true" }),
          item.time ? h("span", { className: "on-timeline-time" }, item.time) : null,
          h("div", { className: "on-timeline-body" }, item.body)
        )
      )
    );

  const DiffView = ({ header, lines = [], className, ...rest }) =>
    h(
      "div",
      { className: cx("on-diff", className), ...rest },
      header ? h("div", { className: "on-diff-head" }, header) : null,
      ...lines.map((line, i) => {
        const text = typeof line === "string" ? line : line.text;
        const kind = typeof line === "string" ? (text.startsWith("+") ? "add" : text.startsWith("-") ? "del" : "") : line.kind;
        return h("span", { key: i, className: cx("on-diff-line", kind === "add" && "on-diff-add", kind === "del" && "on-diff-del") }, text);
      })
    );

  const Tooltip = ({ text, className, children, ...rest }) =>
    h("span", { className: cx("on-tip", className), "data-tip": text, ...rest }, children);

  const Empty = ({ title, action, className, ...rest }) =>
    h(
      "div",
      { className: cx("on-empty", className), ...rest },
      title ? h("p", { style: { margin: "0 0 0.75rem" } }, title) : null,
      action || null
    );

  const Progress = ({ value, max = 100, label, className, ...rest }) =>
    h("progress", { className: cx("on-progress", className), value, max, "aria-label": label || "Progress", ...rest });

  const Skeleton = ({ width, height, className, ...rest }) =>
    h("span", {
      className: cx("on-skeleton", className),
      style: { ...(width ? { width } : {}), ...(height ? { height } : {}), ...(rest.style || {}) },
      ...rest,
    });

  const Table = ({ className, children, ...rest }) =>
    h("table", { className: cx("on-table", className), ...rest }, children);

  const OniyaMarkdown = ({ source, data, palette, theme, className, ...rest }) => {
    const res = renderMarkdown(source, { data });
    const p = palette || res.palette;
    const hex = hexPaletteStyle(p);
    const style = hex ? Object.fromEntries(hex.split(";").filter(Boolean).map((kv) => kv.split(":"))) : undefined;
    return h("div", {
      className: cx("on-stack on-gap-4", className),
      "data-on-theme": theme || res.theme || undefined,
      "data-on-palette": !hex && p ? p : undefined,
      style: style ? { ...style, ...(rest.style || {}) } : rest.style,
      dangerouslySetInnerHTML: { __html: res.html },
    });
  };

  return {
    Button,
    Card,
    Badge,
    Alert,
    Stat,
    Icon,
    Field,
    InputGroup,
    Textarea,
    Select,
    Switch,
    Banner,
    Pagination,
    Drawer,
    Timeline,
    DiffView,
    Tooltip,
    Empty,
    Progress,
    Skeleton,
    Table,
    OniyaMarkdown,
  };
}
