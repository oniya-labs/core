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
