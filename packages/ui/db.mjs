/**
 * @oniya-labs/ui/db — Universal database adapter for Oniya normal APIs & Markdown APIs.
 * Supports: memory | sqlite (node:sqlite) | turso (HTTP) | mongodb (Atlas URI) | postgres (pg / Neon) | d1 | upstash | niodb (HTTP)
 */

const safeIdent = (name) => {
  const s = String(name || "").trim();
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)) {
    throw new Error(`Invalid identifier: ${s}`);
  }
  return s;
};

const genId = () =>
  (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36))
    .replace(/-/g, "")
    .slice(0, 12);

function collectSearchText(val, parts = []) {
  if (val == null) return parts;
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    parts.push(String(val).toLowerCase());
  } else if (Array.isArray(val)) {
    for (const item of val) collectSearchText(item, parts);
  } else if (typeof val === "object") {
    for (const v of Object.values(val)) collectSearchText(v, parts);
  }
  return parts;
}

const RESERVED_QUERY_KEYS = new Set(["limit", "_limit", "offset", "_offset", "sort", "q", "_q", "search", "include"]);

function filterAndSortDocs(docs, query = {}) {
  let out = docs.slice();
  for (const [k, v] of Object.entries(query)) {
    if (RESERVED_QUERY_KEYS.has(k) || v === undefined || v === "") continue;
    out = out.filter((d) => String(d?.[k] ?? "") === String(v));
  }
  const qRaw = String(query.q ?? query._q ?? query.search ?? "").trim().toLowerCase();
  if (qRaw) {
    const terms = qRaw.split(/\s+/).filter(Boolean);
    out = out.filter((d) => {
      const hay = collectSearchText(d).join(" ");
      return terms.every((t) => hay.includes(t));
    });
  }
  if (query.sort) {
    const desc = String(query.sort).startsWith("-");
    const field = desc ? String(query.sort).slice(1) : String(query.sort);
    out.sort((a, b) => {
      const av = a?.[field], bv = b?.[field];
      const cmp = typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av ?? "").localeCompare(String(bv ?? ""));
      return desc ? -cmp : cmp;
    });
  }
  const off = Math.max(0, parseInt(query._offset ?? query.offset ?? "0", 10) || 0);
  const lim = parseInt(query._limit ?? query.limit ?? "0", 10) || 0;
  if (off > 0 || lim > 0) out = out.slice(off, lim > 0 ? off + lim : undefined);
  return out;
}

function inferDriver(cfg = {}) {
  if (cfg.driver) return String(cfg.driver).toLowerCase();
  if (cfg.d1) return "d1";
  const env = typeof process !== "undefined" ? process.env : {};
  if (env.ONIYA_DB) return env.ONIYA_DB.toLowerCase();
  const url = cfg.url || env.MONGODB_URI || env.TURSO_DATABASE_URL || env.DATABASE_URL || env.UPSTASH_REDIS_REST_URL || env.NIODB_URL || "";
  if (url.startsWith("niodb://") || url.startsWith("niodbs://") || (env.NIODB_URL && !cfg.url)) return "niodb";
  if (url.startsWith("mongodb://") || url.startsWith("mongodb+srv://")) return "mongodb";
  if (url.startsWith("libsql://") || env.TURSO_DATABASE_URL) return "turso";
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) return "postgres";
  if (env.UPSTASH_REDIS_REST_URL) return "upstash";
  if (url === ":memory:" || /\.(db|sqlite|sqlite3)$/i.test(url)) return "sqlite";
  return "memory";
}

