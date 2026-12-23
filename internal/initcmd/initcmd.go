package initcmd

import (
	"bufio"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	embedassets "github.com/oniya-labs/core/embed"
	"github.com/oniya-labs/core/internal/render"
)

func Run(args []string) error {
	fs := flag.NewFlagSet("init", flag.ContinueOnError)
	name := fs.String("name", "", "Project name and target directory")
	ui := fs.String("ui", "", "UI recipe: html | md | react | vue | svelte | blade")
	template := fs.String("template", "", "Ready-built runnable template: mobile | saas | admin | cms | kanban | todo | listing | chat | docs | router | ecommerce | landing")
	backend := fs.String("backend", "", "Backend recipe: none | go | rust | node | bun | python | nio-js | rails")
	db := fs.String("db", "", "Database driver: none | turso | mongodb | postgres | sqlite | upstash | niodb")
	lite := fs.Bool("lite", false, "Use oniya-lite.css note for IoT/Termux projects")
	if err := fs.Parse(args); err != nil {
		return err
	}

	reader := bufio.NewReader(os.Stdin)
	if *name == "" {
		*name = prompt(reader, "Project name", "my-oniya-app")
	}
	if *ui == "" && *template == "" {
		*ui = promptChoice(reader, "UI recipe", []string{"html", "md", "react", "vue", "svelte", "blade"}, "html")
	}
	if *ui == "" {
		*ui = "html"
	}
	if *backend == "" {
		*backend = promptChoice(reader, "Backend recipe", []string{"none", "go", "rust", "node", "bun", "python", "nio-js", "rails"}, "none")
	}

	*ui = strings.ToLower(strings.TrimSpace(*ui))
	*template = strings.ToLower(strings.TrimSpace(*template))
	*backend = strings.ToLower(strings.TrimSpace(*backend))
	*db = strings.ToLower(strings.TrimSpace(*db))

	if err := os.MkdirAll(*name, 0o755); err != nil {
		return err
	}

	// 1. Copy core Oniya assets into <project>/oniya/
	oniyaDir := filepath.Join(*name, "oniya")
	if err := os.MkdirAll(oniyaDir, 0o755); err != nil {
		return err
	}
	for _, f := range []string{"tokens.json", "theme.css", "oniya.css", "oniya-lite.css", "oniya.js", "manifest.json"} {
		data, err := embedassets.FS.ReadFile(f)
		if err != nil {
			return err
		}
		if err := os.WriteFile(filepath.Join(oniyaDir, f), data, 0o644); err != nil {
			return err
		}
	}
	if *template == "mobile" {
		if data, err := embedassets.FS.ReadFile("oniya-mobile.css"); err == nil {
			_ = os.WriteFile(filepath.Join(oniyaDir, "oniya-mobile.css"), data, 0o644)
		}
	}
	if *template == "router" {
		if data, err := embedassets.FS.ReadFile("oniya-router.js"); err == nil {
			_ = os.WriteFile(filepath.Join(oniyaDir, "oniya-router.js"), data, 0o644)
		}
	}

	// 2. Write UI recipe or ready-built runnable template
	if *template != "" {
		if err := writeAppTemplate(*name, *template); err != nil {
			return err
		}
	} else {
		if err := writeUIRecipe(*name, *ui); err != nil {
			return err
		}
	}

	// 3. Write optional Backend recipe
	if *backend != "none" && *backend != "" {
		if err := writeBackendRecipe(*name, *backend); err != nil {
			return err
		}
	}

	// 4. Write Agent MCP configs (.mcp.json + AGENTS.md)
	if err := writeTemplate("recipes/agents/mcp.json", filepath.Join(*name, ".mcp.json"), *name); err != nil {
		return err
	}
	if err := writeTemplate("recipes/agents/AGENTS.md", filepath.Join(*name, "AGENTS.md"), *name); err != nil {
		return err
	}

	// 5. Write oniya.toml (+ optional .env.example)
	toml := buildConfig(*name, *ui, *backend, *db, *lite)
	if err := os.WriteFile(filepath.Join(*name, "oniya.toml"), []byte(toml), 0o644); err != nil {
		return err
	}
	if *db != "" && *db != "none" {
		if envTpl := buildEnvExample(*db); envTpl != "" {
			_ = os.WriteFile(filepath.Join(*name, ".env.example"), []byte(envTpl), 0o644)
		}
	}

	if *template != "" {
		fmt.Printf("Created Oniya project %q (template=%s, backend=%s)\n", *name, *template, *backend)
	} else {
		fmt.Printf("Created Oniya project %q (ui=%s, backend=%s)\n", *name, *ui, *backend)
	}
	fmt.Println("Next steps:")
	fmt.Printf("  cd %s\n", *name)
	fmt.Println("  oniya dev        # run immediately on http://127.0.0.1:3000")
	fmt.Println("  oniya validate .")
	fmt.Println("  oniya mcp        # connect AGY, Codex, or Claude via .mcp.json")
	return nil
}

