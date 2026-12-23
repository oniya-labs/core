package dev

import (
	"bufio"
	"flag"
	"fmt"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"sort"
	"strings"
	"syscall"

	embedassets "github.com/oniya-labs/core/embed"
	"github.com/oniya-labs/core/internal/render"
)

type Service struct {
	Name  string
	Type  string
	Mount string
	Dir   string
	Proxy string
	Dev   string
}

type RouterConfig struct {
	Mode     string
	Fallback string
	NotFound string
}

type BuildConfig struct {
	Command string
	Src     string
	Out     string
}

type DBConfig struct {
	Driver   string
	UrlEnv   string
	TokenEnv string
}

type UIConfig struct {
	Platform string
}

type Config struct {
	Name     string
	UI       UIConfig
	Plugins  map[string]bool
	Router   RouterConfig
	Build    BuildConfig
	DB       DBConfig
	Services []Service
}

// LoadDotEnv reads key=value pairs from .env without overwriting existing environment variables.
func LoadDotEnv(path string) {
	data, err := os.ReadFile(path)
	if err != nil {
		return
	}
	for _, raw := range strings.Split(string(data), "\n") {
		line := strings.TrimSpace(raw)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key := strings.TrimSpace(k)
		val := strings.Trim(strings.TrimSpace(v), `"'`)
		if key != "" && os.Getenv(key) == "" {
			_ = os.Setenv(key, val)
		}
	}
}

func Run(args []string) error {
	fs := flag.NewFlagSet("dev", flag.ContinueOnError)
	configPath := fs.String("config", "oniya.toml", "Path to oniya.toml")
	host := fs.String("host", "127.0.0.1", "Host interface to bind")
	port := fs.String("port", "3000", "Port for the unified dev proxy")
	if err := fs.Parse(args); err != nil {
		return err
	}

	LoadDotEnv(".env")

	cfg, err := LoadConfig(*configPath)
	if err != nil {
		return err
	}

	if cfg.Build.Command != "" {
		bcmd := exec.Command("sh", "-c", cfg.Build.Command)
		bcmd.Stdout = os.Stdout
		bcmd.Stderr = os.Stderr
		if err := bcmd.Run(); err != nil {
			return fmt.Errorf("build command failed (%s): %w", cfg.Build.Command, err)
		}
	}

	mux := http.NewServeMux()

	// Serve /oniya/* from local ./oniya directory if present, otherwise embedded assets.
	if info, err := os.Stat("oniya"); err == nil && info.IsDir() {
		mux.Handle("/oniya/", http.StripPrefix("/oniya/", http.FileServer(http.Dir("oniya"))))
	} else {
		mux.Handle("/oniya/", http.StripPrefix("/oniya/", http.FileServer(http.FS(embedassets.FS))))
	}

	if len(cfg.Services) == 0 {
		if apiHandler, dbDriver, epCount := newMarkdownAPIHandler(cfg); apiHandler != nil {
			mux.Handle("/api/", apiHandler)
			log.Printf("mounted pure-Go Markdown API (/api/, %d endpoints, db=%s)", epCount, dbDriver)
		}
		serveDir := "."
		for _, cand := range []string{"dist", "web"} {
			if info, err := os.Stat(cand); err == nil && info.IsDir() {
				serveDir = cand
				break
			}
		}
		mux.Handle("/", staticOrMarkdownHandler(serveDir, cfg.Router))
		log.Printf("mounted static/Markdown UI -> %s", serveDir)
	}

	var procs []*exec.Cmd
	defer stopAll(procs)

	for _, svc := range cfg.Services {
		mount := svc.Mount
		if mount == "" {
			mount = "/"
		}
		if svc.Dev != "" {
			cmd := exec.Command("sh", "-c", svc.Dev)
			cmd.Stdout = os.Stdout
			cmd.Stderr = os.Stderr
			if err := cmd.Start(); err != nil {
				return fmt.Errorf("failed to start service %q (%s): %w", svc.Name, svc.Dev, err)
			}
			procs = append(procs, cmd)
			log.Printf("started service %q: %s (pid %d)", svc.Name, svc.Dev, cmd.Process.Pid)
		}

		if svc.Proxy != "" {
			target, err := url.Parse(svc.Proxy)
			if err != nil {
				return fmt.Errorf("invalid proxy URL for %q: %w", svc.Name, err)
			}
			proxy := httputil.NewSingleHostReverseProxy(target)
			prefix := strings.TrimRight(mount, "/")
			if prefix == "" {
				mux.Handle("/", proxy)
			} else {
				mux.Handle(prefix+"/", http.StripPrefix(prefix, proxy))
			}
			log.Printf("mounted proxy %s -> %s (%s)", mount, svc.Proxy, svc.Name)
			continue
		}

		if svc.Dir != "" && (svc.Type == "html" || svc.Type == "static") {
			absDir := filepath.Clean(svc.Dir)
			fsHandler := staticOrMarkdownHandler(absDir, cfg.Router)
			prefix := strings.TrimRight(mount, "/")
			if prefix == "" {
				mux.Handle("/", fsHandler)
			} else {
				mux.Handle(prefix+"/", http.StripPrefix(prefix, fsHandler))
			}
			log.Printf("mounted static %s -> %s (%s)", mount, absDir, svc.Name)
		}
	}

	addr := *host + ":" + *port
	server := &http.Server{Addr: addr, Handler: mux}

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
	go func() {
		<-sigCh
		stopAll(procs)
		_ = server.Close()
	}()

	log.Printf("Oniya dev (%s) listening on http://%s", cfg.Name, addr)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		return err
	}
	return nil
}

