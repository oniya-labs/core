package wrap

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

func RunCapacitor(args []string) error {
	fs := flag.NewFlagSet("capacitor", flag.ContinueOnError)
	name := fs.String("name", "Oniya App", "Native app display name")
	appID := fs.String("id", "com.example.oniya", "Reverse-domain app identifier")
	webDir := fs.String("dir", "dist", "Built web assets directory")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if err := GenerateCapacitor(".", *name, *appID, *webDir); err != nil {
		return err
	}
	fmt.Println("Generated Capacitor config: capacitor.config.json")
	fmt.Println("\nNext steps:")
	fmt.Println("  npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios")
	fmt.Println("  npx cap add android && npx cap add ios")
	fmt.Println("  npx cap sync")
	return nil
}

func GenerateCapacitor(root, name, appID, webDir string) error {
	if err := os.MkdirAll(root, 0o755); err != nil {
		return err
	}
	cfg := fmt.Sprintf(`{
  "appId": %q,
  "appName": %q,
  "webDir": %q,
  "bundledWebRuntime": false
}
`, appID, name, webDir)
	return os.WriteFile(filepath.Join(root, "capacitor.config.json"), []byte(cfg), 0o644)
}

func RunTauri(args []string) error {
	fs := flag.NewFlagSet("tauri", flag.ContinueOnError)
	name := fs.String("name", "Oniya App", "Native app display name")
	appID := fs.String("id", "com.example.oniya", "Reverse-domain app identifier")
	webDir := fs.String("dir", "dist", "Built web assets directory (relative to project root)")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if err := GenerateTauri(".", *name, *appID, *webDir); err != nil {
		return err
	}
	fmt.Println("Generated Tauri v2 starter in src-tauri/")
	fmt.Println("  - src-tauri/tauri.conf.json")
	fmt.Println("  - src-tauri/Cargo.toml")
	fmt.Println("  - src-tauri/build.rs")
	fmt.Println("  - src-tauri/src/main.rs")
	fmt.Println("\nNext steps:")
	fmt.Println("  npm install -D @tauri-apps/cli@latest")
	fmt.Println("  npx tauri dev")
	fmt.Println("  npx tauri android init   # optional mobile target")
	fmt.Println("  npx tauri ios init       # optional mobile target")
	return nil
}

func GenerateTauri(root, name, appID, webDir string) error {
	tauriDir := filepath.Join(root, "src-tauri")
	srcDir := filepath.Join(tauriDir, "src")
	if err := os.MkdirAll(srcDir, 0o755); err != nil {
		return err
	}

	frontendDist := webDir
	if !strings.HasPrefix(frontendDist, "../") && !filepath.IsAbs(frontendDist) {
		frontendDist = "../" + filepath.ToSlash(frontendDist)
	}
	crateName := sanitizeCrateName(name)

	conf := fmt.Sprintf(`{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": %q,
  "version": "0.1.0",
  "identifier": %q,
  "build": {
    "frontendDist": %q
  },
  "app": {
    "windows": [
      {
        "title": %q,
        "width": 1100,
        "height": 740
      }
    ]
  }
}
`, name, appID, frontendDist, name)

	cargo := fmt.Sprintf(`[package]
name = %q
version = "0.1.0"
edition = "2021"

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = [] }
`, crateName)

	buildRS := "fn main() {\n    tauri_build::build()\n}\n"
	mainRS := `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
`

	if err := os.WriteFile(filepath.Join(tauriDir, "tauri.conf.json"), []byte(conf), 0o644); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(tauriDir, "Cargo.toml"), []byte(cargo), 0o644); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(tauriDir, "build.rs"), []byte(buildRS), 0o644); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(srcDir, "main.rs"), []byte(mainRS), 0o644); err != nil {
		return err
	}
	return nil
}

func sanitizeCrateName(name string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(name) {
		switch {
		case r >= 'a' && r <= 'z', r >= '0' && r <= '9':
			b.WriteRune(r)
		case r == '-', r == '_', r == ' ':
			b.WriteByte('-')
		}
	}
	out := strings.Trim(b.String(), "-")
	if out == "" {
		return "oniya-app"
	}
	return out
}
