package render

import (
	"encoding/json"
	"fmt"
	"strings"
)

// Endpoint represents a :::endpoint directive inside an .oniya.md file.
type Endpoint struct {
	Method   string `json:"method"`
	Path     string `json:"path"`
	Status   int    `json:"status"`
	Response string `json:"response"`
	Store    string `json:"store,omitempty"`
	Persist  bool   `json:"persist,omitempty"`
	Required string `json:"required,omitempty"`
	Auth     string `json:"auth,omitempty"`
	Cache    int    `json:"cache,omitempty"`
	Rate     int    `json:"rate,omitempty"`
	Stream   bool   `json:"stream,omitempty"`
	Headers  string `json:"headers,omitempty"`
	Summary  string `json:"summary,omitempty"`
	Schema   string `json:"schema,omitempty"`
	Index    string `json:"index,omitempty"`
	Code     string `json:"code,omitempty"`
}

type apiDefaults struct {
	Base    string
	Auth    string
	Rate    int
	Cache   int
	Persist bool
	DB      string
	DBName  string
}

func parseAPIDefaults(src string) apiDefaults {
	var d apiDefaults
	norm := strings.ReplaceAll(src, "\r\n", "\n")
	if !strings.HasPrefix(norm, "---\n") {
		return d
	}
	end := strings.Index(norm[4:], "\n---")
	if end == -1 {
		return d
	}
	for _, line := range strings.Split(norm[4:4+end], "\n") {
		colon := strings.IndexByte(line, ':')
		if colon == -1 {
			continue
		}
		key := strings.ToLower(strings.TrimSpace(line[:colon]))
		val := strings.TrimSpace(line[colon+1:])
		val = strings.Trim(val, `"'`)
		switch key {
		case "base":
			d.Base = val
		case "auth":
			d.Auth = strings.ToLower(val)
		case "rate":
			_, _ = fmt.Sscanf(val, "%d", &d.Rate)
		case "cache":
			_, _ = fmt.Sscanf(val, "%d", &d.Cache)
		case "db":
			d.DB = strings.ToLower(val)
		case "db_name":
			d.DBName = val
		case "persist":
			d.Persist = val == "true" || val == "1"
		}
	}
	return d
}

func joinBasePath(base, path string) string {
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	base = strings.TrimSpace(base)
	if base == "" || base == "/" {
		return path
	}
	if !strings.HasPrefix(base, "/") {
		base = "/" + base
	}
	base = strings.TrimRight(base, "/")
	if path == base || strings.HasPrefix(path, base+"/") {
		return path
	}
	return base + path
}

// PackageImport represents a :::use directive importing an npm package via unpkg/ESM URL.
type PackageImport struct {
	Spec string `json:"spec"`
	From string `json:"from"`
}

// ExtractImports parses all :::use directives from .oniya.md.
func ExtractImports(src string) []PackageImport {
	_, body := splitFrontmatter(src)
	var imports []PackageImport
	for _, rawLine := range strings.Split(strings.ReplaceAll(body, "\r\n", "\n"), "\n") {
		line := strings.TrimSpace(rawLine)
		if !strings.HasPrefix(line, ":::") {
			continue
		}
		rest := strings.TrimSpace(line[3:])
		sp := strings.IndexByte(rest, ' ')
		if sp == -1 || strings.ToLower(rest[:sp]) != "use" {
			continue
		}
		attrs := parseAttrs(rest[sp+1:])
		pkg := strings.TrimSpace(attrs["pkg"])
		from := strings.TrimSpace(attrs["from"])
		if from == "" && pkg != "" {
			from = fmt.Sprintf("https://unpkg.com/%s?module", pkg)
		}
		if from == "" {
			continue
		}
		spec := strings.TrimSpace(attrs["import"])
		if spec == "" {
			spec = strings.TrimSpace(attrs["name"])
		}
		if spec == "" && pkg != "" {
			base := strings.Split(pkg, "@")[0]
			if idx := strings.LastIndex(base, "/"); idx != -1 {
				base = base[idx+1:]
			}
			spec = strings.ReplaceAll(base, "-", "_")
		}
		if spec != "" {
			imports = append(imports, PackageImport{Spec: spec, From: from})
		}
	}
	return imports
}

