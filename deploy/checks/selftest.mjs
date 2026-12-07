// In-cluster self-test of the gateway's dependencies. Run inside the gateway pod:
//   kubectl -n wandtafel exec -i deploy/gateway -- node --input-type=module - < deploy/checks/selftest.mjs
import http from "node:http";
import { randomBytes } from "node:crypto";
import { workloadIdentity, keyVault, blobJson } from "/app/lib/gateway/azure.js";
import { kubeClient, createProvisioner } from "/app/lib/gateway/kube.js";
import { createTts } from "/app/lib/tts.js";

const env = process.env;
const results = [];
const check = async (name, fn) => {
  const t = Date.now();
  try { const note = await fn(); results.push([name, "PASS", `${((Date.now() - t) / 1000).toFixed(1)}s`, note ?? ""]); }
  catch (e) { results.push([name, "FAIL", `${((Date.now() - t) / 1000).toFixed(1)}s`, String(e?.message ?? e).slice(0, 160)]); }
};
const wi = workloadIdentity({ tenantId: env.AZURE_TENANT_ID, tokenFile: env.AZURE_FEDERATED_TOKEN_FILE });
const tok = (scope) => () => wi.token(env.AZURE_CLIENT_ID, scope);

await check("Entra: app registration accepts the service account (sign-in)", async () => { await wi.token(env.WT_APP_CLIENT_ID, "https://graph.microsoft.com/.default"); });
await check("Key Vault (private endpoint): set, get, delete", async () => {
  const kv = keyVault({ vaultUri: env.WT_KEYVAULT_URI, token: tok("https://vault.azure.net/.default") });
  const v = randomBytes(8).toString("hex");
  await kv.set("wt-selftest", v);
  if ((await kv.get("wt-selftest")) !== v) throw new Error("read back differs");
  await kv.delete("wt-selftest");
});
await check("Blob (private endpoint): put, get, delete", async () => {
  const b = blobJson({ account: env.WT_STORAGE_ACCOUNT, container: env.WT_BLOB_CONTAINER, token: tok("https://storage.azure.com/.default") });
  await b.put("selftest.json", { ok: 1 });
  if ((await b.get("selftest.json"))?.ok !== 1) throw new Error("read back differs");
  await b.delete("selftest.json");
});
await check("Azure Speech: one German line", async () => {
  const tts = createTts({ endpoint: env.WT_SPEECH_ENDPOINT, token: tok("https://cognitiveservices.azure.com/.default"), cacheDir: "/tmp/selftest-tts" });
  const r = await tts.synth("selftest", { text: "Grüezi, ich bin die Stimme der Wandtafel.", language: "de" });
  return `${r.voice}, ${r.bytes.length} bytes`;
});
const id = "0000000000000000000000000selftest".slice(-32).replace(/[^0-9a-f]/g, "0");
const token = randomBytes(32).toString("base64url");
const prov = createProvisioner({ kube: kubeClient(), namespace: env.WT_USER_NAMESPACE, image: env.WT_USER_IMAGE, runtimeClass: env.WT_RUNTIME_CLASS, storageClass: env.WT_STORAGE_CLASS });
let ip = null;
await check("User container (Kata + own disk): start until ready", async () => { ip = (await prov.waitReady(id, token, { timeoutMs: 180000 })).ip; return ip; });
const get = (path, headers = {}) => new Promise((resolve, reject) => {
  const req = http.request({ host: ip, port: 8080, path, method: path.startsWith("PUT ") ? "PUT" : "GET", headers }, (res) => { let d = ""; res.on("data", (c) => (d += c)); res.on("end", () => resolve({ status: res.statusCode, body: d })); });
  req.on("error", reject); req.end();
});
await check("User container: refuses requests without the token", async () => { const r = await get("/api/db/doc?path=lessons/x"); if (r.status !== 403) throw new Error(`status ${r.status}`); });
await check("User container: database on its disk (write, read)", async () => {
  const put = await new Promise((resolve, reject) => {
    const body = JSON.stringify({ t: "selftest" });
    const req = http.request({ host: ip, port: 8080, path: "/api/db/doc?path=lessons/x", method: "PUT", headers: { "x-wt-gw": token, "content-type": "application/json", "content-length": Buffer.byteLength(body) } }, (res) => { res.resume(); res.on("end", () => resolve(res.statusCode)); });
    req.on("error", reject); req.end(body);
  });
  if (put !== 200) throw new Error(`PUT ${put}`);
  const r = await get("/api/db/doc?path=lessons/x", { "x-wt-gw": token });
  if (!r.body.includes("selftest")) throw new Error(r.body.slice(0, 100));
});
await check("Clean-up: container and disk removed", async () => { await prov.remove(id); });
// The admission policy refuses user pods that deviate from the gateway's spec (here: no Kata VM). Dry run: nothing is created.
await check("Admission: a user pod without Kata is refused", async () => {
  const { podSpec } = await import("/app/lib/gateway/kube.js");
  const spec = podSpec({ id, podToken: token, image: env.WT_USER_IMAGE, namespace: env.WT_USER_NAMESPACE });
  delete spec.spec.runtimeClassName;
  const r = await kubeClient()("POST", `/api/v1/namespaces/${env.WT_USER_NAMESPACE}/pods?dryRun=All`, spec);
  if (r.status < 400 || !/Kata/.test(r.body?.message ?? "")) throw new Error(`HTTP ${r.status}: ${r.body?.message ?? "accepted"}`);
  return `HTTP ${r.status}`;
});

console.table(results.map(([check, result, time, note]) => ({ check, result, time, note })));
process.exit(results.some((r) => r[1] === "FAIL") ? 1 : 0);
