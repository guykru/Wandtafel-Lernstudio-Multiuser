// Small HTTP helpers (no framework): JSON replies, bounded bodies, cookies and security headers.
import { BrokerError } from "./broker/common.js";

export const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "x-frame-options": "DENY",
};

export function send(res, status, body, headers = {}) {
  if (res.headersSent) { try { res.end(); } catch { /* closed */ } return; }
  const isBuf = Buffer.isBuffer(body);
  const data = isBuf || typeof body === "string" ? body : JSON.stringify(body ?? null);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "cache-control": "no-store",
    ...(isBuf || typeof body === "string" ? {} : { "content-type": "application/json; charset=utf-8" }),
    ...headers,
  });
  res.end(data);
}

export const fail = (res, status, code, message = "") => send(res, status, { error: { code, message } });

// Maps internal errors to Wandtafel's error codes and an HTTP status.
export function sendError(res, e) {
  const code = e?.code ?? "failed";
  const status = { invalid_argument: 400, not_found: 404, quota_exceeded: 413, not_granted: 403, rate_limited: 429, unauthenticated: 401, forbidden: 403, conflict: 409, too_large: 413 }[code] ?? (e instanceof BrokerError ? 502 : 500);
  fail(res, status, code, status >= 500 && !(e instanceof BrokerError) ? "" : String(e?.message ?? "").slice(0, 300));
}

export function readBody(req, limit, onChunk = () => {}) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && declared > limit) { req.resume(); reject(Object.assign(new Error("request too large"), { code: "too_large" })); return; }
    let chunks = [], n = 0;
    req.on("data", (c) => { n += c.length; if (n > limit) { req.destroy(); reject(Object.assign(new Error("request too large"), { code: "too_large" })); } else if (chunks) {
      // onChunk may refuse the rest: what has arrived is dropped, what still comes is not kept.
      try { onChunk(c.length); chunks.push(c); } catch (e) { chunks = null; reject(e); }
    } });
    req.on("end", () => { if (chunks) resolve(Buffer.concat(chunks)); });
    req.on("error", reject);
    req.on("close", () => { if (!req.complete) reject(Object.assign(new Error("upload broke off"), { code: "invalid_argument" })); });
  });
}

export async function readJson(req, limit) {
  const buf = await readBody(req, limit);
  try { return JSON.parse(buf.toString("utf8") || "null"); } catch { throw Object.assign(new Error("invalid JSON"), { code: "invalid_argument" }); }
}

export function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export const cookie = (name, value, { maxAge, secure = false, sameSite = "Strict", path = "/" } = {}) =>
  `${name}=${encodeURIComponent(value)}; Path=${path}; HttpOnly; SameSite=${sameSite}${secure ? "; Secure" : ""}${maxAge !== undefined ? `; Max-Age=${maxAge}` : ""}`;
