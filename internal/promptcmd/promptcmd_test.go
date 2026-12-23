package promptcmd

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBuildPromptAndProjectContext(t *testing.T) {
	tmp := t.TempDir()
	orig, _ := os.Getwd()
	if err := os.Chdir(tmp); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(orig) })

	if err := os.WriteFile(filepath.Join(tmp, "oniya.toml"), []byte("[project]\nname = \"demo-app\"\n[db]\ndriver = \"turso\"\n"), 0644); err != nil {
		t.Fatal(err)
	}

	out := Build(Options{
		Task:           "Build a billing dashboard",
		UI:             "md",
		Preset:         "nordic",
		Platform:       "capacitor",
		Wasm:           true,
		IncludeProject: true,
	})

	for _, want := range []string{
		"Build a billing dashboard",
		"demo-app",
		"turso",
		"nordic",
		"on-card",
		"oniya build --wasm",
		"oniya capacitor --dir dist",
		"oniya validate .",
	} {
		if !strings.Contains(out, want) {
			t.Fatalf("expected prompt to contain %q\nGot:\n%s", want, out)
		}
	}
}
