export type OniyaPalette = "zinc" | "blue" | "emerald" | "violet" | "amber" | "rose";
export type OniyaTheme = "light" | "dark";

export interface OniyaManifestComponent {
  name: string;
  group?: string;
  class: string;
  summary: string;
  parts?: string[];
  variants?: string[];
  a11y?: string[];
  example: string;
}

export interface OniyaManifest {
  schemaVersion: string;
  name: string;
  version: string;
  prefix: string;
  palettes: OniyaPalette[];
  components: OniyaManifestComponent[];
}

export interface RenderMarkdownResult {
  html: string;
  title: string;
  palette: string;
  theme: string;
  layout: string;
  lite: boolean;
}

export interface ValidationResult {
  valid: boolean;
  issues: Array<{ message: string }>;
}

export declare const palettes: readonly OniyaPalette[];
export declare function hexPaletteStyle(val: string): string;
export declare function safeURL(raw: string): string;
export declare function renderMarkdown(src: string, options?: { data?: Record<string, unknown> }): RenderMarkdownResult;
export declare function getAllowedClasses(manifest: Partial<OniyaManifest>): Set<string>;
export declare function validateMarkup(markup: string, manifest: Partial<OniyaManifest>): ValidationResult;
