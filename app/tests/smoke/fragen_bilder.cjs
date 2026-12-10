// Bilder und Messung zu «Fragen in der Lektion» (So verstanden, Lesarten, Urteil der Recherche), nur erfundene Beispieldaten.
// Aufruf: node tests/smoke/fragen_bilder.cjs [Ausgabeordner] [--messen]   (braucht Playwright mit Chromium)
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
const Q = "Warum dauert es bis zu 48 Stunden, bis meine Änderung überall gilt?";
const REPLY = { understood: "Du willst wissen, warum ein geänderter DNS-Eintrag aus diesem Schritt nicht sofort bei allen ankommt.", readings: ["Wie verkürze ich die Wartezeit?", "Gilt das auch für neue Einträge?"],
  steps: [{ title: "Zwischenspeicher hält alte Antwort", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "Zwischenspeicher", sub: "alte Antwort", accent: true }, { type: "arrow", id: "p1", from: "r", to: "n1", label: "merkt sich" }] }, lines: [{ text: "Die Änderung gilt beim Anbieter sofort. Resolver behalten aber die alte Antwort im Zwischenspeicher.", reveal: ["n1", "p1"] }] },
    { title: "TTL legt die Dauer fest", scene: { elements: [{ type: "label", id: "n2", col: 3, row: 2, colSpan: 2, text: "TTL: z. B. 3600 s" }] }, lines: [{ text: "Wie lange, bestimmt die TTL des Eintrags. Erst nach ihrem Ablauf fragt der Resolver neu.", reveal: ["n2"] }] },
    { title: "So prüfst du den Stand", scene: { elements: [] }, lines: [{ text: "Frag einen öffentlichen Resolver direkt ab. Zeigt er den neuen Wert, ist die Änderung dort angekommen." }] }] };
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
const box = (id, col, label, extra = {}) => ({ type: "box", id, col, row: 0, label, ...extra });
const LESSON = { schemaVersion: 1, id: "dns", title: "DNS verstehen", topic: "DNS", language: "de", cloud: false, asOf: "2026-12-01", status: "quick",
  steps: [
    { title: "Namen statt Nummern", scene: { elements: [box("u", 0, "Gerät", { icon: "user" }), box("r", 2, "Resolver", { icon: "server" }), { type: "arrow", id: "a1", from: "u", to: "r", label: "fragt" }] }, lines: [{ text: "Dein Gerät fragt einen Resolver nach der Adresse zu einem Namen.", language: "de", reveal: ["u", "r", "a1"] }] },
    { title: "Einträge ändern", builds: true, scene: { elements: [box("z", 4, "Anbieter", { sub: "Zone" }), { type: "arrow", id: "a2", from: "r", to: "z", label: "holt Eintrag" }] }, lines: [{ text: "Den Eintrag änderst du beim Anbieter deiner Zone.", language: "de", reveal: ["z", "a2"] }] },
    { title: "Was ist eine TTL?", scene: { elements: [box("t", 1, "TTL", { sub: "Lebensdauer", colSpan: 2 })] }, lines: [{ text: "Die TTL sagt, wie lange ein Resolver eine Antwort behalten darf. Üblich sind 48 Stunden.", language: "de", reveal: ["t"] }], branch: { question: "Wie lange merkt sich ein Resolver eine Antwort?", id: "ttl1" } },
    { title: "Prüfen", scene: { elements: [box("k", 1, "Abfrage")] }, lines: [{ text: "Mit einer Abfrage prüfst du den Eintrag.", language: "de", reveal: ["k"] }] },
  ], terms: [], cards: [], next: [], issues: [], practice: { requirements: [], pitfalls: [] } };
const SUB = { ...LESSON, id: "dns-ttl", title: "DNS: Wie lange ein Resolver eine Antwort behält", status: "researched", sourceType: "research", asOf: "2026-12-09", steps: [LESSON.steps[0]],
  sources: [{ title: "RFC 1035", url: "https://www.rfc-editor.org/rfc/rfc1035", kind: "science", date: "1987-11-01", supports: [1] }],
  answerCheck: { verdict: "corrected", note: "Die Dauer ist nicht fest 48 Stunden. Sie richtet sich nach der TTL des Eintrags, oft zwischen 5 Minuten und 24 Stunden." } };
