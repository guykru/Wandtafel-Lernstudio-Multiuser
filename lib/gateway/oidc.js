// Sign-in with Microsoft Entra ID (authorization code flow with PKCE). The gateway proves its identity with its
// Kubernetes service account token (federated credential on the app registration), so there is no client secret.
import { createHash, randomBytes } from "node:crypto";

const b64url = (buf) => Buffer.from(buf).toString("base64url");
const err = (code, message) => Object.assign(new Error(message), { code });

export function decodeJwt(jwt) {
  const part = String(jwt ?? "").split(".")[1];
  if (!part) throw err("unauthenticated", "no ID token");
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
}

// A second instance signs in people who registered themselves (Entra External ID, <name>.ciamlogin.com). Its tokens name
// the tenant's own host as issuer, or login.microsoftonline.com: `issuers` lists what is accepted, for this tenant only.
export const externalIssuers = (tenantId) => [`https://${tenantId}.ciamlogin.com/${tenantId}/v2.0`, `https://login.microsoftonline.com/${tenantId}/v2.0`];
export function createOidc({ tenantId, clientId, redirectUri, assertion, authority = "https://login.microsoftonline.com", issuers = [`${authority}/${tenantId}/v2.0`], fetchImpl = (...a) => fetch(...a), now = () => Date.now(), ttlMs = 10 * 60 * 1000, maxPending = 10_000 }) {
  const pending = new Map(); // state -> { nonce, verifier, returnTo, until }
  // Anyone can start a sign-in: entries are in order of age, so only the expired ones at the front (and, beyond the cap,
  // the oldest) are looked at, and none is large.
  const sweep = () => { const t = now(); for (const [k, v] of pending) { if (v.until >= t && pending.size < maxPending) break; pending.delete(k); } };
  const localReturn = (v) => (v.length <= 500 && /^\/(?![/\\])[^\\\u0000-\u001f\u007f]*$/.test(v) ? v : "/");

  return {
    // Returns the Entra URL to redirect to and the state to bind to the browser (cookie).
    start({ returnTo = "/", create = false } = {}) {
      sweep();
      const state = b64url(randomBytes(24)), nonce = b64url(randomBytes(24)), verifier = b64url(randomBytes(32));
      pending.set(state, { nonce, verifier, returnTo: localReturn(String(returnTo)), until: now() + ttlMs });
      const q = new URLSearchParams({
        client_id: clientId, response_type: "code", redirect_uri: redirectUri, response_mode: "query", scope: "openid profile email",
        state, nonce, code_challenge: b64url(createHash("sha256").update(verifier).digest()), code_challenge_method: "S256", ...(create ? { prompt: "create" } : {}),
      });
      return { state, url: `${authority}/${tenantId}/oauth2/v2.0/authorize?${q}` };
    },
    // Exchanges the code and validates the ID token; returns { oid, tid, name, email, returnTo }.
    async finish({ code, state, error, error_description: description }, boundState) {
      if (error) throw err("unauthenticated", description ? `${error}: ${String(description).split("\n")[0].slice(0, 200)}` : error);
      const p = pending.get(String(state ?? ""));
      pending.delete(String(state ?? ""));
      if (!p || p.until < now() || !boundState || boundState !== state) throw err("unauthenticated", "The sign-in expired or was started in another window. Try again.");
      const body = new URLSearchParams({
        client_id: clientId, grant_type: "authorization_code", code: String(code ?? ""), redirect_uri: redirectUri, code_verifier: p.verifier, scope: "openid profile email",
        client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer", client_assertion: await assertion(),
      });
      const r = await fetchImpl(`${authority}/${tenantId}/oauth2/v2.0/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(20000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.id_token) throw err("unauthenticated", `Sign-in failed: ${j.error ?? r.status}`);
      // The token comes straight from Entra over TLS with client authentication, so its claims are checked, not its signature (OIDC Core 3.1.3.7).
      const c = decodeJwt(j.id_token);
      if (!issuers.includes(c.iss) || c.aud !== clientId || c.tid !== tenantId) throw err("unauthenticated", "The sign-in came from an unexpected issuer.");
      if (!(Number(c.exp) * 1000 > now() - 60000)) throw err("unauthenticated", "The sign-in has expired.");
      if (c.nonce !== p.nonce) throw err("unauthenticated", "The sign-in could not be verified.");
      if (!c.oid) throw err("unauthenticated", "The sign-in did not name a user.");
      return { oid: c.oid, tid: c.tid, name: c.name === "unknown" ? "" : String(c.name ?? "").slice(0, 200), email: String(c.email ?? c.preferred_username ?? "").slice(0, 320), roles: Array.isArray(c.roles) ? c.roles.filter((r) => typeof r === "string") : [], returnTo: p.returnTo };
    },
    logoutUrl: (postLogout) => `${authority}/${tenantId}/oauth2/v2.0/logout?${new URLSearchParams({ post_logout_redirect_uri: postLogout })}`,
  };
}
