package dbcmd

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/oniya-labs/core/internal/dev"
	"github.com/oniya-labs/core/internal/render"
	_ "modernc.org/sqlite"
)

type dbTarget struct {
	driver string
	urlEnv string
	tokEnv string
	urlVal string
	tokVal string
}

func Run(args []string) error {
	sub := "check"
	rest := args
	if len(args) > 0 && !strings.HasPrefix(args[0], "-") {
		sub = args[0]
		rest = args[1:]
	}

	dev.LoadDotEnv(".env")
	cfg, err := dev.LoadConfig("oniya.toml")
	if err != nil {
		cfg = &dev.Config{Name: "oniya-app"}
	}
	t := resolveTarget(cfg)

	switch sub {
	case "check", "status":
		return runCheck(cfg.Name, t)
	case "migrate":
		return runMigrate(t)
	case "inspect":
		return runInspect(t)
	case "seed":
		return runSeed(t, rest)
	case "env":
		return runEnv(t)
	default:
		return fmt.Errorf("unknown subcommand %q (use: check | migrate | inspect | seed | env)", sub)
	}
}

func resolveTarget(cfg *dev.Config) dbTarget {
	driver := strings.ToLower(strings.TrimSpace(os.Getenv("ONIYA_DB")))
	if driver == "" {
		driver = strings.ToLower(strings.TrimSpace(cfg.DB.Driver))
	}
	if driver == "" {
		switch {
		case os.Getenv("TURSO_DATABASE_URL") != "":
			driver = "turso"
		case os.Getenv("MONGODB_URI") != "":
			driver = "mongodb"
		case os.Getenv("DATABASE_URL") != "":
			driver = "postgres"
		case os.Getenv("UPSTASH_REDIS_REST_URL") != "":
			driver = "upstash"
		default:
			driver = "sqlite"
		}
	}

	urlEnv := cfg.DB.UrlEnv
	tokEnv := cfg.DB.TokenEnv
	switch driver {
	case "turso":
		if urlEnv == "" {
			urlEnv = "TURSO_DATABASE_URL"
		}
		if tokEnv == "" {
			tokEnv = "TURSO_AUTH_TOKEN"
		}
	case "mongodb":
		if urlEnv == "" {
			urlEnv = "MONGODB_URI"
		}
	case "postgres":
		if urlEnv == "" {
			urlEnv = "DATABASE_URL"
		}
	case "upstash":
		if urlEnv == "" {
			urlEnv = "UPSTASH_REDIS_REST_URL"
		}
		if tokEnv == "" {
			tokEnv = "UPSTASH_REDIS_REST_TOKEN"
		}
	case "sqlite":
		if urlEnv == "" {
			urlEnv = "ONIYA_SQLITE_PATH"
		}
	}

	return dbTarget{
		driver: driver,
		urlEnv: urlEnv,
		tokEnv: tokEnv,
		urlVal: os.Getenv(urlEnv),
		tokVal: os.Getenv(tokEnv),
	}
}

func runCheck(appName string, t dbTarget) error {
	fmt.Printf("Oniya DB check (%s)\n", appName)
	fmt.Printf("  driver    : %s\n", t.driver)

	if t.driver == "sqlite" {
		path := t.urlVal
		if path == "" {
			path = "oniya.db"
		}
		fmt.Printf("  storage   : local SQLite (%s)\n", path)
		if err := runSQLiteOp("check", path, nil, nil); err != nil {
			return err
		}
		fmt.Println("  status    : connected (SQLite OK, pure Go)")
		return nil
	}

	if t.urlVal == "" {
		fmt.Printf("  %-10s: not set (fallback: local sqlite oniya.db)\n", t.urlEnv)
		return nil
	}
	fmt.Printf("  %-10s: set\n", t.urlEnv)
	if t.tokEnv != "" {
		if t.tokVal == "" {
			fmt.Printf("  %-10s: NOT SET\n", t.tokEnv)
		} else {
			fmt.Printf("  %-10s: set\n", t.tokEnv)
		}
	}

	switch t.driver {
	case "turso":
		if err := pingTurso(t.urlVal, t.tokVal); err != nil {
			return err
		}
		fmt.Println("  status    : connected (Turso HTTP OK)")
		return nil
	case "upstash":
		if _, err := execUpstash(t.urlVal, t.tokVal, "PING"); err != nil {
			return fmt.Errorf("upstash connection failed: %w", err)
		}
		fmt.Println("  status    : connected (Upstash REST OK)")
		return nil
	case "postgres", "mongodb":
		if err := runNodeOp("check", t, nil, nil); err != nil {
			return err
		}
		fmt.Printf("  status    : connected (%s OK)\n", t.driver)
		return nil
	default:
		return fmt.Errorf("unsupported driver %q", t.driver)
	}
}

