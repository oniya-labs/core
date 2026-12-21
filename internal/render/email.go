package render

import (
	"fmt"
	"html"
	"regexp"
	"strings"
)

var varRe = regexp.MustCompile(`\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}`)

// ApplyVars substitutes {{key}} and dotted {{user.name}} placeholders using data.
// Values are inserted as plain text before Markdown HTML escaping runs.
func ApplyVars(src string, data map[string]any) string {
	if len(data) == 0 {
		return src
	}
	return varRe.ReplaceAllStringFunc(src, func(match string) string {
		m := varRe.FindStringSubmatch(match)
		if len(m) != 2 {
			return match
		}
		if val, ok := lookupPath(data, m[1]); ok {
			return fmt.Sprint(val)
		}
		return match
	})
}

func lookupPath(data map[string]any, dotted string) (any, bool) {
	parts := strings.Split(dotted, ".")
	var cur any = data
	for _, p := range parts {
		m, ok := cur.(map[string]any)
		if !ok {
			return nil, false
		}
		cur, ok = m[p]
		if !ok {
			return nil, false
		}
	}
	return cur, true
}

func resolveEmailAccent(palette string) (bg string, fg string) {
	presets := map[string][2]string{
		"zinc":    {"#18181b", "#ffffff"},
		"blue":    {"#2563eb", "#ffffff"},
		"emerald": {"#059669", "#ffffff"},
		"violet":  {"#7c3aed", "#ffffff"},
		"amber":   {"#d97706", "#0f172a"},
		"rose":    {"#e11d48", "#ffffff"},
	}
	p := strings.ToLower(strings.TrimSpace(palette))
	if pair, ok := presets[p]; ok {
		return pair[0], pair[1]
	}
	s := strings.TrimPrefix(p, "#")
	if len(s) == 3 {
		s = string([]byte{s[0], s[0], s[1], s[1], s[2], s[2]})
	}
	if len(s) == 6 {
		var r, g, b int
		if _, err := fmt.Sscanf(s, "%02x%02x%02x", &r, &g, &b); err == nil {
			text := "#ffffff"
			if (r*299+g*587+b*114)/1000 > 165 {
				text = "#0f172a"
			}
			return "#" + s, text
		}
	}
	return "#18181b", "#ffffff"
}

// RenderEmail compiles .oniya.md into table-safe, inline-styled, script-free HTML
// compatible with Gmail, Outlook, Apple Mail, and any transactional email provider.
func RenderEmail(src string, data map[string]any) string {
	fm, body := splitFrontmatter(ApplyVars(src, data))
	accent, accentFG := resolveEmailAccent(fm.Palette)
	if fm.Title == "" {
		fm.Title = "Oniya Email"
	}

	var out strings.Builder
	var open []string
	for _, raw := range strings.Split(body, "\n") {
		line := strings.TrimSpace(raw)
		if line == "" {
			continue
		}
		if line == ":::" {
			if len(open) > 0 {
				out.WriteString(open[len(open)-1] + "\n")
				open = open[:len(open)-1]
			}
			continue
		}
		if strings.HasPrefix(line, ":::") {
			rest := strings.TrimSpace(strings.TrimPrefix(line, ":::"))
			name, attrStr, _ := strings.Cut(rest, " ")
			attrs := parseAttrs(attrStr)
			switch strings.ToLower(name) {
			case "button":
				href := html.EscapeString(safeURL(attrs["href"]))
				label := html.EscapeString(attrs["label"])
				if label == "" {
					label = "Open"
				}
				out.WriteString(fmt.Sprintf(`<tr><td style="padding:10px 0 18px;"><a href="%s" style="display:inline-block;padding:11px 20px;border-radius:8px;background:%s;color:%s;font-size:14px;font-weight:600;text-decoration:none;">%s</a></td></tr>`+"\n", href, accent, accentFG, label))
			case "callout":
				title := ""
				if t := attrs["title"]; t != "" {
					title = fmt.Sprintf(`<strong style="display:block;margin-bottom:4px;color:#0f172a;">%s</strong>`, html.EscapeString(t))
				}
				out.WriteString(fmt.Sprintf(`<tr><td style="padding:8px 0 16px;"><div style="padding:12px 14px;border-left:3px solid %s;background:#f4f4f5;border-radius:6px;font-size:13px;line-height:1.5;color:#3f3f46;">%s`+"\n", accent, title))
				open = append(open, `</div></td></tr>`)
			case "alert":
				out.WriteString(fmt.Sprintf(`<tr><td style="padding:8px 0 16px;"><div style="padding:12px 14px;border:1px solid #e4e4e7;background:#f4f4f5;border-radius:6px;font-size:13px;line-height:1.5;color:#3f3f46;">%s</div></td></tr>`+"\n", inline(attrs["text"])))
			case "stat":
				out.WriteString(fmt.Sprintf(`<tr><td style="padding:6px 0;"><div style="padding:12px 14px;border:1px solid #e4e4e7;border-radius:8px;"><div style="font-size:12px;color:#71717a;">%s</div><div style="font-size:22px;font-weight:700;color:#0f172a;">%s</div></div></td></tr>`+"\n", html.EscapeString(attrs["label"]), html.EscapeString(attrs["value"])))
			case "image":
				src := html.EscapeString(safeURL(attrs["src"]))
				alt := html.EscapeString(attrs["alt"])
				w := html.EscapeString(attrs["width"])
				wAttr := ""
				if w != "" {
					wAttr = fmt.Sprintf(` width="%s"`, w)
				}
				out.WriteString(fmt.Sprintf(`<tr><td style="padding:0 0 14px;"><img src="%s" alt="%s"%s style="display:block;max-width:100%%;height:auto;border-radius:8px;" /></td></tr>`+"\n", src, alt, wAttr))
			case "sep":
				out.WriteString(`<tr><td style="padding:10px 0;"><hr style="border:0;border-top:1px solid #e4e4e7;margin:0;" /></td></tr>` + "\n")
			}
			continue
		}
		if line == "---" {
			out.WriteString(`<tr><td style="padding:10px 0;"><hr style="border:0;border-top:1px solid #e4e4e7;margin:0;" /></td></tr>` + "\n")
			continue
		}
		if strings.HasPrefix(line, "# ") {
			out.WriteString(fmt.Sprintf(`<tr><td style="padding:0 0 10px;"><h1 style="margin:0;font-size:22px;line-height:1.3;color:#0f172a;">%s</h1></td></tr>`+"\n", inline(strings.TrimPrefix(line, "# "))))
			continue
		}
		if strings.HasPrefix(line, "## ") {
			out.WriteString(fmt.Sprintf(`<tr><td style="padding:6px 0 8px;"><h2 style="margin:0;font-size:17px;line-height:1.35;color:#0f172a;">%s</h2></td></tr>`+"\n", inline(strings.TrimPrefix(line, "## "))))
			continue
		}
		if len(open) > 0 {
			out.WriteString(inline(line) + "\n")
		} else {
			out.WriteString(fmt.Sprintf(`<tr><td style="padding:0 0 12px;font-size:14px;line-height:1.6;color:#3f3f46;">%s</td></tr>`+"\n", inline(line)))
		}
	}
	for i := len(open) - 1; i >= 0; i-- {
		out.WriteString(open[i] + "\n")
	}

	return fmt.Sprintf(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>%s</title>
</head>
<body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0">
    <tr><td align="center">
      <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;padding:28px;">
%s      </table>
    </td></tr>
  </table>
</body>
</html>
`, html.EscapeString(fm.Title), out.String())
}
