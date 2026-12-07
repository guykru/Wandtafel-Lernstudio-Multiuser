// Stores the Azure AI Speech key (read from stdin, never printed) and region for the natural voices.
//   az cognitiveservices account keys list -g <rg> -n <name> --query key1 -o tsv | node scripts/set-speech.js <region>
import os from "node:os";
import path from "node:path";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createSecrets } from "../lib/secrets.js";

const region = String(process.argv[2] ?? "").trim().toLowerCase();
if (!/^[a-z0-9]{3,40}$/.test(region)) { console.error("Usage: <key on stdin> | node scripts/set-speech.js <region, e.g. switzerlandnorth>"); process.exit(2); }
const DATA = process.env.WT_DATA_DIR ?? path.join(process.env.LOCALAPPDATA ?? os.homedir(), "wandtafel-host");
let key = "";
for await (const c of process.stdin) key += c;
key = key.trim();
if (!/^[A-Za-z0-9]{32,100}$/.test(key)) { console.error("No valid key on stdin."); process.exit(2); }

const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, { headers: { "ocp-apim-subscription-key": key } });
if (!res.ok) { console.error(`The key was not accepted in ${region} (HTTP ${res.status}).`); process.exit(1); }
const voices = await res.json();
const wanted = ["de-DE-SeraphinaMultilingualNeural", "de-CH-LeniNeural", "de-DE-KatjaNeural", "de-DE-AmalaNeural", "en-US-AvaMultilingualNeural", "en-US-EmmaMultilingualNeural", "en-US-JennyNeural", "en-GB-SoniaNeural"];
const missing = wanted.filter((v) => !voices.some((x) => x.ShortName === v));

await createSecrets({ file: path.join(DATA, "secrets.json") }).put("platform", "speech", key);
await mkdir(DATA, { recursive: true });
const file = path.join(DATA, "platform.json");
let cfg = {}; try { cfg = JSON.parse(await readFile(file, "utf8")); } catch { /* new */ }
await writeFile(file, JSON.stringify({ ...cfg, speechRegion: region }, null, 2));
console.log(`Speech saved for ${region}: ${voices.length} voices available${missing.length ? `, missing: ${missing.join(", ")}` : ", all Wandtafel voices present"}. Restart the server.`);
