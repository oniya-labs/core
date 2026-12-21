package render

import (
	"flag"
	"fmt"
	"html"
	"os"
	"regexp"
	"strings"
)

type Frontmatter struct {
	Title   string
	Palette string
	Theme   string
	Lite    bool
	CSS     string
}

var (
	attrRe   = regexp.MustCompile(`([a-zA-Z0-9_-]+)="([^"]*)"`)
	boldRe   = regexp.MustCompile(`\*\*([^*]+)\*\*`)
	codeRe   = regexp.MustCompile("`([^`]+)`")
	linkRe   = regexp.MustCompile(`\[([^\]]+)\]\(([^)]+)\)`)
)

func parseAttrs(s string) map[string]string {
	out := map[string]string{}
	for _, m := range attrRe.FindAllStringSubmatch(s, -1) {
		out[m[1]] = m[2]
	}
	return out
}

func inline(s string) string {
	esc := html.EscapeString(s)
	esc = codeRe.ReplaceAllString(esc, `<code class="on-mono">$1</code>`)
	esc = boldRe.ReplaceAllString(esc, `<strong>$1</strong>`)
	esc = linkRe.ReplaceAllString(esc, `<a href="$2">$1</a>`)
	return esc
}

// RenderMarkdown compiles an Oniya Markdown UI document (.oniya.md) into standalone HTML.
func RenderMarkdown(src string) string {
	fm, body := splitFrontmatter(src)
	if fm.Title == "" {
		fm.Title = "Oniya Page"
	}
	if fm.CSS == "" {
		if fm.Lite {
			fm.CSS = "/oniya/oniya-lite.css"
		} else {
			fm.CSS = "/oniya/oniya.css"
		}
	}

	var out strings.Builder
	lines := strings.Split(strings.ReplaceAll(body, "\r\n", "\n"), "\n")

	var inList bool
	var openBlocks []string // stack of closing tags for container directives (grid, card, callout)
	closeList := func() {
		if inList {
			out.WriteString("</ul>\n")
			inList = false
		}
	}

	for _, raw := range lines {
		line := strings.TrimSpace(raw)
		if line == "" {
			closeList()
			continue
		}

		// Closing directive fence `:::`
		if line == ":::" {
			closeList()
			if len(openBlocks) > 0 {
				last := openBlocks[len(openBlocks)-1]
				openBlocks = openBlocks[:len(openBlocks)-1]
				out.WriteString(last + "\n")
			}
			continue
		}

		// Component directives `:::name key="val"`
		if strings.HasPrefix(line, ":::") {
			closeList()
			rest := strings.TrimSpace(strings.TrimPrefix(line, ":::"))
			name, attrStr, _ := strings.Cut(rest, " ")
			name = strings.ToLower(strings.TrimSpace(name))
			attrs := parseAttrs(attrStr)

			switch name {
			case "grid", "grid-2", "grid-3", "grid-4":
				out.WriteString(fmt.Sprintf(`<div class="on-%s on-gap-4">`+"\n", name))
				openBlocks = append(openBlocks, "</div>")
			case "card":
				out.WriteString(`<section class="on-card on-stack on-gap-2">` + "\n")
				if t := attrs["title"]; t != "" {
					out.WriteString(fmt.Sprintf(`<h2 class="on-card-title">%s</h2>`+"\n", html.EscapeString(t)))
				}
				if d := attrs["desc"]; d != "" {
					out.WriteString(fmt.Sprintf(`<p class="on-card-desc">%s</p>`+"\n", html.EscapeString(d)))
				}
				openBlocks = append(openBlocks, "</section>")
			case "callout":
				variant := ""
				if v := attrs["variant"]; v != "" {
					variant = fmt.Sprintf(` data-variant="%s"`, html.EscapeString(v))
				}
				out.WriteString(fmt.Sprintf(`<div class="on-callout"%s>`+"\n", variant))
				if t := attrs["title"]; t != "" {
					out.WriteString(fmt.Sprintf(`<span class="on-callout-title">%s</span>`+"\n", html.EscapeString(t)))
				}
				openBlocks = append(openBlocks, "</div>")
			case "alert":
				variant := ""
				if v := attrs["variant"]; v != "" {
					variant = fmt.Sprintf(` data-variant="%s"`, html.EscapeString(v))
				}
				out.WriteString(fmt.Sprintf(`<div class="on-alert"%s>%s</div>`+"\n", variant, inline(attrs["text"])))
			case "stat":
				label := html.EscapeString(attrs["label"])
				val := html.EscapeString(attrs["value"])
				out.WriteString(fmt.Sprintf(`<div class="on-stat"><span class="on-stat-label">%s</span><span class="on-stat-value">%s</span>`, label, val))
				if b := attrs["badge"]; b != "" {
					variant := ""
					if v := attrs["variant"]; v != "" {
						variant = fmt.Sprintf(` data-variant="%s"`, html.EscapeString(v))
					}
					out.WriteString(fmt.Sprintf(`<span class="on-badge"%s>%s</span>`, variant, html.EscapeString(b)))
				}
				out.WriteString("</div>\n")
			case "badge":
				variant := ""
				if v := attrs["variant"]; v != "" {
					variant = fmt.Sprintf(` data-variant="%s"`, html.EscapeString(v))
				}
				out.WriteString(fmt.Sprintf(`<span class="on-badge"%s>%s</span>`+"\n", variant, html.EscapeString(attrs["label"])))
			case "button":
				variant := ""
				if v := attrs["variant"]; v != "" {
					variant = fmt.Sprintf(` data-variant="%s"`, html.EscapeString(v))
				}
				label := html.EscapeString(attrs["label"])
				if href := attrs["href"]; href != "" {
					out.WriteString(fmt.Sprintf(`<a class="on-btn"%s href="%s">%s</a>`+"\n", variant, html.EscapeString(href), label))
				} else {
					out.WriteString(fmt.Sprintf(`<button class="on-btn"%s type="button">%s</button>`+"\n", variant, label))
				}
			case "sep":
				out.WriteString(`<hr class="on-sep" />` + "\n")
			default:
				out.WriteString(fmt.Sprintf("<!-- unknown directive: %s -->\n", html.EscapeString(name)))
			}
			continue
		}

		// Headings
		if strings.HasPrefix(line, "### ") {
			closeList()
			out.WriteString(fmt.Sprintf("<h3>%s</h3>\n", inline(strings.TrimPrefix(line, "### "))))
			continue
		}
		if strings.HasPrefix(line, "## ") {
			closeList()
			out.WriteString(fmt.Sprintf("<h2>%s</h2>\n", inline(strings.TrimPrefix(line, "## "))))
			continue
		}
		if strings.HasPrefix(line, "# ") {
			closeList()
			out.WriteString(fmt.Sprintf(`<h1 style="margin:0;letter-spacing:-0.03em">%s</h1>`+"\n", inline(strings.TrimPrefix(line, "# "))))
			continue
		}

		// Bullet lists
		if strings.HasPrefix(line, "- ") {
			if !inList {
				out.WriteString(`<ul class="on-stack on-gap-1" style="margin:0;padding-left:1.25rem">` + "\n")
				inList = true
			}
			out.WriteString(fmt.Sprintf("<li>%s</li>\n", inline(strings.TrimPrefix(line, "- "))))
			continue
		}

		// Paragraph
		closeList()
		out.WriteString(fmt.Sprintf(`<p class="on-text-sm" style="margin:0">%s</p>`+"\n", inline(line)))
	}

	closeList()
	for i := len(openBlocks) - 1; i >= 0; i-- {
		out.WriteString(openBlocks[i] + "\n")
	}

	htmlAttrs := `lang="en"`
	if fm.Theme == "light" || fm.Theme == "dark" {
		htmlAttrs += fmt.Sprintf(` data-on-theme="%s"`, fm.Theme)
	}
	if fm.Palette != "" && fm.Palette != "zinc" {
		htmlAttrs += fmt.Sprintf(` data-on-palette="%s"`, html.EscapeString(fm.Palette))
	}

	return fmt.Sprintf(`<!doctype html>
<html %s>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>%s</title>
  <link rel="stylesheet" href="%s" />
</head>
<body>
  <main class="on-main on-stack on-gap-6">
%s  </main>
</body>
</html>
`, htmlAttrs, html.EscapeString(fm.Title), html.EscapeString(fm.CSS), out.String())
}

