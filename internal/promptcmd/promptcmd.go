package promptcmd

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"strings"

	embedassets "github.com/oniya-labs/core/embed"
	"github.com/oniya-labs/core/internal/dev"
	"github.com/oniya-labs/core/internal/render"
)

type Options struct {
	Task           string `json:"task"`
	UI             string `json:"ui"`
	Preset         string `json:"preset"`
	DB             string `json:"db"`
	Platform       string `json:"platform"`
	Mobile         bool   `json:"mobile"`
	Wasm           bool   `json:"wasm"`
	IncludeProject bool   `json:"includeProject"`
}

func Run(args []string) error {
	fs := flag.NewFlagSet("prompt", flag.ContinueOnError)
	task := fs.String("task", "Build an interactive Oniya web app", "Task or feature description for the coding agent")
	ui := fs.String("ui", "md", "Target UI stack: md | html | react | vue | svelte | api")
	preset := fs.String("preset", "", "Oniya theme preset (minimal, nordic, swiss, obsidian, etc.)")
	db := fs.String("db", "", "Database driver: sqlite | turso | mongodb | postgres | upstash")
	platform := fs.String("platform", "web", "Target platform: web | pwa | capacitor | tauri")
	mobile := fs.Bool("mobile", false, "Include 48 Mobile UI classes (oniya-mobile.css)")
	wasm := fs.Bool("wasm", false, "Include oniya build --wasm bundle instructions")
	out := fs.String("out", "", "Optional file path to write the generated prompt")
	noProject := fs.Bool("no-project", false, "Skip auto-detecting local oniya.toml and api.oniya.md")
	if err := fs.Parse(args); err != nil {
		return err
	}

	if *task == "Build an interactive Oniya web app" && fs.NArg() > 0 {
		*task = strings.Join(fs.Args(), " ")
	}

	prompt := Build(Options{
		Task:           *task,
		UI:             *ui,
		Preset:         *preset,
		DB:             *db,
		Platform:       *platform,
		Mobile:         *mobile,
		Wasm:           *wasm,
		IncludeProject: !*noProject,
	})

	if *out != "" {
		if err := os.WriteFile(*out, []byte(prompt), 0644); err != nil {
			return err
		}
		fmt.Printf("Wrote coding-agent prompt to %s (%d bytes)\n", *out, len(prompt))
		return nil
	}
	fmt.Print(prompt)
	return nil
}

func Build(opts Options) string {
	if strings.TrimSpace(opts.Task) == "" {
		opts.Task = "Build an interactive Oniya application"
	}
	if opts.UI == "" {
		opts.UI = "md"
	}
	if opts.Platform == "" {
		opts.Platform = "web"
	}

	var projName, cfgDB, cfgPlatform string
	var stores []string
	if opts.IncludeProject {
		if cfg, err := dev.LoadConfig("oniya.toml"); err == nil {
			projName = cfg.Name
			cfgDB = cfg.DB.Driver
			cfgPlatform = cfg.UI.Platform
		}
		for _, p := range []string{"src/api.oniya.md", "api.oniya.md"} {
			if b, err := os.ReadFile(p); err == nil {
				seen := map[string]bool{}
				for _, ep := range render.ExtractEndpoints(string(b)) {
					if ep.Store != "" && !seen[ep.Store] {
						seen[ep.Store] = true
						stores = append(stores, ep.Store)
					}
				}
				break
			}
		}
	}

	db := opts.DB
	if db == "" {
		db = cfgDB
	}
	if db == "" {
		db = "sqlite"
	}
	preset := opts.Preset
	if preset == "" {
		preset = "minimal"
	}

	coreClasses := loadManifestClasses("manifest.json")
	var mobileClasses []string
	if opts.Mobile || opts.Platform == "capacitor" || opts.Platform == "tauri" || opts.Platform == "pwa" {
		mobileClasses = loadManifestClasses("mobile.json")
	}

	var b strings.Builder
	b.WriteString("# Coding Agent Prompt — Oniya UI\n\n")
	fmt.Fprintf(&b, "## Goal\n%s\n\n", strings.TrimSpace(opts.Task))

	b.WriteString("## Target Stack & Constraints\n")
	if projName != "" {
		fmt.Fprintf(&b, "- **Project:** `%s`\n", projName)
	}
	fmt.Fprintf(&b, "- **UI Mode:** `%s` (use `@oniya-labs/ui` via `unpkg` ESM or local `oniya/` assets — no heavy frameworks unless requested)\n", opts.UI)
	fmt.Fprintf(&b, "- **Theme Preset:** `data-on-preset=%q` (from `oniya-themes.css`)\n", preset)
	fmt.Fprintf(&b, "- **Database:** `%s` (via `@oniya-labs/ui/db` and pure-Go `oniya db` CLI; fallback to local SQLite `oniya.db` when remote URL env is unset)\n", db)
	fmt.Fprintf(&b, "- **Platform:** `%s`", opts.Platform)
	if cfgPlatform != "" && cfgPlatform != "auto" {
		fmt.Fprintf(&b, " (mobile UI: `data-on-platform=%q` from `oniya.toml`)", cfgPlatform)
	}
	b.WriteString("\n")
	if len(stores) > 0 {
		fmt.Fprintf(&b, "- **Existing Markdown API Stores:** `%s`\n", strings.Join(stores, "`, `"))
	}
	if opts.Wasm {
		b.WriteString("- **WebAssembly:** Bundle offline Go/Oniya logic using `oniya build --wasm` (`oniya.wasm` + `wasm-loader.js`). Never embed secrets in `.wasm`.\n")
	}

	b.WriteString("\n## Oniya Rules (Follow Strictly)\n")
	b.WriteString("- Use only documented `on-*` classes from `manifest.json` (`oniya.css`); do not invent utility classes.\n")
	if opts.UI == "md" || opts.UI == "api" {
		b.WriteString("- Use `.oniya.md` directives (`:::card`, `:::stat`, `:::form`, `:::table`, `:::dialog`, `:::endpoint`) with `store:`, `schema:`, `index:`, `?q=`, and `?sort=`.\n")
	}
	b.WriteString("- Load third-party browser ESM via `unpkg` (`:::use pkg=\"...\"` or `<script type=\"importmap\">`) so no `node_modules` is required.\n")
	if len(coreClasses) > 0 {
		fmt.Fprintf(&b, "- **Core classes:** `%s`\n", strings.Join(coreClasses, "`, `"))
	}
	if len(mobileClasses) > 0 {
		fmt.Fprintf(&b, "- **Mobile classes (`oniya-mobile.css`):** `%s`\n", strings.Join(mobileClasses, "`, `"))
	}

	b.WriteString("\n## Verification Commands\n```sh\n")
	b.WriteString("oniya validate .\n")
	b.WriteString("oniya db check\n")
	if opts.Wasm {
		b.WriteString("oniya build --wasm --out dist\n")
	}
	if opts.Platform == "capacitor" {
		b.WriteString("oniya capacitor --dir dist && npx cap sync\n")
	} else if opts.Platform == "tauri" {
		b.WriteString("oniya tauri --dir dist\n")
	}
	b.WriteString("oniya dev\n```\n")
	return b.String()
}

func loadManifestClasses(name string) []string {
	b, err := embedassets.FS.ReadFile(name)
	if err != nil {
		return nil
	}
	var m struct {
		Components []struct {
			Class string `json:"class"`
		} `json:"components"`
	}
	if json.Unmarshal(b, &m) != nil {
		return nil
	}
	out := make([]string, 0, len(m.Components))
	for _, c := range m.Components {
		if c.Class != "" {
			out = append(out, c.Class)
		}
	}
	return out
}