func fallbackToSQLite(t dbTarget) dbTarget {
	if t.driver == "sqlite" || t.urlVal != "" {
		return t
	}
	fmt.Printf("  %s not set; falling back to local SQLite (oniya.db)\n", t.urlEnv)
	return dbTarget{
		driver: "sqlite",
		urlEnv: "ONIYA_SQLITE_PATH",
		urlVal: os.Getenv("ONIYA_SQLITE_PATH"),
	}
}

func runMigrate(t dbTarget) error {
	t = fallbackToSQLite(t)
	stores := findStores()
	if len(stores) == 0 {
		stores = []string{"items"}
	}

	switch t.driver {
	case "turso":
		for _, tbl := range stores {
			sql := fmt.Sprintf(`CREATE TABLE IF NOT EXISTS "%s" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`, tbl)
			if err := execTurso(t.urlVal, t.tokVal, sql); err != nil {
				return err
			}
			fmt.Printf("Migrated Turso table: %s\n", tbl)
		}
		return nil
	case "upstash":
		fmt.Printf("Upstash Redis uses hash keys (oniya:<collection>); no table migration needed (%v).\n", stores)
		return nil
	case "sqlite":
		path := t.urlVal
		if path == "" {
			path = "oniya.db"
		}
		if err := runSQLiteOp("migrate", path, stores, nil); err != nil {
			return err
		}
		for _, tbl := range stores {
			fmt.Printf("Migrated sqlite collection: %s\n", tbl)
		}
		return nil
	case "postgres", "mongodb":
		if err := runNodeOp("migrate", t, stores, nil); err != nil {
			return err
		}
		for _, tbl := range stores {
			fmt.Printf("Migrated %s collection: %s\n", t.driver, tbl)
		}
		return nil
	default:
		return fmt.Errorf("unsupported driver %q", t.driver)
	}
}

func runInspect(t dbTarget) error {
	t = fallbackToSQLite(t)
	stores := findStores()
	if len(stores) == 0 {
		stores = []string{"items"}
	}

	fmt.Printf("Oniya DB inspect (%s)\n", t.driver)
	switch t.driver {
	case "turso":
		for _, tbl := range stores {
			cnt, err := countTurso(t.urlVal, t.tokVal, tbl)
			if err != nil {
				fmt.Printf("  %-18s: error (%v)\n", tbl, err)
				continue
			}
			fmt.Printf("  %-18s: %d record(s)\n", tbl, cnt)
		}
		return nil
	case "upstash":
		for _, tbl := range stores {
			res, err := execUpstash(t.urlVal, t.tokVal, "HLEN", "oniya:"+tbl)
			if err != nil {
				fmt.Printf("  %-18s: error (%v)\n", tbl, err)
				continue
			}
			fmt.Printf("  %-18s: %v record(s)\n", tbl, res)
		}
		return nil
	case "sqlite":
		path := t.urlVal
		if path == "" {
			path = "oniya.db"
		}
		return runSQLiteOp("inspect", path, stores, nil)
	case "postgres", "mongodb":
		return runNodeOp("inspect", t, stores, nil)
	default:
		return fmt.Errorf("unsupported driver %q", t.driver)
	}
}

