// Bilder für README: Kinder-Modus «Pico» und Firmen-Modus (Vorführung), nur erfundene Beispieldaten.
// Aufruf: node tests/smoke/modi_bilder.cjs [Ausgabeordner] [Bildname ...]   (braucht Playwright mit Chromium; Pillow ist optional und verkleinert die Dateien)
// Die drei Bilder «kinder-sperre-*» (Eltern-Sperre, PIN 1234) gehören dazu.
const http = require("http"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..", "..");
const out = path.resolve(process.argv[2] || path.join(root, "docs", "bilder"));
const only = process.argv.slice(3);
fs.mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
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
  const sample = async (p) => ({ text: String(p).includes('"order"') ? window.__play : 'Beispielantwort', truncated: false });
  const tts = { onLine() {}, onState() {}, stop() {}, pause() {}, resume() {}, async speak() {} };
  const caps = { db, sample, tts };
  window.__db = data;
  window.claude = { use: async (n) => caps[n] ?? null };
})();`;
// feste Zufallszahlen und festes Datum (6.12.2026), damit die Bilder gleich bleiben
const FIX = "Math.random = (() => { let s = 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })(); const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [_D.parse('2026-12-06T09:00:00Z')])); } static now() { return _D.parse('2026-12-06T09:00:00Z'); } };";

// Karte-Schlüssel wie cardKey in src/review.js (FNV-1a über den kleingeschriebenen Text)
const key = (front) => { const t = front.toLowerCase().split(/\s+/).filter(Boolean).join(" "); let h = 0x811c9dc5; for (const ch of t) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return "c_" + h.toString(16).padStart(8, "0"); };
const kid = (id, title, cards) => ({ schemaVersion: 1, id, title, topic: title, language: "de", cloud: false, audience: "kids", asOf: "2026-12-01",
  steps: [{ title, scene: { elements: [{ type: "box", id: "a", col: 1, row: 1, label: title, colSpan: 3 }] }, lines: [{ text: `Heute geht es um: ${title}.`, language: "de", reveal: ["a"], focus: "a" }] }],
  terms: [{ term: title, hint: title }], cards: cards.map(([front, back]) => ({ front, back })), next: [], issues: [], practice: { requirements: [], pitfalls: [] } });
const BUTTERFLY = [["Was schlüpft aus dem Ei?", "Eine kleine Raupe"], ["Was macht die Raupe den ganzen Tag?", "Sie frisst Blätter und wächst"], ["Wie heisst die Hülle, in der sich die Raupe verwandelt?", "Die Puppe"], ["Was kommt am Schluss aus der Puppe?", "Ein Schmetterling"]];
const PLANETS = [["Welcher Planet ist der Sonne am nächsten?", "Merkur"], ["Auf welchem Planeten leben wir?", "Auf der Erde"], ["Welcher Planet hat grosse Ringe?", "Saturn"]];
const SKY = [["Warum ist der Himmel blau?", "Das Sonnenlicht wird in der Luft gestreut, blaues Licht am stärksten"]];
const QUIZ = [["Was schlüpft aus dem Ei?", "Eine kleine Raupe", "Eine Puppe", "Ein Schmetterling", "Eine Biene", "Die Raupe kommt immer zuerst. Sie muss noch viel wachsen."],
  ["Was macht die Raupe fast den ganzen Tag?", "Blätter fressen", "Fliegen", "Eier legen", "Schlafen", "So sammelt sie Kraft für die Verwandlung."],
  ["Wo wird aus der Raupe ein Schmetterling?", "In der Puppe", "Im Ei", "In einer Blüte", "Unter Wasser", "In der Puppe wird der Körper umgebaut."]]
  .map(([q, a, b, c, d, why]) => ({ q, options: [a, b, c, d], correct: 0, why }));
const ORDER = { q: "Was kommt zuerst, was danach?", items: ["Ei", "Raupe", "Puppe", "Schmetterling"], why: "Und dann legt der Schmetterling wieder Eier." };
const SETTINGS = { autoPlay: false, autoChosen: true, profileAsk: false, lastBackup: "2026-12-05T20:00:00.000Z", calm: false, voice: "off", theme: "chalk" };
function seed(extra) {
  const db = {};
  for (const l of [kid("schmetterling", "Vom Ei zum Schmetterling", BUTTERFLY), kid("planeten", "Unsere Planeten", PLANETS), kid("himmel", "Warum ist der Himmel blau?", SKY)]) db["lessons/" + l.id] = l;
  db["lessons/schmetterling"].steps[0].lines[0].text = "Zuerst das Ei, dann die Raupe, dann die Puppe und am Schluss der Schmetterling.";
  const yesterday = "2026-12-05T09:00:00.000Z", later = "2026-12-20T09:00:00.000Z", cards = (qs, box, due) => Object.fromEntries(qs.map(([q]) => [key(q), { box, due }]));
  db["progress/schmetterling"] = { lessonId: "schmetterling", seen: [0], lastVisit: yesterday, cards: cards(BUTTERFLY.slice(0, 3), 1, yesterday) };
  db["progress/planeten"] = { lessonId: "planeten", seen: [0], lastVisit: "2026-12-04T09:00:00.000Z", cards: { ...cards(PLANETS.slice(0, 2), 3, later), ...cards(PLANETS.slice(2), 1, yesterday) } };
  db["settings/main"] = { ...SETTINGS, ...extra };
  return db;
}
const KIDS = (age, more) => seed({ kidsOn: true, kidsAge: age, purpose: "kids", ...more });
const FIRMA = (more) => seed({ companyOn: true, purpose: "company", ...more });

// Eltern-Sperre: PIN 1234, Lernstand des Kindes im eigenen Feld «kidsCards» (wie in tests/smoke/sperre_messen.cjs)
let LOCK = {};
const LOCKED = (age, more) => { const db = KIDS(age, { kidsMoved: true, ...LOCK, ...more });
  for (const k of Object.keys(db)) if (k.startsWith("progress/")) { db[k].kidsCards = db[k].cards; delete db[k].cards; }
  return db; };

let browser, base;
async function boot(db, vp, ready, hash = "", mobile = false) {
  const page = await browser.newPage({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: 1, ...(mobile ? { hasTouch: true, isMobile: true } : {}) });
  await page.addInitScript(FIX + "localStorage.setItem('wandtafel.theme','chalk'); window.__play = " + JSON.stringify(JSON.stringify({ questions: QUIZ, order: ORDER })) + "; window.__seed = " + JSON.stringify(db) + ";" + STUB);
  await page.goto(base + "/index.html" + hash); await page.waitForSelector(ready, { timeout: 15000 }); await page.waitForTimeout(600);
  return page;
}
// Seit 25.12.2026 öffnet der Modus mit der Startseite; die Fragen beginnen mit «Pico fragt» bzw. «Ehrlicher Spiegel»
// Quiz und Reihenfolge der KI (hier erfunden) entstehen beim ersten Öffnen von «Quiz»
const prime = async (p) => { await p.click('#kids-home [data-act="kids-quiz"]'); await p.waitForFunction(() => window.__db.get("extras/schmetterling")?.kids); await p.click('.pico-play [data-act="kids-back"]'); };
const kids = async (db, vp, act = "", mobile = false) => { const p = await boot(db, vp, "#kids-home", "", mobile); if (/start|quiz|order/.test(act || "start")) await prime(p); if (act) { await p.click(`#kids-home [data-act="${act}"]`); await p.waitForTimeout(500); } return p; };
const shot = async (page, name, el) => {
  await page.mouse.move(1, 1);
  await page.evaluate("document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0)");
  const p = path.join(out, name + ".png");
  if (el) await page.locator(el).first().screenshot({ path: p }); else await page.screenshot({ path: p });
  console.log("bild", name + ".png"); await page.close();
};

