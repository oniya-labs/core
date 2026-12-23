package render

import (
	"encoding/json"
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
	Layout  string
	Lite    bool
	CSS     string
	Plugins []string
}

var (
	attrRe       = regexp.MustCompile(`([a-zA-Z0-9_-]+)="([^"]*)"`)
	attrSingleRe = regexp.MustCompile(`([a-zA-Z0-9_-]+)='([^']*)'`)
	boldRe       = regexp.MustCompile(`\*\*([^*]+)\*\*`)
	codeRe       = regexp.MustCompile("`([^`]+)`")
	linkRe       = regexp.MustCompile(`\[([^\]]+)\]\(([^)]+)\)`)
)

func parseAttrs(s string) map[string]string {
	out := map[string]string{}
	for _, m := range attrRe.FindAllStringSubmatch(s, -1) {
		out[m[1]] = m[2]
	}
	for _, m := range attrSingleRe.FindAllStringSubmatch(s, -1) {
		out[m[1]] = m[2]
	}
	return out
}

// safeURL allows only safe navigation schemes and relative paths.
func safeURL(raw string) string {
	u := strings.TrimSpace(raw)
	if u == "" {
		return "#"
	}
	low := strings.ToLower(u)
	if strings.HasPrefix(low, "http://") ||
		strings.HasPrefix(low, "https://") ||
		strings.HasPrefix(low, "mailto:") ||
		strings.HasPrefix(u, "/") ||
		strings.HasPrefix(u, "./") ||
		strings.HasPrefix(u, "../") ||
		strings.HasPrefix(u, "#") {
		return u
	}
	return "#"
}

func inline(s string) string {
	esc := html.EscapeString(s)
	esc = codeRe.ReplaceAllString(esc, `<code class="on-mono">$1</code>`)
	esc = boldRe.ReplaceAllString(esc, `<strong>$1</strong>`)
	esc = linkRe.ReplaceAllStringFunc(esc, func(match string) string {
		m := linkRe.FindStringSubmatch(match)
		if len(m) != 3 {
			return match
		}
		href := html.EscapeString(safeURL(html.UnescapeString(m[2])))
		return fmt.Sprintf(`<a href="%s">%s</a>`, href, m[1])
	})
	return esc
}

func parseTableRow(line string) []string {
	trimmed := strings.Trim(strings.TrimSpace(line), "|")
	parts := strings.Split(trimmed, "|")
	cells := make([]string, 0, len(parts))
	for _, p := range parts {
		cells = append(cells, strings.TrimSpace(p))
	}
	return cells
}

func isSeparatorRow(line string) bool {
	t := strings.Trim(strings.TrimSpace(line), "|")
	if t == "" {
		return false
	}
	for _, r := range t {
		if r != '-' && r != ':' && r != '|' && r != ' ' {
			return false
		}
	}
	return strings.Contains(t, "-")
}

