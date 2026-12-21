package mock

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"
)

type Store struct {
	mu      sync.RWMutex
	records map[string][]map[string]any
	seq     int
}

func NewStore() *Store {
	return &Store{records: map[string][]map[string]any{}}
}

func (s *Store) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"status": "ok", "service": "oniya-mock"})
	})
	mux.HandleFunc("/api/_routes", func(w http.ResponseWriter, r *http.Request) {
		s.mu.RLock()
		counts := map[string]int{}
		for k, v := range s.records {
			counts[k] = len(v)
		}
		s.mu.RUnlock()
		writeJSON(w, http.StatusOK, map[string]any{"resources": counts})
	})
	mux.HandleFunc("/api/", s.handleAPI)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		mux.ServeHTTP(w, r)
	})
}

func (s *Store) handleAPI(w http.ResponseWriter, r *http.Request) {
	path := strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/"), "/")
	if path == "" {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "resource name required"})
		return
	}
	parts := strings.Split(path, "/")
	resource := parts[0]

	switch r.Method {
	case http.MethodGet:
		s.mu.RLock()
		items := append([]map[string]any{}, s.records[resource]...)
		s.mu.RUnlock()
		if items == nil {
			items = []map[string]any{}
		}
		writeJSON(w, http.StatusOK, map[string]any{"resource": resource, "count": len(items), "items": items})

	case http.MethodPost:
		payload := map[string]any{}
		ct := strings.ToLower(r.Header.Get("Content-Type"))
		if strings.Contains(ct, "application/json") {
			if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
				writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid JSON body"})
				return
			}
		} else {
			if err := r.ParseForm(); err != nil {
				writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid form body"})
				return
			}
			for k, vals := range r.PostForm {
				if len(vals) == 1 {
					payload[k] = vals[0]
				} else {
					payload[k] = vals
				}
			}
		}

		s.mu.Lock()
		s.seq++
		payload["id"] = fmt.Sprintf("%d", s.seq)
		payload["_created_at"] = time.Now().UTC().Format(time.RFC3339)
		s.records[resource] = append([]map[string]any{payload}, s.records[resource]...)
		s.mu.Unlock()

		// Return HTML confirmation for direct browser <form> posts.
		if strings.Contains(r.Header.Get("Accept"), "text/html") && !strings.Contains(ct, "application/json") {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.WriteHeader(http.StatusCreated)
			_, _ = fmt.Fprintf(w, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Received — Oniya Mock API</title><link rel="stylesheet" href="https://oniya-labs.github.io/core/assets/oniya.css"></head><body><main class="on-main" style="max-width:34rem"><div class="on-card on-stack on-gap-4"><span class="on-badge" data-variant="success">201 Created</span><h1 style="margin:0;font-size:1.4rem">Submission received</h1><p class="on-card-desc">Stored in <code>/api/%s</code> (record #%s).</p><a class="on-btn" data-variant="primary" style="width:fit-content" href="javascript:history.back()">← Back</a></div></main></body></html>`, resource, payload["id"])
			return
		}
		writeJSON(w, http.StatusCreated, payload)

	case http.MethodDelete:
		if len(parts) < 2 {
			s.mu.Lock()
			delete(s.records, resource)
			s.mu.Unlock()
			writeJSON(w, http.StatusOK, map[string]any{"deleted": resource})
			return
		}
		id := parts[1]
		s.mu.Lock()
		items := s.records[resource]
		kept := make([]map[string]any, 0, len(items))
		removed := false
		for _, item := range items {
			if fmt.Sprint(item["id"]) == id {
				removed = true
				continue
			}
			kept = append(kept, item)
		}
		s.records[resource] = kept
		s.mu.Unlock()
		if !removed {
			writeJSON(w, http.StatusNotFound, map[string]any{"error": "record not found"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"deleted": id})

	default:
		writeJSON(w, http.StatusMethodNotAllowed, map[string]any{"error": "method not allowed"})
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func Run(args []string) error {
	fs := flag.NewFlagSet("mock", flag.ContinueOnError)
	host := fs.String("host", "127.0.0.1", "Host interface to bind")
	port := fs.String("port", "4000", "Port to listen on")
	if err := fs.Parse(args); err != nil {
		return err
	}
	addr := *host + ":" + *port
	store := NewStore()
	log.Printf("Oniya Mock API listening on http://%s (POST/GET/DELETE /api/<resource>)", addr)
	return http.ListenAndServe(addr, store.Handler())
}