func writeAppTemplate(project, tpl string) error {
	dir := filepath.Join(project, "web")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	switch tpl {
	case "mobile", "saas", "admin", "cms", "kanban", "todo", "listing", "chat", "docs", "router", "ecommerce", "landing":
		return writeTemplate("templates/"+tpl+"/index.html", filepath.Join(dir, "index.html"), project)
	default:
		return fmt.Errorf("unknown template %q (supported: mobile, saas, admin, cms, kanban, todo, listing, chat, docs, router, ecommerce, landing)", tpl)
	}
}

func writeUIRecipe(project, ui string) error {
	dir := filepath.Join(project, "web")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	switch ui {
	case "html":
		return writeTemplate("recipes/ui/html/index.html", filepath.Join(dir, "index.html"), project)
	case "md", "markdown":
		pagesDir := filepath.Join(project, "pages")
		if err := os.MkdirAll(pagesDir, 0o755); err != nil {
			return err
		}
		raw, err := embedassets.FS.ReadFile("recipes/ui/md/index.oniya.md")
		if err != nil {
			return err
		}
		md := strings.ReplaceAll(string(raw), "{{NAME}}", project)
		if err := os.WriteFile(filepath.Join(pagesDir, "index.oniya.md"), []byte(md), 0o644); err != nil {
			return err
		}
		htmlOut := render.RenderMarkdown(md)
		return os.WriteFile(filepath.Join(dir, "index.html"), []byte(htmlOut), 0o644)
	case "react":
		return writeTemplate("recipes/ui/react/App.tsx", filepath.Join(dir, "App.tsx"), project)
	case "vue":
		return writeTemplate("recipes/ui/vue/App.vue", filepath.Join(dir, "App.vue"), project)
	case "svelte":
		return writeTemplate("recipes/ui/svelte/App.svelte", filepath.Join(dir, "App.svelte"), project)
	case "blade", "laravel":
		return writeTemplate("recipes/ui/blade/app.blade.php", filepath.Join(dir, "app.blade.php"), project)
	default:
		return fmt.Errorf("unknown ui recipe %q (supported: html, md, react, vue, svelte, blade)", ui)
	}
}

func writeBackendRecipe(project, backend string) error {
	dir := filepath.Join(project, "api")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	switch backend {
	case "go":
		return writeTemplate("recipes/backend/go/main.go", filepath.Join(dir, "main.go"), project)
	case "rust":
		return writeTemplate("recipes/backend/rust/main.rs", filepath.Join(dir, "main.rs"), project)
	case "node", "bun":
		return writeTemplate("recipes/backend/node/server.mjs", filepath.Join(dir, "server.mjs"), project)
	case "python":
		return writeTemplate("recipes/backend/python/server.py", filepath.Join(dir, "server.py"), project)
	case "nio-js", "niojs":
		return writeTemplate("recipes/backend/nio-js/app.ts", filepath.Join(dir, "app.ts"), project)
	case "rails", "ruby":
		return writeTemplate("recipes/backend/rails/chat_controller.rb", filepath.Join(dir, "chat_controller.rb"), project)
	default:
		return fmt.Errorf("unknown backend recipe %q (supported: none, go, rust, node, bun, python, nio-js, rails)", backend)
	}
}

func writeTemplate(src, dst, projectName string) error {
	data, err := embedassets.FS.ReadFile(src)
	if err != nil {
		return err
	}
	rendered := strings.ReplaceAll(string(data), "{{NAME}}", projectName)
	return os.WriteFile(dst, []byte(rendered), 0o644)
}

