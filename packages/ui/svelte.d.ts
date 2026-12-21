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

export interface OniyaDropzoneOptions {
  onFiles?: (files: File[]) => void;
}

export function oniyaTheme(node: HTMLElement, options?: OniyaThemeActionOptions): SvelteActionReturn<OniyaThemeActionOptions>;
export function oniyaMarkdown(node: HTMLElement, options?: OniyaMarkdownActionOptions): SvelteActionReturn<OniyaMarkdownActionOptions>;
export function oniyaDropzone(node: HTMLElement, options?: OniyaDropzoneOptions): SvelteActionReturn<OniyaDropzoneOptions>;
export function oniyaBtnClass(options?: { full?: boolean; className?: string }): string;
export function oniyaCardClass(options?: { className?: string }): string;
export function oniyaBadgeClass(options?: { className?: string }): string;
export function oniyaBannerClass(options?: { className?: string }): string;
