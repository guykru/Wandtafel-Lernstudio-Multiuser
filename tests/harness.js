// Test harness: a host with temporary storage and fake adapters, plus window.claude loaded from public/runtime.js.
import http from "node:http";
import vm from "node:vm";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "../lib/store.js";
import { createAssets } from "../lib/assets.js";
import { createSecrets } from "../lib/secrets.js";
import { createBroker } from "../lib/broker/index.js";
import { createHost } from "../lib/host.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "..");
export const APP_DIR = process.env.WT_APP_DIR ?? path.resolve(ROOT, "..", "wandtafel");
export const plainCodec = { protect: async (s) => Buffer.from(s).toString("base64"), unprotect: async (s) => Buffer.from(s, "base64").toString() };

const listen = (handler, ip, port = 0) => new Promise((resolve, reject) => { const s = http.createServer(handler); s.once("error", reject); s.listen(port, ip, () => resolve(s)); });

export async function startHost({ adapters = {}, users = ["local"], profile, secret = "test-secret", shared, tts = null } = {}) {
  const dir = shared?.dir ?? await mkdtemp(path.join(tmpdir(), "wt-host-test-"));
  const store = shared?.store ?? createStore({ file: path.join(dir, "store.db") });
  const assets = shared?.assets ?? createAssets({ root: path.join(dir, "assets") });
  const secrets = shared?.secrets ?? createSecrets({ file: path.join(dir, "secrets.json"), codec: plainCodec });
  const broker = createBroker({ store, secrets, dataDir: dir, adapters });
  const hosts = [];
  for (const user of users) {
    if (profile) { store.putProfile(user, profile); await secrets.put(user, profile.provider, secret); }
    // Ports are only known after listening, so the host is created lazily behind a forwarding handler.
    let host = null;
    const portal = await listen((q, r) => host.portal(q, r), "127.0.0.1");
    const app = await listen((q, r) => host.app(q, r), "127.0.0.1");
    const app6 = await listen((q, r) => host.app(q, r), "::1", app.address().port).catch(() => null);
    const portalHost = `127.0.0.1:${portal.address().port}`, appHost = `localhost:${app.address().port}`;
    host = createHost({ appDir: APP_DIR, publicDir: path.join(ROOT, "public"), store, assets, secrets, broker, tts, user, portalHost, appHost, allowHost: () => true });
    hosts.push({ user, portal, app, app6, portalUrl: `http://${portalHost}`, appUrl: `http://${appHost}`, loginUrl: host.loginUrl });
  }
  return {
    dir, store, assets, secrets, broker, hosts, ...hosts[0],
    async close() { for (const h of hosts) for (const s of [h.portal, h.app, h.app6].filter(Boolean)) { s.closeAllConnections?.(); s.close(); } if (!shared) { store.close(); await rm(dir, { recursive: true, force: true }); } },
  };
}

const cookieOf = (res) => (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");

export async function portalSession(h) {
  const r = await fetch(h.loginUrl, { redirect: "manual" });
  return cookieOf(r);
}

// Goes through the real launch flow: portal cookie -> launch ticket -> app session cookie.
export async function appSession(h) {
  const pc = await portalSession(h);
  const l = await fetch(h.portalUrl + "/api/portal/launch", { method: "POST", headers: { cookie: pc, "x-wt": "1" } });
  if (!l.ok) throw new Error(`launch failed: ${l.status} ${await l.text()}`);
  const { url } = await l.json();
  const r = await fetch(url, { redirect: "manual" });
  return cookieOf(r);
}

// EventSource on top of fetch, so the session cookie can be sent (Node has no browser cookie jar).
function eventSourceFor(base, cookie) {
  return class FetchEventSource {
    constructor(url) {
      this.ac = new AbortController(); this.onmessage = null; this.onerror = null; this.onopen = null;
      (async () => {
        try {
          const r = await fetch(base + url, { headers: { cookie, accept: "text/event-stream" }, signal: this.ac.signal });
          this.onopen?.();
          const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
          for (;;) {
            const { value, done } = await reader.read(); if (done) break;
            buf += dec.decode(value, { stream: true });
            let i; while ((i = buf.indexOf("\n\n")) >= 0) {
              const block = buf.slice(0, i); buf = buf.slice(i + 2);
              const data = block.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart()).join("\n");
              if (data) this.onmessage?.({ data });
            }
          }
        } catch { if (!this.ac.signal.aborted) this.onerror?.(); }
      })();
    }
    close() { this.ac.abort(); }
  };
}

// FakeAudio: plays for `ms` and then ends; the log shows what was played, paused and resumed.
export function fakeAudioClass({ ms = 30, log = [], failPlay = null } = {}) {
  return class FakeAudio {
    constructor(src) { this.src = src; this.paused = true; this.playbackRate = 1; this.timer = null; this.left = ms; log.push(["new", src]); }
    play() {
      if (failPlay) return Promise.reject(Object.assign(new Error("blocked"), { name: failPlay }));
      this.paused = false; this.started = Date.now(); log.push(["play", this.src, this.playbackRate]);
      this.timer = setTimeout(() => { this.paused = true; this.onended?.(); }, this.left);
      return Promise.resolve();
    }
    pause() { if (this.paused) return; this.paused = true; clearTimeout(this.timer); this.left = Math.max(0, this.left - (Date.now() - this.started)); log.push(["pause", this.src]); }
  };
}

export async function loadRuntime(appUrl, cookie, { portal = "", Audio } = {}) {
  const code = await readFile(path.join(ROOT, "public", "runtime.js"), "utf8");
  const sources = [];
  const ES = eventSourceFor(appUrl, cookie);
  const ctx = {
    console, structuredClone, TextDecoder, TextEncoder, Blob, URL, btoa, atob, setTimeout, clearTimeout, Uint8Array, Promise,
    fetch: (u, o = {}) => fetch(appUrl + u, { ...o, headers: { ...(o.headers ?? {}), cookie } }),
    EventSource: class extends ES { constructor(u) { super(u); sources.push(this); } },
    document: { currentScript: { dataset: { portal } }, body: { append() {} }, addEventListener() {}, createElement: () => ({ style: {}, append() {}, click() {}, remove() {} }) },
    ...(Audio ? { Audio } : {}),
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return { claude: ctx.window.claude, close: () => sources.forEach((s) => s.close()) };
}

export const waitFor = async (fn, ms = 3000) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error("timeout"); await new Promise((r) => setTimeout(r, 20)); }
};
