package watch

import (
	"flag"
	"fmt"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/oniya-labs/core/internal/render"
)

// CompileOnce renders every *.oniya.md file under srcDir into matching *.html files under outDir.
func CompileOnce(srcDir, outDir string) (int, error) {
	if err := os.MkdirAll(outDir, 0o755); err != nil {
		return 0, err
	}
	count := 0
	err := filepath.WalkDir(srcDir, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() || !strings.HasSuffix(strings.ToLower(path), ".oniya.md") {
			return nil
		}
		raw, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		src := string(raw)
		if eps := render.ExtractEndpoints(src); len(eps) > 0 {
			apiOut := filepath.Join(outDir, "api.js")
			if err := os.WriteFile(apiOut, []byte(render.RenderAPI(src)), 0o644); err != nil {
				return err
			}
			if err := os.WriteFile(filepath.Join(outDir, "client.js"), []byte(render.RenderClient(src)), 0o644); err != nil {
				return err
			}
			if err := os.WriteFile(filepath.Join(outDir, "openapi.json"), []byte(render.RenderOpenAPI(src)), 0o644); err != nil {
				return err
			}
			count++
			log.Printf("rendered API %s -> %s (+ client.js, openapi.json)", path, apiOut)
			if strings.EqualFold(filepath.Base(path), "api.oniya.md") {
				return nil
			}
		}
		rel, err := filepath.Rel(srcDir, path)
		if err != nil {
			return err
		}
		outRel := strings.TrimSuffix(rel, ".oniya.md") + ".html"
		outPath := filepath.Join(outDir, outRel)
		if err := os.MkdirAll(filepath.Dir(outPath), 0o755); err != nil {
			return err
		}
		htmlOut := render.RenderMarkdown(src)
		if err := os.WriteFile(outPath, []byte(htmlOut), 0o644); err != nil {
			return err
		}
		count++
		log.Printf("rendered %s -> %s", path, outPath)
		return nil
	})
	return count, err
}

func Run(args []string) error {
	fsFlag := flag.NewFlagSet("watch", flag.ContinueOnError)
	srcDir := fsFlag.String("src", "pages", "Directory containing *.oniya.md files")
	outDir := fsFlag.String("out", "web", "Output directory for compiled HTML files")
	interval := fsFlag.Duration("interval", 500*time.Millisecond, "Polling interval")
	once := fsFlag.Bool("once", false, "Compile once and exit")
	if err := fsFlag.Parse(args); err != nil {
		return err
	}

	if _, err := CompileOnce(*srcDir, *outDir); err != nil {
		return err
	}
	if *once {
		return nil
	}

	fmt.Printf("Watching %s/*.oniya.md -> %s (interval %s)\n", *srcDir, *outDir, *interval)
	mtimes := snapshot(*srcDir)
	for {
		time.Sleep(*interval)
		next := snapshot(*srcDir)
		changed := len(next) != len(mtimes)
		if !changed {
			for k, v := range next {
				if mtimes[k] != v {
					changed = true
					break
				}
			}
		}
		if changed {
			if _, err := CompileOnce(*srcDir, *outDir); err != nil {
				log.Printf("render error: %v", err)
			}
			mtimes = next
		}
	}
}

func snapshot(dir string) map[string]time.Time {
	out := map[string]time.Time{}
	_ = filepath.WalkDir(dir, func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(strings.ToLower(path), ".oniya.md") {
			return nil
		}
		if info, err := d.Info(); err == nil {
			out[path] = info.ModTime()
		}
		return nil
	})
	return out
}
