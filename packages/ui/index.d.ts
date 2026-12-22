export type OniyaPalette = "zinc" | "blue" | "emerald" | "violet" | "amber" | "rose";
export type OniyaTheme = "light" | "dark";
export type OniyaVariant = "primary" | "ghost" | "danger" | "success" | "warning" | "outline";
export type OniyaSize = "sm" | "md" | "lg";

export interface OniyaManifestComponent {
  name: string;
  group?: string;
  class: string;
  summary?: string;
  parts?: string[];
  variants?: string[];
  sizes?: string[];
  a11y?: string[];
  example?: string;
}

export interface OniyaManifestPattern {
  name: string;
  summary?: string;
}

export interface OniyaManifest {
  version?: string;
  components?: OniyaManifestComponent[];
  patterns?: OniyaManifestPattern[];
}

export interface RenderMarkdownOptions {
  data?: Record<string, unknown>;
}

export interface RenderMarkdownResult {
  html: string;
  title: string;
  palette: string;
  theme: string;
  layout: string;
  lite: boolean;
}

export interface ValidationIssue {
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export const palettes: readonly OniyaPalette[];

export interface OniyaEndpoint {
  method: string;
  path: string;
  status: number;
  response: string;
  store?: string;
  persist?: boolean;
  required?: string;
  auth?: string;
  cache?: number;
  rate?: number;
  stream?: boolean;
  headers?: string;
  summary?: string;
  code?: string;
}

export interface OniyaPackageImport {
  spec: string;
  from: string;
}

export function hexPaletteStyle(val: string): string;
export function safeURL(raw: string): string;
export function renderMarkdown(src: string, options?: RenderMarkdownOptions): RenderMarkdownResult;
export function extractImports(src: string): OniyaPackageImport[];
export function extractEndpoints(src: string): OniyaEndpoint[];
export function renderAPI(src: string): string;
export function renderOpenAPI(src: string): string;
export function renderClient(src: string): string;
export function getAllowedClasses(manifest: OniyaManifest): Set<string>;
export function validateMarkup(markup: string, manifest: OniyaManifest): ValidationResult;
