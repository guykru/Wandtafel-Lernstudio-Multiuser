// Eltern-Sperre im echten Browser nachmessen (9.12.2026): 5 Designs × 390 und 1280 px, sechs Zustände.
// Gemessen: kein Überlauf, Kontrast ≥ 4.5:1, Ziele ≥ 44 px, keine Übergänge, saubere Konsole. Bilder nur für die genannten Kombinationen.
// Aufruf: node tests/smoke/sperre_messen.cjs [Ausgabeordner]   (braucht Playwright mit Chromium)
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..", "..");
const out = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (out) fs.mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split("?")[0].split("#")[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});
// Datenbank-Stub mit tiefem Zusammenführen bei «update» (wie modi_bilder.cjs)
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
  const caps = { db: { doc: docRef, collection: coll }, sample: async () => ({ text: 'Beispielantwort', truncated: false }), tts: { onLine() {}, onState() {}, stop() {}, pause() {}, resume() {}, async speak() {} } };
  window.__db = data; window.claude = { use: async (n) => caps[n] ?? null };
})();`;
// festes Datum, von aussen verschiebbar (window.__shift in ms): so lässt sich die Wartezeit von «PIN vergessen» überspringen
const T0 = Date.parse("2026-12-09T09:00:00Z");
const FIX = `window.__shift = 0; const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [${T0} + window.__shift])); } static now() { return ${T0} + window.__shift; } }; Math.random = (() => { let s = 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })();`;
const key = (front) => { const t = front.toLowerCase().split(/\s+/).filter(Boolean).join(" "); let h = 0x811c9dc5; for (const ch of t) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return "c_" + h.toString(16).padStart(8, "0"); };
const kid = (id, title, cards) => ({ schemaVersion: 1, id, title, topic: title, language: "de", cloud: false, audience: "kids", asOf: "2026-12-01",
  steps: [{ title, scene: { elements: [{ type: "box", id: "a", col: 1, row: 1, label: title, colSpan: 3 }] }, lines: [{ text: `Heute geht es um: ${title}.`, language: "de", reveal: ["a"], focus: "a" }] }],
  terms: [{ term: title, hint: title }], cards: cards.map(([front, back]) => ({ front, back })), next: [], issues: [], practice: { requirements: [], pitfalls: [] } });
const BUTTERFLY = [["Was schlüpft aus dem Ei?", "Eine kleine Raupe"], ["Was macht die Raupe den ganzen Tag?", "Sie frisst Blätter und wächst"], ["Wie heisst die Hülle, in der sich die Raupe verwandelt?", "Die Puppe"], ["Was kommt am Schluss aus der Puppe?", "Ein Schmetterling"]];
const PLANETS = [["Welcher Planet ist der Sonne am nächsten?", "Merkur"], ["Auf welchem Planeten leben wir?", "Auf der Erde"], ["Welcher Planet hat grosse Ringe?", "Saturn"]];
function seed(theme, lock, extra = {}) {
  const db = {};
  for (const l of [kid("schmetterling", "Vom Ei zum Schmetterling", BUTTERFLY), kid("planeten", "Unsere Planeten", PLANETS), kid("himmel", "Warum ist der Himmel blau?", [["Warum ist der Himmel blau?", "Das Sonnenlicht wird in der Luft gestreut"]])]) db["lessons/" + l.id] = l;
  const yesterday = "2026-12-08T09:00:00.000Z", later = "2026-12-20T09:00:00.000Z", cards = (qs, box, due) => Object.fromEntries(qs.map(([q]) => [key(q), { box, due }]));
  db["progress/schmetterling"] = { lessonId: "schmetterling", seen: [0], lastVisit: yesterday, kidsCards: cards(BUTTERFLY.slice(0, 3), 1, yesterday) };
  db["progress/planeten"] = { lessonId: "planeten", seen: [0], lastVisit: yesterday, kidsCards: { ...cards(PLANETS.slice(0, 2), 3, later), ...cards(PLANETS.slice(2), 1, yesterday) } };
  db["settings/main"] = { autoPlay: false, autoChosen: true, profileAsk: false, lastBackup: "2026-12-08T20:00:00.000Z", calm: false, voice: "off", theme, kidsOn: true, kidsAge: "6-8", purpose: "kids", kidsMoved: true, ...lock, ...extra };
  return db;
}

// Misst im Browser: Überlauf, Kontrast, Zielgrössen, Übergänge (nur in den Bereichen der Sperre: scope)
const MEASURE = (scope) => {
  const cs = (e) => getComputedStyle(e);
  const parse = (c) => { let m = c.match(/^rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[ ,/]+/).map(parseFloat); return [p[0], p[1], p[2], p[3] ?? 1]; }
    m = c.match(/^color\(srgb ([^)]+)\)/); if (m) { const p = m[1].split(/[ /]+/).map(parseFloat); return [p[0] * 255, p[1] * 255, p[2] * 255, p[3] ?? 1]; } return [0, 0, 0, 0]; };
  const over = (top, under) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1); };
  const bgOf = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const b = parse(cs(e).backgroundColor); if (b[3] > 0) { stack.push(b); if (b[3] >= 1) break; } } let base = [255, 255, 255, 1]; for (const b of stack.reverse()) base = over(b, base); return base; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const visible = (e) => { const r = e.getBoundingClientRect(), s = cs(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[hidden], .sr-only, [aria-hidden='true']"); };
  const roots = [...document.querySelectorAll(scope)].filter(visible), all = roots.flatMap((r) => [r, ...r.querySelectorAll("*")]).filter(visible);
  let minContrast = 99; const lowContrast = [], small = [], moving = [], wide = [];
  for (const e of all) {
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) {
      const bg = bgOf(e), fg = over(parse(cs(e).color), bg), a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < minContrast) minContrast = ratio;
      if (ratio < 4.5) lowContrast.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${e.className} «${e.textContent.trim().slice(0, 24)}» ${ratio.toFixed(2)}`);
    }
    const s = cs(e);
    if (s.transitionDuration.split(",").some((d) => parseFloat(d) > 0) || (s.animationName !== "none" && parseFloat(s.animationDuration) > 0)) moving.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${e.className}`);
    const r = e.getBoundingClientRect();
    if (r.right > innerWidth + 1 || r.left < -1) wide.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${e.className} ${Math.round(r.left)}–${Math.round(r.right)}`);
    // Ziel: Knopf, Link, Feld, Auswahl; bei Häkchen und Wahlknöpfen zählt die ganze Zeile (label)
    const box = e.matches("input[type=checkbox], input[type=radio]") ? e.closest("label") : e.matches("button, a[href], input, select, summary") ? e : null;
    if (box) { const t = box.getBoundingClientRect(); if (t.height < 43.5 || t.width < 43.5) small.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""} «${(e.textContent || e.id).trim().slice(0, 20)}» ${Math.round(t.width)}×${Math.round(t.height)}`); }
  }
  return { minContrast: Number(minContrast.toFixed(2)), lowContrast, small, moving, wide, overflow: document.documentElement.scrollWidth - innerWidth, found: roots.length };
};

const THEMES = ["chalk", "paper", "slate", "modern", "flexunite"], WIDTHS = [[390, 844], [1280, 800]];
const PICTURES = new Set(["chalk-390-gesperrt", "chalk-390-pin", "chalk-390-pause", "chalk-390-vergessen", "chalk-390-fuer-eltern", "chalk-390-einstellung", "paper-390-pin", "slate-390-pin", "modern-390-pin", "flexunite-390-pin", "chalk-1280-fuer-eltern"]);
const SCOPE = { gesperrt: "nav.topbar, #view", pin: "nav.topbar, #lock-pin", pause: "nav.topbar, #lock-pin", vergessen: "nav.topbar, #lock-forgot", "fuer-eltern": "#lock-parents-page", einstellung: "#set-kids-open, #set-kids-lock-row, #set-kids-lock-box, #set-lock-msg, #set-lock-fixed, #set-kids-own-box" };
const digits = async (p, pin) => { for (const d of pin) await p.click(`#lock-pin [data-digit="${d}"]`); };
const STEPS = {
  async gesperrt(p) { await p.waitForSelector(".pico-wall"); },
  async pin(p) { await p.click("#lock-parents"); await p.waitForSelector("#lock-pin"); await digits(p, "12"); },
  async pause(p) { await p.click("#lock-parents"); await p.waitForSelector("#lock-pin.paused"); },
  async vergessen(p) { await p.click("#lock-parents"); await p.click('[data-act="lock-forgot"]'); await p.waitForSelector("#lock-forgot"); await p.evaluate("window.__shift = 31000"); await p.click('[data-act="lock-check"]'); await p.waitForSelector("#lock-typed"); await p.type("#lock-typed", "Ich bin erwachsen und"); },
  async "fuer-eltern"(p) { await p.click("#lock-parents"); await p.waitForSelector("#lock-pin"); await digits(p, "1234"); await p.waitForSelector("#lock-parents-page"); },
  async einstellung(p) { await STEPS["fuer-eltern"](p); await p.evaluate("location.hash = '#profil'"); await p.waitForSelector("#settings-form", { state: "attached" }); if (!(await p.locator("#set-kids-lock").isVisible())) await p.evaluate("document.querySelector('button[data-target=' + JSON.stringify(document.getElementById('set-kids-lock').closest('fieldset.group').id) + ']').click()"); /* Handy: Liste der Bereiche */ await p.waitForSelector("#set-kids-lock"); await p.click("#set-kids-lock"); await p.waitForSelector("#set-lock-old"); await p.evaluate("document.getElementById('set-modes').scrollIntoView()"); },
};

