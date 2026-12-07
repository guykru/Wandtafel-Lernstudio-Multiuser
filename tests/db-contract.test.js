// The runtime's db must behave like Wandtafel's own fake of Claude's db (tests/fakes.js in the fork).
import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { startHost, appSession, loadRuntime, waitFor, APP_DIR } from "./harness.js";

const { fakeDb } = await import(pathToFileURL(path.join(APP_DIR, "tests", "fakes.js")).href);
const PROFILE = { provider: "anthropic", models: { default: "m" } };

// Runs the same operations against any db and records what came back.
async function scenario(db) {
  const out = {};
  const snap = (s) => s.docs.map((d) => ({ id: d.id, data: d.data() })).sort((a, b) => a.id.localeCompare(b.id));
  const g = await db.doc("lessons/a").get();
  out.missing = { exists: g.exists, data: g.data(), id: g.id };
  await db.doc("lessons/a").set({ x: 1, n: { a: 1, b: [1, 2] }, s: "ä€😀" });
  out.afterSet = (await db.doc("lessons/a").get()).data();
  await db.doc("lessons/a").update({ n: { b: [3], c: { d: true } }, y: null });
  out.afterUpdate = (await db.doc("lessons/a").get()).data();
  try { await db.doc("lessons/zz").update({ a: 1 }); out.updateMissing = "no error"; } catch (e) { out.updateMissing = e.code; }
  await db.doc("lessons/b").set({ t: "b" });
  await db.doc("settings/main").set({ theme: "chalk" });
  await db.doc("queueText/q1_0").set({ part: 0 });
  out.lessons = snap(await db.collection("lessons").get());
  out.settings = snap(await db.collection("settings").get());
  out.viaCollectionDoc = (await db.collection("settings").doc("main").get()).data();
  await db.doc("lessons/a").delete();
  out.afterDelete = (await db.doc("lessons/a").get()).exists;
  await db.doc("lessons/never").delete();
  out.lessonsAfterDelete = snap(await db.collection("lessons").get()).map((d) => d.id);
  const l1 = await db.doc("settings/main").acquire({ holder: "A", ttlMs: 5000 });
  const l2 = await db.doc("settings/main").acquire({ holder: "B", ttlMs: 5000 });
  const l3 = await db.doc("settings/main").acquire({ holder: "A", ttlMs: 5000 });
  out.leases = [l1.acquired, l2.acquired, l3.acquired, l1.holder, typeof l2.expiresAt];
  return out;
}

test("db: same results as Wandtafel's fake of Claude's db", async (t) => {
  const h = await startHost({ profile: PROFILE });
  t.after(() => h.close());
  const rt = await loadRuntime(h.appUrl, await appSession(h));
  t.after(() => rt.close());
  const expected = await scenario(fakeDb());
  const actual = await scenario(await rt.claude.use("db"));
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)));
  assert.equal(actual.updateMissing, "invalid_argument");
  assert.deepEqual(actual.leases.slice(0, 3), [true, false, true]);
});

test("db: onSnapshot delivers the first state and then only changes of its own collection", async (t) => {
  const h = await startHost({ profile: PROFILE });
  t.after(() => h.close());
  const rt = await loadRuntime(h.appUrl, await appSession(h));
  t.after(() => rt.close());
  const db = await rt.claude.use("db");
  const seen = [];
  const off = db.collection("queue").onSnapshot((s) => seen.push(s.docs.map((d) => d.id)));
  await waitFor(() => seen.length === 1);
  assert.deepEqual(seen[0], []);
  await db.doc("queue/q1").set({ status: "open" });
  await waitFor(() => seen.some((s) => s.includes("q1")));
  const n = seen.length;
  await db.doc("lessons/x").set({ t: 1 });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(seen.length, n, "a write to another collection does not trigger a snapshot");
  off();
  await db.doc("queue/q2").set({ status: "open" });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(seen.length, n, "no snapshot after unsubscribing");
});

test("db: a burst of writes ends with the final state", async (t) => {
  const h = await startHost({ profile: PROFILE });
  t.after(() => h.close());
  const rt = await loadRuntime(h.appUrl, await appSession(h));
  t.after(() => rt.close());
  const db = await rt.claude.use("db");
  let last = null;
  db.collection("map").onSnapshot((s) => { last = s.docs.length; });
  await Promise.all(Array.from({ length: 40 }, (_, i) => db.doc(`map/p${i}`).set({ x: i, y: i })));
  await waitFor(() => last === 40);
});

test("db: users are isolated, invalid paths and oversized documents are refused", async (t) => {
  const h = await startHost({ profile: PROFILE, users: ["alice", "bob"] });
  t.after(() => h.close());
  const [a, b] = h.hosts;
  const ra = await loadRuntime(a.appUrl, await appSession(a)); t.after(() => ra.close());
  const rb = await loadRuntime(b.appUrl, await appSession(b)); t.after(() => rb.close());
  const da = await ra.claude.use("db"), dbb = await rb.claude.use("db");
  await da.doc("lessons/secret").set({ owner: "alice" });
  assert.equal((await dbb.doc("lessons/secret").get()).exists, false);
  assert.deepEqual((await dbb.collection("lessons").get()).docs, []);
  for (const bad of ["lessons", "../x/y", "a/../b", "lessons/a/b"]) {
    await assert.rejects(da.doc(bad).set({ x: 1 }), (e) => e.code === "invalid_argument", bad);
  }
  await assert.rejects(da.doc("lessons/big").set({ s: "x".repeat(1_100_000) }), (e) => e.code === "quota_exceeded" || e.code === "too_large");
});