func runSeed(t dbTarget, args []string) error {
	file := ""
	for i := 0; i < len(args); i++ {
		switch args[i] {
		case "--file", "-f":
			if i+1 < len(args) {
				file = args[i+1]
				i++
			}
		default:
			if !strings.HasPrefix(args[i], "-") && file == "" {
				file = args[i]
			}
		}
	}
	if file == "" {
		for _, cand := range []string{"seed.json", "db/seed.json"} {
			if _, err := os.Stat(cand); err == nil {
				file = cand
				break
			}
		}
	}
	if file == "" {
		return fmt.Errorf("no seed file found (pass --file <path> or create seed.json / db/seed.json)")
	}

	raw, err := os.ReadFile(file)
	if err != nil {
		return err
	}
	var payload map[string][]map[string]any
	if err := json.Unmarshal(raw, &payload); err != nil {
		return fmt.Errorf("invalid seed JSON in %s: %w", file, err)
	}

	t = fallbackToSQLite(t)
	switch t.driver {
	case "turso":
		for col, docs := range payload {
			if err := execTurso(t.urlVal, t.tokVal, fmt.Sprintf(`CREATE TABLE IF NOT EXISTS "%s" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`, col)); err != nil {
				return err
			}
			for _, doc := range docs {
				id, _ := doc["id"].(string)
				if id == "" {
					id = fmt.Sprintf("seed-%d", time.Now().UnixNano())
					doc["id"] = id
				}
				b, _ := json.Marshal(doc)
				if err := execTursoArgs(t.urlVal, t.tokVal, fmt.Sprintf(`INSERT OR REPLACE INTO "%s" (id, data) VALUES (?, ?)`, col), id, string(b)); err != nil {
					return err
				}
			}
			fmt.Printf("Seeded %s: %d record(s)\n", col, len(docs))
		}
		return nil
	case "upstash":
		for col, docs := range payload {
			for _, doc := range docs {
				id, _ := doc["id"].(string)
				if id == "" {
					id = fmt.Sprintf("seed-%d", time.Now().UnixNano())
					doc["id"] = id
				}
				b, _ := json.Marshal(doc)
				if _, err := execUpstash(t.urlVal, t.tokVal, "HSET", "oniya:"+col, id, string(b)); err != nil {
					return err
				}
			}
			fmt.Printf("Seeded %s: %d record(s)\n", col, len(docs))
		}
		return nil
	case "sqlite":
		path := t.urlVal
		if path == "" {
			path = "oniya.db"
		}
		return runSQLiteOp("seed", path, nil, payload)
	case "postgres", "mongodb":
		return runNodeOp("seed", t, nil, payload)
	default:
		return fmt.Errorf("unsupported driver %q", t.driver)
	}
}

func runEnv(t dbTarget) error {
	if _, err := os.Stat(".env.example"); err == nil {
		fmt.Println(".env.example already exists.")
		return nil
	}
	var tpl string
	switch t.driver {
	case "mongodb":
		tpl = "# Oniya DB Configuration (MongoDB)\nONIYA_DB=mongodb\nMONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/oniya\n"
	case "postgres":
		tpl = "# Oniya DB Configuration (Postgres)\nONIYA_DB=postgres\nDATABASE_URL=postgres://user:pass@host:5432/oniya\n"
	case "upstash":
		tpl = "# Oniya DB Configuration (Upstash Redis)\nONIYA_DB=upstash\nUPSTASH_REDIS_REST_URL=https://your-db.upstash.io\nUPSTASH_REDIS_REST_TOKEN=your-upstash-token\n"
	default:
		tpl = "# Oniya DB Configuration (Turso)\nTURSO_DATABASE_URL=libsql://your-db-your-org.turso.io\nTURSO_AUTH_TOKEN=your-turso-auth-token\n"
	}
	if err := os.WriteFile(".env.example", []byte(tpl), 0644); err != nil {
		return err
	}
	fmt.Println("Created .env.example")
	return nil
}

func findStores() []string {
	seen := map[string]bool{}
	var out []string
	for _, p := range []string{"src/api.oniya.md", "api.oniya.md"} {
		data, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		for _, ep := range render.ExtractEndpoints(string(data)) {
			if ep.Store != "" && !seen[ep.Store] {
				seen[ep.Store] = true
				out = append(out, ep.Store)
			}
		}
	}
	return out
}

