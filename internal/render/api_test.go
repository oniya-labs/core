package render

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestExtractImportsAndEndpointsWithDefaults(t *testing.T) {
	src := `---
title: Task API
base: /api/v1
auth: bearer
rate: 60
cache: 15
persist: true
---
:::use pkg="nanoid@5" import="{ nanoid }"
:::endpoint method="GET" path="/tasks" store="tasks" summary="List tasks"
:::endpoint method="POST" path="/tasks" store="tasks" required="title" auth="key" rate="10" persist="false"
:::endpoint method="GET" path="/tasks/:id" store="tasks"
`
	imps := ExtractImports(src)
	if len(imps) != 1 || imps[0].Spec != "{ nanoid }" || imps[0].From != "https://unpkg.com/nanoid@5?module" {
		t.Fatalf("unexpected imports: %+v", imps)
	}

	eps := ExtractEndpoints(src)
	if len(eps) != 3 {
		t.Fatalf("expected 3 endpoints, got %d", len(eps))
	}
	if eps[0].Path != "/api/v1/tasks" || eps[0].Auth != "bearer" || eps[0].Rate != 60 || eps[0].Cache != 15 || !eps[0].Persist {
		t.Fatalf("endpoint 0 defaults mismatch: %+v", eps[0])
	}
	if eps[1].Auth != "key" || eps[1].Rate != 10 || eps[1].Persist {
		t.Fatalf("endpoint 1 override mismatch: %+v", eps[1])
	}
	if eps[2].Path != "/api/v1/tasks/:id" {
		t.Fatalf("endpoint 2 path mismatch: %s", eps[2].Path)
	}
}

func TestRenderAPIAndPersist(t *testing.T) {
	src := `---
persist: true
---
:::use pkg="nanoid@5" import="{ nanoid }"
:::endpoint method="GET" path="/api/items" store="items"
:::endpoint method="POST" path="/api/items" store="items" required="name"
`
	js := RenderAPI(src)
	for _, want := range []string{
		`import { nanoid } from "https://unpkg.com/nanoid@5?module";`,
		`_loadStore`,
		`_saveStore`,
		`await _loadStore(key);`,
		`await _saveStore(key);`,
		`export default {`,
		`async fetch(request)`,
	} {
		if !strings.Contains(js, want) {
			t.Errorf("RenderAPI output missing %q", want)
		}
	}
}

func TestRenderOpenAPIAndClient(t *testing.T) {
	src := `---
title: Agent Tasks
base: /api
---
:::endpoint method="GET" path="/tasks" store="tasks" summary="List tasks"
:::endpoint method="POST" path="/tasks" store="tasks" summary="Create task"
:::endpoint method="PATCH" path="/tasks/:id" store="tasks" summary="Update task"
`
	oa := RenderOpenAPI(src)
	var doc map[string]any
	if err := json.Unmarshal([]byte(oa), &doc); err != nil {
		t.Fatalf("invalid OpenAPI JSON: %v", err)
	}
	if doc["openapi"] != "3.1.0" {
		t.Fatalf("unexpected openapi version: %v", doc["openapi"])
	}

	client := RenderClient(src)
	for _, want := range []string{
		`export function createClient`,
		`getTasks:`,
		`createTasks:`,
		`updateTasksById:`,
		`export const api = createClient();`,
	} {
		if !strings.Contains(client, want) {
			t.Errorf("RenderClient output missing %q", want)
		}
	}
}

func TestRenderAPIDBFrontmatter(t *testing.T) {
	md := "---\nbase: /api\npersist: true\ndb: auto\n---\n:::endpoint method=\"GET\" path=\"/items\" store=\"items\"\n"
	js := RenderAPI(md)
	if !strings.Contains(js, "@oniya-labs/ui/db") || !strings.Contains(js, "_getDB") {
		t.Fatalf("expected @oniya-labs/ui/db wiring in RenderAPI output, got:\n%s", js)
	}
}
