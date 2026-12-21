package mcp

import (
	"encoding/json"
	"testing"
)

func TestInitializeAndToolsList(t *testing.T) {
	initResp := handle(rpcRequest{
		JSONRPC: "2.0",
		ID:      json.RawMessage(`1`),
		Method:  "initialize",
	}, "0.1.0")
	if initResp.Error != nil {
		t.Fatalf("initialize error: %+v", initResp.Error)
	}

	listResp := handle(rpcRequest{
		JSONRPC: "2.0",
		ID:      json.RawMessage(`2`),
		Method:  "tools/list",
	}, "0.1.0")
	if listResp.Error != nil {
		t.Fatalf("tools/list error: %+v", listResp.Error)
	}

	callResp := handle(rpcRequest{
		JSONRPC: "2.0",
		ID:      json.RawMessage(`3`),
		Method:  "tools/call",
		Params:  json.RawMessage(`{"name":"validate_ui","arguments":{"markup":"<div class=\"on-card\"></div>"}}`),
	}, "0.1.0")
	if callResp.Error != nil {
		t.Fatalf("tools/call error: %+v", callResp.Error)
	}
}
