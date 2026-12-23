package mcp

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"regexp"
	"strings"

	embedassets "github.com/oniya-labs/core/embed"
	"github.com/oniya-labs/core/internal/add"
	"github.com/oniya-labs/core/internal/promptcmd"
	"github.com/oniya-labs/core/internal/render"
	"github.com/oniya-labs/core/internal/validate"
)

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type toolCallParams struct {
	Name      string         `json:"name"`
	Arguments map[string]any `json:"arguments"`
}

func RunStdio(version string) error {
	scanner := bufio.NewScanner(os.Stdin)
	scanner.Buffer(make([]byte, 0, 64*1024), 4*1024*1024)
	enc := json.NewEncoder(os.Stdout)

	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}
		var req rpcRequest
		if err := json.Unmarshal([]byte(line), &req); err != nil {
			_ = enc.Encode(rpcResponse{
				JSONRPC: "2.0",
				Error:   &rpcError{Code: -32700, Message: "parse error"},
			})
			continue
		}

		// Ignore notifications without an id
		if len(req.ID) == 0 || string(req.ID) == "null" {
			continue
		}

		resp := handle(req, version)
		if err := enc.Encode(resp); err != nil {
			return err
		}
	}
	return scanner.Err()
}

func handle(req rpcRequest, version string) rpcResponse {
	switch req.Method {
	case "initialize":
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"protocolVersion": "2024-11-05",
				"capabilities": map[string]any{
					"tools":     map[string]any{},
					"resources": map[string]any{},
				},
				"serverInfo": map[string]any{"name": "oniya-mcp", "version": version},
			},
		}
	case "resources/list":
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"resources": []map[string]any{
					{
						"uri":         "ui://oniya/preview/default",
						"name":        "Oniya UI Live Preview",
						"description": "Default mcp-ui HTML live preview rendered with embedded Oniya CSS.",
						"mimeType":    "text/html",
					},
					{
						"uri":         "oniya://manifest",
						"name":        "Oniya Component Manifest",
						"description": "Machine-readable core component manifest JSON.",
						"mimeType":    "application/json",
					},
					{
						"uri":         "oniya://tokens",
						"name":        "Oniya Design Tokens",
						"description": "OKLCH semantic design tokens JSON.",
						"mimeType":    "application/json",
					},
				},
			},
		}
	case "resources/read":
		var p struct {
			URI string `json:"uri"`
		}
		if err := json.Unmarshal(req.Params, &p); err != nil {
			return rpcResponse{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: -32602, Message: "invalid params"}}
		}
		mime, text, err := readResource(p.URI)
		if err != nil {
			return rpcResponse{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: -32002, Message: err.Error()}}
		}
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"contents": []map[string]any{
					{"uri": p.URI, "mimeType": mime, "text": text},
				},
			},
		}
	case "tools/list":
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"tools": []map[string]any{
					{
						"name":        "get_manifest",
						"description": "Return the full Oniya UI component & pattern manifest JSON.",
						"inputSchema": map[string]any{"type": "object", "properties": map[string]any{}},
					},
					{
						"name":        "get_tokens",
						"description": "Return Oniya OKLCH semantic design tokens JSON.",
						"inputSchema": map[string]any{"type": "object", "properties": map[string]any{}},
					},
					{
						"name":        "get_plugins",
						"description": "Return all Oniya opt-in JS plugins (charts, table, qr, editor, markdown, upload, crop, split, etc.) with CDN URLs and summaries.",
						"inputSchema": map[string]any{"type": "object", "properties": map[string]any{}},
					},
					{
						"name":        "get_css",
						"description": "Return Oniya CSS ('full', 'lite', or 'theme' for Tailwind v4).",
						"inputSchema": map[string]any{
							"type": "object",
							"properties": map[string]any{
								"variant": map[string]any{"type": "string", "enum": []string{"full", "lite", "theme"}},
							},
						},
					},
					{
						"name":        "validate_ui",
						"description": "Validate HTML/JSX markup for unknown Oniya on-* classes.",
						"inputSchema": map[string]any{
							"type":       "object",
							"required":   []string{"markup"},
							"properties": map[string]any{"markup": map[string]any{"type": "string"}},
						},
					},
					{
						"name":        "fix_ui",
						"description": "Auto-repair common Oniya HTML issues (invalid on-alert variants, missing th scope, missing img alt) and return fixed markup + remaining issues.",
						"inputSchema": map[string]any{
							"type":       "object",
							"required":   []string{"markup"},
							"properties": map[string]any{"markup": map[string]any{"type": "string"}},
						},
					},
					{
						"name":        "render_md",
						"description": "Compile compact Oniya Markdown UI (.oniya.md) into standalone zero-JS Oniya HTML.",
						"inputSchema": map[string]any{
							"type":       "object",
							"required":   []string{"markdown"},
							"properties": map[string]any{"markdown": map[string]any{"type": "string"}},
						},
					},
					{
						"name":        "render_api",
						"description": "Compile :::endpoint directives from api.oniya.md into universal fetch(request) api.js + OpenAPI 3.1 JSON.",
						"inputSchema": map[string]any{
							"type":       "object",
							"required":   []string{"markdown"},
							"properties": map[string]any{"markdown": map[string]any{"type": "string"}},
						},
					},
					{
						"name":        "preview_ui",
						"description": "Return an mcp-ui HTML resource preview compiled from .oniya.md markdown.",
						"inputSchema": map[string]any{
							"type":       "object",
							"required":   []string{"markdown"},
							"properties": map[string]any{"markdown": map[string]any{"type": "string"}},
						},
					},
					{
						"name":        "build_prompt",
						"description": "Generate a grounded, project-aware coding-agent prompt from Oniya manifests and project config.",
						"inputSchema": map[string]any{
							"type":     "object",
							"required": []string{"task"},
							"properties": map[string]any{
								"task":     map[string]any{"type": "string"},
								"ui":       map[string]any{"type": "string"},
								"preset":   map[string]any{"type": "string"},
								"db":       map[string]any{"type": "string"},
								"platform": map[string]any{"type": "string"},
								"mobile":   map[string]any{"type": "boolean"},
								"wasm":     map[string]any{"type": "boolean"},
							},
						},
					},
				},
			},
		}
	case "tools/call":
		var p toolCallParams
		if err := json.Unmarshal(req.Params, &p); err != nil {
			return rpcResponse{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: -32602, Message: "invalid params"}}
		}
		if p.Name == "build_prompt" {
			str := func(k string) string { v, _ := p.Arguments[k].(string); return v }
			boolv := func(k string) bool { v, _ := p.Arguments[k].(bool); return v }
			prompt := promptcmd.Build(promptcmd.Options{
				Task:           str("task"),
				UI:             str("ui"),
				Preset:         str("preset"),
				DB:             str("db"),
				Platform:       str("platform"),
				Mobile:         boolv("mobile"),
				Wasm:           boolv("wasm"),
				IncludeProject: true,
			})
			return rpcResponse{
				JSONRPC: "2.0",
				ID:      req.ID,
				Result: map[string]any{
					"content": []map[string]any{{"type": "text", "text": prompt}},
				},
			}
		}
		if p.Name == "preview_ui" {
			md, _ := p.Arguments["markdown"].(string)
			html := render.RenderMarkdown(md)
			return rpcResponse{
				JSONRPC: "2.0",
				ID:      req.ID,
				Result: map[string]any{
					"content": []map[string]any{
						{
							"type": "resource",
							"resource": map[string]any{
								"uri":      "ui://oniya/preview",
								"mimeType": "text/html",
								"text":     html,
							},
						},
					},
				},
			}
		}
		text, err := callTool(p)
		if err != nil {
			return rpcResponse{
				JSONRPC: "2.0",
				ID:      req.ID,
				Result: map[string]any{
					"isError": true,
					"content": []map[string]any{{"type": "text", "text": err.Error()}},
				},
			}
		}
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"content": []map[string]any{{"type": "text", "text": text}},
			},
		}
	default:
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Error:   &rpcError{Code: -32601, Message: fmt.Sprintf("method not found: %s", req.Method)},
		}
	}
}