function createMemoryAdapter() {
  const stores = Object.create(null);
  return {
    driver: "memory",
    async client() { return stores; },
    async query() { throw new Error("Raw SQL query() is not supported by the 'memory' driver"); },
    async close() {},
    collection(name) {
      const key = safeIdent(name);
      const getArr = () => (stores[key] ||= []);
      return {
        async list(query = {}) { return filterAndSortDocs(getArr(), query); },
        async get(id) { return getArr().find((d) => String(d.id) === String(id)) || null; },
        async insert(doc) {
          const item = { ...doc, id: doc?.id ? String(doc.id) : genId() };
          getArr().push(item);
          return item;
        },
        async update(id, patch) {
          const arr = getArr();
          const idx = arr.findIndex((d) => String(d.id) === String(id));
          if (idx === -1) return null;
          arr[idx] = { ...arr[idx], ...patch, id: arr[idx].id };
          return arr[idx];
        },
        async remove(id) {
          const arr = getArr();
          const prev = arr.length;
          stores[key] = arr.filter((d) => String(d.id) !== String(id));
          return stores[key].length < prev;
        },
        async count(query = {}) { return filterAndSortDocs(getArr(), { ...query, limit: 0, offset: 0 }).length; },
        async clear() { stores[key] = []; },
      };
    },
  };
}

