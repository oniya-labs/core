package dev

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestPureGoMarkdownAPIHandler(t *testing.T) {
	tmp := t.TempDir()
	orig, _ := os.Getwd()
	if err := os.Chdir(tmp); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(orig) })

	apiMD := `---
base: /api
persist: true
---
:::endpoint method="GET" path="/items" store="items"
:::endpoint method="GET" path="/items/:id" store="items"
:::endpoint method="POST" path="/items" store="items" schema="title:string!,priority:number"
:::endpoint method="PATCH" path="/items/:id" store="items" schema="title:string,priority:number"
:::endpoint method="DELETE" path="/items/:id" store="items"
`
	if err := os.WriteFile(filepath.Join(tmp, "api.oniya.md"), []byte(apiMD), 0644); err != nil {
		t.Fatal(err)
	}
	t.Setenv("ONIYA_DB", "sqlite")
	t.Setenv("ONIYA_SQLITE_PATH", filepath.Join(tmp, "test.db"))
	t.Setenv("TURSO_DATABASE_URL", "")

	h, driver, count := newMarkdownAPIHandler(&Config{})
	if h == nil || driver != "sqlite" || count != 5 {
		t.Fatalf("unexpected handler result: h=%v driver=%s count=%d", h != nil, driver, count)
	}

	// 1. Validation failure (missing required title)
	reqBad := httptest.NewRequest("POST", "/api/items", bytes.NewBufferString(`{"priority":1}`))
	recBad := httptest.NewRecorder()
	h.ServeHTTP(recBad, reqBad)
	if recBad.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for missing title, got %d", recBad.Code)
	}

	// 2. Create item
	reqCreate := httptest.NewRequest("POST", "/api/items", bytes.NewBufferString(`{"id":"i1","title":"Zero Node","priority":1}`))
	recCreate := httptest.NewRecorder()
	h.ServeHTTP(recCreate, reqCreate)
	if recCreate.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", recCreate.Code, recCreate.Body.String())
	}

	// 3. Search via ?q=
	reqSearch := httptest.NewRequest("GET", "/api/items?q=zero", nil)
	recSearch := httptest.NewRecorder()
	h.ServeHTTP(recSearch, reqSearch)
	if recSearch.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", recSearch.Code)
	}
	var items []map[string]any
	_ = json.Unmarshal(recSearch.Body.Bytes(), &items)
	if len(items) != 1 || items[0]["id"] != "i1" {
		t.Fatalf("expected 1 search match, got %+v", items)
	}

	// 4. Patch & Delete
	reqPatch := httptest.NewRequest("PATCH", "/api/items/i1", bytes.NewBufferString(`{"priority":2}`))
	recPatch := httptest.NewRecorder()
	h.ServeHTTP(recPatch, reqPatch)
	if recPatch.Code != http.StatusOK {
		t.Fatalf("expected 200 on PATCH, got %d", recPatch.Code)
	}

	reqDel := httptest.NewRequest("DELETE", "/api/items/i1", nil)
	recDel := httptest.NewRecorder()
	h.ServeHTTP(recDel, reqDel)
	if recDel.Code != http.StatusOK {
		t.Fatalf("expected 200 on DELETE, got %d", recDel.Code)
	}
}
