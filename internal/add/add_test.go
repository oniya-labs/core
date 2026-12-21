package add

import "testing"

func TestFindComponent(t *testing.T) {
	c, err := FindComponent("button")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if c.Class != "on-btn" {
		t.Fatalf("got class %q, want on-btn", c.Class)
	}

	if _, err := FindComponent("does-not-exist"); err == nil {
		t.Fatal("expected error for unknown component")
	}
}