function createSqliteAdapter(cfg = {}) {
  const env = typeof process !== "undefined" ? process.env : {};
  const file = cfg.url || env.ONIYA_SQLITE_PATH || "oniya.db";
  let dbPromise;
  const getDb = async () => {
    if (!dbPromise) {
      dbPromise = import("node:sqlite").then(({ DatabaseSync }) => new DatabaseSync(file));
    }
    return dbPromise;
  };
  const ensured = new Set();
  const ensureTable = async (tbl) => {
    const db = await getDb();
    if (!ensured.has(tbl)) {
      db.exec(`CREATE TABLE IF NOT EXISTS "${tbl}" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);
      ensured.add(tbl);
    }
    return db;
  };
  return {
    driver: "sqlite",
    async client() { return getDb(); },
    async query(sql, params = []) {
      const db = await getDb();
      const stmt = db.prepare(sql);
      return /^\s*(select|pragma|with)/i.test(sql) ? stmt.all(...params) : stmt.run(...params);
    },
    async close() { if (dbPromise) (await dbPromise).close(); },
    collection(name) {
      const tbl = safeIdent(name);
      return {
        async list(query = {}) {
          const db = await ensureTable(tbl);
          const rows = db.prepare(`SELECT data FROM "${tbl}"`).all();
          return filterAndSortDocs(rows.map((r) => JSON.parse(r.data)), query);
        },
        async get(id) {
          const db = await ensureTable(tbl);
          const row = db.prepare(`SELECT data FROM "${tbl}" WHERE id = ?`).get(String(id));
          return row ? JSON.parse(row.data) : null;
        },
        async insert(doc) {
          const db = await ensureTable(tbl);
          const item = { ...doc, id: doc?.id ? String(doc.id) : genId() };
          db.prepare(`INSERT INTO "${tbl}" (id, data) VALUES (?, ?)`).run(item.id, JSON.stringify(item));
          return item;
        },
        async update(id, patch) {
          const db = await ensureTable(tbl);
          const cur = await this.get(id);
          if (!cur) return null;
          const next = { ...cur, ...patch, id: cur.id };
          db.prepare(`UPDATE "${tbl}" SET data = ? WHERE id = ?`).run(JSON.stringify(next), cur.id);
          return next;
        },
        async remove(id) {
          const db = await ensureTable(tbl);
          const res = db.prepare(`DELETE FROM "${tbl}" WHERE id = ?`).run(String(id));
          return (res?.changes || 0) > 0;
        },
        async count(query = {}) { return (await this.list({ ...query, limit: 0, offset: 0 })).length; },
        async clear() {
          const db = await ensureTable(tbl);
          db.prepare(`DELETE FROM "${tbl}"`).run();
        },
      };
    },
  };
}

function createTursoAdapter(cfg = {}) {
  const env = typeof process !== "undefined" ? process.env : {};
  const rawUrl = cfg.url || env.TURSO_DATABASE_URL || "";
  const token = cfg.token || env.TURSO_AUTH_TOKEN || "";
  if (!rawUrl) throw new Error("Turso requires url or TURSO_DATABASE_URL");
  const httpUrl = rawUrl.replace(/^libsql:\/\//i, "https://").replace(/\/+$/, "") + "/v2/pipeline";

  const execSql = async (sql, args = []) => {
    const typedArgs = args.map((v) =>
      v === null || v === undefined ? { type: "null" }
      : typeof v === "number" && Number.isInteger(v) ? { type: "integer", value: String(v) }
      : typeof v === "number" ? { type: "float", value: v }
      : { type: "text", value: String(v) }
    );
    const res = await fetch(httpUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ requests: [{ type: "execute", stmt: { sql, args: typedArgs } }, { type: "close" }] }),
    });
    if (!res.ok) throw new Error(`Turso HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const first = data?.results?.[0];
    if (first?.type === "error") throw new Error(first.error?.message || "Turso query error");
    const r = first?.response?.result;
    if (!r) return [];
    const cols = (r.cols || []).map((c) => c.name);
    return (r.rows || []).map((row) => {
      const obj = {};
      cols.forEach((c, i) => { obj[c] = row[i]?.value ?? null; });
      return obj;
    });
  };

  const ensured = new Set();
  const ensureTable = async (tbl) => {
    if (!ensured.has(tbl)) {
      await execSql(`CREATE TABLE IF NOT EXISTS "${tbl}" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);
      ensured.add(tbl);
    }
  };

  return {
    driver: "turso",
    async client() { return { url: httpUrl, execSql }; },
    query: execSql,
    async close() {},
    collection(name) {
      const tbl = safeIdent(name);
      return {
        async list(query = {}) {
          await ensureTable(tbl);
          const rows = await execSql(`SELECT data FROM "${tbl}"`);
          return filterAndSortDocs(rows.map((r) => JSON.parse(r.data)), query);
        },
        async get(id) {
          await ensureTable(tbl);
          const rows = await execSql(`SELECT data FROM "${tbl}" WHERE id = ?`, [String(id)]);
          return rows[0] ? JSON.parse(rows[0].data) : null;
        },
        async insert(doc) {
          await ensureTable(tbl);
          const item = { ...doc, id: doc?.id ? String(doc.id) : genId() };
          await execSql(`INSERT INTO "${tbl}" (id, data) VALUES (?, ?)`, [item.id, JSON.stringify(item)]);
          return item;
        },
        async update(id, patch) {
          const cur = await this.get(id);
          if (!cur) return null;
          const next = { ...cur, ...patch, id: cur.id };
          await execSql(`UPDATE "${tbl}" SET data = ? WHERE id = ?`, [JSON.stringify(next), cur.id]);
          return next;
        },
        async remove(id) {
          await ensureTable(tbl);
          const cur = await this.get(id);
          if (!cur) return false;
          await execSql(`DELETE FROM "${tbl}" WHERE id = ?`, [String(id)]);
          return true;
        },
        async count(query = {}) { return (await this.list({ ...query, limit: 0, offset: 0 })).length; },
        async clear() {
          await ensureTable(tbl);
          await execSql(`DELETE FROM "${tbl}"`);
        },
      };
    },
  };
}

function createMongoAdapter(cfg = {}) {
  const env = typeof process !== "undefined" ? process.env : {};
  const uri = cfg.url || env.MONGODB_URI || "";
  const dbName = cfg.dbName || env.MONGODB_DB || "oniya";
  if (!uri) throw new Error("MongoDB requires url (mongodb+srv://...) or MONGODB_URI");
  let clientPromise;
  const getClient = async () => {
    if (!clientPromise) {
      const mod = await import("mongodb")
        .catch(() => (typeof Deno !== "undefined" ? import("npm:mongodb@6") : Promise.reject()))
        .catch(() => import("https://unpkg.com/mongodb@6?module"))
        .catch(() => {
          throw new Error('MongoDB driver requires "mongodb" package (npm install mongodb) or a runtime with unpkg/npm: ESM support');
        });
      const client = new mod.MongoClient(uri);
      clientPromise = client.connect();
    }
    return clientPromise;
  };
  const strip = (d) => {
    if (!d) return null;
    const { _id, ...rest } = d;
    return { id: rest.id || String(_id), ...rest };
  };
  return {
    driver: "mongodb",
    async client() { return getClient(); },
    async query() { throw new Error("Use db.collection(name) or (await db.client()).db() for MongoDB"); },
    async close() { if (clientPromise) await (await clientPromise).close(); },
    collection(name) {
      const colName = safeIdent(name);
      const getCol = async () => (await getClient()).db(dbName).collection(colName);
      return {
        async list(query = {}) {
          const col = await getCol();
          const filter = {};
          for (const [k, v] of Object.entries(query)) {
            if (k === "limit" || k === "_limit" || k === "offset" || k === "_offset" || k === "sort" || v === undefined || v === "") continue;
            filter[k] = v;
          }
          let cur = col.find(filter);
          if (query.sort) {
            const desc = String(query.sort).startsWith("-");
            const f = desc ? String(query.sort).slice(1) : String(query.sort);
            cur = cur.sort({ [f]: desc ? -1 : 1 });
          }
          const off = Math.max(0, parseInt(query._offset ?? query.offset ?? "0", 10) || 0);
          const lim = parseInt(query._limit ?? query.limit ?? "0", 10) || 0;
          if (off > 0) cur = cur.skip(off);
          if (lim > 0) cur = cur.limit(lim);
          return (await cur.toArray()).map(strip);
        },
        async get(id) {
          const col = await getCol();
          return strip(await col.findOne({ id: String(id) }));
        },
        async insert(doc) {
          const col = await getCol();
          const item = { ...doc, id: doc?.id ? String(doc.id) : genId() };
          await col.insertOne({ ...item });
          return item;
        },
        async update(id, patch) {
          const col = await getCol();
          const res = await col.findOneAndUpdate(
            { id: String(id) },
            { $set: { ...patch, id: String(id) } },
            { returnDocument: "after" }
          );
          return strip(res);
        },
        async remove(id) {
          const col = await getCol();
          const res = await col.deleteOne({ id: String(id) });
          return (res?.deletedCount || 0) > 0;
        },
        async count(query = {}) {
          const col = await getCol();
          const filter = {};
          for (const [k, v] of Object.entries(query)) {
            if (k === "limit" || k === "_limit" || k === "offset" || k === "_offset" || k === "sort" || v === undefined || v === "") continue;
            filter[k] = v;
          }
          return col.countDocuments(filter);
        },
        async clear() {
          const col = await getCol();
          await col.deleteMany({});
        },
      };
    },
  };
}

function createPostgresAdapter(cfg = {}) {
  const env = typeof process !== "undefined" ? process.env : {};
  const url = cfg.url || env.DATABASE_URL || "";
  const neonHttp = cfg.httpUrl || env.NEON_HTTP_URL || "";
  if (!url && !neonHttp) throw new Error("Postgres requires url, DATABASE_URL, or NEON_HTTP_URL");
  let poolPromise;
  const useHttpOnly = Boolean(neonHttp);
  const neonExec = async (sql, params = []) => {
    const endpoint = neonHttp || `https://${new URL(url).hostname}/sql`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", "neon-connection-string": url },
      body: JSON.stringify({ query: sql, params }),
    });
    if (!res.ok) throw new Error(`Postgres HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return { rows: data.rows || [], rowCount: data.rowCount ?? (data.rows?.length || 0) };
  };
  const getPool = async () => {
    if (useHttpOnly) return { query: neonExec, end: async () => {} };
    if (!poolPromise) {
      poolPromise = import("pg")
        .then((m) => new (m.default?.Pool || m.Pool)({ connectionString: url }))
        .catch(() => (typeof Deno !== "undefined" ? import("npm:pg@8").then((m) => new (m.default?.Pool || m.Pool)({ connectionString: url })) : Promise.reject()))
        .catch(() => import("https://unpkg.com/pg@8?module").then((m) => new (m.default?.Pool || m.Pool)({ connectionString: url })))
        .catch(() => {
          if (/neon\.tech/i.test(url)) return { query: neonExec, end: async () => {} };
          throw new Error('Postgres driver requires "pg" (npm install pg), NEON_HTTP_URL, or a runtime with unpkg/npm: ESM support');
        });
    }
    return poolPromise;
  };
  const ensured = new Set();
  const ensureTable = async (tbl) => {
    const pool = await getPool();
    if (!ensured.has(tbl)) {
      await pool.query(`CREATE TABLE IF NOT EXISTS "${tbl}" (id TEXT PRIMARY KEY, data JSONB NOT NULL)`);
      ensured.add(tbl);
    }
    return pool;
  };
  return {
    driver: "postgres",
    async client() { return getPool(); },
    async query(sql, params = []) {
      const pool = await getPool();
      return (await pool.query(sql, params)).rows;
    },
    async close() { if (poolPromise) await (await poolPromise).end(); },
    collection(name) {
      const tbl = safeIdent(name);
      return {
        async list(query = {}) {
          const pool = await ensureTable(tbl);
          const { rows } = await pool.query(`SELECT data FROM "${tbl}"`);
          return filterAndSortDocs(rows.map((r) => r.data), query);
        },
        async get(id) {
          const pool = await ensureTable(tbl);
          const { rows } = await pool.query(`SELECT data FROM "${tbl}" WHERE id = $1`, [String(id)]);
          return rows[0]?.data || null;
        },
        async insert(doc) {
          const pool = await ensureTable(tbl);
          const item = { ...doc, id: doc?.id ? String(doc.id) : genId() };
          await pool.query(`INSERT INTO "${tbl}" (id, data) VALUES ($1, $2::jsonb)`, [item.id, JSON.stringify(item)]);
          return item;
        },
        async update(id, patch) {
          const cur = await this.get(id);
          if (!cur) return null;
          const next = { ...cur, ...patch, id: cur.id };
          const pool = await ensureTable(tbl);
          await pool.query(`UPDATE "${tbl}" SET data = $1::jsonb WHERE id = $2`, [JSON.stringify(next), cur.id]);
          return next;
        },
        async remove(id) {
          const pool = await ensureTable(tbl);
          const res = await pool.query(`DELETE FROM "${tbl}" WHERE id = $1`, [String(id)]);
          return (res?.rowCount || 0) > 0;
        },
        async count(query = {}) { return (await this.list({ ...query, limit: 0, offset: 0 })).length; },
        async clear() {
          const pool = await ensureTable(tbl);
          await pool.query(`DELETE FROM "${tbl}"`);
        },
      };
    },
  };
}

function createD1Adapter(cfg = {}) {
  const d1 = cfg.d1;
  if (!d1) throw new Error("Cloudflare D1 requires { d1: env.DB }");
  const ensured = new Set();
  const ensureTable = async (tbl) => {
    if (!ensured.has(tbl)) {
      await d1.prepare(`CREATE TABLE IF NOT EXISTS "${tbl}" (id TEXT PRIMARY KEY, data TEXT NOT NULL)`).run();
      ensured.add(tbl);
    }
  };
  return {
    driver: "d1",
    async client() { return d1; },
    async query(sql, params = []) {
      const stmt = d1.prepare(sql).bind(...params);
      return /^\s*(select|pragma|with)/i.test(sql) ? (await stmt.all()).results : stmt.run();
    },
    async close() {},
    collection(name) {
      const tbl = safeIdent(name);
      return {
        async list(query = {}) {
          await ensureTable(tbl);
          const { results } = await d1.prepare(`SELECT data FROM "${tbl}"`).all();
          return filterAndSortDocs((results || []).map((r) => JSON.parse(r.data)), query);
        },
        async get(id) {
          await ensureTable(tbl);
          const row = await d1.prepare(`SELECT data FROM "${tbl}" WHERE id = ?`).bind(String(id)).first();
          return row ? JSON.parse(row.data) : null;
        },
        async insert(doc) {
          await ensureTable(tbl);
          const item = { ...doc, id: doc?.id ? String(doc.id) : genId() };
          await d1.prepare(`INSERT INTO "${tbl}" (id, data) VALUES (?, ?)`).bind(item.id, JSON.stringify(item)).run();
          return item;
        },
        async update(id, patch) {
          const cur = await this.get(id);
          if (!cur) return null;
          const next = { ...cur, ...patch, id: cur.id };
          await d1.prepare(`UPDATE "${tbl}" SET data = ? WHERE id = ?`).bind(JSON.stringify(next), cur.id).run();
          return next;
        },
        async remove(id) {
          await ensureTable(tbl);
          const res = await d1.prepare(`DELETE FROM "${tbl}" WHERE id = ?`).bind(String(id)).run();
          return (res?.meta?.changes || 0) > 0;
        },
        async count(query = {}) { return (await this.list({ ...query, limit: 0, offset: 0 })).length; },
        async clear() {
          await ensureTable(tbl);
          await d1.prepare(`DELETE FROM "${tbl}"`).run();
        },
      };
    },
  };
}

function createUpstashAdapter(cfg = {}) {
  const env = typeof process !== "undefined" ? process.env : {};
  const url = (cfg.url || env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
  const token = cfg.token || env.UPSTASH_REDIS_REST_TOKEN || "";
  if (!url || !token) throw new Error("Upstash requires UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN");
  const cmd = async (...args) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    return data.result;
  };
  return {
    driver: "upstash",
    async client() { return { url, cmd }; },
    async query(...args) { return cmd(...args); },
    async close() {},
    collection(name) {
      const key = `oniya:${safeIdent(name)}`;
      const loadAll = async () => {
        const raw = await cmd("HVALS", key);
        return (raw || []).map((s) => JSON.parse(s));
      };
      return {
        async list(query = {}) { return filterAndSortDocs(await loadAll(), query); },
        async get(id) {
          const raw = await cmd("HGET", key, String(id));
          return raw ? JSON.parse(raw) : null;
        },
        async insert(doc) {
          const item = { ...doc, id: doc?.id ? String(doc.id) : genId() };
          await cmd("HSET", key, item.id, JSON.stringify(item));
          return item;
        },
        async update(id, patch) {
          const cur = await this.get(id);
          if (!cur) return null;
          const next = { ...cur, ...patch, id: cur.id };
          await cmd("HSET", key, cur.id, JSON.stringify(next));
          return next;
        },
        async remove(id) { return (await cmd("HDEL", key, String(id))) > 0; },
        async count(query = {}) { return (await this.list({ ...query, limit: 0, offset: 0 })).length; },
        async clear() { await cmd("DEL", key); },
      };
    },
  };
}

async function enrichRelations(db, docs, include) {
  const rels = String(include || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!rels.length || !docs.length) return docs;
  const cache = new Map();
  const lookup = async (rel, id) => {
    const key = `${rel}:${id}`;
    if (cache.has(key)) return cache.get(key);
    let found = null;
    for (const colName of [rel + "s", rel]) {
      try {
        found = await db.collection(colName).get(String(id));
        if (found) break;
      } catch {}
    }
    cache.set(key, found);
    return found;
  };
  return Promise.all(docs.map(async (doc) => {
    if (!doc) return doc;
    const next = { ...doc };
    for (const rel of rels) {
      const fk = doc[`${rel}Id`] ?? doc[`${rel}_id`];
      if (fk !== undefined && fk !== null && fk !== "") {
        next[rel] = await lookup(rel, fk);
      }
    }
    return next;
  }));
}

function wrapDB(raw) {
  const db = {
    driver: raw.driver,
    client: () => raw.client(),
    query: (...args) => raw.query(...args),
    close: () => raw.close(),
    collection(name) {
      const tbl = safeIdent(name);
      const col = raw.collection(tbl);
      return {
        ...col,
        async list(query = {}) {
          const docs = await col.list(query);
          return query?.include ? enrichRelations(db, docs, query.include) : docs;
        },
        async get(id, opts = {}) {
          const doc = await col.get(id);
          if (!doc || !opts?.include) return doc;
          const [enriched] = await enrichRelations(db, [doc], opts.include);
          return enriched;
        },
        async search(q, opts = {}) {
          return this.list({ ...opts, q });
        },
        async ensureIndex(field) {
          const f = safeIdent(field);
          if (typeof col.ensureIndex === "function") return col.ensureIndex(f);
          if (raw.driver === "sqlite" || raw.driver === "turso") {
            await col.count();
            await raw.query(`CREATE INDEX IF NOT EXISTS "idx_${tbl}_${f}" ON "${tbl}" (json_extract(data, '$.${f}'))`);
          } else if (raw.driver === "postgres") {
            await col.count();
            await raw.query(`CREATE INDEX IF NOT EXISTS "idx_${tbl}_${f}" ON "${tbl}" ((data->>'${f}'))`);
          } else if (raw.driver === "mongodb") {
            const client = await raw.client();
            const dbName = raw.dbName || "oniya";
            await client.db(dbName).collection(tbl).createIndex({ [f]: 1 });
          }
        },
      };
    },
  };
  return db;
}

function createNioDBAdapter(cfg = {}) {
  const env = typeof process !== "undefined" ? process.env : {};
  const rawUrl = cfg.url || env.NIODB_URL || "http://127.0.0.1:7432";
  const base = rawUrl.replace(/^niodbs:\/\//i, "https://").replace(/^niodb:\/\//i, "http://").replace(/\/+$/, "");
  const token = cfg.token || cfg.authToken || env.NIODB_TOKEN || "";
  const req = async (path, opts = {}) => {
    const headers = { "content-type": "application/json", ...(opts.headers || {}) };
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(`${base}${path}`, { ...opts, headers });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`NioDB HTTP ${res.status}`);
    return res.json();
  };
  const toDoc = (rec) => (rec ? { ...(rec.data || {}), id: rec.id } : null);
  return {
    driver: "niodb",
    async client() { return { url: base, req }; },
    async query(sql, parameters = []) {
      const out = await req("/api/v1/query", { method: "POST", body: JSON.stringify({ sql, parameters }) });
      return out?.items || [];
    },
    async close() {},
    collection(name) {
      const col = safeIdent(name);
      return {
        async list(q = {}) {
          const out = await req(`/api/v1/records?collection=${encodeURIComponent(col)}&limit=200`);
          return filterAndSortDocs((out?.items || []).map(toDoc), q);
        },
        async get(id) {
          return toDoc(await req(`/api/v1/records/${encodeURIComponent(String(id))}`));
        },
        async insert(doc) {
          const rec = await req("/api/v1/records", { method: "POST", body: JSON.stringify({ collection: col, data: doc || {} }) });
          return toDoc(rec);
        },
        async update(id, patch) {
          const rec = await req(`/api/v1/records/${encodeURIComponent(String(id))}`, { method: "PATCH", body: JSON.stringify({ data: patch || {} }) });
          return toDoc(rec);
        },
        async remove(id) {
          const out = await req(`/api/v1/records/${encodeURIComponent(String(id))}`, { method: "DELETE" });
          return Boolean(out);
        },
        async count(q = {}) { return (await this.list({ ...q, limit: 0, offset: 0 })).length; },
        async clear() {
          const items = await this.list({ limit: 0, offset: 0 });
          for (const it of items) if (it?.id) await this.remove(it.id);
        },
      };
    },
  };
}

export function createDB(config = {}) {
  const driver = inferDriver(config);
  if (driver === "memory") return wrapDB(createMemoryAdapter(config));
  if (driver === "sqlite") return wrapDB(createSqliteAdapter(config));
  if (driver === "turso") return wrapDB(createTursoAdapter(config));
  if (driver === "mongodb") return wrapDB(createMongoAdapter(config));
  if (driver === "postgres") return wrapDB(createPostgresAdapter(config));
  if (driver === "d1") return wrapDB(createD1Adapter(config));
  if (driver === "upstash") return wrapDB(createUpstashAdapter(config));
  if (driver === "niodb") return wrapDB(createNioDBAdapter(config));
  throw new Error(`Unsupported Oniya DB driver: ${driver}`);
}
