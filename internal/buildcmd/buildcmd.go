package buildcmd

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	embedassets "github.com/oniya-labs/core/embed"
	"github.com/oniya-labs/core/internal/dev"
	"github.com/oniya-labs/core/internal/render"
)

func Run(args []string) error {
	fs := flag.NewFlagSet("build", flag.ContinueOnError)
	srcFlag := fs.String("src", "", "Source directory (default from oniya.toml or src)")
	outFlag := fs.String("out", "", "Output directory (default from oniya.toml or dist)")
	wasmFlag := fs.Bool("wasm", false, "Compile WebAssembly bundle (oniya.wasm, wasm_exec.js, wasm-loader.js)")
	wasmPkg := fs.String("wasm-pkg", "", "Go package to compile to WASM (default: ./cmd/oniya-wasm or github.com/oniya-labs/core/cmd/oniya-wasm)")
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
			html := dev.InjectPlugins(render.RenderMarkdown(string(raw)), cfg.Plugins)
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

	// 3b. Copy enabled [plugins] JS files into <out>/oniya/
	for _, pName := range dev.EnabledPlugins(cfg.Plugins) {
		jsName := "oniya-" + pName + ".js"
		if b, err := embedassets.FS.ReadFile(jsName); err == nil {
			_ = os.MkdirAll(filepath.Join(outDir, "oniya"), 0755)
			_ = os.WriteFile(filepath.Join(outDir, "oniya", jsName), b, 0644)
			built = append(built, "oniya/"+jsName)
		}
	}

	// 4. Optional WebAssembly build (--wasm)
	if *wasmFlag {
		if err := buildWasm(outDir, *wasmPkg); err != nil {
			return err
		}
		built = append(built, "oniya.wasm", "wasm_exec.js", "wasm-loader.js")
	}

	fmt.Printf("Oniya build -> %s/: %s\n", outDir, strings.Join(built, ", "))
	return nil
}

func buildWasm(outDir, pkg string) error {
	if pkg == "" {
		if _, err := os.Stat(filepath.Join("cmd", "oniya-wasm", "main.go")); err == nil {
			pkg = "./cmd/oniya-wasm"
		} else {
			pkg = "github.com/oniya-labs/core/cmd/oniya-wasm"
		}
	}
	wasmOut := filepath.Join(outDir, "oniya.wasm")
	cmd := exec.Command("go", "build", "-ldflags=-s -w", "-o", wasmOut, pkg)
	cmd.Env = append(os.Environ(), "GOOS=js", "GOARCH=wasm")
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("wasm build failed: %w", err)
	}

	gorootOut, err := exec.Command("go", "env", "GOROOT").Output()
	if err != nil {
		return err
	}
	goroot := strings.TrimSpace(string(gorootOut))
	var wasmExec []byte
	for _, rel := range []string{filepath.Join("lib", "wasm", "wasm_exec.js"), filepath.Join("misc", "wasm", "wasm_exec.js")} {
		if b, err := os.ReadFile(filepath.Join(goroot, rel)); err == nil {
			wasmExec = b
			break
		}
	}
	if len(wasmExec) == 0 {
		return fmt.Errorf("could not locate wasm_exec.js in GOROOT (%s)", goroot)
	}
	if err := os.WriteFile(filepath.Join(outDir, "wasm_exec.js"), wasmExec, 0644); err != nil {
		return err
	}

	loader := `// Generated by oniya build --wasm (Capacitor, Tauri WebView, and Browser compatible)
export async function loadOniyaWasm(wasmUrl = "./oniya.wasm") {
  if (typeof globalThis.Go !== "function") {
    await import("./wasm_exec.js");
  }
  const go = new globalThis.Go();
  const res = await fetch(wasmUrl);
  const buf = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(buf, go.importObject);
  go.run(instance);
  return globalThis.OniyaWasm;
}
`
	return os.WriteFile(filepath.Join(outDir, "wasm-loader.js"), []byte(loader), 0644)
}
