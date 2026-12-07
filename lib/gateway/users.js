// User records of the platform (Blob storage, one JSON document per user) and their AI credentials (Key Vault).
// The record holds no secret except the token that the gateway shows the user's container.
import { createHash, randomBytes } from "node:crypto";

export const userIdOf = (tid, oid) => createHash("sha256").update(`${tid}:${oid}`).digest("hex").slice(0, 32);
const secretName = (id, provider) => `wt-${id}-${provider}`;

export function createUsers({ blob, vault, now = () => Date.now(), credentialTtlMs = 5 * 60 * 1000 }) {
  const cache = new Map(); // id -> record
  const creds = new Map(); // `${id}/${provider}` -> { value, until }
  const docName = (id) => `users/${id}.json`;

  async function get(id) {
    if (cache.has(id)) return cache.get(id);
    const r = await blob.get(docName(id));
    if (r) cache.set(id, r);
    return r;
  }
  // Usage counters and the last activity are written by the gateway in the background; a save from the portal keeps them.
  async function save(record) {
    const latest = cache.get(record.id);
    const r = { ...record, usage: latest?.usage ?? record.usage, lastActive: latest?.lastActive ?? record.lastActive, updatedAt: new Date(now()).toISOString() };
    if (r.usage === undefined) delete r.usage;
    if (r.lastActive === undefined) delete r.lastActive;
    await blob.put(docName(r.id), r);
    cache.set(r.id, r);
    return r;
  }
  return {
    get,
    save,
    async list() {
      const ids = (await blob.list("users/")).map((n) => /^users\/([0-9a-f]{32})\.json$/.exec(n)?.[1]).filter(Boolean);
      const out = [];
      for (let i = 0; i < ids.length; i += 8) out.push(...(await Promise.all(ids.slice(i, i + 8).map((id) => get(id).catch(() => null)))));
      return out.filter(Boolean);
    },
    async fromLogin({ oid, tid, name, email }) {
      const id = userIdOf(tid, oid);
      const old = await get(id);
      return save({ ...(old ?? { id, oid, tid, createdAt: new Date(now()).toISOString(), podToken: randomBytes(32).toString("base64url"), models: {}, vision: {} }), name, email, previousLogin: old?.lastLogin ?? null, lastLogin: new Date(now()).toISOString() });
    },
    // Adds usage of one month ({ minutes, aiCalls, aiErrors }) and the time of the last activity; keeps three months.
    async addUsage(id, month, delta, lastActive) {
      const u = await get(id);
      if (!u) return null;
      const usage = { ...(u.usage ?? {}) };
      const cur = usage[month] ?? { minutes: 0, aiCalls: 0, aiErrors: 0 };
      usage[month] = { minutes: cur.minutes + (delta.minutes ?? 0), aiCalls: cur.aiCalls + (delta.aiCalls ?? 0), aiErrors: cur.aiErrors + (delta.aiErrors ?? 0) };
      for (const k of Object.keys(usage).sort().slice(0, -3)) delete usage[k];
      const r = { ...u, usage, ...(lastActive ? { lastActive: new Date(Math.max(lastActive, Date.parse(u.lastActive ?? 0) || 0)).toISOString() } : {}) };
      await blob.put(docName(id), r);
      cache.set(id, r);
      return r;
    },
    async getCredential(id, provider) {
      const key = `${id}/${provider}`, hit = creds.get(key);
      if (hit && hit.until > now()) return hit.value;
      const value = await vault.get(secretName(id, provider));
      creds.set(key, { value, until: now() + credentialTtlMs });
      return value;
    },
    async setCredential(id, provider, value) { await vault.set(secretName(id, provider), value); creds.set(`${id}/${provider}`, { value, until: now() + credentialTtlMs }); },
    async deleteCredential(id, provider) { await vault.delete(secretName(id, provider)); creds.delete(`${id}/${provider}`); },
    async remove(id) { await blob.delete(docName(id)); cache.delete(id); for (const k of [...creds.keys()]) if (k.startsWith(`${id}/`)) creds.delete(k); },
  };
}
