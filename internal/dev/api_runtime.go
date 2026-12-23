package dev

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/oniya-labs/core/internal/render"
	_ "modernc.org/sqlite"
)

type docStore interface {
	driver() string
	list(col string) ([]map[string]any, error)
	get(col, id string) (map[string]any, error)
	put(col, id string, doc map[string]any) error
	remove(col, id string) (bool, error)
	clear(col string) error
}

type sqliteDocStore struct {
	db *sql.DB
}

func (s *sqliteDocStore) driver() string { return "sqlite" }

func (s *sqliteDocStore) ensure(col string) error {
	_, err := s.db.Exec(fmt.Sprintf(`CREATE TABLE IF NOT EXISTS "%s" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`, safeIdent(col)))
	return err
}

func (s *sqliteDocStore) list(col string) ([]map[string]any, error) {
	if err := s.ensure(col); err != nil {
		return nil, err
	}
	rows, err := s.db.Query(fmt.Sprintf(`SELECT data FROM "%s"`, safeIdent(col)))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var raw string
		if err := rows.Scan(&raw); err != nil {
			return nil, err
		}
		var doc map[string]any
		if json.Unmarshal([]byte(raw), &doc) == nil {
			out = append(out, doc)
		}
	}
	return out, nil
}

func (s *sqliteDocStore) get(col, id string) (map[string]any, error) {
	if err := s.ensure(col); err != nil {
		return nil, err
	}
	var raw string
	err := s.db.QueryRow(fmt.Sprintf(`SELECT data FROM "%s" WHERE id = ?`, safeIdent(col)), id).Scan(&raw)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var doc map[string]any
	if err := json.Unmarshal([]byte(raw), &doc); err != nil {
		return nil, err
	}
	return doc, nil
}

func (s *sqliteDocStore) put(col, id string, doc map[string]any) error {
	if err := s.ensure(col); err != nil {
		return err
	}
	doc["id"] = id
	b, err := json.Marshal(doc)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(fmt.Sprintf(`INSERT OR REPLACE INTO "%s" (id, data) VALUES (?, ?)`, safeIdent(col)), id, string(b))
	return err
}

