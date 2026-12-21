package watch

import (
	"os"
	"path/filepath"
	"testing"
)

func TestCompileOnce(t *testing.T) {
	src := t.TempDir()
	out := t.TempDir()
	mdPath := filepath.Join(src, "home.oniya.md")
	if err := os.WriteFile(mdPath, []byte("# Hello\n\n:::stat label=\"OK\" value=\"1\"\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	n, err := CompileOnce(src, out)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if n != 1 {
		t.Fatalf("expected 1 rendered file, got %d", n)
	}
	if _, err := os.Stat(filepath.Join(out, "home.html")); err != nil {
		t.Fatalf("expected home.html to exist: %v", err)
	}
}
