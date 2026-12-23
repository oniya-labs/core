package dbcmd

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/oniya-labs/core/internal/dev"
)

func Run(args []string) error {
	sub := "check"
	if len(args) > 0 {
		sub = args[0]
	}

	dev.LoadDotEnv(".env")
	cfg, err := dev.LoadConfig("oniya.toml")
	if err != nil {
		cfg = &dev.Config{Name: "oniya-app"}
	}

	switch sub {
	case "check", "status":
		driver := cfg.DB.Driver
		if driver == "" {
			driver = os.Getenv("ONIYA_DB")
		}
		if driver == "" {
			driver = "sqlite"
		}
		fmt.Printf("Oniya DB check (%s)\n", cfg.Name)
		fmt.Printf("  driver    : %s\n", driver)

		urlEnv := cfg.DB.UrlEnv
		if urlEnv == "" {
			switch driver {
			case "turso":
				urlEnv = "TURSO_DATABASE_URL"
			case "mongodb":
				urlEnv = "MONGODB_URI"
			case "postgres":
				urlEnv = "DATABASE_URL"
			}
		}
		tokEnv := cfg.DB.TokenEnv
		if tokEnv == "" && driver == "turso" {
			tokEnv = "TURSO_AUTH_TOKEN"
		}

		if urlEnv != "" {
			val := os.Getenv(urlEnv)
			if val == "" {
				fmt.Printf("  %-10s: not set (fallback: local sqlite oniya.db)\n", urlEnv)
				return nil
			}
			fmt.Printf("  %-10s: set\n", urlEnv)
			if tokEnv != "" {
				if os.Getenv(tokEnv) == "" {
					fmt.Printf("  %-10s: NOT SET\n", tokEnv)
				} else {
					fmt.Printf("  %-10s: set\n", tokEnv)
				}
			}
			if driver == "turso" {
				return pingTurso(val, os.Getenv(tokEnv))
			}
		} else {
			fmt.Println("  storage   : local SQLite (oniya.db)")
		}
		return nil

	case "env":
		if _, err := os.Stat(".env.example"); err == nil {
			fmt.Println(".env.example already exists.")
			return nil
		}
		tpl := "# Oniya DB Configuration\nTURSO_DATABASE_URL=libsql://your-db-your-org.turso.io\nTURSO_AUTH_TOKEN=your-turso-auth-token\n"
		if err := os.WriteFile(".env.example", []byte(tpl), 0644); err != nil {
			return err
		}
		fmt.Println("Created .env.example")
		return nil

	default:
		return fmt.Errorf("unknown subcommand %q (use: check | env)", sub)
	}
}

func pingTurso(rawURL, token string) error {
	httpURL := strings.TrimRight(strings.Replace(rawURL, "libsql://", "https://", 1), "/") + "/v2/pipeline"
	payload, _ := json.Marshal(map[string]any{
		"requests": []any{
			map[string]any{"type": "execute", "stmt": map[string]any{"sql": "SELECT 1"}},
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
	client := &http.Client{Timeout: 8 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("turso connection failed: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("turso returned HTTP %d", resp.StatusCode)
	}
	fmt.Println("  status    : connected (Turso HTTP OK)")
	return nil
}
