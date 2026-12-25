// Bilder und Messung zu «Fehler melden» (24.12.2026): Knopf, Formular, gemeldete Aussage, Fehlerprotokoll; nur erfundene Beispieldaten.
// Aufruf: node tests/smoke/melden_bilder.cjs [Ausgabeordner]   (braucht Playwright mit Chromium)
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
  trust: 2, crossCheck: { at: "2026-12-20", checked: 2, confirmed: 2, weakened: 0, removed: 0 }, sources: SRC,
  steps: [
    { title: "Wie viel Koffein", scene: { elements: [box("a", 1, "Tasse Kaffee")] }, lines: [{ text: "Eine Tasse Kaffee enthält rund 80 mg Koffein.", reveal: ["a"] }],
      claims: [{ text: "Eine Tasse Kaffee enthält rund 80 mg Koffein.", cites: [{ url: SRC[0].url, quote: "Eine Tasse Kaffee enthält etwa 80 mg Koffein.", firm: true }], checked: "2026-12-20" }] },
    { title: "Wie viel am Tag", scene: { elements: [box("t", 1, "Tagesmenge")] }, lines: [{ text: "Erwachsene sollten höchstens 600 mg Koffein am Tag aufnehmen.", reveal: ["t"] }],
      claims: [{ text: "Erwachsene sollten höchstens 600 mg Koffein am Tag aufnehmen.", cites: [{ url: SRC[0].url, quote: "Erwachsene sollten nicht mehr als 600 mg Koffein am Tag aufnehmen.", firm: true }], checked: "2026-12-20" }] },
  ], terms: [], next: [], issues: [], practice: { requirements: [], pitfalls: [] },
  cards: [{ front: { text: "Wie viel Koffein sollten Erwachsene höchstens am Tag aufnehmen?", language: "de" }, back: { text: "Höchstens 600 mg am Tag.", language: "de" } },
    { front: { text: "Wie viel Koffein am Tag ist für Erwachsene zu viel?", language: "de" }, back: { text: "Mehr als 600 mg.", language: "de" } },
    { front: { text: "Wie viel Koffein enthält eine Tasse Kaffee?", language: "de" }, back: { text: "Rund 80 mg.", language: "de" } }] };
const seed = (theme) => ({ "lessons/kaffee": LESSON,
  "settings/crosscheck": { task: "trig_beispiel01", on: true },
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
  const caps = { db, sample, tts, mcp: { callTool: async () => ({}) } };
  window.__db = data;
  window.claude = { use: async (n) => caps[n] ?? null };
})();`;
const FIX = "const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [_D.parse('2026-12-24T09:00:00Z')])); } static now() { return _D.parse('2026-12-24T09:00:00Z'); } };";

const RUNS = [[1280, "chalk"], [390, "chalk"], [390, "paper"], [1280, "modern"], [390, "flexunite"], [390, "slate"]];
(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`, browser = await chromium.launch(), problems = [];
  await Promise.all(RUNS.map(async ([w, theme]) => {
    const name = `${theme}-${w}`, bad = (t) => problems.push(`${name}: ${t}`);
    const page = await browser.newPage({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: 2, hasTouch: w < 500, isMobile: w < 500 });
    page.on("pageerror", (e) => bad(`Fehler ${e.message}`));
    await page.addInitScript(FIX + `localStorage.setItem('wandtafel.theme','${theme}'); localStorage.setItem('wandtafel.crossTask','trig_beispiel01'); window.__seed = ${JSON.stringify(seed(theme))}; window.__reply = {};` + STUB);
    await page.goto(base + "/index.html"); await page.waitForSelector('svg.map [data-id="kaffee"]', { timeout: 15000 });
    await page.locator('svg.map [data-id="kaffee"]').first().click(); await page.waitForSelector("#steps li button", { state: "attached" }); await page.waitForTimeout(300);
    await page.evaluate(() => { [...document.querySelectorAll("#steps li button")].find((b) => b.querySelector("b")?.textContent === "2")?.click(); });
    await page.waitForTimeout(300); await page.locator("details.claims > summary").click();
    const box = page.locator("details.claims"), shot = async (n) => { await box.scrollIntoViewIfNeeded(); await box.screenshot({ path: path.join(out, `${n}-${name}.png`) }); };
    const over = async (what) => { if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad(`${what} steht seitlich über`); };
    const heights = async (sel, min) => { for (const b of await page.locator(sel).all()) { const r = await b.boundingBox(); if (w < 500 && r && r.height < min) bad(`${sel} nur ${r.height} px hoch`); } };
    await over("Knopf"); await heights('[data-act="report-claim"]', 44); await shot("1-knopf");
    await page.locator('[data-act="report-claim"]').click();
    if (!(await page.evaluate(() => document.activeElement?.matches('.claim-report input')))) bad("Fokus nicht im Formular");
    await page.locator(".claim-report textarea").fill("Laut der Behörde sind es 400 mg, nicht 600 mg."); await over("Formular"); await heights(".claim-report button", 44); await shot("2-formular");
    await page.locator('[data-act="report-send"]').click(); await page.waitForSelector(".step-warn", { timeout: 6000 }).catch(() => bad("kein Hinweis am Schritt"));
    await page.waitForTimeout(400); await over("Gemeldet");
    const st = await page.evaluate(() => ({ why: document.querySelector(".claim-why")?.textContent, open: document.querySelector("details.claims")?.open, focus: document.activeElement?.dataset?.act, msg: document.querySelector("#lesson-msg")?.textContent }));
    if (!/gemeldet · wird neu geprüft/.test(st.why) || !st.open || st.focus !== "report-undo" || !/^Gemeldet/.test(st.msg)) bad(`nach dem Melden ${JSON.stringify(st)}`);
    await shot("3-gemeldet"); await page.screenshot({ path: path.join(out, `3-seite-${name}.png`), fullPage: true });
    await page.evaluate(() => { location.hash = "#karten"; }); await page.waitForSelector(".cards-paused", { timeout: 8000 }).catch(() => bad("keine Karte pausiert"));
    await over("Karten");
    await page.evaluate(() => { location.hash = "#profil"; }); await page.waitForSelector("#set-reports .report-list > li", { state: "attached", timeout: 8000 }).catch(() => bad("kein Protokoll"));
    if (w < 500) await page.locator('.settings-nav button[data-target="set-task"]').click();
    await page.waitForTimeout(300); await over("Protokoll"); await page.locator("#set-reports").screenshot({ path: path.join(out, `4-protokoll-${name}.png`) });
    await page.close();
  }));
  await browser.close(); srv.close();
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
  console.log("ok in", out);
})();
