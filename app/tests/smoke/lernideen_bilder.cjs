// Bilder für README und Browser-Messung: Lernideen Paket 2 (Vorhersage, Tafel wird leerer, Verwechsler-Training, feste Bildsprache, Merkbild).
// Aufruf: node tests/smoke/lernideen_bilder.cjs [Ausgabeordner] [Bildname ...]   (Playwright mit Chromium; nur erfundene Beispieldaten)
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..", "..");
const out = path.resolve(process.argv[2] || path.join(root, "docs", "bilder"));
const only = process.argv.slice(3);
fs.mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const srv = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split("?")[0].split("#")[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});

// Datenbank-Stub wie in readme_bilder.py, aber mit tiefem Zusammenführen bei «update» (Lernstand nach einer beantworteten Frage)
const STUB = `
(() => {
  const data = new Map(Object.entries(window.__seed)); const subs = [];
  const merge = (a, b) => { const o = { ...(a || {}) }; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? merge(o[k], v) : v; return o; };
  const snapDoc = (p) => ({ id: p.split('/').pop(), exists: data.has(p), data: () => data.get(p), metadata: {} });
  const coll = (name) => { const depth = name.split('/').length + 1;
    const read = () => { const docs = [...data.keys()].filter(k => k.startsWith(name + '/') && k.split('/').length === depth).sort().map(snapDoc); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: {} }; };
    return { path: name, get: async () => read(), doc: (id) => docRef(name + '/' + id), onSnapshot: (cb) => { const f = () => cb(read()); subs.push(f); setTimeout(f, 0); return () => {}; } }; };
  const fire = () => subs.forEach(f => setTimeout(f, 0));
  const docRef = (p) => ({ id: p.split('/').pop(), path: p, get: async () => snapDoc(p),
    set: async (v) => { data.set(p, JSON.parse(JSON.stringify(v))); fire(); },
    update: async (v) => { data.set(p, merge(data.get(p), JSON.parse(JSON.stringify(v)))); fire(); }, delete: async () => { data.delete(p); fire(); } });
  const db = { doc: docRef, collection: coll };
  const sample = async () => ({ text: 'Beispielantwort', truncated: false });
  const tts = { onLine() {}, onState() {}, stop() {}, pause() {}, resume() {}, async speak() {} };
  const caps = { db, sample, tts };
  window.__db = data;
  window.claude = { use: async (n) => caps[n] ?? null };
})();`;
// feste Zufallszahlen und festes Datum (6.12.2026), damit die Bilder gleich bleiben
const FIX = "Math.random = (() => { let s = 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })(); const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [_D.parse('2026-12-09T09:00:00Z')])); } static now() { return _D.parse('2026-12-09T09:00:00Z'); } };";


const key = (front) => { const t = front.toLowerCase().split(/\s+/).filter(Boolean).join(" "); let h = 0x811c9dc5; for (const ch of t) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return "c_" + h.toString(16).padStart(8, "0"); };
const box = (id, col, row, label, role, sub) => ({ type: "box", id, col, row, label, ...(role ? { role } : {}), ...(sub ? { sub } : {}) });
const step = (title, elements, lines) => ({ title, scene: { elements }, lines });
const SPAM = { schemaVersion: 1, id: "spam", title: "Wie ein Spam-Filter entscheidet", topic: "Spam-Filter", language: "de", cloud: false, status: "quick", asOf: "2026-12-01", sourceType: "claude", sources: [], usedProfile: false,
  steps: [
    step("Mail trifft ein", [box("a", 0, 1, "Posteingang", "data"), box("b", 2, 1, "Filter prüft", "process"), { type: "arrow", id: "ab", from: "a", to: "b" }], [{ text: "Eine Mail landet im Posteingang.", language: "de", reveal: ["a"] }, { text: "Der Filter prüft sie.", language: "de", reveal: ["b", "ab"] }]),
    step("Der Filter entscheidet", [box("a", 0, 1, "Posteingang", "data"), box("b", 2, 1, "Filter prüft", "process"), box("c", 4, 0, "Phishing", "risk"), box("d", 4, 2, "Du entscheidest", "person"), { type: "arrow", id: "ab", from: "a", to: "b" }, { type: "arrow", id: "bc", from: "b", to: "c" }, { type: "arrow", id: "bd", from: "b", to: "d" }], [{ text: "Der Filter prüft jede Mail.", language: "de", reveal: ["a", "b", "ab"] }, { text: "Verdächtige Mails gelten als Risiko.", language: "de", reveal: ["c", "bc"] }, { text: "Bei Unsicherheit entscheidest du.", language: "de", reveal: ["d", "bd"] }]),
    step("Der Filter lernt", [box("a", 0, 1, "Deine Meldung", "person"), box("b", 2, 1, "Filter lernt", "process"), box("c", 4, 1, "Regeln", "data"), { type: "arrow", id: "ab", from: "a", to: "b" }, { type: "arrow", id: "bc", from: "b", to: "c" }], [{ text: "Deine Meldung verbessert die Regeln.", language: "de", reveal: ["a", "b", "ab", "c", "bc"] }]),
  ],
  terms: [{ term: "Phishing", hint: "Betrugsmail" }], cards: [{ front: "Welcher Port ist HTTPS?", back: "443" }, { front: "Welcher Port ist HTTP?", back: "80" }], next: [], issues: [], practice: { requirements: [], pitfalls: [] } };
