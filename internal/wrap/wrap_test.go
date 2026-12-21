package wrap

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestGenerateCapacitor(t *testing.T) {
	dir := t.TempDir()
	if err := GenerateCapacitor(dir, "My App", "com.oniya.myapp", "dist"); err != nil {
		t.Fatalf("GenerateCapacitor error: %v", err)
	}
	raw, err := os.ReadFile(filepath.Join(dir, "capacitor.config.json"))
	if err != nil {
		t.Fatalf("missing capacitor.config.json: %v", err)
	}
	var cfg map[string]any
	if err := json.Unmarshal(raw, &cfg); err != nil {
		t.Fatalf("invalid JSON: %v", err)
	}
	if cfg["appId"] != "com.oniya.myapp" || cfg["appName"] != "My App" || cfg["webDir"] != "dist" {
		t.Fatalf("unexpected config: %+v", cfg)
	}
}

func TestGenerateTauri(t *testing.T) {
	dir := t.TempDir()
	if err := GenerateTauri(dir, "My App", "com.oniya.myapp", "dist"); err != nil {
		t.Fatalf("GenerateTauri error: %v", err)
	}
	raw, err := os.ReadFile(filepath.Join(dir, "src-tauri", "tauri.conf.json"))
	if err != nil {
		t.Fatalf("missing tauri.conf.json: %v", err)
	}
	var cfg map[string]any
	if err := json.Unmarshal(raw, &cfg); err != nil {
		t.Fatalf("invalid JSON: %v", err)
	}
	build := cfg["build"].(map[string]any)
	if build["frontendDist"] != "../dist" {
		t.Fatalf("expected frontendDist ../dist, got %v", build["frontendDist"])
	}
	for _, rel := range []string{"src-tauri/Cargo.toml", "src-tauri/build.rs", "src-tauri/src/main.rs"} {
		if _, err := os.Stat(filepath.Join(dir, rel)); err != nil {
			t.Fatalf("missing %s: %v", rel, err)
		}
	}
}
