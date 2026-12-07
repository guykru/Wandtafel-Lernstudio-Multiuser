// WT_MODE=user: one user's container (Kata VM on AKS). Lessons and images live on the container's own disk (/data);
// AI credentials never do: the gateway sends them with each AI request.
import http from "node:http";
import path from "node:path";
import { createStore } from "../lib/store.js";
import { createAssets } from "../lib/assets.js";
import { createBroker } from "../lib/broker/index.js";
import { createUserServer } from "../lib/user-server.js";

const DATA = process.env.WT_DATA_DIR ?? "/data";
const PORT = Number(process.env.PORT ?? 8080);
const store = createStore({ file: path.join(DATA, "store.db"), exclusive: true });
const assets = createAssets({ root: path.join(DATA, "assets") });
const noSecrets = { get: async () => null };
const broker = createBroker({ store, secrets: noSecrets, dataDir: process.env.WT_RUNTIME_DIR ?? "/tmp/wt", anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com" });
const handler = createUserServer({ userId: process.env.WT_USER_ID, podToken: process.env.WT_POD_TOKEN, store, assets, broker, dataDir: DATA });

const server = http.createServer(handler);
server.requestTimeout = 15 * 60 * 1000;
server.listen(PORT, "0.0.0.0", () => console.log(`User container for ${process.env.WT_USER_ID} on :${PORT}`));

let closing = false;
const shutdown = async () => {
  if (closing) return; closing = true;
  server.close(); server.closeAllConnections?.();
  await broker.stop?.();
  store.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
