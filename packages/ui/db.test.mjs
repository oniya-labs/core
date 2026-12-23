import assert from "node:assert/strict";
import test from "node:test";
import { createDB } from "./db.mjs";

for (const driver of ["memory", "sqlite"]) {
  test(`createDB(${driver}) full CRUD, filtering, sorting, count, query, and clear`, async () => {
    const db = createDB({ driver, url: ":memory:" });
    assert.equal(db.driver, driver);
    const items = db.collection("items");

    const a = await items.insert({ title: "SSO Login", status: "planned", votes: 10 });
    const b = await items.insert({ title: "PWA Sync", status: "shipped", votes: 30 });
    assert.ok(a.id && b.id);

    const all = await items.list({ sort: "-votes" });
    assert.equal(all.length, 2);
    assert.equal(all[0].title, "PWA Sync");

    const shipped = await items.list({ status: "shipped" });
    assert.equal(shipped.length, 1);
    assert.equal(await items.count({ status: "planned" }), 1);

    const updated = await items.update(a.id, { votes: 42, status: "in-progress" });
    assert.equal(updated.votes, 42);
    assert.equal((await items.get(a.id)).status, "in-progress");

    if (driver === "sqlite") {
      const rows = await db.query('SELECT count(*) as c FROM "items"');
      assert.equal(rows[0].c, 2);
    }

    assert.equal(await items.remove(b.id), true);
    assert.equal(await items.remove("missing"), false);
    assert.equal(await items.count(), 1);

    await items.clear();
    assert.equal(await items.count(), 0);
    await db.close();
  });
}

test("createDB infers drivers from connection URLs cleanly", () => {
  assert.equal(createDB({ url: "mongodb+srv://user:pass@cluster.mongodb.net/app" }).driver, "mongodb");
  assert.equal(createDB({ url: "libsql://my-db.turso.io", token: "tok" }).driver, "turso");
  assert.equal(createDB({ url: "postgres://user:pass@localhost:5432/app" }).driver, "postgres");
  assert.equal(createDB({ url: "niodb://127.0.0.1:7432" }).driver, "niodb");
  assert.equal(createDB({ d1: {} }).driver, "d1");
  assert.throws(() => createDB({ driver: "unknown" }), /Unsupported Oniya DB driver/);
});

test("createDB supports full-text search, include relations, and ensureIndex", async () => {
  const db = createDB({ driver: "sqlite", url: ":memory:" });
  const authors = db.collection("authors");
  const posts = db.collection("posts");
  await posts.ensureIndex("status");

  const a1 = await authors.insert({ id: "a1", name: "Ada Lovelace" });
  await posts.insert({ id: "p1", title: "Analytical Engine Notes", status: "published", authorId: a1.id });
  await posts.insert({ id: "p2", title: "Draft Roadmap", status: "draft", authorId: a1.id });

  const hits = await posts.search("analytical notes");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].id, "p1");

  const withRel = await posts.list({ status: "published", include: "author" });
  assert.equal(withRel.length, 1);
  assert.equal(withRel[0].author?.name, "Ada Lovelace");

  const one = await posts.get("p1", { include: "author" });
  assert.equal(one?.author?.id, "a1");
  await db.close();
});
