import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { extractEndpoints, extractImports, hexPaletteStyle, palettes, renderAPI, renderClient, renderMarkdown, renderOpenAPI, safeURL, validateMarkup } from "./index.mjs";
import { createOniyaReact, cx } from "./react.mjs";
import { createOniyaVue } from "./vue.mjs";
import { oniyaBtnClass, oniyaBadgeClass, oniyaBannerClass, oniyaCardClass } from "./svelte.mjs";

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

test("hexPaletteStyle computes CSS variables for #RGB and #RRGGBB", () => {
  assert.equal(
    hexPaletteStyle("#0ea5e9"),
    "--on-brand:#0ea5e9;--on-accent:#0ea5e9;--on-accent-fg:#fff;--on-accent-hover:#0c91cd;"
  );
  assert.ok(hexPaletteStyle("#facc15").includes("--on-accent-fg:#0f172a;"));
  assert.ok(hexPaletteStyle("#09f").includes("--on-brand:#0099ff;"));
  assert.equal(hexPaletteStyle("emerald"), "");
});

test("renderMarkdown substitutes nested {{var}} data", () => {
  const res = renderMarkdown("# Hello {{user.name}} ({{plan}})", {
    data: { user: { name: "Jordan" }, plan: "Pro" },
  });
  assert.ok(res.html.includes("Hello Jordan (Pro)"));
});

test("framework adapters generate valid Oniya classes", () => {
  assert.equal(cx("on-btn", false, "on-btn-full"), "on-btn on-btn-full");
  const fakeReact = { createElement: (type, props, ...children) => ({ type, props, children }) };
  const R = createOniyaReact(fakeReact);
  const btn = R.Button({ variant: "primary", full: true, children: "Save" });
  assert.equal(btn.props.className, "on-btn on-btn-full");
  assert.equal(btn.props["data-variant"], "primary");

  const V = createOniyaVue((type, props, children) => ({ type, props, children }));
  assert.equal(V.OnButton.name, "OnButton");
  assert.equal(V.OnStat.name, "OnStat");

  assert.equal(oniyaBtnClass({ full: true }), "on-btn on-btn-full");
  assert.equal(oniyaCardClass({ className: "custom" }), "on-card custom");
  assert.equal(oniyaBadgeClass(), "on-badge");
  assert.equal(oniyaBannerClass(), "on-banner");

  const banner = R.Banner({ variant: "warning", children: "Check config" });
  assert.equal(banner.props.className, "on-banner");
  assert.equal(banner.props.role, "alert");
  assert.equal(banner.props["data-variant"], "warning");

  const diff = R.DiffView({ header: "a.json", lines: ["- old", "+ new"] });
  assert.equal(diff.props.className, "on-diff");
  assert.equal(V.OnPagination.name, "OnPagination");
  assert.equal(V.OnDrawer.name, "OnDrawer");
  assert.equal(V.OnTimeline.name, "OnTimeline");
  assert.equal(V.OnDiffView.name, "OnDiffView");
});

test("extractEndpoints and renderAPI compile :::endpoint directives to universal fetch handler", () => {
  const md = `
# API Spec
:::use import="{ nanoid }" pkg="nanoid@5"
:::endpoint method="GET" path="/api/health" cache="60" response='{"ok":true,"v":1}'
:::endpoint method="POST" path="/api/tasks" store="tasks" required="title" auth="bearer" rate="30"
:::endpoint method="GET" path="/api/tasks/:id" store="tasks"
:::endpoint method="GET" path="/api/agent/stream" stream="true" response="Hello SSE"
:::endpoint method="POST" path="/api/echo"
\`\`\`js
const body = await request.json().catch(() => ({}));
return _json({ id: nanoid(8), echo: body }, 200);
\`\`\`
`;
  const imps = extractImports(md);
  assert.equal(imps.length, 1);
  assert.equal(imps[0].from, "https://unpkg.com/nanoid@5?module");

  const eps = extractEndpoints(md);
  assert.equal(eps.length, 5);
  assert.equal(eps[0].cache, 60);
  assert.equal(eps[1].required, "title");
  assert.equal(eps[1].auth, "bearer");
  assert.equal(eps[1].rate, 30);
  assert.equal(eps[2].path, "/api/tasks/:id");
  assert.equal(eps[3].stream, true);

  const js = renderAPI(md);
  assert.ok(js.includes('import { nanoid } from "https://unpkg.com/nanoid@5?module";'));
  assert.ok(js.includes("async fetch(request)"));
  assert.ok(js.includes("Missing required field(s)"));
  assert.ok(js.includes("Too Many Requests"));
  assert.ok(js.includes("text/event-stream"));
  assert.ok(js.includes("params.id"));

  const openapi = JSON.parse(renderOpenAPI(md));
  assert.equal(openapi.openapi, "3.1.0");
  assert.ok(openapi.paths["/api/tasks/{id}"]);

  const html = renderMarkdown(md).html;
  assert.ok(!html.includes(":::endpoint"));
});

test("frontmatter defaults, persist store, and renderClient work together", () => {
  const md = `---
title: Persistent Tasks
base: /api/v1
auth: bearer
rate: 60
cache: 15
persist: true
---
:::endpoint method="GET" path="/tasks" store="tasks" summary="List tasks"
:::endpoint method="POST" path="/tasks" store="tasks" required="title" auth="key"
:::endpoint method="PATCH" path="/tasks/:id" store="tasks"
`;
  const eps = extractEndpoints(md);
  assert.equal(eps[0].path, "/api/v1/tasks");
  assert.equal(eps[0].auth, "bearer");
  assert.equal(eps[0].rate, 60);
  assert.equal(eps[0].cache, 15);
  assert.equal(eps[0].persist, true);
  assert.equal(eps[1].auth, "key");
  assert.equal(eps[2].path, "/api/v1/tasks/:id");

  const apiJs = renderAPI(md);
  assert.ok(apiJs.includes("_loadStore"));
  assert.ok(apiJs.includes("_saveStore"));
  assert.ok(apiJs.includes("query._limit ?? query.limit"));

  const clientJs = renderClient(md);
  assert.ok(clientJs.includes("export function createClient"));
  assert.ok(clientJs.includes("getTasks:"));
  assert.ok(clientJs.includes("createTasks:"));
  assert.ok(clientJs.includes("updateTasksById:"));
  assert.ok(clientJs.includes("export const api = createClient();"));
});

test("renderAPI emits @oniya-labs/ui/db wiring when db frontmatter is set", () => {
  const md = `---
base: /api
persist: true
db: auto
---
:::endpoint method="GET" path="/items" store="items" index="status"
:::endpoint method="POST" path="/items" store="items" schema="title:string!,count:number"
`;
  const apiCode = renderAPI(md);
  assert.match(apiCode, /@oniya-labs\/ui\/db/);
  assert.match(apiCode, /_getDB/);
  assert.match(apiCode, /ensureIndex/);
  assert.match(apiCode, /_validateSchema/);
});
