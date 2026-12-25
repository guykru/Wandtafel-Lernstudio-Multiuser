// Bilder und Messung zu den drei Schutz-Änderungen rund um die Gegenprüfung (PR 309, 25.12.2026), nur erfundene Beispieldaten.
// Aufruf: node tests/smoke/schutz_bilder.cjs [Ausgabeordner] [--messen]   (braucht Playwright mit Chromium)
// --messen: alle fünf Designs, 1280 und 390, nur messen (nichts steht seitlich über, keine wörtliche Stelle im Modus «Kinder»).
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..", "..");
const args = process.argv.slice(2), measure = args.includes("--messen");
const out = path.resolve(args.find((a) => !a.startsWith("--")) || path.join(root, "docs", "bilder", "pruefung-13"));
fs.mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const srv = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split("?")[0].split("#")[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});

const SRC = [{ title: "Wetterdienst: Himmelsfarben", url: "https://wetter.example.org/himmel", kind: "vendor", grade: "primary", authority: true, date: "2026-03-01", supports: [1] },
  { title: "Uni-Lexikon Physik", url: "https://physik.example.edu/licht", kind: "science", grade: "study", date: "2025-05-01", supports: [1] }];
const claim = (text, quote, more = {}) => ({ text, cites: [{ url: SRC[0].url, quote, firm: true }], ...more });
const LESSON = (id, over = {}) => ({ schemaVersion: 1, id, title: "Warum ist der Himmel blau?", topic: "Himmel", language: "de", cloud: false, asOf: "2026-12-20", status: "researched",
  sourceType: "research", trust: 2, sources: SRC, steps: [{ title: "Licht am Himmel", scene: { elements: [{ type: "box", id: "a", col: 1, row: 0, label: "Sonnenlicht", sub: "viele Farben" }] },
    lines: [{ text: "Blaues Licht wird in der Luft stärker gestreut als rotes. Am Abend ist der Weg des Lichts länger.", reveal: ["a"] }],
    claims: [claim("Blaues Licht wird in der Luft stärker gestreut als rotes.", "Kurzwelliges Licht wird an Luftmolekülen stärker gestreut.", over.checked ? { checked: "2026-12-20",
      differs: [{ url: SRC[1].url, quote: "Violettes Licht wird noch stärker gestreut als blaues." }] } : {}),
    claim("Am Abend ist der Weg des Lichts länger.", "Bei tiefem Sonnenstand legt das Licht einen längeren Weg zurück.", over.checked ? { checked: "2026-12-20" } : {})] }],
  terms: [], cards: [], next: [], issues: [], practice: { requirements: [], pitfalls: [] }, ...over });
const main = (theme, more = {}) => ({ autoPlay: false, autoChosen: true, profileAsk: false, lastBackup: "2026-12-20T08:00:00.000Z", calm: true, voice: "off", theme, mode: "clear", ...more });
const CROSS = { task: "trig_beispiel01", on: true }, KEY = "localStorage.setItem('wandtafel.crossTask','trig_beispiel01');";
const settingsBox = async (page) => { await page.waitForSelector("#set-cross-parts:not([hidden])", { state: "attached", timeout: 15000 });
  await page.evaluate(() => document.querySelector('[data-target="set-task"]')?.click()); await page.waitForTimeout(400); return page.locator("#set-cross"); };
const openClaims = async (page) => { await page.waitForSelector('svg.map [data-id="himmel"]', { timeout: 15000 }); await page.locator('svg.map [data-id="himmel"]').first().click();
  await page.waitForSelector("details.claims:not([hidden])", { state: "attached" }); await page.waitForTimeout(400);
  await page.evaluate(() => { const d = document.querySelector("details.claims"); d.open = true; d.querySelectorAll("details").forEach((x) => { x.open = true; }); }); return page.locator("details.claims"); };
const VIEWS = [
  { name: "a1-sicherung-einstellungen", hash: "#profil", init: KEY, show: settingsBox, want: /2 Lektionen aus einer Sicherung warten/,
    seed: (t) => ({ "lessons/himmel": LESSON("himmel", { crossHold: true }), "lessons/wolken": LESSON("wolken", { title: "Wolken", crossHold: true }), "settings/main": main(t), "settings/crosscheck": CROSS }) },
  { name: "a1-sicherung-lektion", hash: "#karte", init: KEY, show: openClaims, want: /aus einer Sicherung eingelesen, wartet auf «Jetzt prüfen»/,
    seed: (t) => ({ "lessons/himmel": LESSON("himmel", { crossHold: true }), "settings/main": main(t), "settings/crosscheck": CROSS }) },
  { name: "a4-kinder-aussagen", hash: "#karte", init: KEY, show: openClaims, want: /Quelle: Wetterdienst/, never: /Kurzwelliges|Violettes|Sonnenstand/,
    seed: (t) => ({ "lessons/himmel": LESSON("himmel", { audience: "kids", checked: true, crossCheck: { at: "2026-12-20", checked: 2, confirmed: 2, weakened: 0, removed: 0 } }),
      "settings/main": main(t, { kidsOn: true, purpose: "kids", kidsAge: "9-12" }), "settings/crosscheck": CROSS }) },
  { name: "a5-neues-geraet-einstellungen", hash: "#profil", init: "", show: settingsBox, want: /auf diesem Gerät noch nicht bestätigt/,
    seed: (t) => ({ "lessons/himmel": LESSON("himmel"), "settings/main": main(t), "settings/crosscheck": CROSS }) },
  { name: "a5-neues-geraet-hinweis", hash: "#karte", init: "", show: async (page) => { await page.waitForSelector("#cross-band", { timeout: 15000 }); await page.waitForTimeout(400); return null; },
    want: /auf diesem Gerät noch nicht bestätigt/, seed: (t) => ({ "lessons/himmel": LESSON("himmel"), "settings/main": main(t), "settings/crosscheck": CROSS }) }];
