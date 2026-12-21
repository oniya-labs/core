package initcmd

import (
	"os"
	"path/filepath"
	"testing"
)

func TestInitWithTemplate(t *testing.T) {
	tmp := t.TempDir()
	proj := filepath.Join(tmp, "my-kanban")
	if err := Run([]string{"--name", proj, "--template", "kanban", "--backend", "none"}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	for _, rel := range []string{"web/index.html", "oniya/oniya.css", "oniya/manifest.json", "oniya.toml", ".mcp.json", "AGENTS.md"} {
		if _, err := os.Stat(filepath.Join(proj, rel)); err != nil {
			t.Fatalf("expected file %s to exist: %v", rel, err)
		}
	}
}

func TestInitWithMarkdownUI(t *testing.T) {
	tmp := t.TempDir()
	proj := filepath.Join(tmp, "my-md-app")
	if err := Run([]string{"--name", proj, "--ui", "md", "--backend", "none"}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	for _, rel := range []string{"pages/index.oniya.md", "web/index.html", "oniya.toml"} {
		if _, err := os.Stat(filepath.Join(proj, rel)); err != nil {
			t.Fatalf("expected file %s to exist: %v", rel, err)
		}
	}
}