// «Pico ist neugierig»: alle Fragen des Tages beantworten, dann steht die Auswahl zum Weiterlernen da
async function weiter(vp, name, mobile = false) {
  const db = KIDS("9-12"), topics = [["Warum leuchten Sterne?", "Dann weisst du, was am Himmel strahlt."], ["Der Mond", "Er begleitet die Erde."]];
  db["lessons/planeten"].next = topics.map(([topic, why]) => ({ topic, why }));
  db["lessons/schmetterling"].next = [{ topic: "Wie Bienen leben", why: "Auch sie beginnen als Ei." }, { topic: "Vögel im Garten", why: "Viele fressen Raupen." }];
  const st = db["lessons/schmetterling"].steps; st.push({ ...st[0], title: "Die Raupe" });
  const p = await kids(db, vp, "kids-ask", mobile);
  for (let i = 0; i < 8 && !(await p.locator("#pico-more").count()); i++) {
    await p.waitForTimeout(400); // schneller am selben Ort gilt als Doppeltipp (PR 311)
    if (await p.locator('[data-act="pico-disagree"]').count()) { await p.click('[data-act="pico-disagree"]'); await p.waitForTimeout(400); } // danach erinnert sich das Kind selbst (PR 306)
    if (await p.locator('[data-act="pico-explain"]').count()) { await p.click('[data-act="pico-explain"]'); await p.waitForTimeout(400); }
    await p.click('[data-act="pico-yes"]');
    await p.click('[data-act="pico-next"]');
  }
  await p.waitForSelector("#pico-more"); await p.waitForTimeout(300); await shot(p, name);
}
const SCENES = {
  async "kinder-start"() { await shot(await kids(KIDS("6-8"), [1280, 1000]), "kinder-start"); },
  async "kinder-quiz"() { const p = await kids(KIDS("9-12"), [1280, 760], "kids-quiz"); await p.click('[data-act="kids-answer"][data-right="true"]'); await p.waitForTimeout(300); await shot(p, "kinder-quiz"); },
  async "kinder-karten"() { await shot(await kids(KIDS("9-12"), [1280, 760], "kids-cards"), "kinder-karten"); },
  async "kinder-selber-legen"() {
    const p = await kids(KIDS("6-8"), [1280, 760], "kids-order");
    for (const t of ["Ei", "Raupe"]) await p.locator('[data-act="kids-put"]').filter({ hasText: t }).first().click();
    await p.waitForTimeout(300); await shot(p, "kinder-selber-legen");
  },
  async "kinder-6-8"() { const p = await kids(KIDS("6-8"), [1280, 760], "kids-ask"); await shot(p, "kinder-6-8"); },
  async "kinder-9-12"() { const p = await kids(KIDS("9-12"), [1280, 760], "kids-ask"); await p.fill("#pico-explain", "Eine Raupe kommt raus"); await p.click('[data-act="pico-explain"]'); await p.waitForTimeout(300); await shot(p, "kinder-9-12"); },
  async "kinder-weiterlernen"() { await weiter([1280, 800], "kinder-weiterlernen"); },
  async "kinder-weiterlernen-handy"() { await weiter([390, 844], "kinder-weiterlernen-handy", true); },
  async "kinder-12-18-spiegel"() {
    const p = await kids(KIDS("12-18"), [1280, 760], "kids-ask");
    await p.locator('[data-act="mirror-sure"]').nth(2).click(); await p.click('[data-act="pico-explain"]'); await p.click('[data-act="pico-notyet"]'); await p.waitForTimeout(200);
    for (let i = 0; i < 8; i++) {
      await p.waitForTimeout(400); // schneller am selben Ort gilt als Doppeltipp (PR 311)
      if (!(await p.locator('[data-act="pico-next"]').count())) break;
      await p.click('[data-act="pico-next"]');
      if (await p.locator('[data-act="mirror-sure"]').count()) { await p.locator('[data-act="mirror-sure"]').nth(1).click(); await p.click('[data-act="pico-explain"]'); await p.click('[data-act="pico-yes"]'); }
    }
    await p.waitForTimeout(300); await shot(p, "kinder-12-18-spiegel");
  },
  async "kinder-einstellungen"() { const p = await boot(KIDS("9-12", { companyOn: true }), [1280, 900], "#set-modes", "#profil"); await shot(p, "kinder-einstellungen", "#set-modes"); },
  async "kopfzeile-vier-modi"() { const p = await boot(KIDS("9-12", { companyOn: true }), [1280, 760], "#kids-home"); await shot(p, "kopfzeile-vier-modi", "nav.topbar"); },
  async "kinder-sperre-pin"() { const p = await boot(LOCKED("6-8"), [390, 844], "#lock-bar:not([hidden])", "", true); await p.click("#lock-parents"); await p.waitForSelector("#lock-pin"); for (const d of "12") await p.click(`#lock-pin [data-digit="${d}"]`); await p.waitForTimeout(250); await shot(p, "kinder-sperre-pin"); },
  async "kinder-sperre-eltern"() { const p = await boot(LOCKED("6-8"), [1280, 760], "#lock-bar:not([hidden])"); await p.click("#lock-parents"); await p.waitForSelector("#lock-pin"); for (const d of "1234") await p.click(`#lock-pin [data-digit="${d}"]`); await p.waitForSelector("#lock-parents-page"); await p.waitForTimeout(250); await shot(p, "kinder-sperre-eltern"); },
  async "kinder-sperre-einstellung"() { const p = await boot(LOCKED("6-8"), [1280, 900], "#lock-bar:not([hidden])"); await p.click("#lock-parents"); await p.waitForSelector("#lock-pin"); for (const d of "1234") await p.click(`#lock-pin [data-digit="${d}"]`); await p.waitForSelector("#lock-parents-page"); await p.evaluate("location.hash = '#profil'"); await p.waitForSelector("#set-kids-lock"); await p.waitForTimeout(250); await shot(p, "kinder-sperre-einstellung", "#set-modes"); },
  async "firma-team"() { const p = await boot(FIRMA(), [1280, 760], "#firma"); await shot(p, "firma-team"); },
  async "firma-nachweis"() { const p = await boot(FIRMA(), [1280, 860], "#firma"); await p.getByRole("button", { name: "Behalten-Nachweis" }).click(); await p.waitForTimeout(300); await shot(p, "firma-nachweis"); },
  async "firma-handy"() { const p = await boot(FIRMA({ kidsOn: true, kidsAge: "9-12" }), [390, 844], "#firma"); await shot(p, "firma-handy"); },
};

(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); base = "http://127.0.0.1:" + srv.address().port;
  browser = await chromium.launch();
  LOCK = await (async () => { const { makeLock } = await import(path.join(root, "src", "kids-lock.js")); return await makeLock("1234"); })();
  for (const [name, f] of Object.entries(SCENES)) { if (only.length && !only.includes(name)) continue; try { await f(); } catch (e) { console.log("FEHLER", name, String(e.message).split("\n")[0]); } }
  await browser.close(); srv.close();
  // Dateien verkleinern (256 Farben), wenn Pillow da ist
  try { execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nfor f in sys.argv[1:]: Image.open(f).convert('RGB').quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(f, optimize=True)", ...Object.keys(SCENES).filter((n) => !only.length || only.includes(n)).map((n) => path.join(out, n + ".png")).filter(fs.existsSync)]); } catch { console.log("Pillow fehlt: Bilder bleiben unverkleinert"); }
})();
