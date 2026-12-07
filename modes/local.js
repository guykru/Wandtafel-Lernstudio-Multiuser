// WT_MODE=local (default): the whole platform in one process on this PC. Portal on http://127.0.0.1:8787, app on http://localhost:8788.
// Two host names give two separate cookie jars, like portal.<domain> and app.<domain> later.
// (Other 127.x addresses are slowed down by a network filter on managed Windows machines, so the app uses localhost.)
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "../lib/store.js";
import { createAssets } from "../lib/assets.js";
import { createSecrets } from "../lib/secrets.js";
import { createBroker } from "../lib/broker/index.js";
import { createGithubDevice } from "../lib/github-device.js";
import { createHost } from "../lib/host.js";
import { createTts } from "../lib/tts.js";
import { azCliToken } from "../lib/azure-token.js";
import { readFileSync } from "node:fs";

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = process.env.WT_DATA_DIR ?? path.join(process.env.LOCALAPPDATA ?? os.homedir(), "wandtafel-host");
const APP_DIR = process.env.WT_APP_DIR ?? path.resolve(here, "..", "wandtafel");
const PORT = Number(process.env.WT_PORT ?? 8787);
const APP_PORT = Number(process.env.WT_APP_PORT ?? PORT + 1);

const store = createStore({ file: path.join(DATA, "store.db") });
const assets = createAssets({ root: path.join(DATA, "assets") });
const secrets = createSecrets({ file: path.join(DATA, "secrets.json") });
const broker = createBroker({ store, secrets, dataDir: DATA, anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com" });
const github = createGithubDevice({ clientId: process.env.GITHUB_CLIENT_ID });
// Natural voices (Azure AI Speech), configured in platform.json: keyless with speechEndpoint (+ azureConfigDir of the Azure CLI
// profile that holds the role Cognitive Services Speech User), or with speechRegion and a key in the DPAPI store (scripts/set-speech.js).
const platform = (() => { try { return JSON.parse(readFileSync(path.join(DATA, "platform.json"), "utf8")); } catch { return {}; } })();
const tts = createTts({
  endpoint: platform.speechEndpoint, token: platform.speechEndpoint ? azCliToken({ configDir: platform.azureConfigDir }) : null,
  region: process.env.WT_SPEECH_REGION ?? platform.speechRegion, key: async () => process.env.WT_SPEECH_KEY ?? await secrets.get("platform", "speech"),
  cacheDir: path.join(DATA, "tts-cache"),
});
const host = createHost({ appDir: APP_DIR, publicDir: path.join(here, "public"), store, assets, secrets, broker, github, tts, portalHost: `127.0.0.1:${PORT}`, appHost: `localhost:${APP_PORT}` });

const portal = http.createServer(host.portal);
const app4 = http.createServer(host.app), app6 = http.createServer(host.app);
portal.listen(PORT, "127.0.0.1", () => console.log(`Portal: ${host.loginUrl}  (open this link; the key in it protects the portal from other accounts and programs on this PC)`));
app4.listen(APP_PORT, "127.0.0.1", () => console.log(`App:    http://localhost:${APP_PORT}/  (serving ${APP_DIR})${tts.enabled() ? "" : "  · natural voices off (run scripts/set-speech.js)"}`));
app6.listen(APP_PORT, "::1").on("error", () => { /* no IPv6 loopback: IPv4 is enough */ });

let closing = false;
const shutdown = async () => {
  if (closing) return; closing = true;
  for (const s of [portal, app4, app6]) { s.close(); s.closeAllConnections?.(); }
  await broker.stop?.();
  store.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