// ExtractEndpoints parses all :::endpoint directives (and optional fenced js handler blocks) from .oniya.md.
func ExtractEndpoints(src string) []Endpoint {
	defaults := parseAPIDefaults(src)
	_, body := splitFrontmatter(src)
	lines := strings.Split(strings.ReplaceAll(body, "\r\n", "\n"), "\n")
	var endpoints []Endpoint
	for i := 0; i < len(lines); i++ {
		line := strings.TrimSpace(lines[i])
		if !strings.HasPrefix(line, ":::") {
			continue
		}
		rest := strings.TrimSpace(line[3:])
		sp := strings.IndexByte(rest, ' ')
		name := rest
		attrStr := ""
		if sp != -1 {
			name = rest[:sp]
			attrStr = rest[sp+1:]
		}
		if strings.ToLower(name) != "endpoint" {
			continue
		}
		attrs := parseAttrs(attrStr)
		method := strings.ToUpper(strings.TrimSpace(attrs["method"]))
		if method == "" {
			method = "GET"
		}
		rawPath := strings.TrimSpace(attrs["path"])
		if rawPath == "" {
			rawPath = "/api/hello"
		}
		path := joinBasePath(defaults.Base, rawPath)
		status := 200
		if attrs["status"] != "" {
			var parsed int
			if _, err := fmt.Sscanf(attrs["status"], "%d", &parsed); err == nil && parsed >= 100 && parsed <= 599 {
				status = parsed
			}
		} else if method == "POST" {
			status = 201
		}
		cacheSec := defaults.Cache
		if attrs["cache"] != "" {
			_, _ = fmt.Sscanf(attrs["cache"], "%d", &cacheSec)
		}
		rateLimit := defaults.Rate
		if attrs["rate"] != "" {
			_, _ = fmt.Sscanf(attrs["rate"], "%d", &rateLimit)
		}
		auth := strings.ToLower(strings.TrimSpace(attrs["auth"]))
		if auth == "" {
			auth = defaults.Auth
		}
		persist := defaults.Persist
		if attrs["persist"] != "" {
			persist = attrs["persist"] == "true" || attrs["persist"] == "1"
		}
		req := strings.TrimSpace(attrs["required"])
		if req == "" {
			req = strings.TrimSpace(attrs["validate"])
		}
		resp := strings.TrimSpace(attrs["response"])
		if resp == "" {
			resp = `{"ok":true}`
		}
		var codeLines []string
		if i+1 < len(lines) {
			next := strings.TrimSpace(lines[i+1])
			if strings.HasPrefix(next, "```js") || strings.HasPrefix(next, "```javascript") || strings.HasPrefix(next, "```ts") {
				i += 2
				for i < len(lines) && strings.TrimSpace(lines[i]) != "```" {
					codeLines = append(codeLines, lines[i])
					i++
				}
			}
		}
		endpoints = append(endpoints, Endpoint{
			Method:   method,
			Path:     path,
			Status:   status,
			Response: resp,
			Store:    strings.TrimSpace(attrs["store"]),
			Persist:  persist,
			Required: req,
			Auth:     auth,
			Cache:    cacheSec,
			Rate:     rateLimit,
			Stream:   attrs["stream"] == "true" || attrs["stream"] == "1",
			Headers:  strings.TrimSpace(attrs["headers"]),
			Summary:  strings.TrimSpace(attrs["summary"]),
			Schema:   strings.TrimSpace(attrs["schema"]),
			Index:    strings.TrimSpace(attrs["index"]),
			Code:     strings.Join(codeLines, "\n"),
		})
	}
	return endpoints
}

func pathMatcherJS(pattern string) string {
	if !strings.Contains(pattern, ":") {
		pJSON, _ := json.Marshal(pattern)
		return fmt.Sprintf("pathname === %s ? {} : null", pJSON)
	}
	parts := strings.Split(strings.Trim(pattern, "/"), "/")
	var regexParts []string
	for _, seg := range parts {
		if strings.HasPrefix(seg, ":") && len(seg) > 1 {
			regexParts = append(regexParts, fmt.Sprintf("(?<%s>[^/]+)", seg[1:]))
		} else {
			regexParts = append(regexParts, seg)
		}
	}
	reStr := "^/" + strings.Join(regexParts, "/") + "$"
	reJSON, _ := json.Marshal(reStr)
	return fmt.Sprintf("(pathname.match(new RegExp(%s))?.groups || null)", reJSON)
}

