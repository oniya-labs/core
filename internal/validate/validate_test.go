package validate

import "testing"

func TestCheckContent(t *testing.T) {
	ok := `<button class="on-btn" data-variant="primary">Save</button><div class="on-stack"></div><details class="on-tool"><summary class="on-tool-summary">tool</summary><pre class="on-tool-body">{}</pre></details><div class="on-stat"><span class="on-stat-label">MRR</span><span class="on-stat-value">$1k</span></div><input type="checkbox" role="switch" class="on-switch" /><form class="on-prompt"><textarea class="on-prompt-input"></textarea><div class="on-prompt-footer"></div></form><div class="on-accordion"><details class="on-accordion-item"><div class="on-accordion-body"></div></details></div><img src="a.png" alt="" /><table><thead><tr><th scope="col">Name</th></tr></thead></table>`
	issues, err := CheckContent("ok.html", ok)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(issues) != 0 {
		t.Fatalf("expected 0 issues, got %v", issues)
	}

	bad := `<div class="on-card on-hallucinated-widget"></div><button class="on-btn" data-variant="unicorn">X</button><img src="a.png" /><th>Oops</th>`
	issues, err = CheckContent("bad.html", bad)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(issues) != 4 {
		t.Fatalf("expected 4 issues (class, variant, alt, scope), got %d (%+v)", len(issues), issues)
	}
}