(async () => {
  const { makeLock } = await import(path.join(root, "src", "kids-lock.js"));
  const lock = await makeLock("1234");
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const base = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();
  let bad = 0, least = 99;
  for (const theme of THEMES) for (const [w, hgt] of WIDTHS) for (const [name, step] of Object.entries(STEPS)) {
    const id = `${theme}-${w}-${name}`, pic = PICTURES.has(id) && out;
    const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: pic ? 2 : 1, hasTouch: w < 600, isMobile: w < 600 });
    const page = await ctx.newPage(), errors = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type())) errors.push(m.text()); }); page.on("pageerror", (e) => errors.push(String(e)));
    const extra = name === "pause" ? { kidsLockFails: 5, kidsLockUntil: new Date(T0 + 60000).toISOString() } : {};
    await page.addInitScript(FIX + `localStorage.setItem('wandtafel.theme','${theme}'); window.__seed = ${JSON.stringify(seed(theme, lock, extra))};` + STUB);
    let m;
    try {
      await page.goto(base + "/index.html"); await page.waitForSelector("#lock-bar:not([hidden])", { timeout: 15000 });
      await step(page); await page.waitForTimeout(250);
      m = await page.evaluate(MEASURE, SCOPE[name]);
      if (pic) {
        // ganze Seite ohne «fullPage»: das Fenster so hoch wie der Inhalt, damit die feste Leiste unten (Handy) am Seitenende steht statt mitten im Bild
        const file = path.join(out, `${name}-${theme}-${w}.png`), tall = await page.evaluate("document.documentElement.scrollHeight");
        if (name !== "gesperrt") { await page.setViewportSize({ width: w, height: Math.max(hgt, Math.min(tall + 80, 5000)) }); await page.evaluate("window.scrollTo(0, 0)"); await page.waitForTimeout(150); }
        if (name === "einstellung") await page.locator("#set-modes").screenshot({ path: file }); else await page.screenshot({ path: file });
      }
    } catch (e) { errors.push("Ablauf: " + String(e.message).split("\n")[0]); m = { minContrast: 0, lowContrast: [], small: [], moving: [], wide: [], overflow: 0, found: 0 }; }
    const problems = [...(m.found ? [] : ["Bereich nicht gefunden"]), ...(m.overflow > 0 ? [`Überlauf ${m.overflow}px`] : []), ...m.wide.map((x) => "breit: " + x), ...m.lowContrast.map((x) => "Kontrast: " + x), ...m.small.map((x) => "klein: " + x), ...[...new Set(m.moving)].map((x) => "Übergang: " + x), ...errors.map((x) => "Konsole: " + x)];
    if (m.found) least = Math.min(least, m.minContrast);
    bad += problems.length;
    console.log(`${problems.length ? "FEHLER" : "ok    "} ${id} Kontrast min ${m.minContrast}${problems.length ? "\n   " + problems.slice(0, 12).join("\n   ") : ""}`);
    await ctx.close();
  }
  await browser.close(); srv.close();
  console.log(`\n${bad ? bad + " Befunde" : "alles in Ordnung"} · kleinster Kontrast ${least}`);
  process.exit(bad ? 1 : 0);
})();