// RenderAPI compiles :::endpoint directives into a single universal Web-standard fetch(request) handler (api.js).
func RenderAPI(src string) string {
	defaults := parseAPIDefaults(src)
	imports := ExtractImports(src)
	endpoints := ExtractEndpoints(src)
	dbDriver := defaults.DB
	if dbDriver == "" {
		dbDriver = "cache"
	}
	useDbAdapter := dbDriver != "cache" && dbDriver != "memory"
	var b strings.Builder
	b.WriteString("// Generated by Oniya from .oniya.md (:::endpoint)\n")
	b.WriteString("// Universal Web-standard fetch(request) handler — runs in Mobile Service Workers, Cloudflare Workers, Deno, Bun & Node.\n")
	for _, imp := range imports {
		fromJSON, _ := json.Marshal(imp.From)
		b.WriteString(fmt.Sprintf("import %s from %s;\n", imp.Spec, fromJSON))
	}
	if len(imports) > 0 {
		b.WriteString("\n")
	}
	hasPersist := false
	hasSchema := false
	var indexPairs []string
	for _, ep := range endpoints {
		if ep.Persist && ep.Store != "" {
			hasPersist = true
		}
		if ep.Schema != "" {
			hasSchema = true
		}
		if ep.Index != "" && ep.Store != "" {
			for _, f := range strings.Split(ep.Index, ",") {
				f = strings.TrimSpace(f)
				if f != "" {
					indexPairs = append(indexPairs, ep.Store+":"+f)
				}
			}
		}
	}
	b.WriteString("const _stores = Object.create(null);\n")
	if useDbAdapter {
		b.WriteString("let _dbInst = null, _dbChecked = false;\n")
		b.WriteString("const _getDB = async () => {\n")
		b.WriteString("  if (_dbChecked) return _dbInst;\n")
		b.WriteString("  _dbChecked = true;\n")
		b.WriteString("  const env = typeof process !== \"undefined\" ? process.env : {};\n")
		if dbDriver == "auto" {
			b.WriteString("  if (!env.ONIYA_DB && !env.MONGODB_URI && !env.TURSO_DATABASE_URL && !env.DATABASE_URL && !env.UPSTASH_REDIS_REST_URL) return null;\n")
		}
		b.WriteString("  try {\n")
		b.WriteString("    const mod = await import(\"@oniya-labs/ui/db\").catch(() => import(\"../../core/packages/ui/db.mjs\"));\n")
		opts := ""
		if dbDriver != "auto" {
			dj, _ := json.Marshal(dbDriver)
			opts += fmt.Sprintf(" driver: %s,", dj)
		}
		if defaults.DBName != "" {
			nj, _ := json.Marshal(defaults.DBName)
			opts += fmt.Sprintf(" dbName: %s", nj)
		}
		b.WriteString(fmt.Sprintf("    _dbInst = mod.createDB({%s });\n", opts))
		b.WriteString("  } catch {}\n")
		b.WriteString("  return _dbInst;\n")
		b.WriteString("};\n")
	}
	if hasPersist {
		b.WriteString("const _loaded = Object.create(null);\n")
		b.WriteString("const _loadStore = async (key) => {\n")
		b.WriteString("  if (_loaded[key]) return _stores[key];\n")
		b.WriteString("  _loaded[key] = true;\n")
		if useDbAdapter {
			b.WriteString("  const db = await _getDB();\n")
			if len(indexPairs) > 0 {
				idxJSON, _ := json.Marshal(indexPairs)
				b.WriteString(fmt.Sprintf("  if (db) { for (const p of %s) { const [s, f] = p.split(\":\"); if (s === key) await db.collection(key).ensureIndex(f).catch(() => {}); } }\n", idxJSON))
			}
			b.WriteString("  if (db) { _stores[key] = await db.collection(key).list(); return _stores[key]; }\n")
		}
		b.WriteString("  if (typeof caches !== \"undefined\") {\n")
		b.WriteString("    try {\n")
		b.WriteString("      const c = await caches.open(\"oniya-store-v1\");\n")
		b.WriteString("      const hit = await c.match(\"https://oniya.store/\" + encodeURIComponent(key));\n")
		b.WriteString("      if (hit) { _stores[key] = await hit.json(); return _stores[key]; }\n")
		b.WriteString("    } catch {}\n")
		b.WriteString("  }\n")
		b.WriteString("  if (!_stores[key]) _stores[key] = [];\n")
		b.WriteString("  return _stores[key];\n")
		b.WriteString("};\n")
		b.WriteString("const _saveStore = async (key) => {\n")
		if useDbAdapter {
			b.WriteString("  const db = await _getDB();\n")
			b.WriteString("  if (db) {\n")
			b.WriteString("    const col = db.collection(key);\n")
			b.WriteString("    await col.clear();\n")
			b.WriteString("    for (const item of (_stores[key] || [])) await col.insert(item);\n")
			b.WriteString("    return;\n")
			b.WriteString("  }\n")
		}
		b.WriteString("  if (typeof caches !== \"undefined\") {\n")
		b.WriteString("    try {\n")
		b.WriteString("      const c = await caches.open(\"oniya-store-v1\");\n")
		b.WriteString("      await c.put(\"https://oniya.store/\" + encodeURIComponent(key), new Response(JSON.stringify(_stores[key] || []), { headers: { \"content-type\": \"application/json\" } }));\n")
		b.WriteString("    } catch {}\n")
		b.WriteString("  }\n")
		b.WriteString("};\n")
	}
	if hasSchema {
		b.WriteString(`const _validateSchema = (body, schemaStr, isCreate) => {
  const issues = [];
  for (const part of schemaStr.split(",")) {
    const spec = part.trim();
    if (!spec) continue;
    const [rawName, rawType = "string"] = spec.split(":").map((s) => s.trim());
    const req = rawType.endsWith("!");
    const typ = req ? rawType.slice(0, -1).toLowerCase() : rawType.toLowerCase();
    const val = body[rawName];
    if ((val === undefined || val === null || val === "") && isCreate && req) { issues.push(rawName + " is required"); continue; }
    if (val === undefined || val === null) continue;
    if (typ === "number" && typeof val !== "number") issues.push(rawName + " must be number");
    else if (typ === "boolean" && typeof val !== "boolean") issues.push(rawName + " must be boolean");
    else if (typ === "string" && typeof val !== "string") issues.push(rawName + " must be string");
    else if (typ === "array" && !Array.isArray(val)) issues.push(rawName + " must be array");
    else if (typ === "object" && (typeof val !== "object" || Array.isArray(val))) issues.push(rawName + " must be object");
  }
  return issues;
};
`)
	}
	b.WriteString("const _rates = Object.create(null);\n")
	b.WriteString("const _json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {\n")
	b.WriteString("  status,\n")
	b.WriteString("  headers: { \"content-type\": \"application/json; charset=utf-8\", \"access-control-allow-origin\": \"*\", ...extra }\n")
	b.WriteString("});\n")
	b.WriteString("const _rateOk = (key, maxPerMin) => {\n")
	b.WriteString("  const now = Date.now();\n")
	b.WriteString("  const win = (_rates[key] || []).filter((t) => now - t < 60000);\n")
	b.WriteString("  if (win.length >= maxPerMin) return false;\n")
	b.WriteString("  win.push(now); _rates[key] = win; return true;\n")
	b.WriteString("};\n\n")
	b.WriteString("export default {\n")
	b.WriteString("  async fetch(request) {\n")
	b.WriteString("    if (request.method === \"OPTIONS\") return new Response(null, { status: 204, headers: { \"access-control-allow-origin\": \"*\", \"access-control-allow-methods\": \"GET,POST,PUT,PATCH,DELETE,OPTIONS\", \"access-control-allow-headers\": \"content-type,authorization,x-api-key\" } });\n")
	b.WriteString("    const url = new URL(request.url, \"http://localhost\");\n")
	b.WriteString("    const { pathname } = url;\n")
	b.WriteString("    const query = Object.fromEntries(url.searchParams.entries());\n")
	b.WriteString("    const method = request.method.toUpperCase();\n\n")

	for i, ep := range endpoints {
		methodJSON, _ := json.Marshal(ep.Method)
		matcher := pathMatcherJS(ep.Path)
		b.WriteString(fmt.Sprintf("    if (method === %s) {\n", methodJSON))
		b.WriteString(fmt.Sprintf("      const params = %s;\n", matcher))
		b.WriteString("      if (params) {\n")

		// Auth guard
		if ep.Auth == "bearer" {
			b.WriteString("        if (!(request.headers.get(\"authorization\") || \"\").startsWith(\"Bearer \")) return _json({ error: \"Unauthorized\" }, 401);\n")
		} else if ep.Auth == "key" {
			b.WriteString("        if (!request.headers.get(\"x-api-key\")) return _json({ error: \"Missing x-api-key\" }, 401);\n")
		}

		// Rate limit
		if ep.Rate > 0 {
			b.WriteString(fmt.Sprintf("        if (!_rateOk(\"r%d\", %d)) return _json({ error: \"Too Many Requests\" }, 429);\n", i, ep.Rate))
		}

		// Extra response headers
		hdrExpr := "{}"
		if ep.Cache > 0 || ep.Headers != "" {
			parts := []string{}
			if ep.Cache > 0 {
				parts = append(parts, fmt.Sprintf(`"cache-control":"public, max-age=%d"`, ep.Cache))
			}
			if ep.Headers != "" && strings.HasPrefix(ep.Headers, "{") {
				parts = append(parts, fmt.Sprintf("...(%s)", ep.Headers))
			}
			hdrExpr = "{" + strings.Join(parts, ",") + "}"
		}

		if ep.Code != "" {
			for _, cl := range strings.Split(ep.Code, "\n") {
				b.WriteString("        " + cl + "\n")
			}
		} else if ep.Stream {
			b.WriteString("        const enc = new TextEncoder();\n")
			b.WriteString("        const stream = new ReadableStream({\n")
			b.WriteString("          async start(c) {\n")
			b.WriteString("            c.enqueue(enc.encode('event: thinking\\ndata: {\"label\":\"Streaming from Oniya API\"}\\n\\n'));\n")
			b.WriteString(fmt.Sprintf("            c.enqueue(enc.encode('event: token\\ndata: ' + JSON.stringify(%s) + '\\n\\n'));\n", ep.Response))
			b.WriteString("            c.enqueue(enc.encode('event: done\\ndata: {}\\n\\n'));\n")
			b.WriteString("            c.close();\n")
			b.WriteString("          }\n")
			b.WriteString("        });\n")
			b.WriteString("        return new Response(stream, { status: 200, headers: { \"content-type\": \"text/event-stream\", \"cache-control\": \"no-cache\", \"access-control-allow-origin\": \"*\" } });\n")
		} else if ep.Store != "" {
			storeJSON, _ := json.Marshal(ep.Store)
			b.WriteString(fmt.Sprintf("        const key = %s;\n", storeJSON))
			if ep.Persist {
				b.WriteString("        await _loadStore(key);\n")
			} else {
				b.WriteString("        if (!_stores[key]) _stores[key] = [];\n")
			}
			hasID := strings.Contains(ep.Path, ":id")
			switch ep.Method {
			case "GET":
				if hasID {
					b.WriteString("        const found = _stores[key].find((x) => x.id === params.id);\n")
					b.WriteString(fmt.Sprintf("        return found ? _json(found, 200, %s) : _json({ error: \"Not Found\" }, 404);\n", hdrExpr))
				} else {
					b.WriteString("        let items = _stores[key].slice();\n")
					b.WriteString("        for (const [qk, qv] of Object.entries(query)) {\n")
					b.WriteString("          if ([\"limit\",\"_limit\",\"offset\",\"_offset\",\"sort\",\"q\",\"_q\",\"search\",\"include\"].includes(qk) || qv === \"\") continue;\n")
					b.WriteString("          items = items.filter((x) => String(x?.[qk] ?? \"\") === qv);\n")
					b.WriteString("        }\n")
					b.WriteString("        const qStr = String(query.q ?? query._q ?? query.search ?? \"\").trim().toLowerCase();\n")
					b.WriteString("        if (qStr) { const terms = qStr.split(/\\s+/); items = items.filter((x) => { const s = JSON.stringify(Object.values(x || {})).toLowerCase(); return terms.every((t) => s.includes(t)); }); }\n")
					b.WriteString("        if (query.sort) { const desc = query.sort.startsWith(\"-\"); const sf = desc ? query.sort.slice(1) : query.sort; items.sort((a, b) => { const c = typeof a?.[sf] === \"number\" && typeof b?.[sf] === \"number\" ? a[sf] - b[sf] : String(a?.[sf] ?? \"\").localeCompare(String(b?.[sf] ?? \"\")); return desc ? -c : c; }); }\n")
					b.WriteString("        const off = Math.max(0, parseInt(query._offset ?? query.offset ?? \"0\", 10) || 0);\n")
					b.WriteString("        const lim = parseInt(query._limit ?? query.limit ?? \"0\", 10) || 0;\n")
					b.WriteString("        if (off > 0 || lim > 0) items = items.slice(off, lim > 0 ? off + lim : undefined);\n")
					b.WriteString(fmt.Sprintf("        return _json(items, 200, %s);\n", hdrExpr))
				}
			case "POST":
				b.WriteString("        let body = {}; try { body = await request.json(); } catch {}\n")
				if ep.Required != "" {
					reqList, _ := json.Marshal(strings.Split(ep.Required, ","))
					b.WriteString(fmt.Sprintf("        const missing = %s.map((f) => f.trim()).filter((f) => f && (body[f] === undefined || body[f] === \"\"));\n", reqList))
					b.WriteString("        if (missing.length) return _json({ error: \"Missing required field(s)\", fields: missing }, 400);\n")
				}
				if ep.Schema != "" {
					schJSON, _ := json.Marshal(ep.Schema)
					b.WriteString(fmt.Sprintf("        const issues = _validateSchema(body, %s, true);\n", schJSON))
					b.WriteString("        if (issues.length) return _json({ error: \"Validation failed\", issues }, 400);\n")
				}
				b.WriteString("        const item = { id: String(Date.now()), ...body };\n")
				b.WriteString("        _stores[key].push(item);\n")
				if ep.Persist {
					b.WriteString("        await _saveStore(key);\n")
				}
				b.WriteString(fmt.Sprintf("        return _json(item, %d, %s);\n", ep.Status, hdrExpr))
			case "PUT", "PATCH":
				b.WriteString("        let body = {}; try { body = await request.json(); } catch {}\n")
				if ep.Schema != "" {
					schJSON, _ := json.Marshal(ep.Schema)
					b.WriteString(fmt.Sprintf("        const issues = _validateSchema(body, %s, false);\n", schJSON))
					b.WriteString("        if (issues.length) return _json({ error: \"Validation failed\", issues }, 400);\n")
				}
				if hasID {
					b.WriteString("        const idx = _stores[key].findIndex((x) => x.id === params.id);\n")
					b.WriteString("        if (idx === -1) return _json({ error: \"Not Found\" }, 404);\n")
					b.WriteString("        _stores[key][idx] = { ..._stores[key][idx], ...body, id: params.id };\n")
					if ep.Persist {
						b.WriteString("        await _saveStore(key);\n")
					}
					b.WriteString(fmt.Sprintf("        return _json(_stores[key][idx], 200, %s);\n", hdrExpr))
				} else {
					b.WriteString(fmt.Sprintf("        return _json(body, 200, %s);\n", hdrExpr))
				}
			case "DELETE":
				if hasID {
					b.WriteString("        const prev = _stores[key].length;\n")
					b.WriteString("        _stores[key] = _stores[key].filter((x) => x.id !== params.id);\n")
					if ep.Persist {
						b.WriteString("        if (_stores[key].length < prev) await _saveStore(key);\n")
					}
					b.WriteString(fmt.Sprintf("        return _stores[key].length < prev ? _json({ deleted: params.id }, 200, %s) : _json({ error: \"Not Found\" }, 404);\n", hdrExpr))
				} else {
					b.WriteString("        _stores[key] = [];\n")
					if ep.Persist {
						b.WriteString("        await _saveStore(key);\n")
					}
					b.WriteString(fmt.Sprintf("        return _json({ cleared: true }, 200, %s);\n", hdrExpr))
				}
			default:
				b.WriteString(fmt.Sprintf("        return _json(%s, %d, %s);\n", ep.Response, ep.Status, hdrExpr))
			}
		} else {
			if ep.Required != "" && (ep.Method == "POST" || ep.Method == "PUT" || ep.Method == "PATCH") {
				reqList, _ := json.Marshal(strings.Split(ep.Required, ","))
				b.WriteString("        let body = {}; try { body = await request.json(); } catch {}\n")
				b.WriteString(fmt.Sprintf("        const missing = %s.map((f) => f.trim()).filter((f) => f && (body[f] === undefined || body[f] === \"\"));\n", reqList))
				b.WriteString("        if (missing.length) return _json({ error: \"Missing required field(s)\", fields: missing }, 400);\n")
			}
			if strings.HasPrefix(ep.Response, "{") || strings.HasPrefix(ep.Response, "[") {
				b.WriteString(fmt.Sprintf("        return _json(%s, %d, %s);\n", ep.Response, ep.Status, hdrExpr))
			} else {
				respJSON, _ := json.Marshal(ep.Response)
				b.WriteString(fmt.Sprintf("        return _json({ message: %s }, %d, %s);\n", respJSON, ep.Status, hdrExpr))
			}
		}
		b.WriteString("      }\n")
		b.WriteString("    }\n\n")
	}

	b.WriteString("    return _json({ error: \"Not Found\", path: pathname }, 404);\n")
	b.WriteString("  }\n")
	b.WriteString("};\n")
	return b.String()
}

