package mock

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestMockAPILifecycle(t *testing.T) {
	h := NewStore().Handler()

	// 1. POST JSON
	req := httptest.NewRequest(http.MethodPost, "/api/contact", bytes.NewBufferString(`{"name":"Alex","email":"alex@example.com"}`))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	// 2. POST HTML form
	form := url.Values{"name": {"Maya"}, "email": {"maya@example.com"}}
	req = httptest.NewRequest(http.MethodPost, "/api/contact", strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for form, got %d", rec.Code)
	}

	// 3. GET list
	req = httptest.NewRequest(http.MethodGet, "/api/contact", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	var out struct {
		Count int `json:"count"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out.Count != 2 {
		t.Fatalf("expected 2 items, got %d", out.Count)
	}

	// 4. DELETE record #1
	req = httptest.NewRequest(http.MethodDelete, "/api/contact/1", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on delete, got %d", rec.Code)
	}
}