const STUB = `
(() => {
  const data = new Map(Object.entries(window.__seed)); const subs = [];
  const merge = (a, b) => ({ ...(a || {}), ...b });
  const snapDoc = (p) => ({ id: p.split('/').pop(), exists: data.has(p), data: () => data.get(p), metadata: {} });
  const coll = (name) => { const depth = name.split('/').length + 1;
    const read = () => { const docs = [...data.keys()].filter(k => k.startsWith(name + '/') && k.split('/').length === depth).sort().map(snapDoc); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: {} }; };
    return { path: name, get: async () => read(), doc: (id) => docRef(name + '/' + id), onSnapshot: (cb) => { const f = () => cb(read()); subs.push(f); setTimeout(f, 0); return () => {}; } }; };
  const fire = () => subs.forEach(f => setTimeout(f, 0));
  const docRef = (p) => ({ id: p.split('/').pop(), path: p, get: async () => snapDoc(p),
    set: async (v) => { data.set(p, JSON.parse(JSON.stringify(v))); fire(); },
    update: async (v) => { data.set(p, merge(data.get(p), JSON.parse(JSON.stringify(v)))); fire(); }, delete: async () => { data.delete(p); fire(); } });
  const db = { doc: docRef, collection: coll };
  const sample = async () => ({ text: JSON.stringify(window.__reply), truncated: false });
  const tts = { onLine() {}, onState() {}, stop() {}, pause() {}, resume() {}, async speak() {} };
  const caps = { db, sample, tts };
  window.__db = data;
  window.claude = { use: async (n) => caps[n] ?? null };
})();`;
const FIX = "const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [_D.parse('2026-12-25T09:00:00Z')])); } static now() { return _D.parse('2026-12-25T09:00:00Z'); } };";

(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`, browser = await chromium.launch(), problems = [];
  const themes = measure ? ["chalk", "slate", "flexunite", "modern", "paper"] : ["chalk"], jobs = themes.flatMap((t) => [1280, 390].flatMap((w) => VIEWS.map((v) => [t, w, v])));
  const run = async ([theme, w, v]) => { const at = `${v.name} ${theme} ${w}`, page = await browser.newPage({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: measure ? 1 : 2 });
    try {
      page.on("pageerror", (e) => problems.push(`${at}: Fehler ${e.message}`));
      await page.addInitScript(FIX + `localStorage.setItem('wandtafel.theme','${theme}'); ${v.init} window.__seed = ${JSON.stringify(v.seed(theme))}; window.__reply = {};` + STUB);
      await page.goto(`${base}/index.html${v.hash}`); const el = await v.show(page), box = el ?? page.locator("#cross-band");
      const html = await box.evaluate((x) => x.outerHTML), text = (await box.innerText()).replace(/\s+/g, " ");
      if (!v.want.test(text)) problems.push(`${at}: Text fehlt: ${text.slice(0, 200)}`);
      if (v.never?.test(html)) problems.push(`${at}: wörtliche Stelle sichtbar`);
      const over = await box.evaluate((x) => { const vw = document.documentElement.clientWidth;
        return document.documentElement.scrollWidth > vw + 1 || [...x.querySelectorAll("*")].some((y) => !y.closest(".sr-only") && y.getBoundingClientRect().right > vw + 1); });
      if (over) problems.push(`${at}: steht seitlich über`);
      if (el) await page.setViewportSize({ width: w, height: 1800 }); // hoch genug: die feste Kopfzeile verdeckt den Kasten sonst
      if (!measure) await (el ?? page).screenshot({ path: path.join(out, `${v.name}-${w}.png`) });
    } catch (e) { problems.push(`${at}: ${e.message.split("\n")[0]}`); }
    await page.close(); };
  for (let i = 0; i < jobs.length; i += 5) await Promise.all(jobs.slice(i, i + 5).map(run));
  await browser.close(); srv.close();
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
  console.log("ok", jobs.length, "Ansichten", measure ? "gemessen" : `in ${out}`);
})();