// RenderOpenAPI generates an OpenAPI 3.1 JSON document from :::endpoint directives.
func RenderOpenAPI(src string) string {
	fm, _ := splitFrontmatter(src)
	title := fm.Title
	if title == "" {
		title = "Oniya API"
	}
	endpoints := ExtractEndpoints(src)
	paths := map[string]map[string]any{}
	for _, ep := range endpoints {
		oaPath := ep.Path
		var params []map[string]any
		for _, seg := range strings.Split(strings.Trim(ep.Path, "/"), "/") {
			if strings.HasPrefix(seg, ":") && len(seg) > 1 {
				name := seg[1:]
				oaPath = strings.ReplaceAll(oaPath, ":"+name, "{"+name+"}")
				params = append(params, map[string]any{
					"name":     name,
					"in":       "path",
					"required": true,
					"schema":   map[string]any{"type": "string"},
				})
			}
		}
		if paths[oaPath] == nil {
			paths[oaPath] = map[string]any{}
		}
		op := map[string]any{
			"responses": map[string]any{
				fmt.Sprintf("%d", ep.Status): map[string]any{"description": "Success"},
			},
		}
		if ep.Summary != "" {
			op["summary"] = ep.Summary
		}
		if len(params) > 0 {
			op["parameters"] = params
		}
		if ep.Auth != "" {
			op["security"] = []map[string]any{{ep.Auth: []string{}}}
		}
		paths[oaPath][strings.ToLower(ep.Method)] = op
	}
	doc := map[string]any{
		"openapi": "3.1.0",
		"info":    map[string]any{"title": title, "version": "0.5.3"},
		"paths":   paths,
	}
	b, _ := json.MarshalIndent(doc, "", "  ")
	return string(b) + "\n"
}

