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
---

# Revenue Dashboard

:::grid-4
:::stat label="MRR" value="$24,800" badge="+18%" variant="success"
:::stat label="Teams" value="412" badge="+34" variant="accent"
:::

:::callout title="Agent Tip" variant="success"
Compact **Markdown UI** compiles to zero-JS HTML.
:::

:::button label="Create Workspace" variant="primary"
`
	out := RenderMarkdown(src)
	for _, want := range []string{
		`data-on-palette="emerald"`,
		`data-on-theme="dark"`,
		`class="on-grid-4 on-gap-4"`,
		`class="on-stat"`,
		`class="on-callout" data-variant="success"`,
		`<strong>Markdown UI</strong>`,
		`class="on-btn" data-variant="primary"`,
	} {
		if !strings.Contains(out, want) {
			t.Fatalf("expected output to contain %q\ngot:\n%s", want, out)
		}
	}

	issues, err := validate.CheckContent("rendered.html", out)
	if err != nil {
		t.Fatalf("validate error: %v", err)
	}
	if len(issues) != 0 {
		t.Fatalf("expected 0 validation issues, got %+v", issues)
	}
}
