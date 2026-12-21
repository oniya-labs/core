package render

import (
	"strings"
	"testing"

	"github.com/oniya-labs/core/internal/validate"
)

func TestRenderMarkdownProducesValidOniyaHTML(t *testing.T) {
	src := `---
title: Revenue Dashboard
palette: emerald
theme: dark
layout: shell
---

:::nav
- [Overview](#overview)
- [Settings](#settings)
:::

# Revenue Dashboard

:::grid-4
:::stat label="MRR" value="$24,800" badge="+18%" variant="success"
:::stat label="Teams" value="412" badge="+34" variant="accent"
:::

| Service | Status |
| --- | --- |
| api | Healthy |

:::form action="/api/contact" method="post"
:::input name="email" label="Email" type="email" placeholder="you@example.com" required="true"
:::switch name="alerts" label="Enable alerts" checked="true"
:::button label="Save" variant="primary" type="submit"
:::

:::progress label="Setup" value="80" max="100"

[Unsafe](javascript:alert(1))
:::button label="Bad Link" href="javascript:alert(1)"
`
	out := RenderMarkdown(src)
	for _, want := range []string{
		`data-on-palette="emerald"`,
		`data-on-theme="dark"`,
		`class="on-shell"`,
		`class="on-sidebar"`,
		`class="on-grid-4 on-gap-4"`,
		`class="on-stat"`,
		`class="on-table"`,
		`<th scope="col">Service</th>`,
		`<td>Healthy</td>`,
		`<form class="on-card on-stack on-gap-4" action="/api/contact" method="post">`,
		`class="on-input"`,
		`class="on-switch"`,
		`class="on-progress"`,
		`src="/oniya/oniya.js"`,
	} {
		if !strings.Contains(out, want) {
			t.Fatalf("expected output to contain %q\ngot:\n%s", want, out)
		}
	}

	if strings.Contains(strings.ToLower(out), "javascript:") {
		t.Fatalf("expected javascript: URLs to be sanitized, got:\n%s", out)
	}

	issues, err := validate.CheckContent("rendered.html", out)
	if err != nil {
		t.Fatalf("validate error: %v", err)
	}
	if len(issues) != 0 {
		t.Fatalf("expected 0 validation issues, got %+v", issues)
	}
}

func TestRenderHexPalette(t *testing.T) {
	dark := RenderMarkdown("---\npalette: \"#0ea5e9\"\n---\n# Hi\n")
	if !strings.Contains(dark, `--on-accent:#0ea5e9;--on-accent-fg:#fff;`) {
		t.Fatalf("expected inline hex palette variables for #0ea5e9, got:\n%s", dark)
	}
	if strings.Contains(dark, `data-on-palette=`) {
		t.Fatalf("did not expect data-on-palette attribute for hex palette, got:\n%s", dark)
	}
	light := RenderMarkdown("---\npalette: #facc15\n---\n# Hi\n")
	if !strings.Contains(light, `--on-accent-fg:#0f172a;`) {
		t.Fatalf("expected dark foreground for bright hex palette #facc15, got:\n%s", light)
	}
	short := RenderMarkdown("---\npalette: #09f\n---\n# Hi\n")
	if !strings.Contains(short, `--on-brand:#0099ff;`) {
		t.Fatalf("expected 3-digit hex expansion for #09f, got:\n%s", short)
	}
}

func TestRenderEmailWithVars(t *testing.T) {
	src := `---
title: Welcome
palette: "#0ea5e9"
---
# Hello {{user.name}}!
Your plan is **{{plan}}**.
:::button label="Open App" href="https://example.com/app"
:::sep
:::callout title="Tip"
Reply anytime.
:::
`
	out := RenderEmail(src, map[string]any{
		"user": map[string]any{"name": "Jordan"},
		"plan": "Pro",
	})
	for _, want := range []string{
		`role="presentation"`,
		`Hello Jordan!`,
		`<strong>Pro</strong>`,
		`background:#0ea5e9`,
		`Open App`,
		`Tip`,
	} {
		if !strings.Contains(out, want) {
			t.Fatalf("expected email output to contain %q\ngot:\n%s", want, out)
		}
	}
	if strings.Contains(out, "<script") {
		t.Fatalf("email output must not contain <script>, got:\n%s", out)
	}
}

func TestRenderInteractiveDirectives(t *testing.T) {
	src := `
:::tabs group="demo" items="One,Two"
:::tabpanel group="demo" id="one" active="true"
First tab
:::
:::tabpanel group="demo" id="two"
Second tab
:::
:::accordion
:::section title="FAQ 1" open="true"
Answer 1
:::
:::
:::modal id="info-dlg" title="Details"
Modal body
:::
:::sheet id="more-sheet" title="More"
Sheet body
:::
:::fab icon="plus" label="Add" open="more-sheet"
`
	out := RenderMarkdown(src)
	for _, want := range []string{
		`class="on-tabs"`,
		`data-on-tabpanel="demo"`,
		`class="on-accordion"`,
		`class="on-dialog"`,
		`class="on-sheet"`,
		`class="on-fab"`,
	} {
		if !strings.Contains(out, want) {
			t.Fatalf("expected output to contain %q\ngot:\n%s", want, out)
		}
	}
}