// RenderMarkdown compiles a production Oniya Markdown UI document (.oniya.md) into standalone HTML.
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
	var navOut strings.Builder
	lines := strings.Split(strings.ReplaceAll(body, "\r\n", "\n"), "\n")

	var inList bool
	var inTable bool
	var tableHeaderDone bool
	var inNav bool
	var openBlocks []string
	var needsJS bool

	closeList := func() {
		if inList {
			out.WriteString("</ul>\n")
			inList = false
		}
	}
	closeTable := func() {
		if inTable {
			out.WriteString("</tbody></table></div>\n")
			inTable = false
			tableHeaderDone = false
		}
	}

	for _, raw := range lines {
		line := strings.TrimSpace(raw)
		if line == "" {
			closeList()
			closeTable()
			continue
		}

		// Closing directive fence `:::`
		if line == ":::" {
			closeList()
			closeTable()
			if inNav {
				inNav = false
				continue
			}
			if len(openBlocks) > 0 {
				last := openBlocks[len(openBlocks)-1]
				openBlocks = openBlocks[:len(openBlocks)-1]
				out.WriteString(last + "\n")
			}
			continue
		}

		// Inside :::nav block, collect links for sidebar shell
		if inNav {
			if strings.HasPrefix(line, "- ") {
				navOut.WriteString(inline(strings.TrimPrefix(line, "- ")) + "\n")
			} else {
				navOut.WriteString(inline(line) + "\n")
			}
			continue
		}

		// Markdown pipe tables (works standalone or inside :::table)
		if strings.HasPrefix(line, "|") && strings.HasSuffix(line, "|") {
			closeList()
			if isSeparatorRow(line) {
				continue
			}
			cells := parseTableRow(line)
			if !inTable {
				out.WriteString(`<div class="on-table-wrap"><table class="on-table"><thead><tr>` + "\n")
				for _, c := range cells {
					out.WriteString(fmt.Sprintf(`<th scope="col">%s</th>`, inline(c)))
				}
				out.WriteString("\n</tr></thead><tbody>\n")
				inTable = true
				tableHeaderDone = true
				continue
			}
			if tableHeaderDone {
				out.WriteString("<tr>")
				for _, c := range cells {
					out.WriteString(fmt.Sprintf(`<td>%s</td>`, inline(c)))
				}
				out.WriteString("</tr>\n")
			}
			continue
		} else if inTable {
			closeTable()
		}

		// Component directives `:::name key="val"`
		if strings.HasPrefix(line, ":::") {
			closeList()
			rest := strings.TrimSpace(strings.TrimPrefix(line, ":::"))
			name, attrStr, _ := strings.Cut(rest, " ")
			name = strings.ToLower(strings.TrimSpace(name))
			attrs := parseAttrs(attrStr)

			switch name {
			case "nav":
				inNav = true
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
			case "collapse":
				openAttr := ""
				if v, ok := attrs["open"]; ok && (v == "true" || v == "") {
					openAttr = " open"
				}
				title := attrs["title"]
				if title == "" {
					title = "Details"
				}
				out.WriteString(fmt.Sprintf(`<details class="on-collapse"%s><summary>%s</summary><div class="on-collapse-body on-stack on-gap-3">`+"\n", openAttr, html.EscapeString(title)))
				openBlocks = append(openBlocks, "</div></details>")
			case "dialog":
				idAttr := ""
				if attrs["id"] != "" {
					idAttr = fmt.Sprintf(` id="%s"`, html.EscapeString(attrs["id"]))
				}
				title := attrs["title"]
				if title == "" {
					title = "Details"
				}
				out.WriteString(fmt.Sprintf(`<dialog class="on-dialog"%s style="max-width:36rem;width:calc(100vw - 2rem)"><div class="on-stack on-gap-3"><div class="on-between"><strong class="on-text-lg">%s</strong><button class="on-btn" data-size="sm" data-variant="ghost" type="button" onclick="this.closest('dialog').close()" aria-label="Close"><i class="on-icon on-icon-x" aria-hidden="true"></i></button></div>`+"\n", idAttr, html.EscapeString(title)))
				openBlocks = append(openBlocks, "</div></dialog>")
			case "form":
				action := html.EscapeString(safeURL(attrs["action"]))
				method := strings.ToLower(attrs["method"])
				if method != "get" {
					method = "post"
				}
				out.WriteString(fmt.Sprintf(`<form class="on-card on-stack on-gap-4" action="%s" method="%s">`+"\n", action, method))
				openBlocks = append(openBlocks, "</form>")
			case "input":
				id := html.EscapeString(attrs["id"])
				if id == "" {
					id = html.EscapeString(attrs["name"])
				}
				typ := html.EscapeString(attrs["type"])
				if typ == "" {
					typ = "text"
				}
				label := html.EscapeString(attrs["label"])
				ph := html.EscapeString(attrs["placeholder"])
				nameAttr := html.EscapeString(attrs["name"])
				req := ""
				if attrs["required"] == "true" {
					req = " required"
				}
				out.WriteString(fmt.Sprintf(`<div class="on-field"><label class="on-label" for="%s">%s</label><input id="%s" name="%s" class="on-input" type="%s" placeholder="%s"%s /></div>`+"\n", id, label, id, nameAttr, typ, ph, req))
			case "textarea":
				id := html.EscapeString(attrs["id"])
				if id == "" {
					id = html.EscapeString(attrs["name"])
				}
				out.WriteString(fmt.Sprintf(`<div class="on-field"><label class="on-label" for="%s">%s</label><textarea id="%s" name="%s" class="on-textarea" placeholder="%s"></textarea></div>`+"\n", id, html.EscapeString(attrs["label"]), id, html.EscapeString(attrs["name"]), html.EscapeString(attrs["placeholder"])))
			case "switch":
				checked := ""
				if attrs["checked"] == "true" {
					checked = " checked"
				}
				swId := ""
				if attrs["id"] != "" {
					swId = fmt.Sprintf(` id="%s"`, html.EscapeString(attrs["id"]))
				}
				out.WriteString(fmt.Sprintf(`<label class="on-between on-text-xs" style="cursor:pointer;padding:0.15rem 0.25rem"><span class="on-muted">%s</span><input%s type="checkbox" role="switch" class="on-switch" name="%s"%s /></label>`+"\n", html.EscapeString(attrs["label"]), swId, html.EscapeString(attrs["name"]), checked))
			case "shell":
				idAttr := ""
				if attrs["id"] != "" {
					idAttr = fmt.Sprintf(` id="%s"`, html.EscapeString(attrs["id"]))
				}
				out.WriteString(fmt.Sprintf(`<div class="app-shell"%s>`+"\n", idAttr))
				openBlocks = append(openBlocks, "</div>")
			case "sidebar":
				idAttr := ""
				if attrs["id"] != "" {
					idAttr = fmt.Sprintf(` id="%s"`, html.EscapeString(attrs["id"]))
				}
				out.WriteString(fmt.Sprintf(`<aside class="app-sidebar"%s>`+"\n", idAttr))
				openBlocks = append(openBlocks, "</aside>")
			case "drawer":
				idAttr := ""
				if attrs["id"] != "" {
					idAttr = fmt.Sprintf(` id="%s"`, html.EscapeString(attrs["id"]))
				}
				out.WriteString(fmt.Sprintf(`<div class="sb-drawer"%s>`+"\n", idAttr))
				openBlocks = append(openBlocks, "</div>")
			case "router-view":
				rvId := attrs["id"]
				if rvId == "" {
					rvId = "router-view"
				}
				out.WriteString(fmt.Sprintf(`<div class="app-content"><main id="%s" class="app-main"></main></div>`+"\n", html.EscapeString(rvId)))
			case "progress":
				val := html.EscapeString(attrs["value"])
				if val == "" {
					val = "0"
				}
				max := html.EscapeString(attrs["max"])
				if max == "" {
					max = "100"
				}
				label := html.EscapeString(attrs["label"])
				out.WriteString(fmt.Sprintf(`<div class="on-stack on-gap-1"><div class="on-between on-text-xs"><span>%s</span><span class="on-mono">%s%%</span></div><progress class="on-progress" value="%s" max="%s" aria-label="%s">%s%%</progress></div>`+"\n", label, val, val, max, label, val))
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
			case "icon":
				iconName := strings.ToLower(strings.TrimSpace(attrs["name"]))
				if iconName != "" {
					var styles []string
					if c := strings.TrimSpace(attrs["color"]); c != "" {
						styles = append(styles, "color:"+html.EscapeString(c))
					}
					if sz := strings.TrimSpace(attrs["size"]); sz != "" {
						styles = append(styles, "--on-icon-size:"+html.EscapeString(sz))
					}
					styleAttr := ""
					if len(styles) > 0 {
						styleAttr = fmt.Sprintf(` style="%s"`, strings.Join(styles, ";"))
					}
					out.WriteString(fmt.Sprintf(`<i class="on-icon on-icon-%s"%s aria-hidden="true"></i>`+"\n", html.EscapeString(iconName), styleAttr))
				}
			case "appbar":
				out.WriteString(fmt.Sprintf(`<header class="on-appbar" style="position:static;border:1px solid var(--on-border);border-radius:var(--on-radius-md)"><span class="on-m-back" aria-hidden="true"><i class="on-icon on-icon-menu"></i></span><h2 class="on-appbar-title">%s</h2><span class="on-m-back" aria-hidden="true"><i class="on-icon on-icon-bell"></i></span></header>`+"\n", html.EscapeString(attrs["title"])))
			case "search":
				ph := attrs["placeholder"]
				if ph == "" {
					ph = "Search..."
				}
				out.WriteString(fmt.Sprintf(`<label class="on-m-search"><i class="on-icon on-icon-search on-muted" aria-hidden="true"></i><input type="search" placeholder="%s" aria-label="%s" /></label>`+"\n", html.EscapeString(ph), html.EscapeString(ph)))
			case "segmented":
				needsJS = true
				items := strings.Split(attrs["items"], ",")
				out.WriteString(`<div class="on-m-segmented" role="group">` + "\n")
				for idx, it := range items {
					label := strings.TrimSpace(it)
					if label == "" {
						continue
					}
					pressed := "false"
					if idx == 0 {
						pressed = "true"
					}
					out.WriteString(fmt.Sprintf(`<button type="button" aria-pressed="%s">%s</button>`, pressed, html.EscapeString(label)))
				}
				out.WriteString("\n</div>\n")
			case "list":
				out.WriteString(`<div class="on-list">` + "\n")
				openBlocks = append(openBlocks, "</div>")
			case "item":
				ic := strings.ToLower(strings.TrimSpace(attrs["icon"]))
				icHTML := ""
				if ic != "" {
					icHTML = fmt.Sprintf(`<i class="on-icon on-icon-%s" aria-hidden="true"></i>`, html.EscapeString(ic))
				}
				sub := ""
				if s := attrs["sub"]; s != "" {
					sub = fmt.Sprintf(`<span class="on-m-tile-sub">%s</span>`, html.EscapeString(s))
				}
				out.WriteString(fmt.Sprintf(`<button class="on-list-item" type="button"><span class="on-row">%s<span class="on-m-tile-body"><span class="on-m-tile-title">%s</span>%s</span></span><i class="on-icon on-icon-chevron-right on-muted" aria-hidden="true"></i></button>`+"\n", icHTML, html.EscapeString(attrs["title"]), sub))
			case "toggle":
				checked := ""
				if attrs["checked"] == "true" || attrs["checked"] == "1" {
					checked = " checked"
				}
				sub := ""
				if s := attrs["sub"]; s != "" {
					sub = fmt.Sprintf(`<span class="on-text-xs on-muted">%s</span>`, html.EscapeString(s))
				}
				out.WriteString(fmt.Sprintf(`<label class="on-m-toggle"><div class="on-stack" style="gap:0.1rem"><strong class="on-text-sm">%s</strong>%s</div><input type="checkbox" role="switch" class="on-switch"%s /></label>`+"\n", html.EscapeString(attrs["label"]), sub, checked))
			case "spinner":
				lbl := attrs["label"]
				if lbl == "" {
					lbl = "Loading..."
				}
				out.WriteString(fmt.Sprintf(`<div class="on-row" style="gap:0.75rem"><span class="on-m-spinner" role="status" aria-label="%s"></span><span class="on-text-sm on-muted">%s</span></div>`+"\n", html.EscapeString(lbl), html.EscapeString(lbl)))
			case "timeline":
				out.WriteString(`<div class="on-m-timeline">` + "\n")
				openBlocks = append(openBlocks, "</div>")
			case "event":
				out.WriteString(fmt.Sprintf(`<div class="on-m-event"><strong>%s</strong><span class="on-text-xs on-muted">%s</span></div>`+"\n", html.EscapeString(attrs["title"]), html.EscapeString(attrs["time"])))
			case "tabbar":
				needsJS = true
				out.WriteString(`<nav class="on-tabbar" aria-label="Mobile navigation" style="position:static;border:1px solid var(--on-border);border-radius:var(--on-radius-md)">` + "\n")
				openBlocks = append(openBlocks, "</nav>")
			case "tab":
				ic := strings.ToLower(strings.TrimSpace(attrs["icon"]))
				cur := ""
				if attrs["active"] == "true" || attrs["active"] == "1" {
					cur = ` aria-current="page"`
				}
				out.WriteString(fmt.Sprintf(`<a class="on-tabbar-item" href="#"%s><i class="on-icon on-icon-%s" aria-hidden="true"></i><span>%s</span></a>`+"\n", cur, html.EscapeString(ic), html.EscapeString(attrs["label"])))
			case "tabs":
				needsJS = true
				grp := attrs["group"]
				if grp == "" {
					grp = "mdtabs"
				}
				items := strings.Split(attrs["items"], ",")
				out.WriteString(`<div class="on-tabs" role="tablist">` + "\n")
				for idx, it := range items {
					label := strings.TrimSpace(it)
					if label == "" {
						continue
					}
					sel := "false"
					if idx == 0 {
						sel = "true"
					}
					slug := strings.ToLower(strings.ReplaceAll(label, " ", "-"))
					out.WriteString(fmt.Sprintf(`<button class="on-tab" role="tab" aria-selected="%s" data-on-group="%s" data-on-panel="%s-%s" type="button">%s</button>`, sel, html.EscapeString(grp), html.EscapeString(grp), html.EscapeString(slug), html.EscapeString(label)))
				}
				out.WriteString("\n</div>\n")
			case "tabpanel":
				grp := attrs["group"]
				if grp == "" {
					grp = "mdtabs"
				}
				id := strings.ToLower(strings.ReplaceAll(strings.TrimSpace(attrs["id"]), " ", "-"))
				hid := " hidden"
				if attrs["active"] == "true" || attrs["active"] == "1" {
					hid = ""
				}
				out.WriteString(fmt.Sprintf(`<div id="%s-%s" data-on-tabpanel="%s"%s class="on-stack on-gap-2">`+"\n", html.EscapeString(grp), html.EscapeString(id), html.EscapeString(grp), hid))
				openBlocks = append(openBlocks, "</div>")
			case "accordion":
				out.WriteString(`<div class="on-accordion">` + "\n")
				openBlocks = append(openBlocks, "</div>")
			case "section":
				op := ""
				if attrs["open"] == "true" || attrs["open"] == "1" {
					op = " open"
				}
				out.WriteString(fmt.Sprintf(`<details class="on-accordion-item"%s><summary>%s</summary><div class="on-accordion-body">`+"\n", op, html.EscapeString(attrs["title"])))
				openBlocks = append(openBlocks, "</div></details>")
			case "modal":
				needsJS = true
				id := html.EscapeString(attrs["id"])
				if id == "" {
					id = "md-modal"
				}
				out.WriteString(fmt.Sprintf(`<dialog id="%s" class="on-dialog" aria-label="%s">`+"\n", id, html.EscapeString(attrs["title"])))
				if t := attrs["title"]; t != "" {
					out.WriteString(fmt.Sprintf(`<h3 class="on-card-title">%s</h3>`+"\n", html.EscapeString(t)))
				}
				openBlocks = append(openBlocks, `<div class="on-row" style="justify-content:flex-end;margin-top:1rem"><button class="on-btn" data-on-close type="button">Close</button></div></dialog>`)
			case "sheet":
				needsJS = true
				id := html.EscapeString(attrs["id"])
				if id == "" {
					id = "md-sheet"
				}
				out.WriteString(fmt.Sprintf(`<dialog id="%s" class="on-sheet" aria-label="%s"><div class="on-sheet-handle"></div>`+"\n", id, html.EscapeString(attrs["title"])))
				if t := attrs["title"]; t != "" {
					out.WriteString(fmt.Sprintf(`<strong style="display:block;margin-bottom:0.5rem">%s</strong>`+"\n", html.EscapeString(t)))
				}
				openBlocks = append(openBlocks, `</dialog>`)
			case "fab":
				needsJS = true
				ic := strings.ToLower(strings.TrimSpace(attrs["icon"]))
				if ic == "" {
					ic = "plus"
				}
				lbl := html.EscapeString(attrs["label"])
				if lbl == "" {
					lbl = "Action"
				}
				open := ""
				if target := strings.TrimSpace(attrs["open"]); target != "" {
					open = fmt.Sprintf(` data-on-open="%s"`, html.EscapeString(target))
				}
				out.WriteString(fmt.Sprintf(`<button class="on-fab" type="button" aria-label="%s"%s><i class="on-icon on-icon-%s" aria-hidden="true"></i></button>`+"\n", lbl, open, html.EscapeString(ic)))
			case "image":
				src := html.EscapeString(safeURL(attrs["src"]))
				alt := html.EscapeString(attrs["alt"])
				w := html.EscapeString(attrs["width"])
				wAttr := ""
				if w != "" {
					wAttr = fmt.Sprintf(` width="%s"`, w)
				}
				out.WriteString(fmt.Sprintf(`<img src="%s" alt="%s"%s class="on-rounded-md" style="max-width:100%%;height:auto;display:block" />`+"\n", src, alt, wAttr))
			case "box":
				cls := "on-stack on-gap-2"
				if anim := strings.TrimSpace(attrs["animation"]); anim != "" {
					cls += " " + html.EscapeString(anim)
				}
				if extra := strings.TrimSpace(attrs["class"]); extra != "" {
					cls += " " + html.EscapeString(extra)
				}
				var st []string
				if c := strings.TrimSpace(attrs["color"]); c != "" {
					st = append(st, "color:"+html.EscapeString(c))
				}
				if bg := strings.TrimSpace(attrs["bg"]); bg != "" {
					st = append(st, "background:"+html.EscapeString(bg))
				}
				if sz := strings.TrimSpace(attrs["size"]); sz != "" {
					st = append(st, "font-size:"+html.EscapeString(sz))
				}
				styleAttr := ""
				if len(st) > 0 {
					styleAttr = fmt.Sprintf(` style="%s"`, strings.Join(st, ";"))
				}
				out.WriteString(fmt.Sprintf(`<div class="%s"%s>`+"\n", cls, styleAttr))
				openBlocks = append(openBlocks, "</div>")
			case "button":
				variant := ""
				if v := attrs["variant"]; v != "" {
					variant = fmt.Sprintf(` data-variant="%s"`, html.EscapeString(v))
				}
				btnType := html.EscapeString(attrs["type"])
				if btnType == "" {
					btnType = "button"
				}
				label := html.EscapeString(attrs["label"])
				if href := attrs["href"]; href != "" {
					out.WriteString(fmt.Sprintf(`<a class="on-btn"%s href="%s">%s</a>`+"\n", variant, html.EscapeString(safeURL(href)), label))
				} else {
					out.WriteString(fmt.Sprintf(`<button class="on-btn"%s type="%s">%s</button>`+"\n", variant, btnType, label))
				}
			case "theme-toggle":
				needsJS = true
				out.WriteString(`<button class="on-btn" data-size="sm" data-on-theme-toggle type="button">Theme</button>` + "\n")
			case "sep":
				out.WriteString(`<hr class="on-sep" />` + "\n")
			case "endpoint", "use":
				// Handled by RenderAPI() (--api); omitted from HTML body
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
	closeTable()
	for i := len(openBlocks) - 1; i >= 0; i-- {
		out.WriteString(openBlocks[i] + "\n")
	}

	htmlAttrs := `lang="en"`
	if fm.Theme == "light" || fm.Theme == "dark" {
		htmlAttrs += fmt.Sprintf(` data-on-theme="%s"`, fm.Theme)
	}
	if fm.Palette != "" && fm.Palette != "zinc" {
		if style := hexPaletteStyle(fm.Palette); style != "" {
			htmlAttrs += fmt.Sprintf(` style="%s"`, style)
		} else {
			htmlAttrs += fmt.Sprintf(` data-on-palette="%s"`, html.EscapeString(fm.Palette))
		}
	}

	scriptTag := ""
	if needsJS || fm.Layout == "shell" {
		scriptTag = "\n  <script src=\"/oniya/oniya.js\" defer></script>"
	}
	for _, p := range fm.Plugins {
		scriptTag += fmt.Sprintf("\n  <script src=\"/oniya/oniya-%s.js\" defer></script>", html.EscapeString(p))
	}

	var bodyHTML string
	if fm.Layout == "shell" {
		navLinks := strings.TrimSpace(navOut.String())
		if navLinks == "" {
			navLinks = `<a href="#">Overview</a>`
		}
		bodyHTML = fmt.Sprintf(`  <div class="on-shell">
    <aside class="on-sidebar">
      <nav aria-label="Main" class="on-stack on-gap-4">
        <strong>%s</strong>
        <div class="on-stack on-gap-1">
%s
        </div>
        <button class="on-btn" data-size="sm" data-on-theme-toggle type="button">Theme</button>
      </nav>
    </aside>
    <main class="on-main on-stack on-gap-6">
%s    </main>
  </div>`, html.EscapeString(fm.Title), navLinks, out.String())
	} else {
		bodyHTML = fmt.Sprintf(`  <main class="on-main on-stack on-gap-6">
%s  </main>`, out.String())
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
%s%s
</body>
</html>
`, htmlAttrs, html.EscapeString(fm.Title), html.EscapeString(fm.CSS), bodyHTML, scriptTag)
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
		case "layout":
			fm.Layout = strings.ToLower(val)
		case "css":
			fm.CSS = val
		case "lite":
			fm.Lite = val == "true" || val == "1"
		case "plugins":
			for _, item := range strings.Split(strings.Trim(val, "[]"), ",") {
				p := strings.ToLower(strings.Trim(strings.TrimSpace(item), `"'`))
				p = strings.TrimSuffix(strings.TrimPrefix(p, "oniya-"), ".js")
				if p != "" {
					fm.Plugins = append(fm.Plugins, p)
				}
			}
		}
	}
	return fm, body
}

