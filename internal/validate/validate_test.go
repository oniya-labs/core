package validate

import "testing"

func TestCheckContent(t *testing.T) {
	ok := `<button class="on-btn" data-variant="primary">Save</button><div class="on-stack"></div>`
	issues, err := CheckContent("ok.html", ok)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(issues) != 0 {
		t.Fatalf("expected 0 issues, got %v", issues)
	}

	bad := `<div class="on-card on-hallucinated-widget"></div>`
	issues, err = CheckContent("bad.html", bad)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(issues) != 1 {
		t.Fatalf("expected 1 issue, got %d (%v)", len(issues), issues)
	}
}
