package dbcmd

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/oniya-labs/core/internal/dev"
)

func TestResolveTarget(t *testing.T) {
	t.Setenv("ONIYA_DB", "")
	t.Setenv("TURSO_DATABASE_URL", "")
	t.Setenv("MONGODB_URI", "mongodb+srv://user:pass@cluster.mongodb.net/app")
	t.Setenv("DATABASE_URL", "")
	t.Setenv("UPSTASH_REDIS_REST_URL", "")

	target := resolveTarget(&dev.Config{})
	if target.driver != "mongodb" || target.urlEnv != "MONGODB_URI" {
		t.Fatalf("expected mongodb inferred from MONGODB_URI, got %+v", target)
	}

	target2 := resolveTarget(&dev.Config{DB: dev.DBConfig{Driver: "turso"}})
	if target2.driver != "turso" || target2.urlEnv != "TURSO_DATABASE_URL" || target2.tokEnv != "TURSO_AUTH_TOKEN" {
		t.Fatalf("unexpected turso target: %+v", target2)
	}
}

func TestSQLiteCheckMigrateSeedInspect(t *testing.T) {
	tmp := t.TempDir()
	orig, _ := os.Getwd()
	if err := os.Chdir(tmp); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(orig) })

	apiMD := "---\nstore: tasks\n---\n:::endpoint GET /api/tasks\nstore: tasks\n:::\n"
	if err := os.WriteFile(filepath.Join(tmp, "api.oniya.md"), []byte(apiMD), 0644); err != nil {
		t.Fatal(err)
	}
	seed := `{"tasks":[{"id":"t1","title":"Ship 0.6.1"}]}`
	if err := os.WriteFile(filepath.Join(tmp, "seed.json"), []byte(seed), 0644); err != nil {
		t.Fatal(err)
	}
	t.Setenv("ONIYA_DB", "sqlite")
	t.Setenv("ONIYA_SQLITE_PATH", filepath.Join(tmp, "test.db"))

	for _, args := range [][]string{
		{"check"},
		{"migrate"},
		{"seed"},
		{"inspect"},
		{"env"},
	} {
		if err := Run(args); err != nil {
			t.Fatalf("Run(%v) failed: %v", args, err)
		}
	}

	if _, err := os.Stat(filepath.Join(tmp, ".env.example")); err != nil {
		t.Fatalf("expected .env.example to be created: %v", err)
	}
}

func TestTursoAndUpstashHTTP(t *testing.T) {
	var seenSQL []string
	tursoSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Requests []struct {
				Type string `json:"type"`
				Stmt struct {
					SQL string `json:"sql"`
				} `json:"stmt"`
			} `json:"requests"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		for _, req := range body.Requests {
			if req.Type == "execute" {
				seenSQL = append(seenSQL, req.Stmt.SQL)
			}
		}
		w.Header().Set("content-type", "application/json")
		_, _ = w.Write([]byte(`{"results":[{"response":{"result":{"rows":[[{"value":2}]]}}}]}`))
	}))
	defer tursoSrv.Close()

	if err := pingTurso(tursoSrv.URL, "tok"); err != nil {
		t.Fatalf("pingTurso failed: %v", err)
	}
	cnt, err := countTurso(tursoSrv.URL, "tok", "items")
	if err != nil || cnt != 2 {
		t.Fatalf("countTurso expected 2, got %d (%v)", cnt, err)
	}
	if len(seenSQL) < 2 {
		t.Fatalf("expected SQL requests recorded, got %v", seenSQL)
	}

	upstashSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("content-type", "application/json")
		_, _ = w.Write([]byte(`{"result":"PONG"}`))
	}))
	defer upstashSrv.Close()

	res, err := execUpstash(upstashSrv.URL, "tok", "PING")
	if err != nil || res != "PONG" {
		t.Fatalf("execUpstash expected PONG, got %v (%v)", res, err)
	}
}

func TestFallbackToSQLiteAndEnvOverride(t *testing.T) {
	t.Setenv("ONIYA_DB", "sqlite")
	target := resolveTarget(&dev.Config{DB: dev.DBConfig{Driver: "turso"}})
	if target.driver != "sqlite" {
		t.Fatalf("expected ONIYA_DB=sqlite to override config, got %s", target.driver)
	}

	t.Setenv("ONIYA_DB", "")
	t.Setenv("TURSO_DATABASE_URL", "")
	tursoTarget := resolveTarget(&dev.Config{DB: dev.DBConfig{Driver: "turso"}})
	fb := fallbackToSQLite(tursoTarget)
	if fb.driver != "sqlite" {
		t.Fatalf("expected fallback to sqlite when TURSO_DATABASE_URL is empty, got %s", fb.driver)
	}
}
