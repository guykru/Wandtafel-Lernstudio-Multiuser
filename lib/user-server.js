// Per-user container (WT_MODE=user): Wandtafel's runtime API for exactly one user, reachable only from the gateway.
// The container keeps the user's lessons and images on its own disk. It stores no AI credential: the gateway sends
// the user's provider profile and credential with each AI request (headers), so a change in the portal applies at once.
import { timingSafeEqual } from "node:crypto";
import { statfs } from "node:fs/promises";
import { send, fail, sendError } from "./http.js";
import { createAppApi } from "./app-api.js";

export const HEADER_TOKEN = "x-wt-gw";
export const HEADER_PROFILE = "x-wt-profile";
export const HEADER_CREDENTIAL = "x-wt-credential";
const PROXIED = /^\/(api\/(db\/(doc|acquire|collection|events)|sample(\/limits)?|assets(\/[\w-]+)?)|_blob\/[\w-]+)$/;

export const encodeHeader = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v), "utf8").toString("base64url");
const decode = (v, json) => {
  if (typeof v !== "string" || !v) return undefined;
  try { const s = Buffer.from(v, "base64url").toString("utf8"); return json ? JSON.parse(s) : s; } catch { return undefined; }
};
const same = (a, b) => { const x = Buffer.from(String(a ?? "")), y = Buffer.from(String(b ?? "")); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); };

export function createUserServer({ userId, podToken, store, assets, broker, dataDir }) {
  if (!userId || !podToken || podToken.length < 32) throw new Error("WT_USER_ID and WT_POD_TOKEN (32+ characters) are required");
  const api = createAppApi({ store, assets, broker });
  return async function handler(req, res) {
    try {
      const url = new URL(req.url, "http://user");
      if (url.pathname === "/healthz") return send(res, 200, { ok: true });
      if (!same(req.headers[HEADER_TOKEN], podToken)) return fail(res, 403, "forbidden");
      // Disk use of this user's data, for the portal and the admin view (the gateway never proxies this path).
      if (url.pathname === "/__usage" && req.method === "GET") {
        if (!dataDir) return fail(res, 404, "not_found");
        const s = await statfs(dataDir);
        return send(res, 200, { total: s.blocks * s.bsize, used: (s.blocks - s.bfree) * s.bsize, free: s.bavail * s.bsize });
      }
      if (!PROXIED.test(url.pathname)) return fail(res, 404, "not_found");
      const profile = decode(req.headers[HEADER_PROFILE], true);
      const secret = decode(req.headers[HEADER_CREDENTIAL], false);
      return await api.handle(req, res, url, userId, { profile: profile && typeof profile === "object" ? profile : undefined, secret });
    } catch (e) { sendError(res, e); }
  };
}
