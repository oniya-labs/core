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
