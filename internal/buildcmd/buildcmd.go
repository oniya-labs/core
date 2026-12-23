package buildcmd

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/oniya-labs/core/internal/dev"
	"github.com/oniya-labs/core/internal/render"
)

func Run(args []string) error {
	fs := flag.NewFlagSet("build", flag.ContinueOnError)
	srcFlag := fs.String("src", "", "Source directory (default from oniya.toml or src)")
	outFlag := fs.String("out", "", "Output directory (default from oniya.toml or dist)")
	if err := fs.Parse(args); err != nil {
		return err
	}

	cfg, err := dev.LoadConfig("oniya.toml")
	if err != nil {
		cfg = &dev.Config{Name: "oniya-app"}
	}

	srcDir := *srcFlag
	if srcDir == "" {
		srcDir = cfg.Build.Src
	}
	if srcDir == "" {
		srcDir = "src"
	}
	outDir := *outFlag
	if outDir == "" {
		outDir = cfg.Build.Out
	}
	if outDir == "" {
		outDir = "dist"
	}

	if err := os.MkdirAll(outDir, 0755); err != nil {
		return err
	}

	var built []string

	// 1. Compile Markdown API -> api.js, client.js, openapi.json
	for _, apiPath := range []string{filepath.Join(srcDir, "api.oniya.md"), "api.oniya.md"} {
		if raw, err := os.ReadFile(apiPath); err == nil {
			_ = os.WriteFile(filepath.Join(outDir, "api.js"), []byte(render.RenderAPI(string(raw))), 0644)
			_ = os.WriteFile(filepath.Join(outDir, "client.js"), []byte(render.RenderClient(string(raw))), 0644)
			_ = os.WriteFile(filepath.Join(outDir, "openapi.json"), []byte(render.RenderOpenAPI(string(raw))), 0644)
			built = append(built, "api.js", "client.js", "openapi.json")
			break
		}
	}

	// 2. Compile pages/*.oniya.md -> routes.js + standalone HTML
	pagesDir := filepath.Join(srcDir, "pages")
	if _, err := os.Stat(pagesDir); err != nil {
		if _, err2 := os.Stat("pages"); err2 == nil {
			pagesDir = "pages"
		}
	}
	if entries, err := os.ReadDir(pagesDir); err == nil {
		routes := map[string]map[string]string{}
		for _, e := range entries {
			if e.IsDir() || !strings.HasSuffix(e.Name(), ".oniya.md") {
				continue
			}
			raw, err := os.ReadFile(filepath.Join(pagesDir, e.Name()))
			if err != nil {
				continue
			}
			base := strings.TrimSuffix(e.Name(), ".oniya.md")
			if base == "modals" {
				continue
			}
			routePath := "/" + base
			if base == "index" || base == "roadmap" {
				routePath = "/"
			}
			html := render.RenderMarkdown(string(raw))
			routes[routePath] = map[string]string{
				"title": cfg.Name,
				"html":  html,
			}
		}
		if len(routes) > 0 {
			b, _ := json.MarshalIndent(routes, "", "  ")
			_ = os.WriteFile(filepath.Join(outDir, "routes.js"), []byte("// Compiled by oniya build (pure Go)\nexport default "+string(b)+";\n"), 0644)
			built = append(built, "routes.js")
		}
	}

	// 3. Copy static JS/JSON assets from src/ if present
	for _, name := range []string{"app.js", "manifest.webmanifest", "sw.js"} {
		if b, err := os.ReadFile(filepath.Join(srcDir, name)); err == nil {
			_ = os.WriteFile(filepath.Join(outDir, name), b, 0644)
			built = append(built, name)
		}
	}

	fmt.Printf("Oniya build -> %s/: %s\n", outDir, strings.Join(built, ", "))
	return nil
}
