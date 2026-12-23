package buildcmd

import (
	"os"
	"path/filepath"
	"testing"
)

func TestBuildWasm(t *testing.T) {
	outDir := t.TempDir()
	if err := buildWasm(outDir, "../../cmd/oniya-wasm"); err != nil {
		t.Fatalf("buildWasm failed: %v", err)
	}
	for _, f := range []string{"oniya.wasm", "wasm_exec.js", "wasm-loader.js"} {
		info, err := os.Stat(filepath.Join(outDir, f))
		if err != nil || info.Size() == 0 {
			t.Fatalf("expected non-empty %s in %s (err=%v)", f, outDir, err)
		}
	}
}