func staticOrMarkdownHandler(absDir string, router RouterConfig) http.Handler {
	fileServer := http.FileServer(http.Dir(absDir))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		clean := strings.TrimPrefix(filepath.Clean("/"+r.URL.Path), "/")
		if clean != "" {
			if info, err := os.Stat(filepath.Join(absDir, clean)); err == nil && !info.IsDir() {
				if strings.HasSuffix(strings.ToLower(clean), ".wasm") {
					w.Header().Set("Content-Type", "application/wasm")
				}
				fileServer.ServeHTTP(w, r)
				return
			}
			for _, candidate := range []string{
				filepath.Join("pages", clean+".oniya.md"),
				filepath.Join("pages", clean, "index.oniya.md"),
				filepath.Join(absDir, clean+".oniya.md"),
			} {
				if raw, err := os.ReadFile(candidate); err == nil {
					w.Header().Set("Content-Type", "text/html; charset=utf-8")
					_, _ = w.Write([]byte(render.RenderMarkdown(string(raw))))
					return
				}
			}
			if _, err := os.Stat(filepath.Join(absDir, clean+".html")); err == nil {
				http.ServeFile(w, r, filepath.Join(absDir, clean+".html"))
				return
			}
			if !strings.Contains(filepath.Base(clean), ".") {
				fallback := router.Fallback
				if fallback == "" {
					fallback = "index.html"
				}
				if strings.ToLower(router.Mode) == "history" || router.Mode == "" {
					fbPath := filepath.Join(absDir, fallback)
					if _, err := os.Stat(fbPath); err == nil {
						http.ServeFile(w, r, fbPath)
						return
					}
				}
				if router.NotFound != "" {
					nfPath := filepath.Join(absDir, router.NotFound)
					if _, err := os.Stat(nfPath); err == nil {
						w.WriteHeader(http.StatusNotFound)
						http.ServeFile(w, r, nfPath)
						return
					}
				}
			}
		}
		fileServer.ServeHTTP(w, r)
	})
}

func stopAll(procs []*exec.Cmd) {
	for _, cmd := range procs {
		if cmd != nil && cmd.Process != nil {
			_ = cmd.Process.Signal(syscall.SIGTERM)
		}
	}
}

// LoadConfig is a minimal zero-dependency parser for the subset of TOML used by oniya.toml.
func LoadConfig(path string) (*Config, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	cfg := &Config{Name: "oniya-app"}
	var section string
	var cur *Service

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		if line == "[[service]]" {
			cfg.Services = append(cfg.Services, Service{})
			cur = &cfg.Services[len(cfg.Services)-1]
			section = "service"
			continue
		}
		if strings.HasPrefix(line, "[") && strings.HasSuffix(line, "]") {
			section = strings.TrimSpace(line[1 : len(line)-1])
			cur = nil
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key := strings.TrimSpace(k)
		val := strings.Trim(strings.TrimSpace(v), `"'`)

		switch section {
		case "project":
			if key == "name" {
				cfg.Name = val
			}
		case "ui":
			if key == "platform" {
				cfg.UI.Platform = strings.ToLower(val)
			}
		case "plugins":
			if cfg.Plugins == nil {
				cfg.Plugins = map[string]bool{}
			}
			if key == "enable" {
				for _, item := range strings.Split(strings.Trim(val, "[]"), ",") {
					name := strings.ToLower(strings.Trim(strings.TrimSpace(item), `"'`))
					if name != "" {
						cfg.Plugins[name] = true
					}
				}
			} else if strings.EqualFold(val, "true") || strings.EqualFold(val, "false") {
				cfg.Plugins[strings.ToLower(key)] = strings.EqualFold(val, "true")
			}
		case "router":
			switch key {
			case "mode":
				cfg.Router.Mode = val
			case "fallback":
				cfg.Router.Fallback = val
			case "not_found":
				cfg.Router.NotFound = val
			}
		case "build":
			switch key {
			case "command":
				cfg.Build.Command = val
			case "src":
				cfg.Build.Src = val
			case "out":
				cfg.Build.Out = val
			}
		case "db":
			switch key {
			case "driver":
				cfg.DB.Driver = val
			case "url_env":
				cfg.DB.UrlEnv = val
			case "token_env":
				cfg.DB.TokenEnv = val
			}
		case "service":
			if cur == nil {
				continue
			}
			switch key {
			case "name":
				cur.Name = val
			case "type":
				cur.Type = val
			case "mount":
				cur.Mount = val
			case "dir":
				cur.Dir = val
			case "proxy":
				cur.Proxy = val
			case "dev":
				cur.Dev = val
			}
		}
	}
	return cfg, scanner.Err()
}

// EnabledPlugins returns sorted plugin names enabled in [plugins].
func EnabledPlugins(plugins map[string]bool) []string {
	var out []string
	for k, on := range plugins {
		if on {
			out = append(out, k)
		}
	}
	sort.Strings(out)
	return out
}

// InjectPlugins appends <script src="/oniya/oniya-<name>.js" defer> tags for enabled plugins before </body>.
func InjectPlugins(html string, plugins map[string]bool) string {
	names := EnabledPlugins(plugins)
	if len(names) == 0 {
		return html
	}
	var tags strings.Builder
	for _, p := range names {
		jsFile := "oniya-" + p + ".js"
		if _, err := embedassets.FS.ReadFile(jsFile); err != nil {
			continue
		}
		if strings.Contains(html, jsFile) {
			continue
		}
		fmt.Fprintf(&tags, `<script src="/oniya/%s" defer></script>`+"\n", jsFile)
	}
	if tags.Len() == 0 {
		return html
	}
	if idx := strings.LastIndex(strings.ToLower(html), "</body>"); idx >= 0 {
		return html[:idx] + tags.String() + html[idx:]
	}
	return html + "\n" + tags.String()
}
