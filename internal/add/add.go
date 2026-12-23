package add

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"strings"

	embedassets "github.com/oniya-labs/core/embed"
)

type Component struct {
	Name     string   `json:"name"`
	Class    string   `json:"class"`
	Summary  string   `json:"summary"`
	Parts    []string `json:"parts"`
	Variants []string `json:"variants"`
	A11y     []string `json:"a11y"`
	Example  string   `json:"example"`
}

type Pattern struct {
	Name    string `json:"name"`
	Summary string `json:"summary"`
}

type Manifest struct {
	Components []Component `json:"components"`
	Patterns   []Pattern   `json:"patterns"`
}

func LoadManifest() (*Manifest, error) {
	data, err := embedassets.FS.ReadFile("manifest.json")
	if err != nil {
		return nil, err
	}
	var m Manifest
	if err := json.Unmarshal(data, &m); err != nil {
		return nil, err
	}
	return &m, nil
}

type PluginInfo struct {
	Name    string
	File    string
	Summary string
}

var KnownPlugins = []PluginInfo{
	{Name: "router", File: "oniya-router.js", Summary: "Client-side hash & history SPA router"},
	{Name: "bind", File: "oniya-bind.js", Summary: "Reactive data-on-* directives"},
	{Name: "validate", File: "oniya-validate.js", Summary: "Declarative HTML5 form validator"},
	{Name: "motion", File: "oniya-motion.js", Summary: "Scroll/hover/combo micro-animations"},
	{Name: "i18n", File: "oniya-i18n.js", Summary: "Multi-locale translation switcher"},
	{Name: "date", File: "oniya-date.js", Summary: "Date-time picker & Moment-like formatter"},
	{Name: "charts", File: "oniya-charts.js", Summary: "21 zero-dep animated SVG charts"},
	{Name: "table", File: "oniya-table.js", Summary: "Smart DataGrid (search, sort, filter, edit, export)"},
	{Name: "qr", File: "oniya-qr.js", Summary: "SVG QR code (with icon) & Code 128-B barcode"},
	{Name: "editor", File: "oniya-editor.js", Summary: "WYSIWYG rich text & Markdown editor"},
	{Name: "markdown", File: "oniya-markdown.js", Summary: "Client-side Markdown renderer + syntax highlight"},
	{Name: "upload", File: "oniya-upload.js", Summary: "Multi-file upload queue & image previews"},
	{Name: "crop", File: "oniya-crop.js", Summary: "Pointer image cropper & avatar editor"},
	{Name: "split", File: "oniya-split.js", Summary: "Resizable horizontal/vertical split panes"},
	{Name: "calendar", File: "oniya-calendar.js", Summary: "Month & Week event calendar"},
	{Name: "auth", File: "oniya-auth.js", Summary: "OTP inputs, password strength, countdown & passkeys"},
	{Name: "ws", File: "oniya-ws.js", Summary: "WebSocket client with auto-reconnect, heartbeat & offline queue"},
	{Name: "virtual", File: "oniya-virtual.js", Summary: "Virtualized 100k+ row scroller at 60fps"},
	{Name: "pdf", File: "oniya-pdf.js", Summary: "Zero-dep A4/Letter invoice & report PDF/print exporter"},
	{Name: "media", File: "oniya-media.js", Summary: "Custom Audio & Video player with speed, chapters & PiP"},
	{Name: "kanban", File: "oniya-kanban.js", Summary: "Drag-and-drop Kanban board with WIP limits"},
	{Name: "select", File: "oniya-select.js", Summary: "Searchable multi-select, creatable tags & async combobox"},
	{Name: "mask", File: "oniya-mask.js", Summary: "Cursor-safe phone, card, currency & pattern input masking"},
	{Name: "stream", File: "oniya-stream.js", Summary: "Live SSE AI streaming runtime"},
	{Name: "spec", File: "oniya-spec.js", Summary: "Safe JSON-to-UI (A2UI) renderer"},
}

func FindPlugin(name string) *PluginInfo {
	target := strings.ToLower(strings.TrimSuffix(strings.TrimPrefix(strings.TrimSpace(name), "oniya-"), ".js"))
	for i := range KnownPlugins {
		if KnownPlugins[i].Name == target {
			return &KnownPlugins[i]
		}
	}
	return nil
}

func FindComponent(name string) (*Component, error) {
	m, err := LoadManifest()
	if err != nil {
		return nil, err
	}
	target := strings.ToLower(strings.TrimSpace(name))
	for i := range m.Components {
		if strings.ToLower(m.Components[i].Name) == target {
			return &m.Components[i], nil
		}
	}
	return nil, fmt.Errorf("unknown component %q (run 'oniya add --list' to see available components)", name)
}

func Run(args []string) error {
	fs := flag.NewFlagSet("add", flag.ContinueOnError)
	list := fs.Bool("list", false, "List all available components and patterns")
	out := fs.String("out", "", "Optional file path to write the component HTML snippet")
	if err := fs.Parse(args); err != nil {
		return err
	}

	if *list || fs.NArg() == 0 {
		m, err := LoadManifest()
		if err != nil {
			return err
		}
		fmt.Println("Components:")
		for _, c := range m.Components {
			fmt.Printf("  %-10s %-12s %s\n", c.Name, "."+c.Class, c.Summary)
		}
		if len(m.Patterns) > 0 {
			fmt.Println("\nPatterns:")
			for _, p := range m.Patterns {
				fmt.Printf("  %-12s %s\n", p.Name, p.Summary)
			}
		}
		fmt.Println("\nPlugins:")
		for _, p := range KnownPlugins {
			fmt.Printf("  %-10s %-18s %s\n", p.Name, p.File, p.Summary)
		}
		return nil
	}

	if p := FindPlugin(fs.Arg(0)); p != nil {
		if *out != "" {
			data, err := embedassets.FS.ReadFile(p.File)
			if err != nil {
				return err
			}
			if err := os.WriteFile(*out, data, 0o644); err != nil {
				return err
			}
			fmt.Printf("Wrote %s (%s) to %s\n", p.Name, p.File, *out)
			return nil
		}
		fmt.Printf("<!-- Plugin: %s (%s) -->\n<script src=\"https://unpkg.com/@oniya-labs/ui/%s\" defer></script>\n\n# or in oniya.toml:\n[plugins]\n%s = true\n", p.Name, p.Summary, p.File, p.Name)
		return nil
	}

	comp, err := FindComponent(fs.Arg(0))
	if err != nil {
		return err
	}

	if *out != "" {
		if err := os.WriteFile(*out, []byte(comp.Example+"\n"), 0o644); err != nil {
			return err
		}
		fmt.Printf("Wrote %s snippet to %s\n", comp.Name, *out)
		return nil
	}

	fmt.Printf("<!-- %s: %s -->\n%s\n", comp.Name, comp.Summary, comp.Example)
	if len(comp.A11y) > 0 {
		fmt.Println()
		for _, note := range comp.A11y {
			fmt.Printf("A11y: %s\n", note)
		}
	}
	return nil
}
