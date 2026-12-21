package pwa

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestGenerateCreatesPWAFiles(t *testing.T) {
	dir := t.TempDir()
	if err := Generate(dir, "My App", "MyApp", "#0ea5e9", "#0f172a"); err != nil {
		t.Fatalf("Generate error: %v", err)
	}

	raw, err := os.ReadFile(filepath.Join(dir, "manifest.webmanifest"))
	if err != nil {
		t.Fatalf("missing manifest.webmanifest: %v", err)
	}
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatalf("invalid manifest JSON: %v", err)
	}
	if m["name"] != "My App" || m["short_name"] != "MyApp" || m["theme_color"] != "#0ea5e9" {
		t.Fatalf("unexpected manifest fields: %+v", m)
	}

	sw, err := os.ReadFile(filepath.Join(dir, "sw.js"))
	if err != nil || !strings.Contains(string(sw), "serviceWorker") && !strings.Contains(string(sw), "caches.open") {
		t.Fatalf("expected valid sw.js, err=%v", err)
	}

	if _, err := os.Stat(filepath.Join(dir, "icon.svg")); err != nil {
		t.Fatalf("missing icon.svg: %v", err)
	}
}
