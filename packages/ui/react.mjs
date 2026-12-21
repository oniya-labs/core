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

  return { Button, Card, Badge, Alert, Stat, Icon, OniyaMarkdown };
}
