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
	classAttrRe   = regexp.MustCompile(`class(?:Name)?="([^"]+)"`)
	onClassRe     = regexp.MustCompile(`\bon-[a-z0-9-]+`)
	imgTagRe      = regexp.MustCompile(`<img\b[^>]*>`)
	thTagRe       = regexp.MustCompile(`<th\b[^>]*>`)
	altAttrRe     = regexp.MustCompile(`\balt=`)
	scopeAttrRe   = regexp.MustCompile(`\bscope=`)
	variantTagRe  = regexp.MustCompile(`<[a-z0-9-]+\b[^>]*class(?:Name)?="([^"]+)"[^>]*data-variant="([^"]+)"[^>]*>`)
	variantTagRe2 = regexp.MustCompile(`<[a-z0-9-]+\b[^>]*data-variant="([^"]+)"[^>]*class(?:Name)?="([^"]+)"[^>]*>`)
)

func loadManifest() (*Manifest, error) {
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

func AllowedClasses() (map[string]bool, error) {
	m, err := loadManifest()
	if err != nil {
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
		// Sizing, display, flex align, float, text align, position & typography
		"on-w-full": true, "on-w-half": true, "on-w-auto": true, "on-max-w-full": true,
		"on-h-full": true, "on-h-auto": true, "on-h-screen": true, "on-min-h-screen": true,
		"on-p-0": true, "on-p-1": true, "on-p-3": true, "on-px-2": true, "on-px-4": true, "on-py-2": true, "on-py-4": true,
		"on-m-0": true, "on-mx-auto": true, "on-mt-2": true, "on-mt-4": true, "on-mb-2": true, "on-mb-4": true,
		"on-fixed": true, "on-sticky": true, "on-inset-0": true, "on-top-0": true, "on-right-0": true, "on-bottom-0": true, "on-left-0": true,
		"on-block": true, "on-inline": true, "on-inline-block": true,
		"on-flex": true, "on-inline-flex": true, "on-flex-1": true, "on-flex-center": true,
		"on-items-start": true, "on-items-center": true, "on-items-end": true,
		"on-justify-start": true, "on-justify-center": true, "on-justify-end": true, "on-justify-between": true,
		"on-float-left": true, "on-float-right": true, "on-clearfix": true,
		"on-text-left": true, "on-text-center": true, "on-text-right": true, "on-text-justify": true,
		"on-btn-full": true, "on-heading": true, "on-subheading": true, "on-text": true, "on-caption": true,
		"on-text-base": true, "on-text-xl": true, "on-text-2xl": true,
		"on-relative": true, "on-absolute": true, "on-overflow-hidden": true, "on-overflow-auto": true,
		"on-scroll": true, "on-scroll-none": true,
		"on-muted": true, "on-mono": true, "on-bold": true,
		"on-text-xs": true, "on-text-sm": true, "on-text-lg": true,
		"on-truncate": true, "on-sr-only": true,
		"on-toast": true, "on-toast-region": true,
		// Motion & Animations
		"on-fade-in": true, "on-slide-up": true, "on-scale-in": true,
		"on-pulse": true, "on-spin": true, "on-bounce": true,
		// Router transitions (oniya-router.js / oniya-mobile.css)
		"on-rt-fade": true, "on-rt-push-in": true, "on-rt-push-back": true,
		"on-rt-slide": true, "on-rt-zoom": true, "on-rt-sheet": true,
		// Mobile safe-area utilities
		"on-safe-top": true, "on-safe-bottom": true,
		"oniya-scope": true,
	}
	for _, c := range m.Components {
		allowed[c.Class] = true
		for _, p := range c.Parts {
			allowed[p] = true
		}
	}
	if iconData, err := embedassets.FS.ReadFile("icons.json"); err == nil {
		var icons struct {
			Icons []struct {
				Class string `json:"class"`
			} `json:"icons"`
		}
		if json.Unmarshal(iconData, &icons) == nil {
			allowed["on-icon"] = true
			for _, ic := range icons.Icons {
				allowed[ic.Class] = true
			}
		}
	}
	if mobData, err := embedassets.FS.ReadFile("mobile.json"); err == nil {
		var mob struct {
			Components []struct {
				Class string   `json:"class"`
				Parts []string `json:"parts"`
			} `json:"components"`
		}
		if json.Unmarshal(mobData, &mob) == nil {
			for _, mc := range mob.Components {
				allowed[mc.Class] = true
				for _, p := range mc.Parts {
					allowed[p] = true
				}
			}
		}
	}
	return allowed, nil
}

func allowedVariantsByClass() (map[string]map[string]bool, error) {
	m, err := loadManifest()
	if err != nil {
		return nil, err
	}
	out := map[string]map[string]bool{}
	for _, c := range m.Components {
		if len(c.Variants) == 0 {
			continue
		}
		vs := map[string]bool{}
		for _, v := range c.Variants {
			vs[v] = true
		}
		out[c.Class] = vs
	}
	return out, nil
}

func CheckContent(file, content string) ([]Issue, error) {
	allowed, err := AllowedClasses()
	if err != nil {
		return nil, err
	}
	variants, err := allowedVariantsByClass()
	if err != nil {
		return nil, err
	}
	var issues []Issue
	seen := map[string]bool{}
	addOnce := func(msg string) {
		if !seen[msg] {
			seen[msg] = true
			issues = append(issues, Issue{File: file, Message: msg})
		}
	}

	// 1. Unknown on-* classes
	for _, match := range classAttrRe.FindAllStringSubmatch(content, -1) {
		for _, cls := range onClassRe.FindAllString(match[1], -1) {
			if !allowed[cls] {
				addOnce(fmt.Sprintf("unknown Oniya class %q (check manifest.json)", cls))
			}
		}
	}

	// 2. Invalid data-variant values on components with defined variants
	checkVariant := func(classes, variant string) {
		if strings.Contains(variant, "${") || strings.Contains(variant, "{{") {
			return
		}
		for _, cls := range onClassRe.FindAllString(classes, -1) {
			if vs, ok := variants[cls]; ok && !vs[variant] {
				addOnce(fmt.Sprintf("invalid data-variant %q on %s", variant, cls))
			}
		}
	}
	for _, m := range variantTagRe.FindAllStringSubmatch(content, -1) {
		checkVariant(m[1], m[2])
	}
	for _, m := range variantTagRe2.FindAllStringSubmatch(content, -1) {
		checkVariant(m[2], m[1])
	}

	// 3. Accessibility checks (skip dynamic JS template snippets)
	ext := strings.ToLower(filepath.Ext(file))
	if ext == ".html" || ext == ".htm" {
		for _, tag := range imgTagRe.FindAllString(content, -1) {
			if !altAttrRe.MatchString(tag) {
				addOnce("<img> missing alt attribute (use alt=\"\" if decorative)")
			}
		}
		for _, tag := range thTagRe.FindAllString(content, -1) {
			if !scopeAttrRe.MatchString(tag) {
				addOnce("<th> missing scope attribute (use scope=\"col\" or scope=\"row\")")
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
