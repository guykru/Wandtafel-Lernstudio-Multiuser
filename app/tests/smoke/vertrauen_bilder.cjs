// Bilder und Messung zur Vertrauenslogik je Aussage (24.12.2026): Aussagen im Schritt und Quellenliste, nur erfundene Beispieldaten.
// Aufruf: node tests/smoke/vertrauen_bilder.cjs [Ausgabeordner] [--messen]   (braucht Playwright mit Chromium)
// --messen: alle fünf Designs in 1280 und 390, prüft, dass nichts seitlich übersteht; Bilder je Design in den Ausgabeordner.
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

const box = (id, col, label, extra = {}) => ({ type: "box", id, col, row: 0, label, ...extra });
const SRC = [
  { title: "Koffein und Schlaf: Übersicht", url: "https://journal.example.org/review", kind: "science", grade: "review", date: "2024-03-01", supports: [1, 2] },
  { title: "Koffein: Empfehlungen", url: "https://www.bag.admin.ch/koffein", kind: "vendor", grade: "primary", authority: true, date: "2026-01-02", supports: [2] },
  { title: "Studie zu Nachmittagskaffee", url: "https://sleep.example.org/s1", kind: "science", grade: "study", authors: ["Drake, C.", "Roth, T."], date: "2025-05-01", supports: [2] },
  { title: "Preprint: Koffein und Träume", url: "https://preprints.example.org/p1", kind: "science", grade: "preprint", date: "2026-11-01", supports: [3] }];
const C = (s, q, firm) => ({ url: SRC[s].url, quote: q, ...(firm ? { firm: true } : {}) });
const LESSON = { schemaVersion: 1, id: "kaffee", title: "Koffein und Schlaf", topic: "Koffein", language: "de", cloud: false, asOf: "2026-12-20", status: "researched", sourceType: "research",
  trust: 2, crossCheck: { at: "2026-12-20", checked: 4, confirmed: 3, weakened: 1, removed: 0 }, sources: SRC,
  steps: [
    { title: "Wie Koffein wirkt", scene: { elements: [box("a", 1, "Adenosin", { sub: "macht müde" })] }, lines: [{ text: "Koffein besetzt die Adenosin-Rezeptoren im Gehirn.", reveal: ["a"] }],
      claims: [{ text: "Koffein besetzt die Adenosin-Rezeptoren im Gehirn.", cites: [C(0, "Caffeine acts primarily as an adenosine receptor antagonist; this mechanism is well established.", true)], checked: "2026-12-20" }] },
    { title: "Wie lange es wirkt", scene: { elements: [box("h", 1, "Halbwertszeit", { sub: "3 bis 7 Stunden" })] }, lines: [{ text: "Nach rund fünf Stunden ist noch die Hälfte im Blut.", reveal: ["h"] }],
      claims: [{ text: "Das BAG nennt 400 mg pro Tag für Erwachsene als unbedenklich.", cites: [C(1, "Für gesunde Erwachsene gelten bis 400 mg Koffein pro Tag als unbedenklich.", true)], checked: "2026-12-20" },
        { text: "Eine Studie fand weniger Tiefschlaf nach Kaffee am Nachmittag.", cites: [C(2, "Caffeine taken 6 hours before bedtime reduced total sleep time.")], checked: "2026-12-20", weakened: true },
        { text: "Die Halbwertszeit liegt meist zwischen 3 und 7 Stunden.", cites: [C(0, "Half-life ranges from about 3 to 7 hours in healthy adults.")] }] },
    { title: "Was noch offen ist", scene: { elements: [box("t", 1, "Träume")] }, lines: [{ text: "Erste Studien deuten auf lebhaftere Träume hin, erwiesen ist das noch nicht.", reveal: ["t"] }],
      claims: [{ text: "Erste Studien deuten auf lebhaftere Träume hin, erwiesen ist das noch nicht.", cites: [C(3, "Preliminary data suggest more vivid dreams.")], tentative: true, checked: "2026-12-20" }] },
  ], terms: [], cards: [], next: [], issues: [], practice: { requirements: [], pitfalls: [] } };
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
  const themes = measure ? ["chalk", "slate", "flexunite", "modern", "paper"] : ["chalk"], widths = measure ? [1280, 390] : [1280];
  for (const theme of themes) for (const w of widths) {
    const page = await browser.newPage({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: measure ? 1 : 2 });
    page.on("pageerror", (e) => problems.push(`${theme} ${w}: Fehler ${e.message}`));
    await page.addInitScript(FIX + `localStorage.setItem('wandtafel.theme','${theme}'); window.__seed = ${JSON.stringify(seed(theme))}; window.__reply = {};` + STUB);
    await page.goto(base + "/index.html"); await page.waitForSelector('svg.map [data-id="kaffee"]', { timeout: 15000 });
    await page.locator('svg.map [data-id="kaffee"]').first().click(); await page.waitForSelector("#steps li button", { state: "attached" }); await page.waitForTimeout(400);
    await page.evaluate(() => { [...document.querySelectorAll("#steps li button")].find((b) => b.querySelector("b")?.textContent === "2")?.click(); }); await page.waitForTimeout(400);
    const r = await page.evaluate(() => { const el = document.querySelector("details.claims"); if (!el || el.hidden) return null; el.open = true; el.querySelectorAll("details").forEach((d) => { d.open = true; });
      const b = el.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      const over = [...el.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > vw + 1).length;
      const levels = [...el.querySelectorAll(".claim")].map((x) => x.dataset.level);
      return { right: b.right, vw, scroll: document.documentElement.scrollWidth, over, levels, text: el.querySelector("summary").textContent }; });
    if (!r) { problems.push(`${theme} ${w}: Aussagen fehlen`); await page.close(); continue; }
    if (r.right > r.vw + 1 || r.scroll > r.vw + 1 || r.over) problems.push(`${theme} ${w}: steht über ${JSON.stringify(r)}`);
    if (r.levels.join() !== "ok,one,wait") problems.push(`${theme} ${w}: Stufen ${r.levels}`);
    await page.locator("details.claims").scrollIntoViewIfNeeded();
    await page.locator("details.claims").screenshot({ path: path.join(out, `aussagen-${theme}-${w}.png`) });
    await page.evaluate(() => { const b = document.querySelector('[data-act="head-details"]'); // kurzer Kopf auf dem Handy: «Quellen» steht hinter «Details»
      if (b && b.getAttribute("aria-expanded") === "false" && b.offsetParent) b.click(); });
    const s = await page.evaluate(() => { const d = document.querySelector("#sources"); if (!d) return null; d.querySelector("summary").click(); const b = d.getBoundingClientRect();
      return { right: b.right, vw: document.documentElement.clientWidth, st: d.querySelectorAll("[data-st]").length, text: d.textContent.slice(0, 300) }; });
    if (!s) problems.push(`${theme} ${w}: Quellenliste fehlt`); else { if (s.right > s.vw + 1) problems.push(`${theme} ${w}: Quellen stehen über`); if (s.st) problems.push(`${theme} ${w}: Ampel an Quellen`); }
    if (s) await page.waitForTimeout(300), await page.locator("#sources .links-panel").first().screenshot({ path: path.join(out, `quellen-${theme}-${w}.png`), timeout: 5000 }).catch((e) => problems.push(`${theme} ${w}: Bild Quellen ${e.message.split("\n")[0]}`));
    await page.close();
  }
  await browser.close(); srv.close();
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
  console.log("ok", themes.length * widths.length, "Ansichten in", out);
})();
