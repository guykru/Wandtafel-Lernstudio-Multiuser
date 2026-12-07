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
  async function save(record) {
    const r = { ...record, updatedAt: new Date(now()).toISOString() };
    await blob.put(docName(r.id), r);
    cache.set(r.id, r);
    return r;
  }
  return {
    get,
    save,
    async fromLogin({ oid, tid, name, email }) {
      const id = userIdOf(tid, oid);
      const old = await get(id);
      return save({ ...(old ?? { id, oid, tid, createdAt: new Date(now()).toISOString(), podToken: randomBytes(32).toString("base64url"), models: {}, vision: {} }), name, email, lastLogin: new Date(now()).toISOString() });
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