func clientFnName(ep Endpoint, used map[string]int) string {
	prefix := strings.ToLower(ep.Method)
	switch ep.Method {
	case "POST":
		prefix = "create"
	case "PATCH", "PUT":
		prefix = "update"
	case "DELETE":
		prefix = "delete"
	}
	var parts []string
	var paramNames []string
	for _, seg := range strings.Split(strings.Trim(ep.Path, "/"), "/") {
		if seg == "" || seg == "api" || (strings.HasPrefix(seg, "v") && len(seg) <= 3) {
			continue
		}
		if strings.HasPrefix(seg, ":") && len(seg) > 1 {
			p := seg[1:]
			paramNames = append(paramNames, strings.ToUpper(p[:1])+p[1:])
			continue
		}
		clean := strings.ReplaceAll(strings.ReplaceAll(seg, "-", " "), "_", " ")
		for _, w := range strings.Fields(clean) {
			parts = append(parts, strings.ToUpper(w[:1])+w[1:])
		}
	}
	name := prefix + strings.Join(parts, "")
	if len(paramNames) > 0 {
		name += "By" + strings.Join(paramNames, "And")
	}
	if name == prefix {
		name += "Root"
	}
	if count := used[name]; count > 0 {
		used[name] = count + 1
		name = fmt.Sprintf("%s%d", name, count+1)
	} else {
		used[name] = 1
	}
	return name
}

