// Entra access tokens for Azure services without keys.
// Local prototype: the Azure CLI profile of the platform (AZURE_CONFIG_DIR); on AKS this becomes workload identity.
import { execFile } from "node:child_process";

export function azCliToken({ resource = "https://cognitiveservices.azure.com", configDir, now = () => Date.now(), run } = {}) {
  let cached = null, pending = null;
  const call = run ?? (() => new Promise((resolve, reject) => {
    execFile("az", ["account", "get-access-token", "--resource", resource, "--query", "{t:accessToken,e:expires_on}", "-o", "json"],
      { shell: process.platform === "win32", windowsHide: true, timeout: 60000, env: { ...process.env, ...(configDir ? { AZURE_CONFIG_DIR: configDir } : {}) } },
      (err, stdout) => {
        if (err) { reject(Object.assign(new Error("Azure CLI could not get a token (sign in again)"), { code: "unavailable" })); return; }
        try { const j = JSON.parse(stdout); resolve({ token: j.t, expiresAt: Number(j.e) * 1000 }); } catch { reject(Object.assign(new Error("Azure CLI returned no token"), { code: "unavailable" })); }
      });
  }));
  return async ({ refresh = false } = {}) => {
    if (!refresh && cached && cached.expiresAt - now() > 5 * 60 * 1000) return cached.token;
    pending ??= call().then((t) => { cached = t; return t.token; }).finally(() => { pending = null; });
    return pending;
  };
}
