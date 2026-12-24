// WT_MODE=gateway: the platform's entry point on AKS (see lib/gateway/gateway.js). Configuration comes from the
// environment; Azure access uses workload identity, so the pod holds no secret. TLS terminates here (WT_TLS_DIR).
import https from "node:https";
import http from "node:http";
import path from "node:path";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createBroker } from "../lib/broker/index.js";
import { createTts } from "../lib/tts.js";
import { createSpeech } from "../lib/speech.js";
import { workloadIdentity, keyVault, blobJson, costManagement } from "../lib/gateway/azure.js";
import { kubeClient, createProvisioner } from "../lib/gateway/kube.js";
import { createOidc, externalIssuers } from "../lib/gateway/oidc.js";
import { createUsers } from "../lib/gateway/users.js";
import { createGateway } from "../lib/gateway/gateway.js";
import { createCosts } from "../lib/gateway/costs.js";
import { createSharedAi, DEFAULT_MODELS, PLATFORM_ID } from "../lib/gateway/shared-ai.js";

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = (name, fallback) => { const v = process.env[name] ?? fallback; if (v === undefined) throw new Error(`${name} is required`); return v; };
const log = (msg) => console.log(`${new Date().toISOString()} ${msg}`);

const tenantId = env("AZURE_TENANT_ID");
const wi = workloadIdentity({ tenantId, tokenFile: env("AZURE_FEDERATED_TOKEN_FILE") });
const miClientId = env("AZURE_CLIENT_ID");
const scopeToken = (scope) => ({ refresh } = {}) => wi.token(miClientId, scope, { refresh });

const portalHost = env("WT_PORTAL_HOST"), appHost = env("WT_APP_HOST");
const oidc = createOidc({ tenantId, clientId: env("WT_APP_CLIENT_ID"), redirectUri: `https://${portalHost}/auth/callback`, assertion: wi.assertion });
// Accounts people create themselves (Entra External ID; off without these variables). An admin approves each one.
const signUpTenant = process.env.WT_SIGNUP_TENANT_ID?.toLowerCase() || null, signUpHost = signUpTenant ? env("WT_SIGNUP_HOST") : null;
if (signUpTenant && !/^[a-z0-9-]+\.ciamlogin\.com$/.test(signUpHost)) throw new Error("WT_SIGNUP_HOST must be <name>.ciamlogin.com");
if (signUpTenant === tenantId.toLowerCase()) throw new Error("WT_SIGNUP_TENANT_ID must be a tenant of its own");
const signUp = signUpTenant ? createOidc({ tenantId: signUpTenant, clientId: env("WT_SIGNUP_CLIENT_ID"), redirectUri: `https://${portalHost}/auth/account/callback`, assertion: wi.assertion, authority: `https://${signUpHost}`, issuers: externalIssuers(signUpTenant) }) : null;
const blob = blobJson({ account: env("WT_STORAGE_ACCOUNT"), container: env("WT_BLOB_CONTAINER", "wandtafel"), token: scopeToken("https://storage.azure.com/.default") });
const users = createUsers({
  blob,
  vault: keyVault({ vaultUri: env("WT_KEYVAULT_URI"), token: scopeToken("https://vault.azure.net/.default") }),
});
const idleMinutes = Number(env("WT_IDLE_MINUTES", "30"));
const provisioner = createProvisioner({
  kube: kubeClient(), namespace: env("WT_USER_NAMESPACE", "wandtafel-users"), image: env("WT_USER_IMAGE"),
  runtimeClass: env("WT_RUNTIME_CLASS", "kata-vm-isolation"), storageClass: env("WT_STORAGE_CLASS", "managed-csi"),
  idleMs: idleMinutes * 60 * 1000, log,
});
// Checks credentials when a user connects a provider and makes the AI calls (GitHub Copilot runs in the user's container).
const broker = createBroker({ store: { getProfile: () => null }, secrets: { get: async () => null }, dataDir: "/tmp/wt", anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com" });
const speech = createSpeech(createTts({ endpoint: process.env.WT_SPEECH_ENDPOINT, token: process.env.WT_SPEECH_ENDPOINT ? scopeToken("https://cognitiveservices.azure.com/.default") : null, cacheDir: env("WT_CACHE_DIR", "/cache/tts") }));

// AI at the operator's cost (off unless WT_SHARED_AI=1): key wt-platform-anthropic in Key Vault, limits in US dollars.
const sharedAi = process.env.WT_SHARED_AI === "1" ? createSharedAi({
  blob, getKey: () => users.getCredential(PLATFORM_ID, "anthropic"), log,
  dayLimit: Number(env("WT_SHARED_AI_DAY_LIMIT")), monthLimit: Number(env("WT_SHARED_AI_MONTH_LIMIT")),
  models: { quick: process.env.WT_SHARED_AI_QUICK || DEFAULT_MODELS.quick, default: process.env.WT_SHARED_AI_DEFAULT || DEFAULT_MODELS.default, complex: process.env.WT_SHARED_AI_COMPLEX || DEFAULT_MODELS.complex },
}) : null;

// Admin view: platform costs from Cost Management (scopes = the platform's resource groups) and the monthly budget.
const costScopes = (process.env.WT_COST_SCOPES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const costs = costScopes.length ? createCosts({ client: costManagement({ token: scopeToken("https://management.azure.com/.default") }), scopes: costScopes, budget: Number(process.env.WT_BUDGET_AMOUNT) || null }) : null;

const gw = createGateway({ portalHost, appHost, scheme: "https", appDir: env("WT_APP_DIR", path.join(here, "wandtafel")), publicDir: path.join(here, "public"), oidc, signUp, users, provisioner, broker, speech, sharedAi,
  costs, version: process.env.WT_VERSION ?? null, idleMinutes, adminRole: process.env.WT_ADMIN_ROLE ?? "Wandtafel.Admin", log });

const tlsDir = env("WT_TLS_DIR", "/tls");
const port = Number(env("PORT", "8443"));
const server = existsSync(path.join(tlsDir, "tls.crt"))
  ? https.createServer({ key: readFileSync(path.join(tlsDir, "tls.key")), cert: readFileSync(path.join(tlsDir, "tls.crt")) }, gw.handler)
  : http.createServer(gw.handler);
server.requestTimeout = 15 * 60 * 1000;
server.listen(port, "0.0.0.0", () => log(`Gateway on :${port} for https://${portalHost} and https://${appHost}`));

const reaper = setInterval(() => { provisioner.reap().then((ids) => { ids.forEach((id) => gw.forget(id)); gw.tick(1); }).catch((e) => log(`reaper: ${e?.message}`)); }, 60_000);
reaper.unref();
// Usage per user (container minutes, AI calls) goes to the user records every 5 minutes and on shutdown.
const flusher = setInterval(() => { gw.flushUsage().catch((e) => log(`usage: ${e?.message}`)); }, 5 * 60_000);
flusher.unref();

let closing = false;
const shutdown = async () => {
  if (closing) return; closing = true;
  server.close(); server.closeAllConnections?.();
  // The closed connections abort the AI calls: write down what they cost before leaving.
  await Promise.race([sharedAi?.idle(), new Promise((r) => setTimeout(r, 8000))]);
  await gw.flushUsage().catch(() => {});
  await broker.stop?.();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