func findOniyaDBModule() string {
	candidates := []string{
		filepath.Join("node_modules", "@oniya-labs", "ui", "db.mjs"),
		filepath.Join("packages", "ui", "db.mjs"),
	}
	if p := os.Getenv("ONIYA_UI_DB_PATH"); p != "" {
		candidates = append([]string{p}, candidates...)
	}
	for _, c := range candidates {
		if _, err := os.Stat(c); err == nil {
			abs, err := filepath.Abs(c)
			if err == nil {
				return abs
			}
			return c
		}
	}
	return ""
}

func runSQLiteOp(op, file string, stores []string, seedData map[string][]map[string]any) error {
	db, err := sql.Open("sqlite", file)
	if err != nil {
		return err
	}
	defer db.Close()

	switch op {
	case "check":
		return db.Ping()
	case "migrate":
		for _, s := range stores {
			if _, err := db.Exec(fmt.Sprintf(`CREATE TABLE IF NOT EXISTS "%s" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`, s)); err != nil {
				return err
			}
		}
		return nil
	case "inspect":
		for _, s := range stores {
			if _, err := db.Exec(fmt.Sprintf(`CREATE TABLE IF NOT EXISTS "%s" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`, s)); err != nil {
				return err
			}
			var cnt int
			if err := db.QueryRow(fmt.Sprintf(`SELECT COUNT(*) FROM "%s"`, s)).Scan(&cnt); err != nil {
				return err
			}
			fmt.Printf("  %-18s: %d record(s)\n", s, cnt)
		}
		return nil
	case "seed":
		for col, docs := range seedData {
			if _, err := db.Exec(fmt.Sprintf(`CREATE TABLE IF NOT EXISTS "%s" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`, col)); err != nil {
				return err
			}
			for _, doc := range docs {
				id, _ := doc["id"].(string)
				if id == "" {
					id = fmt.Sprintf("seed-%d", time.Now().UnixNano())
					doc["id"] = id
				}
				b, _ := json.Marshal(doc)
				if _, err := db.Exec(fmt.Sprintf(`INSERT OR REPLACE INTO "%s" (id, data) VALUES (?, ?)`, col), id, string(b)); err != nil {
					return err
				}
			}
			fmt.Printf("Seeded %s: %d record(s)\n", col, len(docs))
		}
		return nil
	default:
		return fmt.Errorf("unknown sqlite op %q", op)
	}
}

func runNodeOp(op string, t dbTarget, stores []string, seedData map[string][]map[string]any) error {
	modPath := findOniyaDBModule()
	if modPath == "" {
		return fmt.Errorf("%s CLI operations require @oniya-labs/ui installed (run: npm install @oniya-labs/ui)", t.driver)
	}

	storesJSON, _ := json.Marshal(stores)
	seedJSON, _ := json.Marshal(seedData)

	script := fmt.Sprintf(`
import { createDB } from %q;
const op = process.env.ONIYA_DB_OP;
const driver = process.env.ONIYA_DB_DRIVER;
const url = process.env.ONIYA_DB_URL || undefined;
const stores = JSON.parse(process.env.ONIYA_DB_STORES || "[]");
const seedData = JSON.parse(process.env.ONIYA_DB_SEED || "null");
const db = createDB({ driver, url });
try {
  if (op === "check") {
    await db.client();
  } else if (op === "migrate") {
    for (const s of stores) await db.collection(s).count();
  } else if (op === "inspect") {
    for (const s of stores) {
      const n = await db.collection(s).count();
      console.log("  " + s.padEnd(18) + ": " + n + " record(s)");
    }
  } else if (op === "seed" && seedData) {
    for (const [col, docs] of Object.entries(seedData)) {
      const c = db.collection(col);
      for (const doc of docs) {
        if (doc.id && (await c.get(doc.id))) await c.update(doc.id, doc);
        else await c.insert(doc);
      }
      console.log("Seeded " + col + ": " + docs.length + " record(s)");
    }
  }
} finally {
  await db.close();
}
`, modPath)

	cmd := exec.Command("node", "--input-type=module", "-e", script)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	cmd.Env = append(os.Environ(),
		"ONIYA_DB_OP="+op,
		"ONIYA_DB_DRIVER="+t.driver,
		"ONIYA_DB_URL="+t.urlVal,
		"ONIYA_DB_STORES="+string(storesJSON),
		"ONIYA_DB_SEED="+string(seedJSON),
	)
	return cmd.Run()
}