func callTool(p toolCallParams) (string, error) {
	switch p.Name {
	case "get_manifest":
		b, err := embedassets.FS.ReadFile("manifest.json")
		return string(b), err
	case "get_tokens":
		b, err := embedassets.FS.ReadFile("tokens.json")
		return string(b), err
	case "get_plugins":
		type item struct {
			Name    string `json:"name"`
			File    string `json:"file"`
			CDN     string `json:"cdn"`
			CLI     string `json:"cli"`
			Summary string `json:"summary"`
		}
		var out []item
		for _, pl := range add.KnownPlugins {
			out = append(out, item{
				Name:    pl.Name,
				File:    pl.File,
				CDN:     "https://unpkg.com/@oniya-labs/ui/" + pl.File,
				CLI:     "oniya add " + pl.Name,
				Summary: pl.Summary,
			})
		}
		b, err := json.MarshalIndent(out, "", "  ")
		return string(b), err
	case "get_css":
		variant, _ := p.Arguments["variant"].(string)
		file := "oniya.css"
		switch variant {
		case "lite":
			file = "oniya-lite.css"
		case "theme":
			file = "theme.css"
		}
		b, err := embedassets.FS.ReadFile(file)
		return string(b), err
	case "validate_ui":
		markup, _ := p.Arguments["markup"].(string)
		issues, err := validate.CheckContent("snippet", markup)
		if err != nil {
			return "", err
		}
		if len(issues) == 0 {
			return `{"valid":true,"issues":[]}`, nil
		}
		b, err := json.Marshal(map[string]any{"valid": false, "issues": issues})
		return string(b), err
	case "fix_ui":
		markup, _ := p.Arguments["markup"].(string)
		fixed, changes := fixMarkup(markup)
		remaining, err := validate.CheckContent("snippet", fixed)
		if err != nil {
			return "", err
		}
		b, err := json.Marshal(map[string]any{
			"fixed":     fixed,
			"changes":   changes,
			"valid":     len(remaining) == 0,
			"remaining": remaining,
		})
		return string(b), err
	case "render_md":
		md, _ := p.Arguments["markdown"].(string)
		return render.RenderMarkdown(md), nil
	case "render_api":
		md, _ := p.Arguments["markdown"].(string)
		b, err := json.Marshal(map[string]any{
			"api_js":       render.RenderAPI(md),
			"openapi_json": render.RenderOpenAPI(md),
		})
		return string(b), err
	default:
		return "", fmt.Errorf("unknown tool: %s", p.Name)
	}
}

