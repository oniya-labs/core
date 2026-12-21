import type { OniyaSize, OniyaVariant } from "./index.js";

export function cx(...parts: Array<string | false | null | undefined>): string;

export interface ReactLike {
  createElement: (type: any, props?: any, ...children: any[]) => any;
}

export interface OniyaButtonProps extends Record<string, any> {
  variant?: OniyaVariant;
  size?: OniyaSize;
  full?: boolean;
  className?: string;
}

export interface OniyaCardProps extends Record<string, any> {
  title?: string;
  desc?: string;
  className?: string;
  children?: any;
}

export interface OniyaBadgeProps extends Record<string, any> {
  variant?: OniyaVariant;
  className?: string;
}

export interface OniyaAlertProps extends Record<string, any> {
  variant?: OniyaVariant;
  className?: string;
}

export interface OniyaStatProps extends Record<string, any> {
  label: string;
  value: string | number;
  badge?: string;
  variant?: OniyaVariant;
  className?: string;
}

export interface OniyaIconProps extends Record<string, any> {
  name: string;
  className?: string;
}

export interface OniyaMarkdownProps extends Record<string, any> {
  source: string;
  data?: Record<string, unknown>;
  palette?: string;
  theme?: "light" | "dark";
  className?: string;
}

export interface OniyaReactComponents {
  Button: (props: OniyaButtonProps) => any;
  Card: (props: OniyaCardProps) => any;
  Badge: (props: OniyaBadgeProps) => any;
  Alert: (props: OniyaAlertProps) => any;
  Stat: (props: OniyaStatProps) => any;
  Icon: (props: OniyaIconProps) => any;
  OniyaMarkdown: (props: OniyaMarkdownProps) => any;
}

export function createOniyaReact(React: ReactLike): OniyaReactComponents;
