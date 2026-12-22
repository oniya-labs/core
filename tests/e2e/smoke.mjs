import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..", "..");
const docsDir = path.join(root, "docs");
const embedDir = path.join(root, "embed");
const saveShots = process.argv.includes("--screenshots");
const shotsDir = path.join(root, "docs", "screenshots");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      let filePath = null;
      if (urlPath.startsWith("/assets/")) {
        const sub = urlPath.slice("/assets/".length);
        const docAsset = path.join(docsDir, "assets", sub);
        filePath = fs.existsSync(docAsset) ? docAsset : path.join(embedDir, sub);
      } else if (urlPath.startsWith("/templates/")) {
        const sub = urlPath.slice("/templates/".length);
        filePath = path.join(embedDir, "templates", sub);
      } else {
        filePath = path.join(docsDir, urlPath === "/" ? "index.html" : urlPath);
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!filePath || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function main() {
  let playwright;
  try {
    playwright = await import("playwright");
  } catch {
    console.error("Playwright not installed. Run: npm install --no-save playwright && npx playwright install chromium");
    process.exit(1);
  }

  if (saveShots) fs.mkdirSync(shotsDir, { recursive: true });
  const { server, baseUrl } = await startServer();
  const browser = await playwright.chromium.launch();

  try {
    const pages = [
      "/",
      "/components.html",
      "/examples.html",
      "/templates.html",
      "/markdown.html",
      "/router.html",
      "/bind.html",
      "/icons.html",
      "/mobile.html",
      "/spec.html",
      "/start.html",
      "/config.html",
      "/deploy.html",
      "/guides.html",
      "/mobile-deploy.html",
      "/forms.html",
    ];
    const templates = ["mobile", "saas", "admin", "cms", "kanban", "todo", "listing", "chat", "docs", "router", "ecommerce", "landing"];

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    for (const p of pages) {
      await page.goto(`${baseUrl}${p}`, { waitUntil: "domcontentloaded" });
      const title = await page.title();
      assert.ok(title.length > 0, `Empty title on ${p}`);
      if (saveShots && p === "/") {
        await page.screenshot({ path: path.join(shotsDir, "home.png") });
      }
    }

    // Verify theme & palette scoping on home page
    await page.goto(`${baseUrl}/`, { waitUntil: "load" });
    await page.evaluate(() => {
      window.Oniya?.setTheme("dark");
      window.Oniya?.setPalette("emerald");
    });
    const theme = await page.getAttribute("html", "data-on-theme");
    const pal = await page.getAttribute("html", "data-on-palette");
    assert.equal(theme, "dark", "Expected data-on-theme=dark");
    assert.equal(pal, "emerald", "Expected data-on-palette=emerald");

    for (const tpl of templates) {
      await page.goto(`${baseUrl}/templates/${tpl}/`, { waitUntil: "domcontentloaded" });
      const title = await page.title();
      assert.ok(title.length > 0, `Empty title on template ${tpl}`);
      if (saveShots && tpl === "mobile") {
        await page.screenshot({ path: path.join(shotsDir, "mobile.png") });
      }
    }

    assert.equal(errors.length, 0, `Uncaught page errors:\n${errors.join("\n")}`);
    console.log(`E2E passed: ${pages.length} docs pages, ${templates.length} templates, theme/palette checks.`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