const seed = (theme) => ({ "lessons/dns": LESSON, "lessons/dns-ttl": SUB, "edges/dns_dns-ttl": { from: "dns", to: "dns-ttl", term: "DNS: Was ist eine TTL?", section: "ttl1" },
  "settings/main": { autoPlay: false, autoChosen: true, profileAsk: false, lastBackup: "2026-12-09T08:00:00.000Z", calm: true, voice: "off", theme, mode: "clear" } });
const FIX = "const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [_D.parse('2026-12-09T09:00:00Z')])); } static now() { return _D.parse('2026-12-09T09:00:00Z'); } };";

(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`, browser = await chromium.launch();
  const problems = [];
  const open = async (theme, w) => {
    const page = await browser.newPage({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: measure ? 1 : 2 });
    page.on("pageerror", (e) => problems.push(`${theme} ${w}: Fehler ${e.message}`));
    await page.addInitScript(FIX + `localStorage.setItem('wandtafel.theme','${theme}'); window.__seed = ${JSON.stringify(seed(theme))}; window.__reply = ${JSON.stringify(REPLY)};` + STUB);
    await page.goto(base + "/index.html"); await page.waitForSelector('svg.map [data-id="dns"]', { timeout: 15000 });
    await page.locator('svg.map [data-id="dns"]').first().click(); await page.waitForSelector("#ask-input", { state: "attached" }); await page.waitForTimeout(400);
    return page;
  };
  const step = async (page, label) => { await page.evaluate((l) => { [...document.querySelectorAll("#steps li button")].find((b) => b.querySelector("b")?.textContent === l)?.click(); }, label); await page.waitForTimeout(300); };
  const check = async (page, sel, what) => {
    const r = await page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect(); const over = [...el.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().width > 0 && (x.getBoundingClientRect().right > b.right + 1 || x.getBoundingClientRect().left < b.left - 1)).map((x) => x.className || x.tagName);
      return { w: b.width, right: b.right, vw: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, over }; }, sel);
    if (!r) problems.push(`${what}: ${sel} fehlt`); else if (r.right > r.vw + 1 || r.scroll > r.vw + 1 || r.over.length) problems.push(`${what}: steht über (${JSON.stringify(r)})`);
  };
  const themes = measure ? ["chalk", "slate", "flexunite", "modern", "paper"] : ["chalk"], widths = measure ? [1280, 390] : [1280];
  for (const theme of themes) for (const w of widths) {
    // 1) Frage stellen: Entwurf mit «So verstanden» und Lesarten
    let page = await open(theme, w);
    await step(page, "2");
    await page.evaluate((q) => { const i = document.getElementById("ask-input"); i.value = q; document.querySelector('[data-act="ask-send"]').click(); }, Q);
    await page.waitForSelector("#draft-bar", { timeout: 8000 }); await page.waitForTimeout(500);
    await check(page, "#draft-bar", `${theme} ${w} Entwurf`);
    await page.locator("#draft-bar").scrollIntoViewIfNeeded();
    await page.locator("#draft-bar").screenshot({ path: path.join(out, measure ? `verstanden-${theme}-${w}.png` : "frage-verstanden.png") });
    await page.close();
    // 2) Abschnitt mit Urteil der Recherche
    page = await open(theme, w);
    await step(page, "2a");
    await page.waitForSelector("#section-research:not([hidden]) .sec-verdict:not([hidden])", { timeout: 8000 });
    await check(page, "#section-research", `${theme} ${w} Urteil`);
    await page.locator("#section-research").scrollIntoViewIfNeeded();
    await page.locator("#section-research").screenshot({ path: path.join(out, measure ? `urteil-${theme}-${w}.png` : "frage-urteil.png") });
    await page.close();
  }
  await browser.close(); srv.close();
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
  console.log("ok", themes.length * widths.length * 2, "Bilder in", out);
})();
