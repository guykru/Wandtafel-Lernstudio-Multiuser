// Tempo mit sehr vielen Lektionen im echten Browser messen (22.12.2026, Befund C-14 der zwölften Prüfung).
// 300 Lektionen, 3000 Karten, 120 Verbindungen, Modus «Lernen». 1280 px ohne Drossel, 390 px mit 4× CPU-Drossel.
// Gemessen wird, wie lange die Seite nach einer Aktion beschäftigt ist (bis zum Ende der letzten langen Aufgabe) und die längste Aufgabe.
// Aufruf: node tests/smoke/tempo_messen.cjs [Anzahl Läufe, Standard 3]   (braucht Playwright mit Chromium; Werte sind Grössenordnungen)
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..", "..");
const runs = Number(process.argv[2] ?? 3) || 3;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const srv = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split("?")[0].split("#")[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});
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
  const caps = { db: { doc: docRef, collection: coll }, sample: async () => ({ text: 'Beispielantwort', truncated: false }) };
  window.__db = data; window.claude = { use: async (n) => caps[n] ?? null };
  window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
})();`;
const WORDS = ["Netzwerk", "Desktop", "Profil", "Sicherheit", "Zertifikat", "Gateway", "Speicher", "Lizenz", "Anmeldung", "Richtlinie"];
const base = JSON.parse(fs.readFileSync(path.join(__dirname, "lesson.json"), "utf8"));
function seed() {
  const db = {}, day = (d) => new Date(Date.UTC(2026, 11, d, 9)).toISOString();
  for (let i = 0; i < 300; i++) {
    const id = "l" + String(i).padStart(3, "0"), title = `${WORDS[i % 10]} ${WORDS[(i * 7) % 10]} Teil ${i + 1}`;
    const cards = Array.from({ length: 10 }, (_, k) => ({ front: `Frage ${k + 1} zu ${title}?`, back: `Antwort ${k + 1} zu ${title}.` }));
    db["lessons/" + id] = { ...base, id, title, topic: title, language: "de", asOf: "2026-12-01", cards, ...(i % 3 === 0 ? { status: "researched", sourceType: "research" } : {}) };
    if (i % 2 === 0) db["progress/" + id] = { lessonId: id, seen: [0, 1], lastVisit: day(1 + (i % 20)), cards: { } };
  }
  for (let i = 1; i <= 120; i++) { const from = "l" + String(Math.floor((i - 1) / 3)).padStart(3, "0"), to = "l" + String(i).padStart(3, "0"); db[`edges/${from}_${to}`] = { from, to, term: "x" }; }
  db["settings/main"] = { autoPlay: false, autoChosen: true, profileAsk: false, lastBackup: "2026-12-21T20:00:00.000Z", calm: false, voice: "off", theme: "chalk", purpose: "learn", mapHeader: "compact" };
  return db;
}
const T0 = Date.parse("2026-12-22T09:00:00Z");
const FIX = `const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [${T0} + (performance.now()|0)])); } static now() { return ${T0} + (performance.now()|0); } };`;

// Misst eine Aktion: wie lange die Seite danach beschäftigt ist (Ende der letzten langen Aufgabe, mindestens bis die Bedingung erfüllt ist).
async function measure(page, act, done, settle = 1500) {
  const t0 = await page.evaluate(() => performance.now());
  await act();
  await page.waitForFunction(done, null, { timeout: 30000 });
  const tDone = await page.evaluate(() => performance.now());
  await page.waitForTimeout(settle);
  const long = await page.evaluate((t) => window.__long.filter(([s]) => s >= t - 5), t0);
  const end = Math.max(tDone, ...long.map(([s, d]) => s + d));
  return { ms: Math.round(end - t0), max: Math.round(Math.max(0, ...long.map(([, d]) => d))) };
}

(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const all = {};
  for (const [name, vp, slow] of [["1280", { width: 1280, height: 900 }, 1], ["390", { width: 390, height: 844 }, 4]]) {
    for (let run = 0; run < runs; run++) {
      const ctx = await browser.newContext({ viewport: vp });
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      const cdp = await ctx.newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
      await page.addInitScript(FIX + `localStorage.setItem('wandtafel.theme','chalk'); localStorage.setItem('wandtafel.mapview','map'); window.__seed = ${JSON.stringify(seed())};` + STUB);
      const r = {};
      // Start: bis die Tafel mit allen Punkten steht
      const t = Date.now(); await page.goto(url); await page.waitForFunction(() => document.querySelectorAll("svg.map .node").length >= 300, null, { timeout: 60000 });
      r.start = Date.now() - t; await page.waitForTimeout(2000);
      r.startMax = Math.round(await page.evaluate(() => Math.max(0, ...window.__long.map(([, d]) => d))));
      const click = (sel) => () => page.evaluate((s) => document.querySelector(s).click(), sel);
      // Einstellungen → Wandtafel
      await page.evaluate(() => { location.hash = "#profil"; }); await page.waitForSelector("#set-theme", { state: "attached" }); await page.waitForTimeout(800);
      r.settingsToMap = await measure(page, () => page.evaluate(() => { location.hash = "#karte"; }), () => document.querySelectorAll("svg.map .node").length >= 300);
      // Tafel → Liste → Poster → Tafel
      r.mapToList = await measure(page, click('[data-act="list-view"]'), () => document.querySelector("#lesson-list button[data-id]"));
      r.listToPoster = await measure(page, click('[data-act="poster"], [data-act="poster-view"]'), () => document.querySelector('[data-act="map-view"]')?.getAttribute("aria-pressed") === "false" && !!document.querySelector("#lesson-list")?.hidden);
      r.posterToMap = await measure(page, click('[data-act="map-view"]'), () => !document.querySelector(".mapwrap").hidden);
      // Lektion öffnen und zurück zur Tafel
      r.lessonToMap = await (async () => { await page.evaluate(() => document.querySelector('#resume [data-act="resume"]').click()); await page.waitForSelector("svg.board", { state: "attached" }); await page.waitForTimeout(800);
        return measure(page, () => page.evaluate(() => { location.hash = "#karte"; }), () => document.querySelectorAll("svg.map .node").length >= 300); })();
      // Tippen ins Suchfeld: zwei Wörter, 150 ms zwischen den Tasten
      await page.focus("#map-search"); await page.waitForTimeout(300);
      const t1 = await page.evaluate(() => performance.now());
      await page.keyboard.type("Session Host", { delay: 150 }); await page.waitForTimeout(1500);
      const typing = await page.evaluate((t) => window.__long.filter(([s]) => s >= t).map(([, d]) => d), t1);
      r.typingMax = Math.round(Math.max(0, ...typing)); r.typingBlocked = Math.round(typing.reduce((a, d) => a + Math.max(0, d - 50), 0));
      r.typingHits = await page.evaluate(() => document.getElementById("map-search-msg").textContent);
      r.errors = errors.length;
      (all[name] ??= []).push(r);
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
  const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  for (const [name, list] of Object.entries(all)) {
    const out = {};
    for (const k of Object.keys(list[0])) out[k] = typeof list[0][k] === "object" ? { ms: med(list.map((x) => x[k].ms)), max: med(list.map((x) => x[k].max)) } : typeof list[0][k] === "number" ? med(list.map((x) => x[k])) : list[0][k];
    console.log(name, JSON.stringify(out));
  }
})().catch((e) => { console.error(e); process.exit(1); });
