package dev

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoadConfig(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "oniya.toml")
	content := `
[project]
name = "demo-saas"

[[service]]
name = "web"
type = "html"
mount = "/"
dir = "./web"

[[service]]
name = "api"
type = "go"
mount = "/api"
proxy = "http://127.0.0.1:4001"
dev = "go run ./api/main.go"
`
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
	cfg, err := LoadConfig(path)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.Name != "demo-saas" {
		t.Fatalf("got name %q, want demo-saas", cfg.Name)
	}
	if len(cfg.Services) != 2 {
		t.Fatalf("got %d services, want 2", len(cfg.Services))
	}
	if cfg.Services[1].Proxy != "http://127.0.0.1:4001" {
		t.Fatalf("unexpected proxy: %q", cfg.Services[1].Proxy)
	}
}