func (s *sqliteDocStore) remove(col, id string) (bool, error) {
	if err := s.ensure(col); err != nil {
		return false, err
	}
	res, err := s.db.Exec(fmt.Sprintf(`DELETE FROM "%s" WHERE id = ?`, safeIdent(col)), id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

func (s *sqliteDocStore) clear(col string) error {
	if err := s.ensure(col); err != nil {
		return err
	}
	_, err := s.db.Exec(fmt.Sprintf(`DELETE FROM "%s"`, safeIdent(col)))
	return err
}

type tursoDocStore struct {
	httpURL string
	token   string
}

func (t *tursoDocStore) driver() string { return "turso" }

func (t *tursoDocStore) exec(sqlStr string, args ...string) ([][]any, error) {
	stmt := map[string]any{"sql": sqlStr}
	if len(args) > 0 {
		a := make([]map[string]any, 0, len(args))
		for _, v := range args {
			a = append(a, map[string]any{"type": "text", "value": v})
		}
		stmt["args"] = a
	}
	payload, _ := json.Marshal(map[string]any{
		"requests": []any{
			map[string]any{"type": "execute", "stmt": stmt},
			map[string]any{"type": "close"},
		},
	})
	req, err := http.NewRequest("POST", t.httpURL, bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("content-type", "application/json")
	if t.token != "" {
		req.Header.Set("authorization", "Bearer "+t.token)
	}
	resp, err := (&http.Client{Timeout: 8 * time.Second}).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("turso HTTP %d", resp.StatusCode)
	}
	var res struct {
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
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return nil, err
	}
	var rows [][]any
	if len(res.Results) > 0 {
		for _, r := range res.Results[0].Response.Result.Rows {
			row := make([]any, len(r))
			for i, c := range r {
				row[i] = c.Value
			}
			rows = append(rows, row)
		}
	}
	return rows, nil
}

func (t *tursoDocStore) ensure(col string) error {
	_, err := t.exec(fmt.Sprintf(`CREATE TABLE IF NOT EXISTS "%s" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`, safeIdent(col)))
	return err
}

func (t *tursoDocStore) list(col string) ([]map[string]any, error) {
	if err := t.ensure(col); err != nil {
		return nil, err
	}
	rows, err := t.exec(fmt.Sprintf(`SELECT data FROM "%s"`, safeIdent(col)))
	if err != nil {
		return nil, err
	}
	out := []map[string]any{}
	for _, r := range rows {
		if len(r) == 0 {
			continue
		}
		if s, ok := r[0].(string); ok {
			var doc map[string]any
			if json.Unmarshal([]byte(s), &doc) == nil {
				out = append(out, doc)
			}
		}
	}
	return out, nil
}

func (t *tursoDocStore) get(col, id string) (map[string]any, error) {
	if err := t.ensure(col); err != nil {
		return nil, err
	}
	rows, err := t.exec(fmt.Sprintf(`SELECT data FROM "%s" WHERE id = ?`, safeIdent(col)), id)
	if err != nil || len(rows) == 0 || len(rows[0]) == 0 {
		return nil, err
	}
	if s, ok := rows[0][0].(string); ok {
		var doc map[string]any
		if json.Unmarshal([]byte(s), &doc) == nil {
			return doc, nil
		}
	}
	return nil, nil
}

func (t *tursoDocStore) put(col, id string, doc map[string]any) error {
	if err := t.ensure(col); err != nil {
		return err
	}
	doc["id"] = id
	b, _ := json.Marshal(doc)
	_, err := t.exec(fmt.Sprintf(`INSERT OR REPLACE INTO "%s" (id, data) VALUES (?, ?)`, safeIdent(col)), id, string(b))
	return err
}

func (t *tursoDocStore) remove(col, id string) (bool, error) {
	cur, err := t.get(col, id)
	if err != nil || cur == nil {
		return false, err
	}
	_, err = t.exec(fmt.Sprintf(`DELETE FROM "%s" WHERE id = ?`, safeIdent(col)), id)
	return err == nil, err
}

func (t *tursoDocStore) clear(col string) error {
	if err := t.ensure(col); err != nil {
		return err
	}
	_, err := t.exec(fmt.Sprintf(`DELETE FROM "%s"`, safeIdent(col)))
	return err
}

func safeIdent(name string) string {
	var b strings.Builder
	for _, r := range name {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '_' {
			b.WriteRune(r)
		}
	}
	if b.Len() == 0 {
		return "items"
	}
	return b.String()
}

func openDocStore(cfg *Config) (docStore, error) {
	driver := strings.ToLower(strings.TrimSpace(os.Getenv("ONIYA_DB")))
	if driver == "" {
		driver = strings.ToLower(strings.TrimSpace(cfg.DB.Driver))
	}
	if tursoURL := os.Getenv("TURSO_DATABASE_URL"); tursoURL != "" && (driver == "" || driver == "turso") {
		httpURL := strings.TrimRight(strings.Replace(tursoURL, "libsql://", "https://", 1), "/") + "/v2/pipeline"
		return &tursoDocStore{httpURL: httpURL, token: os.Getenv("TURSO_AUTH_TOKEN")}, nil
	}
	dbPath := os.Getenv("ONIYA_SQLITE_PATH")
	if dbPath == "" {
		dbPath = "oniya.db"
	}
	db, err := sql.Open("sqlite", dbPath)
	if err != nil {
		return nil, err
	}
	return &sqliteDocStore{db: db}, nil
}

func newMarkdownAPIHandler(cfg *Config) (http.Handler, string, int) {
	var raw string
	for _, p := range []string{"src/api.oniya.md", "api.oniya.md"} {
		if b, err := os.ReadFile(p); err == nil {
			raw = string(b)
			break
		}
	}
	if raw == "" {
		return nil, "", 0
	}
	endpoints := render.ExtractEndpoints(raw)
	if len(endpoints) == 0 {
		return nil, "", 0
	}
	store, err := openDocStore(cfg)
	if err != nil {
		log.Printf("Oniya API DB open warning: %v", err)
		return nil, "", 0
	}

	h := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("access-control-allow-origin", "*")
		w.Header().Set("access-control-allow-methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
		w.Header().Set("access-control-allow-headers", "content-type,authorization,x-api-key")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		for _, ep := range endpoints {
			if ep.Method != strings.ToUpper(r.Method) {
				continue
			}
			params, ok := matchRoute(ep.Path, r.URL.Path)
			if !ok {
				continue
			}
			if ep.Auth == "bearer" && !strings.HasPrefix(r.Header.Get("authorization"), "Bearer ") {
				writeJSON(w, http.StatusUnauthorized, map[string]any{"error": "Unauthorized"})
				return
			}
			if ep.Auth == "key" && r.Header.Get("x-api-key") == "" {
				writeJSON(w, http.StatusUnauthorized, map[string]any{"error": "Missing x-api-key"})
				return
			}
			if ep.Cache > 0 {
				w.Header().Set("cache-control", fmt.Sprintf("public, max-age=%d", ep.Cache))
			}

			if ep.Store == "" {
				if ep.Path == "/api/health" || ep.Path == "/health" {
					writeJSON(w, http.StatusOK, map[string]any{
						"ok":       true,
						"serverDb": true,
						"driver":   store.driver(),
					})
					return
				}
				var parsed any
				if strings.HasPrefix(ep.Response, "{") || strings.HasPrefix(ep.Response, "[") {
					if json.Unmarshal([]byte(ep.Response), &parsed) == nil {
						writeJSON(w, ep.Status, parsed)
						return
					}
				}
				writeJSON(w, ep.Status, map[string]any{"message": ep.Response})
				return
			}

			switch ep.Method {
			case "GET":
				if id, hasID := params["id"]; hasID {
					doc, err := store.get(ep.Store, id)
					if err != nil {
						writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
						return
					}
					if doc == nil {
						writeJSON(w, http.StatusNotFound, map[string]any{"error": "Not Found"})
						return
					}
					writeJSON(w, http.StatusOK, doc)
					return
				}
				docs, err := store.list(ep.Store)
				if err != nil {
					writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
					return
				}
				q := r.URL.Query()
				filtered := filterSortDocs(docs, q)
				writeJSON(w, http.StatusOK, filtered)
				return

			case "POST":
				body := readBodyMap(r)
				if missing := checkRequired(body, ep.Required); len(missing) > 0 {
					writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Missing required field(s)", "fields": missing})
					return
				}
				if issues := validateSchemaMap(body, ep.Schema, true); len(issues) > 0 {
					writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Validation failed", "issues": issues})
					return
				}
				id, _ := body["id"].(string)
				if id == "" {
					id = fmt.Sprintf("%d", time.Now().UnixNano())
					body["id"] = id
				}
				if err := store.put(ep.Store, id, body); err != nil {
					writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
					return
				}
				writeJSON(w, ep.Status, body)
				return

			case "PUT", "PATCH":
				body := readBodyMap(r)
				if issues := validateSchemaMap(body, ep.Schema, false); len(issues) > 0 {
					writeJSON(w, http.StatusBadRequest, map[string]any{"error": "Validation failed", "issues": issues})
					return
				}
				id, hasID := params["id"]
				if !hasID {
					writeJSON(w, http.StatusOK, body)
					return
				}
				cur, err := store.get(ep.Store, id)
				if err != nil {
					writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
					return
				}
				if cur == nil {
					writeJSON(w, http.StatusNotFound, map[string]any{"error": "Not Found"})
					return
				}
				for k, v := range body {
					cur[k] = v
				}
				cur["id"] = id
				if err := store.put(ep.Store, id, cur); err != nil {
					writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
					return
				}
				writeJSON(w, http.StatusOK, cur)
				return

			case "DELETE":
				if id, hasID := params["id"]; hasID {
					ok, err := store.remove(ep.Store, id)
					if err != nil {
						writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
						return
					}
					if !ok {
						writeJSON(w, http.StatusNotFound, map[string]any{"error": "Not Found"})
						return
					}
					writeJSON(w, http.StatusOK, map[string]any{"deleted": id})
					return
				}
				if err := store.clear(ep.Store); err != nil {
					writeJSON(w, http.StatusInternalServerError, map[string]any{"error": err.Error()})
					return
				}
				writeJSON(w, http.StatusOK, map[string]any{"cleared": true})
				return
			}
		}
		writeJSON(w, http.StatusNotFound, map[string]any{"error": "Not Found", "path": r.URL.Path})
	})

	return h, store.driver(), len(endpoints)
}

func matchRoute(pattern, actual string) (map[string]string, bool) {
	pSegs := strings.Split(strings.Trim(pattern, "/"), "/")
	aSegs := strings.Split(strings.Trim(actual, "/"), "/")
	if len(pSegs) != len(aSegs) {
		return nil, false
	}
	params := map[string]string{}
	for i := range pSegs {
		if strings.HasPrefix(pSegs[i], ":") {
			params[pSegs[i][1:]] = aSegs[i]
		} else if pSegs[i] != aSegs[i] {
			return nil, false
		}
	}
	return params, true
}

func readBodyMap(r *http.Request) map[string]any {
	body := map[string]any{}
	if r.Body == nil {
		return body
	}
	b, err := io.ReadAll(io.LimitReader(r.Body, 2<<20))
	if err != nil || len(b) == 0 {
		return body
	}
	_ = json.Unmarshal(b, &body)
	return body
}

func checkRequired(body map[string]any, reqCSV string) []string {
	if reqCSV == "" {
		return nil
	}
	var missing []string
	for _, f := range strings.Split(reqCSV, ",") {
		f = strings.TrimSpace(f)
		if f == "" {
			continue
		}
		v, ok := body[f]
		if !ok || v == nil || v == "" {
			missing = append(missing, f)
		}
	}
	return missing
}

func validateSchemaMap(body map[string]any, schemaStr string, isCreate bool) []string {
	if schemaStr == "" {
		return nil
	}
	var issues []string
	for _, part := range strings.Split(schemaStr, ",") {
		spec := strings.TrimSpace(part)
		if spec == "" {
			continue
		}
		kv := strings.SplitN(spec, ":", 2)
		name := strings.TrimSpace(kv[0])
		rawType := "string"
		if len(kv) > 1 {
			rawType = strings.TrimSpace(kv[1])
		}
		req := strings.HasSuffix(rawType, "!")
		typ := strings.ToLower(strings.TrimSuffix(rawType, "!"))
		val, exists := body[name]
		if (!exists || val == nil || val == "") && isCreate && req {
			issues = append(issues, name+" is required")
			continue
		}
		if !exists || val == nil {
			continue
		}
		switch typ {
		case "number":
			if _, ok := val.(float64); !ok {
				issues = append(issues, name+" must be number")
			}
		case "boolean":
			if _, ok := val.(bool); !ok {
				issues = append(issues, name+" must be boolean")
			}
		case "string":
			if _, ok := val.(string); !ok {
				issues = append(issues, name+" must be string")
			}
		case "array":
			if _, ok := val.([]any); !ok {
				issues = append(issues, name+" must be array")
			}
		case "object":
			if _, ok := val.(map[string]any); !ok {
				issues = append(issues, name+" must be object")
			}
		}
	}
	return issues
}

func filterSortDocs(docs []map[string]any, q map[string][]string) []map[string]any {
	reserved := map[string]bool{"limit": true, "_limit": true, "offset": true, "_offset": true, "sort": true, "q": true, "_q": true, "search": true, "include": true}
	var out []map[string]any
	var qStr string
	for _, key := range []string{"q", "_q", "search"} {
		if vals := q[key]; len(vals) > 0 && strings.TrimSpace(vals[0]) != "" {
			qStr = strings.ToLower(strings.TrimSpace(vals[0]))
			break
		}
	}
	terms := strings.Fields(qStr)

	for _, doc := range docs {
		match := true
		for k, vals := range q {
			if reserved[k] || len(vals) == 0 || vals[0] == "" {
				continue
			}
			if fmt.Sprint(doc[k]) != vals[0] {
				match = false
				break
			}
		}
		if !match {
			continue
		}
		if len(terms) > 0 {
			b, _ := json.Marshal(doc)
			hay := strings.ToLower(string(b))
			for _, t := range terms {
				if !strings.Contains(hay, t) {
					match = false
					break
				}
			}
			if !match {
				continue
			}
		}
		out = append(out, doc)
	}

	if vals := q["sort"]; len(vals) > 0 && vals[0] != "" {
		sf := vals[0]
		desc := strings.HasPrefix(sf, "-")
		if desc {
			sf = sf[1:]
		}
		sort.SliceStable(out, func(i, j int) bool {
			ai, bi := fmt.Sprint(out[i][sf]), fmt.Sprint(out[j][sf])
			if desc {
				return ai > bi
			}
			return ai < bi
		})
	}

	off, _ := strconv.Atoi(firstQueryVal(q, "_offset", "offset"))
	lim, _ := strconv.Atoi(firstQueryVal(q, "_limit", "limit"))
	if off < 0 {
		off = 0
	}
	if off > len(out) {
		return []map[string]any{}
	}
	out = out[off:]
	if lim > 0 && lim < len(out) {
		out = out[:lim]
	}
	if out == nil {
		return []map[string]any{}
	}
	return out
}

func firstQueryVal(q map[string][]string, keys ...string) string {
	for _, k := range keys {
		if v := q[k]; len(v) > 0 && v[0] != "" {
			return v[0]
		}
	}
	return ""
}

func writeJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("content-type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}
