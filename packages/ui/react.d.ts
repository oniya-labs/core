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

export interface OniyaTimelineItem {
  time?: string;
  body: any;
}

export interface OniyaDiffLine {
  text: string;
  kind?: "add" | "del" | "";
}

export interface OniyaReactComponents {
  Button: (props: OniyaButtonProps) => any;
  Card: (props: OniyaCardProps) => any;
  Badge: (props: OniyaBadgeProps) => any;
  Alert: (props: OniyaAlertProps) => any;
  Stat: (props: OniyaStatProps) => any;
  Icon: (props: OniyaIconProps) => any;
  Field: (props: { label?: string; hint?: string; htmlFor?: string; className?: string; children?: any } & Record<string, any>) => any;
  InputGroup: (props: { prefix?: any; suffix?: any; className?: string; children?: any } & Record<string, any>) => any;
  Textarea: (props: Record<string, any>) => any;
  Select: (props: Record<string, any>) => any;
  Switch: (props: { checked?: boolean; label?: string; className?: string } & Record<string, any>) => any;
  Banner: (props: { variant?: "info" | "success" | "warning" | "danger"; actions?: any; className?: string; children?: any } & Record<string, any>) => any;
  Pagination: (props: { page: number; totalPages: number; onPageChange?: (page: number) => void; meta?: string; className?: string } & Record<string, any>) => any;
  Drawer: (props: { id?: string; title?: string; side?: "left" | "right"; open?: boolean; footer?: any; className?: string; children?: any } & Record<string, any>) => any;
  Timeline: (props: { items: OniyaTimelineItem[]; className?: string } & Record<string, any>) => any;
  DiffView: (props: { header?: string; lines: Array<string | OniyaDiffLine>; className?: string } & Record<string, any>) => any;
  Tooltip: (props: { text: string; className?: string; children?: any } & Record<string, any>) => any;
  Empty: (props: { title?: string; action?: any; className?: string } & Record<string, any>) => any;
  Progress: (props: { value?: number; max?: number; label?: string; className?: string } & Record<string, any>) => any;
  Skeleton: (props: { width?: string; height?: string; className?: string } & Record<string, any>) => any;
  Table: (props: Record<string, any>) => any;
  OniyaMarkdown: (props: OniyaMarkdownProps) => any;
}

export function createOniyaReact(React: ReactLike): OniyaReactComponents;