func execTursoArgs(rawURL, token, sql string, args ...string) error {
	httpURL := strings.TrimRight(strings.Replace(rawURL, "libsql://", "https://", 1), "/") + "/v2/pipeline"
	stmt := map[string]any{"sql": sql}
	if len(args) > 0 {
		tArgs := make([]map[string]any, 0, len(args))
		for _, a := range args {
			tArgs = append(tArgs, map[string]any{"type": "text", "value": a})
		}
		stmt["args"] = tArgs
	}
	payload, _ := json.Marshal(map[string]any{
		"requests": []any{
			map[string]any{"type": "execute", "stmt": stmt},
			map[string]any{"type": "close"},
		},
	})
	req, err := http.NewRequest("POST", httpURL, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("content-type", "application/json")
	if token != "" {
		req.Header.Set("authorization", "Bearer "+token)
	}
	resp, err := (&http.Client{Timeout: 8 * time.Second}).Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("turso HTTP %d", resp.StatusCode)
	}
	return nil
}

func execTurso(rawURL, token, sql string) error {
	return execTursoArgs(rawURL, token, sql)
}

func countTurso(rawURL, token, tbl string) (int, error) {
	httpURL := strings.TrimRight(strings.Replace(rawURL, "libsql://", "https://", 1), "/") + "/v2/pipeline"
	sql := fmt.Sprintf(`SELECT COUNT(*) FROM "%s"`, tbl)
	payload, _ := json.Marshal(map[string]any{
		"requests": []any{
			map[string]any{"type": "execute", "stmt": map[string]any{"sql": sql}},
			map[string]any{"type": "close"},
		},
	})
	req, err := http.NewRequest("POST", httpURL, bytes.NewReader(payload))
	if err != nil {
		return 0, err
	}
	req.Header.Set("content-type", "application/json")
	if token != "" {
		req.Header.Set("authorization", "Bearer "+token)
	}
	resp, err := (&http.Client{Timeout: 8 * time.Second}).Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return 0, fmt.Errorf("turso HTTP %d", resp.StatusCode)
	}
	var out struct {
		Results []struct {
			Response struct {
				Result struct {
					Rows [][]struct {
						Value any `json:"value"`
					} `json:"rows"`
				} `json:"result"`
			} `json:"response"`
		} `json:"results"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return 0, err
	}
	if len(out.Results) > 0 && len(out.Results[0].Response.Result.Rows) > 0 && len(out.Results[0].Response.Result.Rows[0]) > 0 {
		v := out.Results[0].Response.Result.Rows[0][0].Value
		switch n := v.(type) {
		case float64:
			return int(n), nil
		case string:
			var parsed int
			fmt.Sscanf(n, "%d", &parsed)
			return parsed, nil
		}
	}
	return 0, nil
}

func pingTurso(rawURL, token string) error {
	if err := execTurso(rawURL, token, "SELECT 1"); err != nil {
		return fmt.Errorf("turso connection failed: %w", err)
	}
	return nil
}

func execUpstash(rawURL, token string, cmdArgs ...string) (any, error) {
	httpURL := strings.TrimRight(rawURL, "/")
	payload, _ := json.Marshal(cmdArgs)
	req, err := http.NewRequest("POST", httpURL, bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("content-type", "application/json")
	if token != "" {
		req.Header.Set("authorization", "Bearer "+token)
	}
	resp, err := (&http.Client{Timeout: 8 * time.Second}).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("upstash HTTP %d", resp.StatusCode)
	}
	var out struct {
		Result any    `json:"result"`
		Error  string `json:"error"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return nil, err
	}
	if out.Error != "" {
		return nil, fmt.Errorf("upstash error: %s", out.Error)
	}
	return out.Result, nil
}
