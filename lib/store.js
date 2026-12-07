// Per-user document store with the semantics Wandtafel expects from Claude's artifact db
// (see the fork's tests/fakes.js): set, update (deep merge, document must exist), delete,
// a cooperative lease (acquire) and one-level collection listing with change events.
// Every row is keyed by the server-side user id; the browser never chooses the partition.
import { DatabaseSync } from "node:sqlite";
import { EventEmitter } from "node:events";
import { mkdirSync } from "node:fs";
import path from "node:path";

const SEGMENT = /^[^/\u0000-\u001f\u007f]{1,300}$/;
const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const deepMerge = (a, b) => {
  const o = { ...a };
  for (const [k, v] of Object.entries(b)) o[k] = isPlain(v) && isPlain(a?.[k]) ? deepMerge(a[k], v) : v;
  return o;
};

export const dbError = (code, message = code) => Object.assign(new Error(message), { code });

function split(p, kind) {
  const parts = String(p ?? "").split("/");
  const okParts = parts.length >= 1 && parts.every((s) => SEGMENT.test(s) && s !== "." && s !== "..");
  const okCount = kind === "doc" ? parts.length % 2 === 0 : parts.length % 2 === 1;
  if (!okParts || !okCount) throw dbError("invalid_argument", `invalid ${kind} path`);
  return parts;
}
export const docPath = (p) => { const parts = split(p, "doc"); return { path: parts.join("/"), coll: parts.slice(0, -1).join("/"), id: parts.at(-1) }; };
export const collPath = (p) => split(p, "collection").join("/");

export function createStore({ file, maxDocBytes = 1_000_000, maxUserBytes = 200_000_000, now = () => Date.now(), exclusive = false } = {}) {
  if (file && file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file ?? ":memory:");
  // exclusive: one process owns the file (per-user container); WAL then needs no shared-memory file, which suits
  // file systems shared into a VM (Kata).
  if (exclusive) db.exec("PRAGMA locking_mode = EXCLUSIVE;");
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS docs (user TEXT NOT NULL, path TEXT NOT NULL, coll TEXT NOT NULL, data TEXT NOT NULL,
      bytes INTEGER NOT NULL, etag INTEGER NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (user, path));
    CREATE INDEX IF NOT EXISTS docs_coll ON docs (user, coll);
    CREATE TABLE IF NOT EXISTS leases (user TEXT NOT NULL, path TEXT NOT NULL, holder TEXT NOT NULL, until INTEGER NOT NULL, PRIMARY KEY (user, path));
    CREATE TABLE IF NOT EXISTS profiles (user TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
  `);
  const q = {
    get: db.prepare("SELECT data, etag FROM docs WHERE user = ? AND path = ?"),
    put: db.prepare(`INSERT INTO docs (user, path, coll, data, bytes, etag, updated) VALUES (?, ?, ?, ?, ?, 1, ?)
      ON CONFLICT (user, path) DO UPDATE SET data = excluded.data, bytes = excluded.bytes, etag = docs.etag + 1, updated = excluded.updated`),
    del: db.prepare("DELETE FROM docs WHERE user = ? AND path = ?"),
    list: db.prepare("SELECT path, data FROM docs WHERE user = ? AND coll = ? ORDER BY path"),
    used: db.prepare("SELECT COALESCE(SUM(bytes), 0) AS n FROM docs WHERE user = ?"),
    sizeOf: db.prepare("SELECT bytes FROM docs WHERE user = ? AND path = ?"),
    lease: db.prepare("SELECT holder, until FROM leases WHERE user = ? AND path = ?"),
    setLease: db.prepare("INSERT INTO leases (user, path, holder, until) VALUES (?, ?, ?, ?) ON CONFLICT (user, path) DO UPDATE SET holder = excluded.holder, until = excluded.until"),
    getProfile: db.prepare("SELECT data FROM profiles WHERE user = ?"),
    putProfile: db.prepare("INSERT INTO profiles (user, data, updated) VALUES (?, ?, ?) ON CONFLICT (user) DO UPDATE SET data = excluded.data, updated = excluded.updated"),
    delUser: [db.prepare("DELETE FROM docs WHERE user = ?"), db.prepare("DELETE FROM leases WHERE user = ?"), db.prepare("DELETE FROM profiles WHERE user = ?")],
  };
  const events = new EventEmitter();
  events.setMaxListeners(0);
  const changed = (user, coll) => events.emit("change", { user, coll });
  const tx = (fn) => { db.exec("BEGIN IMMEDIATE"); try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } };

  const encode = (user, p, value) => {
    if (value === undefined) throw dbError("invalid_argument", "missing value");
    const data = JSON.stringify(value);
    const bytes = Buffer.byteLength(data);
    if (bytes > maxDocBytes) throw dbError("quota_exceeded", "document too large");
    const old = q.sizeOf.get(user, p)?.bytes ?? 0;
    if (q.used.get(user).n - old + bytes > maxUserBytes) throw dbError("quota_exceeded", "storage full");
    return { data, bytes };
  };

  return {
    events,
    close: () => db.close(),
    get(user, p) {
      const { path: key, id } = docPath(p);
      const row = q.get.get(user, key);
      return row ? { exists: true, id, data: JSON.parse(row.data), etag: row.etag } : { exists: false, id, data: undefined, etag: null };
    },
    set(user, p, value) {
      const { path: key, coll } = docPath(p);
      const etag = tx(() => { const { data, bytes } = encode(user, key, value); q.put.run(user, key, coll, data, bytes, now()); return q.get.get(user, key).etag; });
      changed(user, coll);
      return { etag };
    },
    update(user, p, patch) {
      const { path: key, coll } = docPath(p);
      if (!isPlain(patch)) throw dbError("invalid_argument", "update needs an object");
      const etag = tx(() => {
        const row = q.get.get(user, key);
        if (!row) throw dbError("invalid_argument", "missing document");
        const { data, bytes } = encode(user, key, deepMerge(JSON.parse(row.data), patch));
        q.put.run(user, key, coll, data, bytes, now());
        return row.etag + 1;
      });
      changed(user, coll);
      return { etag };
    },
    delete(user, p) {
      const { path: key, coll } = docPath(p);
      q.del.run(user, key);
      changed(user, coll);
    },
    // Same contract as the platform lease: taken by someone else -> { acquired: false }; the same holder extends; expires by itself.
    acquire(user, p, { holder, ttlMs = 30000 } = {}) {
      const { path: key } = docPath(p);
      const who = String(holder ?? "").slice(0, 200);
      if (!who) throw dbError("invalid_argument", "holder required");
      const ttl = Math.min(600000, Math.max(1000, Number(ttlMs) || 30000));
      return tx(() => {
        const t = now(), cur = q.lease.get(user, key);
        if (cur && cur.until > t && cur.holder !== who) return { acquired: false, expiresAt: new Date(cur.until).toISOString() };
        q.setLease.run(user, key, who, t + ttl);
        return { acquired: true, holder: who, expiresAt: new Date(t + ttl).toISOString() };
      });
    },
    list(user, c) {
      const coll = collPath(c);
      return q.list.all(user, coll).map((r) => ({ id: r.path.split("/").at(-1), data: JSON.parse(r.data) }));
    },
    usage: (user) => q.used.get(user).n,
    getProfile: (user) => { const r = q.getProfile.get(user); return r ? JSON.parse(r.data) : null; },
    putProfile: (user, data) => { q.putProfile.run(user, JSON.stringify(data), now()); },
    deleteUser: (user) => tx(() => { for (const s of q.delUser) s.run(user); }),
  };
}
