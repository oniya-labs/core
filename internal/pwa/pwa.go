package pwa

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/oniya-labs/core/embed"
)

func Run(args []string) error {
	fs := flag.NewFlagSet("pwa", flag.ContinueOnError)
	dir := fs.String("dir", "dist", "Target output directory")
	name := fs.String("name", "Oniya App", "App display name")
	shortName := fs.String("short-name", "", "Short name for home screen (defaults to name)")
	themeColor := fs.String("theme-color", "#0f172a", "Browser theme color hex")
	bgColor := fs.String("bg-color", "#ffffff", "Splash background color hex")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if err := Generate(*dir, *name, *shortName, *themeColor, *bgColor); err != nil {
		return err
	}
	fmt.Printf("Generated PWA files in %s/\n", *dir)
	fmt.Println("  - manifest.webmanifest")
	fmt.Println("  - sw.js")
	fmt.Println("  - icon.svg")
	fmt.Println("\nAdd to <head> of your index.html:")
	fmt.Printf("  <link rel=\"manifest\" href=\"./manifest.webmanifest\" />\n")
	fmt.Printf("  <meta name=\"theme-color\" content=\"%s\" />\n", *themeColor)
	fmt.Println("  <script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');</script>")
	return nil
}

func Generate(dir, name, shortName, themeColor, bgColor string) error {
	if strings.TrimSpace(shortName) == "" {
		shortName = name
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}

	manifest := fmt.Sprintf(`{
  "name": %q,
  "short_name": %q,
  "start_url": "./",
  "display": "standalone",
  "background_color": %q,
  "theme_color": %q,
  "icons": [
    {
      "src": "./icon.svg",
      "sizes": "any",
      "type": "image/svg+xml",
      "purpose": "any maskable"
    }
  ]
}
`, name, shortName, bgColor, themeColor)

	_, apiErr := os.Stat(filepath.Join(dir, "api.js"))
	hasAPI := apiErr == nil
	coreList := `["./", "./index.html", "./manifest.webmanifest", "./icon.svg"]`
	apiSetup := ""
	apiRoute := ""
	if hasAPI {
		coreList = `["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./api.js"]`
		apiSetup = "let _apiPromise;\nconst getAPI = () => (_apiPromise ||= import(\"./api.js\"));\n\n"
		apiRoute = `  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(getAPI().then((m) => m.default.fetch(event.request)));
    return;
  }
`
	}

	sw := fmt.Sprintf(`const CACHE = "oniya-pwa-v1";
const CORE = %s;

%sself.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
%s  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((hit) => hit || fetch(event.request))
  );
});
`, coreList, apiSetup, apiRoute)

	if err := os.WriteFile(filepath.Join(dir, "manifest.webmanifest"), []byte(manifest), 0o644); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(dir, "sw.js"), []byte(sw), 0o644); err != nil {
		return err
	}
	icon, err := embedassets.FS.ReadFile("favicon.svg")
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(dir, "icon.svg"), icon, 0o644); err != nil {
		return err
	}
	return nil
}
