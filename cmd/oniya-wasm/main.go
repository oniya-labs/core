//go:build js && wasm

package main

import (
	"syscall/js"

	"github.com/oniya-labs/core/internal/render"
)

func main() {
	api := js.Global().Get("Object").New()
	api.Set("renderMarkdown", js.FuncOf(func(_ js.Value, args []js.Value) any {
		if len(args) == 0 {
			return ""
		}
		return render.RenderMarkdown(args[0].String())
	}))
	api.Set("renderAPI", js.FuncOf(func(_ js.Value, args []js.Value) any {
		if len(args) == 0 {
			return ""
		}
		return render.RenderAPI(args[0].String())
	}))
	api.Set("renderClient", js.FuncOf(func(_ js.Value, args []js.Value) any {
		if len(args) == 0 {
			return ""
		}
		return render.RenderClient(args[0].String())
	}))
	api.Set("renderOpenAPI", js.FuncOf(func(_ js.Value, args []js.Value) any {
		if len(args) == 0 {
			return ""
		}
		return render.RenderOpenAPI(args[0].String())
	}))
	js.Global().Set("OniyaWasm", api)
	select {}
}
