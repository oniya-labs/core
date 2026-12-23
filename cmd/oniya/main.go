package main

import (
	"fmt"
	"os"

	"github.com/oniya-labs/core/internal/add"
	"github.com/oniya-labs/core/internal/buildcmd"
	"github.com/oniya-labs/core/internal/dbcmd"
	"github.com/oniya-labs/core/internal/dev"
	"github.com/oniya-labs/core/internal/doctor"
	"github.com/oniya-labs/core/internal/initcmd"
	"github.com/oniya-labs/core/internal/mcp"
	"github.com/oniya-labs/core/internal/mock"
	"github.com/oniya-labs/core/internal/promptcmd"
	"github.com/oniya-labs/core/internal/pwa"
	"github.com/oniya-labs/core/internal/render"
	"github.com/oniya-labs/core/internal/validate"
	"github.com/oniya-labs/core/internal/watch"
	"github.com/oniya-labs/core/internal/wrap"
)

const version = "0.7.3"

func main() {
	if len(os.Args) < 2 {
		printHelp()
		os.Exit(0)
	}

	cmd := os.Args[1]
	args := os.Args[2:]

	var err error
	switch cmd {
	case "init":
		err = initcmd.Run(args)
	case "add":
		err = add.Run(args)
	case "build":
		err = buildcmd.Run(args)
	case "dev":
		err = dev.Run(args)
	case "db":
		err = dbcmd.Run(args)
	case "render":
		err = render.Run(args)
	case "watch":
		err = watch.Run(args)
	case "mock":
		err = mock.Run(args)
	case "pwa":
		err = pwa.Run(args)
	case "tauri":
		err = wrap.RunTauri(args)
	case "capacitor":
		err = wrap.RunCapacitor(args)
	case "mcp":
		err = mcp.RunStdio(version)
	case "prompt":
		err = promptcmd.Run(args)
	case "doctor":
		doctor.Run()
	case "validate":
		err = validate.Run(args)
	case "version", "-v", "--version":
		fmt.Printf("oniya %s\n", version)
	case "help", "-h", "--help":
		printHelp()
	default:
		fmt.Fprintf(os.Stderr, "oniya: unknown command %q\n\n", cmd)
		printHelp()
		os.Exit(1)
	}

	if err != nil {
		fmt.Fprintf(os.Stderr, "oniya %s error: %v\n", cmd, err)
		os.Exit(1)
	}
}

func printHelp() {
	fmt.Println(`Oniya — Polyglot, low-RAM, agent-native UI framework CLI (MIT)

Usage:
  oniya <command> [options]

Commands:
  init       Scaffold a new Oniya project (UI + Backend + Agent MCP configs)
  add        List or emit Oniya component snippets (use --list or --out <file>)
  build      Compile src/*.oniya.md (pages + Markdown API) into dist/ in pure Go
  dev        Start unified polyglot dev server & reverse proxy from oniya.toml
  db         Manage [db] config & storage (check | migrate | inspect | seed | env)
  render     Compile a Markdown UI file (.oniya.md) into standalone Oniya HTML
  watch      Watch pages/*.oniya.md and auto-compile to HTML on save
  mock       Start zero-config mock REST/form API server (/api/<resource>)
  pwa        Generate manifest.webmanifest, sw.js & icon for offline PWA support
  tauri      Scaffold a Tauri v2 desktop/mobile wrapper (src-tauri/)
  capacitor  Generate capacitor.config.json for iOS & Android packaging
  prompt     Generate a grounded coding-agent prompt from project + manifests
  mcp        Run the built-in stdio MCP server (AGY, Codex, Claude, etc.)
  validate   Validate HTML/template files against Oniya manifest & tokens
  doctor     Detect local toolchains (Go, Rust, Node, Bun, PHP, Termux/ARM)
  version    Print CLI version
  help       Show this help message`)
}
