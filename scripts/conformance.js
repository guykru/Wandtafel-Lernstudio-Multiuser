// Live conformance check of the provider a user connected in the portal.
//   node scripts/conformance.js [--provider anthropic|github|foundry] [--skip-lesson]
// Uses the real data directory (%LOCALAPPDATA%\wandtafel-host), never prints a credential and costs a few cents of tokens.
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createStore } from "../lib/store.js";
import { createSecrets } from "../lib/secrets.js";
import { createBroker } from "../lib/broker/index.js";

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const DATA = process.env.WT_DATA_DIR ?? path.join(process.env.LOCALAPPDATA ?? os.homedir(), "wandtafel-host");
const APP_DIR = process.env.WT_APP_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "wandtafel");
const USER = opt("user") ?? "local";

const store = createStore({ file: path.join(DATA, "store.db") });
const secrets = createSecrets({ file: path.join(DATA, "secrets.json") });
const broker = createBroker({ store, secrets, dataDir: DATA, anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com" });
const profile = store.getProfile(USER);
const provider = opt("provider") ?? profile?.provider;
if (!provider) { console.error("No provider connected. Connect one in the portal first."); process.exit(2); }
if (provider !== profile?.provider) store.putProfile(USER, { ...profile, provider });

const { parseLessonText } = await import(pathToFileURL(path.join(APP_DIR, "src", "schema.js")).href);
const results = [];
const check = async (name, fn) => {
  const t = Date.now();
  try { const note = await fn(); results.push({ check: name, result: "PASS", seconds: ((Date.now() - t) / 1000).toFixed(1), note: note ?? "" }); }
  catch (e) { results.push({ check: name, result: e?.skip ? "n/a" : "FAIL", seconds: ((Date.now() - t) / 1000).toFixed(1), note: `${e?.code ?? ""} ${e?.message ?? e}`.trim().slice(0, 160) }); }
};
const run = (prompt, o = {}, extra = {}) => broker.sample(USER, { prompt, ...o }, extra);

// A 32x32 solid red PNG, built here so the check needs no file.
function redPng() {
  const w = 32, h = 32, raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([220, 20, 20], y * (w * 3 + 1) + 1 + x * 3);
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]).toString("base64");
}

console.log(`Provider: ${provider} · models: ${JSON.stringify(store.getProfile(USER)?.models ?? {})}`);

await check("credential lists models", async () => `${(await broker.listModels(USER, provider)).length} models`);
await check("JSON only (quick)", async () => {
  const r = await run('Antworte ausschliesslich mit diesem JSON-Objekt und nichts sonst: {"ok":true,"zahl":7}', { modelTier: "quick" });
  const v = parseLessonText(r.text);
  if (v?.ok !== true || v?.zahl !== 7) throw new Error(`unexpected: ${r.text.slice(0, 80)}`);
});
await check("streaming is cumulative (default)", async () => {
  const parts = [];
  const r = await run("Zähle auf Deutsch von eins bis vierzig, ein Wort pro Zeile, ohne weiteren Text.", { modelTier: "default" }, { onDelta: (d) => parts.push(d) });
  if (parts.join("") !== r.text) throw new Error("deltas do not add up to the text");
  if (parts.length < 3) throw new Error(`only ${parts.length} chunks`);
  return `${parts.length} chunks, ${r.text.length} chars`;
});
await check("truncation is reported", async () => {
  if (provider === "github") throw Object.assign(new Error("Copilot does not take a token limit per request"), { skip: true });
  const r = await run("Schreibe einen langen Aufsatz über die Geschichte der Schweiz.", { modelTier: "quick" }, { maxTokens: 40 });
  if (!r.truncated) throw new Error("truncated=false");
});
await check("image input (default)", async () => {
  const lim = broker.limits(USER);
  if (!lim.images) throw Object.assign(new Error("chosen models cannot read images"), { skip: true });
  const r = await run("Welche Farbe hat dieses Bild? Antworte mit genau einem deutschen Wort.", { modelTier: "default", images: [{ mediaType: "image/png", data: redPng() }] });
  if (!/rot|red/i.test(r.text)) throw new Error(`answer: ${r.text.slice(0, 60)}`);
  return r.text.trim().slice(0, 30);
});
await check("wrong credential -> not_granted", async () => {
  const bogus = provider === "github" ? "github_pat_" + "x".repeat(70) : "sk-ant-api03-" + "x".repeat(80);
  try { await broker.listModels(USER, provider, { secret: bogus }); } catch (e) { if (e.code === "not_granted") return; throw new Error(`code ${e.code}: ${e.message}`); }
  throw new Error("bogus credential was accepted");
});
if (!args.includes("--skip-lesson")) {
  await check("Wandtafel lesson (generateQuick, complex)", async () => {
    const { generateQuick } = await import(pathToFileURL(path.join(APP_DIR, "src", "generate.js")).href);
    const sample = (prompt, o = {}) => run(prompt, { modelTier: o.modelTier }, { onDelta: o.onText ? (() => { let acc = ""; return (d) => { acc += d; o.onText({ text: acc }); }; })() : undefined });
    sample.limits = async () => broker.limits(USER);
    const { lesson, problems } = await generateQuick(sample, { topic: "Photosynthese", today: new Date().toISOString().slice(0, 10), language: "de" });
    if (!lesson?.steps?.length) throw new Error("no steps");
    return `"${lesson.title}" · ${lesson.steps.length} steps · ${problems?.length ?? 0} problems`;
  });
}

console.table(results);
store.putProfile(USER, { ...store.getProfile(USER), provider: profile?.provider ?? provider });
await broker.stop?.();
store.close();
process.exit(results.some((r) => r.result === "FAIL") ? 1 : 0);