func buildConfig(name, ui, backend, db string, lite bool) string {
	cssFile := "oniya/oniya.css"
	if lite {
		cssFile = "oniya/oniya-lite.css"
	}
	var b strings.Builder
	fmt.Fprintf(&b, "[project]\nname = %q\n\n", name)
	fmt.Fprintf(&b, "[ui]\ncss = %q\ntheme = \"oniya/theme.css\"\nmanifest = \"oniya/manifest.json\"\nplatform = \"auto\"\n\n", cssFile)
	svcType := ui
	if ui == "md" || ui == "markdown" {
		svcType = "html"
	}
	fmt.Fprintf(&b, "[[service]]\nname = \"web\"\ntype = %q\nmount = \"/\"\ndir = \"./web\"\n", svcType)
	if backend != "none" && backend != "" {
		var devCmd, proxyURL string
		switch backend {
		case "go":
			devCmd = "go run ./api/main.go"
			proxyURL = "http://127.0.0.1:4001"
		case "rust":
			proxyURL = "http://127.0.0.1:4002"
		case "node":
			devCmd = "node ./api/server.mjs"
			proxyURL = "http://127.0.0.1:4003"
		case "bun":
			devCmd = "bun run ./api/server.mjs"
			proxyURL = "http://127.0.0.1:4003"
		case "python":
			devCmd = "python3 ./api/server.py"
			proxyURL = "http://127.0.0.1:4004"
		case "nio-js", "niojs":
			devCmd = "nio-js run ./api/app.ts"
			proxyURL = "http://127.0.0.1:4005"
		case "rails", "ruby":
			devCmd = "bin/rails server -p 4006"
			proxyURL = "http://127.0.0.1:4006"
		}
		fmt.Fprintf(&b, "\n[[service]]\nname = \"api\"\ntype = %q\nmount = \"/api\"\ndir = \"./api\"\nproxy = %q\n", backend, proxyURL)
		if devCmd != "" {
			fmt.Fprintf(&b, "dev = %q\n", devCmd)
		}
	}
	if db != "" && db != "none" {
		fmt.Fprintf(&b, "\n[db]\ndriver = %q\n", db)
		switch db {
		case "turso":
			b.WriteString("url_env = \"TURSO_DATABASE_URL\"\ntoken_env = \"TURSO_AUTH_TOKEN\"\n")
		case "mongodb":
			b.WriteString("url_env = \"MONGODB_URI\"\n")
		case "postgres":
			b.WriteString("url_env = \"DATABASE_URL\"\n")
		case "upstash":
			b.WriteString("url_env = \"UPSTASH_REDIS_REST_URL\"\ntoken_env = \"UPSTASH_REDIS_REST_TOKEN\"\n")
		case "niodb":
			b.WriteString("url_env = \"NIODB_URL\"\ntoken_env = \"NIODB_TOKEN\"\n")
		}
	}
	return b.String()
}

func buildEnvExample(db string) string {
	switch db {
	case "turso":
		return "TURSO_DATABASE_URL=libsql://your-db-your-org.turso.io\nTURSO_AUTH_TOKEN=your-turso-auth-token\n"
	case "mongodb":
		return "MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/app\n"
	case "postgres":
		return "DATABASE_URL=postgres://user:pass@localhost:5432/app\n"
	case "upstash":
		return "UPSTASH_REDIS_REST_URL=https://...\nUPSTASH_REDIS_REST_TOKEN=...\n"
	case "niodb":
		return "NIODB_URL=http://127.0.0.1:7432\nNIODB_TOKEN=your-niodb-bearer-token\n"
	default:
		return ""
	}
}

func prompt(r *bufio.Reader, label, def string) string {
	fmt.Printf("? %s (%s): ", label, def)
	line, err := r.ReadString('\n')
	if err != nil {
		return def
	}
	val := strings.TrimSpace(line)
	if val == "" {
		return def
	}
	return val
}

func promptChoice(r *bufio.Reader, label string, options []string, def string) string {
	fmt.Printf("? %s:\n", label)
	for i, opt := range options {
		mark := " "
		if opt == def {
			mark = "*"
		}
		fmt.Printf("  %s %d) %s\n", mark, i+1, opt)
	}
	fmt.Printf("  Select number or name (%s): ", def)
	line, err := r.ReadString('\n')
	if err != nil {
		return def
	}
	val := strings.TrimSpace(line)
	if val == "" {
		return def
	}
	if n := 0; func() bool { _, e := fmt.Sscanf(val, "%d", &n); return e == nil }() && n >= 1 && n <= len(options) {
		return options[n-1]
	}
	return val
}
