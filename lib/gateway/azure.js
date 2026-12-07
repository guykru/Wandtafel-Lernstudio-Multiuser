// Azure access without secrets, for the gateway pod: Entra tokens through workload identity (the projected Kubernetes
// service account token is exchanged for an access token), plus small REST clients for Key Vault and Blob storage.
import { readFile } from "node:fs/promises";

const err = (code, message, extra = {}) => Object.assign(new Error(message), { code, ...extra });

// clientId: managed identity (Azure resources) or app registration (sign-in) that trusts the service account.
export function workloadIdentity({ tenantId, tokenFile, authority = "https://login.microsoftonline.com", fetchImpl = (...a) => fetch(...a), now = () => Date.now() } = {}) {
  const cache = new Map();
  const assertion = () => readFile(tokenFile, "utf8").then((s) => s.trim());
  async function token(clientId, scope, { refresh = false } = {}) {
    const key = `${clientId} ${scope}`, hit = cache.get(key);
    if (!refresh && hit && hit.exp - now() > 5 * 60 * 1000) return hit.token;
    const body = new URLSearchParams({ client_id: clientId, scope, grant_type: "client_credentials", client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer", client_assertion: await assertion() });
    const r = await fetchImpl(`${authority}/${tenantId}/oauth2/v2.0/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(20000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw err("unavailable", `Entra token for ${scope} failed: ${j.error ?? r.status}${(j.error_description ?? "").match(/AADSTS\d+/)?.[0] ? ` (${j.error_description.match(/AADSTS\d+/)[0]})` : ""}`);
    cache.set(key, { token: j.access_token, exp: now() + Number(j.expires_in ?? 3600) * 1000 });
    return j.access_token;
  }
  return { token, assertion, tenantId };
}

// Key Vault secrets (RBAC: Key Vault Secrets Officer). Names: letters, digits and dashes.
export function keyVault({ vaultUri, token, fetchImpl = (...a) => fetch(...a) }) {
  const base = String(vaultUri).replace(/\/+$/, "");
  const call = async (method, name, body) => {
    if (!/^[A-Za-z0-9-]{1,127}$/.test(name)) throw err("invalid_argument", "bad secret name");
    const r = await fetchImpl(`${base}/secrets/${name}?api-version=7.4`, { method, headers: { authorization: `Bearer ${await token()}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
    if (r.status === 404) return null;
    if (!r.ok) throw err("unavailable", `Key Vault ${method} answered HTTP ${r.status}`, { status: r.status });
    return r.json();
  };
  return {
    async get(name) { const j = await call("GET", name); return j?.value ?? null; },
    // A deleted secret stays soft-deleted for the vault's retention period and blocks a new one with the same name
    // (409): recover it first, then write the new value.
    async set(name, value) {
      try { await call("PUT", name, { value: String(value), contentType: "text/plain" }); return; }
      catch (e) { if (e.status !== 409) throw e; }
      const r = await fetchImpl(`${base}/deletedsecrets/${name}/recover?api-version=7.4`, { method: "POST", headers: { authorization: `Bearer ${await token()}` }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw err("unavailable", `Key Vault recover answered HTTP ${r.status}`);
      for (let i = 0; i < 20; i++) {
        try { await call("PUT", name, { value: String(value), contentType: "text/plain" }); return; }
        catch (e) { if (e.status !== 409) throw e; }
        await new Promise((res) => setTimeout(res, 1000));
      }
      throw err("unavailable", "Key Vault: the secret could not be written");
    },
    async delete(name) { await call("DELETE", name); },
  };
}

// Blob storage for small JSON documents (RBAC: Storage Blob Data Contributor on the container).
export function blobJson({ account, container, token, endpoint, fetchImpl = (...a) => fetch(...a) }) {
  const base = `${endpoint ?? `https://${account}.blob.core.windows.net`}/${container}`;
  const headers = async (extra = {}) => ({ authorization: `Bearer ${await token()}`, "x-ms-version": "2023-11-03", ...extra });
  const url = (name) => { if (!/^[\w./-]{1,500}$/.test(name) || name.includes("..")) throw err("invalid_argument", "bad blob name"); return `${base}/${name}`; };
  return {
    async get(name) {
      const r = await fetchImpl(url(name), { headers: await headers(), signal: AbortSignal.timeout(20000) });
      if (r.status === 404) return null;
      if (!r.ok) throw err("unavailable", `Blob GET answered HTTP ${r.status}`);
      return r.json();
    },
    async put(name, value) {
      const body = JSON.stringify(value);
      const r = await fetchImpl(url(name), { method: "PUT", headers: await headers({ "x-ms-blob-type": "BlockBlob", "content-type": "application/json" }), body, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw err("unavailable", `Blob PUT answered HTTP ${r.status}`);
    },
    async delete(name) {
      const r = await fetchImpl(url(name), { method: "DELETE", headers: await headers(), signal: AbortSignal.timeout(20000) });
      if (!r.ok && r.status !== 404) throw err("unavailable", `Blob DELETE answered HTTP ${r.status}`);
    },
    // Names of the blobs under a prefix (all pages).
    async list(prefix) {
      const names = [];
      let marker = "";
      do {
        const q = new URLSearchParams({ restype: "container", comp: "list", prefix, ...(marker ? { marker } : {}) });
        const r = await fetchImpl(`${base}?${q}`, { headers: await headers(), signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw err("unavailable", `Blob LIST answered HTTP ${r.status}`);
        const xml = await r.text();
        for (const m of xml.matchAll(/<Blob>\s*<Name>([^<]+)<\/Name>/g)) names.push(m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'"));
        marker = /<NextMarker>([^<]*)<\/NextMarker>/.exec(xml)?.[1] ?? "";
      } while (marker);
      return names;
    },
  };
}

// Azure Cost Management (RBAC: Cost Management Reader on each scope): actual cost of this month, per day and service.
export function costManagement({ token, fetchImpl = (...a) => fetch(...a) }) {
  return {
    async monthToDate(scope) {
      const body = JSON.stringify({ type: "ActualCost", timeframe: "MonthToDate", dataset: { granularity: "Daily", aggregation: { totalCost: { name: "Cost", function: "Sum" } }, grouping: [{ type: "Dimension", name: "ServiceName" }] } });
      const rows = [];
      let url = `https://management.azure.com${scope}/providers/Microsoft.CostManagement/query?api-version=2023-11-01`;
      while (url) {
        const r = await fetchImpl(url, { method: "POST", headers: { authorization: `Bearer ${await token()}`, "content-type": "application/json" }, body, signal: AbortSignal.timeout(30000) });
        if (r.status === 401 || r.status === 403) throw err("not_granted", "No access to cost data (role Cost Management Reader)");
        if (r.status === 429) throw err("rate_limited", "Cost Management is busy");
        if (!r.ok) throw err("unavailable", `Cost Management answered HTTP ${r.status}`);
        const j = await r.json();
        const cols = (j.properties?.columns ?? []).map((c) => c.name);
        const ci = cols.findIndex((n) => /^(Cost|PreTaxCost|totalCost)$/i.test(n));
        const at = (name) => cols.indexOf(name);
        for (const row of j.properties?.rows ?? []) rows.push({ cost: Number(row[ci]) || 0, date: String(row[at("UsageDate")] ?? ""), service: String(row[at("ServiceName")] ?? "") || "Other", currency: String(row[at("Currency")] ?? "") });
        // Follow-up pages only from Cost Management itself: the bearer token goes along.
        const next = j.properties?.nextLink;
        url = next && new URL(next).origin === "https://management.azure.com" ? next : null;
      }
      return rows;
    },
  };
}
