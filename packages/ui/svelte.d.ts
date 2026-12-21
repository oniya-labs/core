export interface OniyaThemeActionOptions {
  theme?: "light" | "dark";
  palette?: string;
}

export interface OniyaMarkdownActionOptions {
  source: string;
  data?: Record<string, unknown>;
  theme?: "light" | "dark";
  palette?: string;
}

export interface SvelteActionReturn<T> {
  update?: (options: T) => void;
  destroy?: () => void;
}

export function oniyaTheme(node: HTMLElement, options?: OniyaThemeActionOptions): SvelteActionReturn<OniyaThemeActionOptions>;
export function oniyaMarkdown(node: HTMLElement, options?: OniyaMarkdownActionOptions): SvelteActionReturn<OniyaMarkdownActionOptions>;
export function oniyaBtnClass(options?: { full?: boolean; className?: string }): string;
