// Bilder zu W7 (Prüfung PR 287, 24.12.2026): Hinweis-Satz am Schritt und pausierte Karten, nur erfundene Beispieldaten, 1280 und 390.
// Aufruf: node tests/smoke/w7_bilder.cjs [Ausgabeordner]   (braucht Playwright mit Chromium)
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..", "..");
const args = process.argv.slice(2), measure = args.includes("--messen");
const out = path.resolve(args.find((a) => !a.startsWith("--")) || path.join(root, "docs", "bilder"));
fs.mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const srv = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split("?")[0].split("#")[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});

const box = (id, col, label) => ({ type: "box", id, col, row: 0, label });
const SRC = [{ title: "Koffein: Empfehlungen", url: "https://www.bag.admin.ch/koffein", kind: "vendor", grade: "primary", authority: true, date: "2026-01-02", supports: [1, 2] }];
const LESSON = { schemaVersion: 1, id: "kaffee", title: "Koffein im Alltag", topic: "Koffein", language: "de", cloud: false, asOf: "2026-12-20", status: "researched", sourceType: "research",
  trust: 2, crossCheck: { at: "2026-12-20", checked: 2, confirmed: 1, weakened: 1, removed: 0 }, sources: SRC,
  steps: [
    { title: "Wie viel Koffein", scene: { elements: [box("a", 1, "Tasse Kaffee")] }, lines: [{ text: "Eine Tasse Kaffee enthält rund 80 mg Koffein.", reveal: ["a"] }],
      claims: [{ text: "Eine Tasse Kaffee enthält rund 80 mg Koffein.", cites: [{ url: SRC[0].url, quote: "Eine Tasse Kaffee enthält etwa 80 mg Koffein.", firm: true }], checked: "2026-12-20" }] },
    { title: "Wie viel am Tag", scene: { elements: [box("t", 1, "Tagesmenge")] }, lines: [{ text: "Erwachsene sollten höchstens 600 mg Koffein am Tag aufnehmen.", reveal: ["t"] }],
      claims: [{ text: "Erwachsene sollten höchstens 600 mg Koffein am Tag aufnehmen.", cites: [{ url: SRC[0].url, quote: "Für gesunde Erwachsene gelten bis 400 mg pro Tag als unbedenklich." }], cross: "notfound", crossAt: "2026-12-20" }] },
  ], terms: [], next: [], issues: [], practice: { requirements: [], pitfalls: [] },
  cards: [{ front: { text: "Wie viel Koffein sollten Erwachsene höchstens am Tag aufnehmen?", language: "de" }, back: { text: "Höchstens 600 mg am Tag.", language: "de" } },
    { front: { text: "Wie viel Koffein am Tag ist für Erwachsene zu viel?", language: "de" }, back: { text: "Mehr als 600 mg.", language: "de" } },
    { front: { text: "Wie viel Koffein enthält eine Tasse Kaffee?", language: "de" }, back: { text: "Rund 80 mg.", language: "de" } }] };
const seed = (theme) => ({ "lessons/kaffee": LESSON,
  "settings/main": { autoPlay: false, autoChosen: true, profileAsk: false, lastBackup: "2026-12-20T08:00:00.000Z", calm: true, voice: "off", theme, mode: "clear" } });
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
const FIX = "const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [_D.parse('2026-12-24T09:00:00Z')])); } static now() { return _D.parse('2026-12-24T09:00:00Z'); } };";

(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`, browser = await chromium.launch();
  const problems = [];
  for (const w of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => problems.push(`${w}: Fehler ${e.message}`));
    await page.addInitScript(FIX + `localStorage.setItem('wandtafel.theme','chalk'); window.__seed = ${JSON.stringify(seed("chalk"))}; window.__reply = {};` + STUB);
    await page.goto(base + "/index.html"); await page.waitForSelector('svg.map [data-id="kaffee"]', { timeout: 15000 });
    await page.locator('svg.map [data-id="kaffee"]').first().click(); await page.waitForSelector("#steps li button", { state: "attached" }); await page.waitForTimeout(400);
    await page.evaluate(() => { [...document.querySelectorAll("#steps li button")].find((b) => b.querySelector("b")?.textContent === "2")?.click(); }); await page.waitForTimeout(500);
    // ganzen Schritt zeigen (alle Zeilen)
    await page.evaluate(() => document.querySelector('[data-act="show-all"], [data-act="all-lines"]')?.click()); await page.waitForTimeout(300);
    const txt = await page.evaluate(() => document.body.innerText.includes("trägt ihre Quelle laut Gegenprüfung nicht"));
    if (!txt) problems.push(`${w}: Hinweis-Satz nicht sichtbar`);
    await page.screenshot({ path: path.join(out, `w7-schritt-${w}.png`), fullPage: true });
    await page.evaluate(() => { location.hash = "#karten"; }); await page.waitForSelector(".cards-paused", { timeout: 8000 }).catch(() => problems.push(`${w}: kein Hinweis pausiert`));
    await page.waitForTimeout(400);
    const over = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    if (over) problems.push(`${w}: Karten stehen seitlich über`);
    await page.screenshot({ path: path.join(out, `w7-karten-${w}.png`), fullPage: true });
    await page.close();
  }
  await browser.close(); srv.close();
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
  console.log("ok in", out);
})();
