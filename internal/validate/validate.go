package validate

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	embedassets "github.com/oniya-labs/core/embed"
)

type Manifest struct {
	Components []struct {
		Name     string   `json:"name"`
		Class    string   `json:"class"`
		Parts    []string `json:"parts"`
		Variants []string `json:"variants"`
	} `json:"components"`
}

type Issue struct {
	File    string `json:"file"`
	Message string `json:"message"`
}

var (
	classAttrRe = regexp.MustCompile(`class(?:Name)?="([^"]+)"`)
	onClassRe   = regexp.MustCompile(`\bon-[a-z0-9-]+`)
)

func AllowedClasses() (map[string]bool, error) {
	data, err := embedassets.FS.ReadFile("manifest.json")
	if err != nil {
		return nil, err
	}
	var m Manifest
	if err := json.Unmarshal(data, &m); err != nil {
		return nil, err
	}
	allowed := map[string]bool{
		// Layout, flex & spacing
		"on-stack": true, "on-row": true, "on-between": true, "on-center": true, "on-wrap": true,
		"on-gap-1": true, "on-gap-2": true, "on-gap-4": true, "on-gap-6": true,
		"on-p-2": true, "on-p-4": true, "on-p-6": true,
		// Dedicated Grid & Spans
		"on-grid": true, "on-grid-1": true, "on-grid-2": true, "on-grid-3": true, "on-grid-4": true, "on-grid-12": true,
		"on-col-span-2": true, "on-col-span-3": true, "on-col-span-4": true, "on-col-span-6": true, "on-col-span-8": true, "on-col-span-full": true,
		// Responsive breakpoints
		"on-hide":      true,
		"on-sm-grid-2": true, "on-sm-grid-3": true, "on-sm-row": true, "on-sm-show": true, "on-sm-hide": true,
		"on-md-grid-2": true, "on-md-grid-3": true, "on-md-grid-4": true, "on-md-row": true, "on-md-show": true, "on-md-hide": true,
		"on-lg-grid-3": true, "on-lg-grid-4": true, "on-lg-row": true, "on-lg-show": true, "on-lg-hide": true,
		// Colors (text, bg, border, radius)
		"on-text-fg": true, "on-text-muted": true, "on-text-accent": true, "on-text-brand": true,
		"on-text-success": true, "on-text-warning": true, "on-text-danger": true,
		"on-bg-base": true, "on-bg-surface": true, "on-bg-muted": true, "on-bg-accent": true,
		"on-bg-brand": true, "on-bg-success": true, "on-bg-warning": true, "on-bg-danger": true,
		"on-border": true, "on-border-brand": true, "on-border-success": true, "on-border-warning": true, "on-border-danger": true,
		"on-rounded-sm": true, "on-rounded-md": true, "on-rounded-lg": true, "on-rounded-full": true,
		// Sizing, typography & toast
		"on-w-full": true, "on-muted": true, "on-mono": true, "on-bold": true,
		"on-text-xs": true, "on-text-sm": true, "on-text-lg": true,
		"on-truncate": true, "on-sr-only": true,
		"on-toast": true, "on-toast-region": true,
	}
	for _, c := range m.Components {
		allowed[c.Class] = true
		for _, p := range c.Parts {
			allowed[p] = true
		}
	}
	return allowed, nil
}

func CheckContent(file, content string) ([]Issue, error) {
	allowed, err := AllowedClasses()
	if err != nil {
		return nil, err
	}
	var issues []Issue
	seen := map[string]bool{}
	for _, match := range classAttrRe.FindAllStringSubmatch(content, -1) {
		for _, cls := range onClassRe.FindAllString(match[1], -1) {
			if !allowed[cls] && !seen[cls] {
				seen[cls] = true
				issues = append(issues, Issue{
					File:    file,
					Message: fmt.Sprintf("unknown Oniya class %q (check manifest.json)", cls),
				})
			}
		}
	}
	return issues, nil
}

func Run(args []string) error {
	target := "."
	if len(args) > 0 {
		target = args[0]
	}

	var issues []Issue
	err := filepath.WalkDir(target, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			base := d.Name()
			if base == "node_modules" || base == ".git" || base == "oniya" {
				return filepath.SkipDir
			}
			return nil
		}
		ext := strings.ToLower(filepath.Ext(path))
		switch ext {
		case ".html", ".htm", ".tsx", ".jsx", ".vue", ".svelte", ".php":
		default:
			return nil
		}
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		found, err := CheckContent(path, string(data))
		if err != nil {
			return err
		}
		issues = append(issues, found...)
		return nil
	})
	if err != nil {
		return err
	}

	if len(issues) == 0 {
		fmt.Println("Oniya validate: OK (0 issues)")
		return nil
	}
	for _, iss := range issues {
		fmt.Printf("%s: %s\n", iss.File, iss.Message)
	}
	return fmt.Errorf("found %d issue(s)", len(issues))
}
