// User records of the platform (Blob storage, one JSON document per user) and their AI credentials (Key Vault).
// The record holds no secret except the token that the gateway shows the user's container.
import { createHash, randomBytes } from "node:crypto";

export const userIdOf = (tid, oid) => createHash("sha256").update(`${tid}:${oid}`).digest("hex").slice(0, 32);
const secretName = (id, provider) => `wt-${id}-${provider}`;

// People who registered themselves get in once an admin approved them. Records without `access` belong to people of the
// platform's own tenant, whom the operator admits there.
export const ACCESS = ["pending", "approved", "declined"];
export const hasAccess = (u) => !u.access || u.access === "approved";

export function createUsers({ blob, vault, now = () => Date.now(), credentialTtlMs = 5 * 60 * 1000 }) {
  const cache = new Map(); // id -> record
  const creds = new Map(); // `${id}/${provider}` -> { value, until }
  let credsVersion = 0; // changes with every write: a read that began before it must not put the old key back
  const queues = new Map(); // id -> tail of the write queue
  const deleted = new Set(); // ids deleted since start: only a new sign-in brings them back
  const docName = (id) => `users/${id}.json`;
  const gone = () => Object.assign(new Error("The account was deleted. Sign in again."), { code: "unauthenticated" });

  async function get(id) {
    if (cache.has(id)) return cache.get(id);
    const r = await blob.get(docName(id));
    if (deleted.has(id)) return null;
    if (r && !cache.has(id)) cache.set(id, r); // a write that finished meanwhile is newer than this read
    return cache.get(id) ?? r;
  }
  // All writes of one user run one after another, each on the latest record: a portal change, the usage counters
  // written in the background and an account deletion never overwrite each other.
  function serial(id, fn) {
    const run = (queues.get(id) ?? Promise.resolve()).then(fn);
    const tail = run.catch(() => {});
    queues.set(id, tail);
    tail.then(() => { if (queues.get(id) === tail) queues.delete(id); });
    return run;
  }
  async function put(r) {
    await blob.put(docName(r.id), r);
    cache.set(r.id, r);
    return r;
  }
  // Usage counters and the last activity are written by the gateway in the background; a save from the portal keeps them.
  function save(record) {
    return serial(record.id, async () => {
      if (deleted.has(record.id)) throw gone();
      const latest = cache.get(record.id);
      if (latest) record = { ...record, access: latest.access, accessNote: latest.accessNote }; // only setAccess and setNote change these
      const r = { ...record, usage: latest?.usage ?? record.usage, lastActive: latest?.lastActive ?? record.lastActive, updatedAt: new Date(now()).toISOString() };
      if (r.usage === undefined) delete r.usage;
      for (const k of ["lastActive", "access", "accessNote"]) if (r[k] === undefined) delete r[k];
      return put(r);
    });
  }
  return {
    get,
    save,
    async list() {
      const ids = (await blob.list("users/")).map((n) => /^users\/([0-9a-f]{32})\.json$/.exec(n)?.[1]).filter(Boolean);
      const out = [];
      for (let i = 0; i < ids.length; i += 8) out.push(...(await Promise.all(ids.slice(i, i + 8).map((id) => get(id).catch(() => null)))));
      return out.filter((u) => u?.podToken); // not what remains of a blocked person's deleted account
    },
    fromLogin({ oid, tid, name, email }, { access } = {}) {
      const id = userIdOf(tid, oid);
      return serial(id, async () => {
        deleted.delete(id);
        const found = await get(id), old = found?.podToken ? found : null;
        if (found && !old) access = found.access; // deleted while blocked: still blocked
        const base = old ?? { id, oid, tid, createdAt: new Date(now()).toISOString(), podToken: randomBytes(32).toString("base64url"), models: {}, vision: {}, ...(access ? { access } : {}) };
        return put({ ...base, name, email, previousLogin: old?.lastLogin ?? null, lastLogin: new Date(now()).toISOString(), updatedAt: new Date(now()).toISOString() });
      });
    },
    // The admin's decision about a person, and the person's message with the request.
    // `from` is the decision the admin saw; when it changed meanwhile, nothing is written.
    setAccess(id, access, from = null) {
      return serial(id, async () => {
        const u = await get(id);
        if (!u?.podToken) return null; // unknown, or only what remains of a deleted account
        if (from && (u.access ?? "approved") !== from) throw Object.assign(new Error("Someone else decided about this person meanwhile."), { code: "conflict" });
        return put({ ...u, access, accessAt: new Date(now()).toISOString(), updatedAt: new Date(now()).toISOString() });
      });
    },
    setNote(id, accessNote) {
      return serial(id, async () => {
        const u = await get(id);
        return u?.access === "pending" ? put({ ...u, accessNote, updatedAt: new Date(now()).toISOString() }) : u;
      });
    },
    // Adds usage of one month ({ minutes, aiCalls, aiErrors }) and the time of the last activity; keeps three months.
    addUsage(id, month, delta, lastActive) {
      return serial(id, async () => {
        const u = await get(id);
        if (!u) return null;
        const usage = { ...(u.usage ?? {}) };
        const cur = usage[month] ?? { minutes: 0, aiCalls: 0, aiErrors: 0 };
        usage[month] = { minutes: cur.minutes + (delta.minutes ?? 0), aiCalls: cur.aiCalls + (delta.aiCalls ?? 0), aiErrors: cur.aiErrors + (delta.aiErrors ?? 0) };
        for (const k of Object.keys(usage).sort().slice(0, -3)) delete usage[k];
        return put({ ...u, usage, ...(lastActive ? { lastActive: new Date(Math.max(lastActive, Date.parse(u.lastActive ?? 0) || 0)).toISOString() } : {}) });
      });
    },
    async getCredential(id, provider) {
      const key = `${id}/${provider}`, hit = creds.get(key);
      if (hit && hit.until > now()) return hit.value;
      const version = credsVersion, value = await vault.get(secretName(id, provider));
      if (version === credsVersion) creds.set(key, { value, until: now() + credentialTtlMs });
      return value;
    },
    async setCredential(id, provider, value) { await vault.set(secretName(id, provider), value); credsVersion++; creds.set(`${id}/${provider}`, { value, until: now() + credentialTtlMs }); },
    async deleteCredential(id, provider) { await vault.delete(secretName(id, provider)); credsVersion++; creds.delete(`${id}/${provider}`); },
    // Forgets keys nobody used lately (called once a minute).
    sweepCredentials() { for (const [k, v] of creds) if (v.until <= now()) creds.delete(k); },
    remove(id) {
      return serial(id, async () => {
        const blocked = (await get(id))?.access === "declined";
        deleted.add(id);
        cache.delete(id); credsVersion++;
        for (const k of [...creds.keys()]) if (k.startsWith(`${id}/`)) creds.delete(k);
        // Deleting the account must not lift a block: the decision stays, under the id alone.
        if (blocked) await blob.put(docName(id), { id, access: "declined" });
        else await blob.delete(docName(id));
      });
    },
  };
}