func fixMarkup(markup string) (string, []string) {
	changes := []string{}
	out := markup

	// 1. Remove invalid data-variant values on .on-alert (only success|danger allowed)
	alertVarRe := regexp.MustCompile(`(<[a-z0-9-]+\b[^>]*\bon-alert\b[^>]*?)\s+data-variant="(?:warning|accent|info|primary)"`)
	if alertVarRe.MatchString(out) {
		out = alertVarRe.ReplaceAllString(out, "$1")
		changes = append(changes, "Removed invalid data-variant from .on-alert (only success|danger allowed)")
	}
	alertVarRe2 := regexp.MustCompile(`(<[a-z0-9-]+\b[^>]*?)data-variant="(?:warning|accent|info|primary)"\s+([^>]*\bon-alert\b)`)
	if alertVarRe2.MatchString(out) {
		out = alertVarRe2.ReplaceAllString(out, "$1$2")
		changes = append(changes, "Removed invalid data-variant from .on-alert (only success|danger allowed)")
	}

	// 2. Ensure <th ...> has scope="col"
	thRe := regexp.MustCompile(`<th\b([^>]*)>`)
	thFixed := false
	out = thRe.ReplaceAllStringFunc(out, func(tag string) string {
		if strings.Contains(tag, "scope=") {
			return tag
		}
		thFixed = true
		return `<th scope="col"` + tag[3:]
	})
	if thFixed {
		changes = append(changes, `Added missing scope="col" to <th> element(s)`)
	}

	// 3. Ensure <img ...> has alt=""
	imgRe := regexp.MustCompile(`<img\b([^>]*)>`)
	imgFixed := false
	out = imgRe.ReplaceAllStringFunc(out, func(tag string) string {
		if strings.Contains(tag, "alt=") {
			return tag
		}
		imgFixed = true
		return `<img alt=""` + tag[4:]
	})
	if imgFixed {
		changes = append(changes, `Added missing alt="" to <img> element(s)`)
	}

	return out, changes
}

func readResource(uri string) (string, string, error) {
	switch uri {
	case "ui://oniya/preview/default":
		html := render.RenderMarkdown("---\ntitle: Oniya MCP Preview\npalette: blue\n---\n# Live MCP Preview\n:::alert text=\"Rendered via mcp-ui resource\" variant=\"success\"\n:::stat label=\"Status\" value=\"Ready\" badge=\"OK\" variant=\"success\"\n")
		return "text/html", html, nil
	case "oniya://manifest":
		b, err := embedassets.FS.ReadFile("manifest.json")
		return "application/json", string(b), err
	case "oniya://tokens":
		b, err := embedassets.FS.ReadFile("tokens.json")
		return "application/json", string(b), err
	default:
		return "", "", fmt.Errorf("unknown resource: %s", uri)
	}
}