// RenderClient generates a zero-dependency typed ESM client helper (client.js) for :::endpoint directives.
func RenderClient(src string) string {
	endpoints := ExtractEndpoints(src)
	var b strings.Builder
	b.WriteString("// Generated by Oniya from .oniya.md (:::endpoint)\n")
	b.WriteString("// Zero-dependency ESM client for Oniya Mobile, Web & Agentic UIs.\n\n")
	b.WriteString("export function createClient(baseUrl = \"\", defaultHeaders = {}) {\n")
	b.WriteString("  async function request(method, path, body, opts = {}) {\n")
	b.WriteString("    const headers = { ...defaultHeaders, ...(opts.headers || {}) };\n")
	b.WriteString("    const init = { method, headers };\n")
	b.WriteString("    if (body !== undefined && body !== null && method !== \"GET\" && method !== \"HEAD\") {\n")
	b.WriteString("      if (!headers[\"content-type\"]) headers[\"content-type\"] = \"application/json\";\n")
	b.WriteString("      init.body = typeof body === \"string\" ? body : JSON.stringify(body);\n")
	b.WriteString("    }\n")
	b.WriteString("    const res = await fetch(baseUrl + path, init);\n")
	b.WriteString("    const ct = res.headers.get(\"content-type\") || \"\";\n")
	b.WriteString("    const data = ct.includes(\"application/json\") ? await res.json() : await res.text();\n")
	b.WriteString("    if (!res.ok) throw Object.assign(new Error(data?.error || res.statusText), { status: res.status, data });\n")
	b.WriteString("    return data;\n")
	b.WriteString("  }\n\n")
	b.WriteString("  return {\n")
	b.WriteString("    request,\n")

	used := map[string]int{}
	for _, ep := range endpoints {
		fn := clientFnName(ep, used)
		var paramArgs []string
		jsPath := ep.Path
		for _, seg := range strings.Split(strings.Trim(ep.Path, "/"), "/") {
			if strings.HasPrefix(seg, ":") && len(seg) > 1 {
				p := seg[1:]
				paramArgs = append(paramArgs, p)
				jsPath = strings.ReplaceAll(jsPath, ":"+p, "${encodeURIComponent("+p+")}")
			}
		}
		hasBody := ep.Method == "POST" || ep.Method == "PUT" || ep.Method == "PATCH"
		args := append([]string{}, paramArgs...)
		if hasBody {
			args = append(args, "body = {}")
		}
		args = append(args, "opts = {}")
		if ep.Summary != "" {
			b.WriteString(fmt.Sprintf("    /** %s (%s %s) */\n", ep.Summary, ep.Method, ep.Path))
		}
		bodyArg := "undefined"
		if hasBody {
			bodyArg = "body"
		}
		b.WriteString(fmt.Sprintf("    %s: (%s) => request(%q, `%s`, %s, opts),\n", fn, strings.Join(args, ", "), ep.Method, jsPath, bodyArg))
	}

	b.WriteString("  };\n")
	b.WriteString("}\n\n")
	b.WriteString("export const api = createClient();\n")
	return b.String()
}
