import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { palettes, renderMarkdown, safeURL, validateMarkup } from "./index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "embed", "manifest.json"), "utf8"));

test("palettes list matches expected themes", () => {
  assert.ok(palettes.includes("emerald"));
  assert.equal(palettes.length, 6);
});

test("safeURL blocks unsafe schemes", () => {
  assert.equal(safeURL("https://example.com"), "https://example.com");
  assert.equal(safeURL("/api/contact"), "/api/contact");
  assert.equal(safeURL("javascript:alert(1)"), "#");
  assert.equal(safeURL("data:text/html,<script>"), "#");
});

test("renderMarkdown compiles valid Oniya HTML with frontmatter", () => {
  const res = renderMarkdown(`
---
title: Hello
palette: emerald
theme: dark
---
# Hello World
:::stat label="Users" value="1,284" badge="+18%" variant="success"
[Bad](javascript:alert(1))
`);
  assert.equal(res.title, "Hello");
  assert.equal(res.palette, "emerald");
  assert.equal(res.theme, "dark");
  assert.ok(res.html.includes('class="on-stat"'));
  assert.ok(!res.html.toLowerCase().includes("javascript:"));

  const check = validateMarkup(res.html, manifest);
  assert.equal(check.valid, true);
  assert.deepEqual(check.issues, []);
});

test("validateMarkup catches unknown on-* classes", () => {
  const check = validateMarkup('<div class="on-card on-does-not-exist"></div>', manifest);
  assert.equal(check.valid, false);
  assert.equal(check.issues.length, 1);
});