func hexPaletteStyle(val string) string {
	s := strings.TrimPrefix(strings.TrimSpace(val), "#")
	if len(s) == 3 {
		s = string([]byte{s[0], s[0], s[1], s[1], s[2], s[2]})
	}
	if len(s) != 6 {
		return ""
	}
	var rgb [3]int
	for i := 0; i < 3; i++ {
		var v int
		if _, err := fmt.Sscanf(s[i*2:i*2+2], "%x", &v); err != nil {
			return ""
		}
		rgb[i] = v
	}
	hex := fmt.Sprintf("#%02x%02x%02x", rgb[0], rgb[1], rgb[2])
	hover := fmt.Sprintf("#%02x%02x%02x", rgb[0]*88/100, rgb[1]*88/100, rgb[2]*88/100)
	fg := "#fff"
	if (rgb[0]*299+rgb[1]*587+rgb[2]*114)/1000 > 165 {
		fg = "#0f172a"
	}
	return fmt.Sprintf("--on-brand:%s;--on-accent:%s;--on-accent-fg:%s;--on-accent-hover:%s;", hex, hex, fg, hover)
}

func Run(args []string) error {
	fs := flag.NewFlagSet("render", flag.ContinueOnError)
	outPath := fs.String("o", "", "Output HTML file path (prints to stdout if omitted)")
	apiPath := fs.String("api", "", "Optional output path for compiled universal api.js from :::endpoint directives")
	clientPath := fs.String("client", "", "Optional output path for generated client.js helper")
	openapiPath := fs.String("openapi", "", "Optional output path for generated OpenAPI 3.1 JSON")
	cssPath := fs.String("css", "", "Optional stylesheet href override")
	dataPath := fs.String("data", "", "Optional JSON file for {{var}} template substitution")
	emailMode := fs.Bool("email", false, "Emit table-safe, inline-styled HTML email (no <script>)")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if fs.NArg() < 1 {
		return fmt.Errorf("usage: oniya render [-o output.html] [--api api.js] [--client client.js] [--openapi openapi.json] [--data vars.json] [--email] <file.oniya.md>")
	}
	raw, err := os.ReadFile(fs.Arg(0))
	if err != nil {
		return err
	}
	var vars map[string]any
	if *dataPath != "" {
		jsonBytes, err := os.ReadFile(*dataPath)
		if err != nil {
			return err
		}
		if err := json.Unmarshal(jsonBytes, &vars); err != nil {
			return fmt.Errorf("invalid --data JSON: %w", err)
		}
	}
	src := ApplyVars(string(raw), vars)
	if *apiPath != "" {
		apiJS := RenderAPI(src)
		if err := os.WriteFile(*apiPath, []byte(apiJS), 0o644); err != nil {
			return err
		}
		fmt.Printf("Rendered API %s -> %s\n", fs.Arg(0), *apiPath)
	}
	if *clientPath != "" {
		clientJS := RenderClient(src)
		if err := os.WriteFile(*clientPath, []byte(clientJS), 0o644); err != nil {
			return err
		}
		fmt.Printf("Rendered Client %s -> %s\n", fs.Arg(0), *clientPath)
	}
	if *openapiPath != "" {
		oaJSON := RenderOpenAPI(src)
		if err := os.WriteFile(*openapiPath, []byte(oaJSON), 0o644); err != nil {
			return err
		}
		fmt.Printf("Rendered OpenAPI %s -> %s\n", fs.Arg(0), *openapiPath)
	}
	if (*apiPath != "" || *clientPath != "" || *openapiPath != "") && *outPath == "" && !*emailMode {
		return nil
	}
	var rendered string
	if *emailMode {
		rendered = RenderEmail(src, nil)
	} else {
		rendered = RenderMarkdown(src)
		if *cssPath != "" {
			rendered = strings.Replace(rendered, `href="/oniya/oniya.css"`, fmt.Sprintf(`href="%s"`, html.EscapeString(*cssPath)), 1)
		}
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
