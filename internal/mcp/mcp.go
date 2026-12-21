package mcp

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"strings"

	embedassets "github.com/oniya-labs/core/embed"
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
				"capabilities":    map[string]any{"tools": map[string]any{}},
				"serverInfo":      map[string]any{"name": "oniya-mcp", "version": version},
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
						"name":        "render_md",
						"description": "Compile compact Oniya Markdown UI (.oniya.md) into standalone zero-JS Oniya HTML.",
						"inputSchema": map[string]any{
							"type":       "object",
							"required":   []string{"markdown"},
							"properties": map[string]any{"markdown": map[string]any{"type": "string"}},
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
	case "render_md":
		md, _ := p.Arguments["markdown"].(string)
		return render.RenderMarkdown(md), nil
	default:
		return "", fmt.Errorf("unknown tool: %s", p.Name)
	}
}