func splitFrontmatter(src string) (Frontmatter, string) {
	var fm Frontmatter
	norm := strings.ReplaceAll(src, "\r\n", "\n")
	if !strings.HasPrefix(norm, "---\n") {
		return fm, norm
	}
	rest := strings.TrimPrefix(norm, "---\n")
	meta, body, ok := strings.Cut(rest, "\n---")
	if !ok {
		return fm, norm
	}
	body = strings.TrimPrefix(body, "\n")
	for _, line := range strings.Split(meta, "\n") {
		k, v, ok := strings.Cut(line, ":")
		if !ok {
			continue
		}
		key := strings.ToLower(strings.TrimSpace(k))
		val := strings.Trim(strings.TrimSpace(v), `"'`)
		switch key {
		case "title":
			fm.Title = val
		case "palette":
			fm.Palette = strings.ToLower(val)
		case "theme":
			fm.Theme = strings.ToLower(val)
		case "css":
			fm.CSS = val
		case "lite":
			fm.Lite = val == "true" || val == "1"
		}
	}
	return fm, body
}

func Run(args []string) error {
	fs := flag.NewFlagSet("render", flag.ContinueOnError)
	outPath := fs.String("o", "", "Output HTML file path (prints to stdout if omitted)")
	cssPath := fs.String("css", "", "Optional stylesheet href override")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if fs.NArg() < 1 {
		return fmt.Errorf("usage: oniya render <file.oniya.md> [-o output.html]")
	}
	data, err := os.ReadFile(fs.Arg(0))
	if err != nil {
		return err
	}
	rendered := RenderMarkdown(string(data))
	if *cssPath != "" {
		rendered = strings.Replace(rendered, `href="/oniya/oniya.css"`, fmt.Sprintf(`href="%s"`, html.EscapeString(*cssPath)), 1)
	}
	if *outPath != "" {
		if err := os.WriteFile(*outPath, []byte(rendered), 0o644); err != nil {
			return err
		}
		fmt.Printf("Rendered %s -> %s\n", fs.Arg(0), *outPath)
		return nil
	}
	fmt.Print(rendered)
	return nil
}