const QUIZ = [{ q: "Welcher Port ist HTTPS?", options: ["80", "443", "21", "25"], correct: 1, why: "443 ist verschlüsselt, 80 ist offen lesbar." }, { q: "Was ist Phishing?", options: ["Betrugsmail", "Backup", "Druckauftrag", "Update"], correct: 0, why: "" }, { q: "Wer entscheidet bei Unsicherheit?", options: ["Der Filter", "Du", "Der Drucker", "Niemand"], correct: 1, why: "" }];
const SETTINGS = { autoPlay: false, autoChosen: true, profileAsk: false, lastBackup: "2026-12-05T20:00:00.000Z", calm: false, voice: "off", listenThrough: false, theme: "chalk", purpose: "learn" };
const seed = (extra, extras) => ({ "lessons/spam": SPAM, "settings/main": { ...SETTINGS, ...extra }, ...(extras ? { "extras/spam": extras } : {}) });
const MN = { [key("Welcher Port ist HTTPS?")]: { hint: "Eselsbrücke: Ein Schloss an der Tür 443, offen bleibt nur die 80.", elements: [box("a", 0, 0, "Tür 443"), box("b", 2, 0, "Schloss"), { type: "arrow", id: "ab", from: "a", to: "b" }] } };
const EXTRAS = { quiz: QUIZ, quizSig: "x", learn2: { confusions: [{ q: "Welcher Port ist HTTPS?", wrong: "80", right: "443", why: "Der eine Unterschied: 443 ist verschlüsselt, 80 ist offen lesbar.", n: 2, ok: 0, at: "2026-12-08T10:00:00.000Z" }], fade: { level: 2, at: "2026-12-08T10:00:00.000Z" } } };

let browser, base;
async function boot(db, vp, ready, theme = "chalk", mobile = false) {
  const page = await browser.newPage({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: 1, ...(mobile ? { hasTouch: true, isMobile: true } : {}) });
  await page.addInitScript(FIX + `localStorage.setItem('wandtafel.theme','${theme}'); window.__seed = ` + JSON.stringify(db) + ";" + STUB);
  await page.goto(base + "/index.html"); await page.waitForSelector(ready, { timeout: 15000 }); await page.waitForTimeout(600);
  return page;
}
const shot = async (page, name, el) => {
  await page.mouse.move(1, 1); await page.evaluate("document.activeElement && document.activeElement.blur()");
  const p = path.join(out, name + ".png");
  if (el) await page.locator(el).first().screenshot({ path: p }); else await page.screenshot({ path: p });
  console.log("bild", name + ".png"); await page.close();
};
const open = async (p) => { await p.click('svg.map [data-id="spam"]'); await p.waitForSelector('[data-act="play"]'); await p.waitForTimeout(300); };
const THEMES = ["chalk", "modern", "paper", "slate", "flexunite"];
const SCENES = {
  async "lernen-vorhersage"() { const p = await boot(seed({ predictOn: true }), [1280, 900], "svg.map"); await open(p); await p.click('[data-act="play"]'); await p.waitForTimeout(900); await p.click('[data-act="next"]'); await p.waitForSelector("#predict:not([hidden])"); await p.locator('#predict [data-act="predict-opt"]').nth(1).click(); await shot(p, "lernen-vorhersage", ".frame"); },
  async "lernen-tafel-leerer"() { const p = await boot(seed({}, EXTRAS), [1280, 900], "svg.map"); await open(p); await p.click("#tab-test"); await p.click("#fade summary"); await p.waitForSelector("#fade .fade-fields input"); await shot(p, "lernen-tafel-leerer", "#fade"); },
  async "lernen-verwechsler"() { const p = await boot(seed({}, EXTRAS), [1280, 900], "svg.map"); await open(p); await p.click("#tab-test"); await p.click("#confuse summary"); await p.waitForSelector("#confuse .confuse-pair"); await shot(p, "lernen-verwechsler", "#confuse"); },
  async "lernen-bildsprache"() { const p = await boot(seed({}), [1280, 900], "svg.map"); await open(p); await p.click('[data-act="next"]'); await p.waitForTimeout(3500); await shot(p, "lernen-bildsprache", ".frame"); },
  async "lernen-merkbild"() { const p = await boot(seed({ mnemonicOn: true, mode: "normal", calm: false }, { learn2: { mnemonics: MN } }), [1280, 900], "svg.map"); await open(p); await p.evaluate("location.hash = '#karten'"); await p.waitForSelector(".flashcard"); await p.click(".flashcard .card"); await p.waitForSelector(".mnemonic:not([hidden])"); await shot(p, "lernen-merkbild", ".flashcard"); },
};
for (const t of THEMES) SCENES["bildsprache-" + t] = async () => { const p = await boot(seed({ theme: t }), [1280, 760], "svg.map", t); await open(p); await p.click('[data-act="next"]'); await p.waitForTimeout(3500); await shot(p, "bildsprache-" + t, ".frame"); };
SCENES["bildsprache-handy"] = async () => { const p = await boot(seed({}), [390, 844], "svg.map", "chalk", true); await open(p); await p.click('[data-act="next"]'); await p.waitForTimeout(400); await shot(p, "bildsprache-handy"); };

(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = "http://127.0.0.1:" + srv.address().port;
  browser = await chromium.launch();
  for (const [name, f] of Object.entries(SCENES)) { if (only.length && !only.includes(name)) continue; try { await f(); } catch (e) { console.log("FEHLER", name, String(e.message).split("\n")[0]); } }
  await browser.close(); srv.close();
})();
