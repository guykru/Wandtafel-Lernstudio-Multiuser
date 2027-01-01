// Misst die wirksame Schriftgrösse im Lektionsbild und auf der Tafel und macht Bilder davon (C-2 der vierzehnten Prüfung, 26.12.2026),
// dazu im Bild des Spickzettels (C-5 der fünfzehnten Prüfung; dort zählt die Grösse auch in Kreide).
// Aufruf: node tests/smoke/schrift_messen.cjs [Bildordner] [--breite=390] [--root=Ordner der App]   (braucht Playwright mit Chromium)
// Fehler, wenn in den vier Designs mit serifenloser Schrift ein Text unter 12 px wirkt oder aus seinem Kasten ragt. Kreide wird nur gemeldet.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const args = process.argv.slice(2), opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split("=")[1] ?? d;
const root = path.resolve(opt("root", path.resolve(__dirname, "..", ".."))), width = Number(opt("breite", 390)), out = args.find((a) => !a.startsWith("--"));
if (out) fs.mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const srv = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split(/[?#]/)[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
});
const STUB = `(() => { const data = new Map(Object.entries(window.__seed));
  const snap = (p) => ({ id: p.split('/').pop(), exists: data.has(p), data: () => data.get(p), metadata: {} });
  const ref = (p) => ({ id: p.split('/').pop(), path: p, get: async () => snap(p), set: async (v) => { data.set(p, v); }, update: async (v) => { data.set(p, { ...data.get(p), ...v }); }, delete: async () => { data.delete(p); } });
  const coll = (name) => { const read = () => { const docs = [...data.keys()].filter((k) => k.startsWith(name + '/') && k.split('/').length === name.split('/').length + 1).sort().map(snap);
    return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: {} }; };
    return { path: name, get: async () => read(), doc: (id) => ref(name + '/' + id), onSnapshot: (cb) => { setTimeout(() => cb(read()), 0); return () => {}; } }; };
  const caps = { db: { doc: ref, collection: coll } }; window.claude = { use: async (n) => caps[n] ?? null }; })();`;

const box = (id, col, row, label, sub, icon, more = {}) => ({ type: "box", id, col, row, label, ...(sub ? { sub } : {}), ...(icon ? { icon } : {}), ...more });
const arrow = (id, from, to, label) => ({ type: "arrow", id, from, to, label });
// Lange Wörter, zweizeilige Beschriftungen, enge und kompakte Unterzeilen, Rahmen, Pfeile
const SCENES = [
  [{ type: "group", id: "g", col: 0, row: 0, colSpan: 3, rowSpan: 4, label: "Rechenzentrum der Firma" }, box("a", 0, 1, "Domain Controller", "regelt die Berechtigungen", "key"),
    box("b", 2, 1, "Dateiserver", "nicht eingehängt", "folder", { accent: true }), box("c", 4, 1, "Authentifizierung", "Benutzerkonto wird geprüft", "lock", { colSpan: 2 }),
    box("d", 0, 3, "Workspace", "≈ Published Apps"), box("e", 2, 3, "Session Host", "≈ VDA", "server"), box("f", 4, 3, "Load Balancer", "verteilt Sitzungen auf die Hosts"),
    arrow("p", "a", "b", "prüft Rechte"), arrow("q", "b", "c", "repliziert"), { type: "label", id: "l", col: 3, row: 0, colSpan: 3, text: "Alles Wichtige liegt im Container" }],
  [box("a", 0, 0, "Aufwärmübungen", "Kreislauf kommt in Schwung", "clock"), box("b", 1, 0, "Zellatmung", "Mitochondrien", "gear"), box("c", 2, 0, "Host Pool ≈ Delivery Group", "mehrere Hosts", "server"),
    box("d", 3, 0, "Quarzkristall", "schwingt 32 768 Mal pro Sekunde"), box("e", 4, 0, "Netzwerkverbindung", "verschlüsselt"), box("f", 5, 0, "USB-Stick", "kein Zugriff", "disk"),
    { type: "icon", id: "i", col: 0, row: 2, icon: "user", label: "Mitarbeitende" }, box("h", 2, 2, "Versicherungsgesellschaft", "übernimmt den finanziellen Schaden", "shield", { rowSpan: 2 }),
    box("k", 4, 2, "Deuterium", "schwerer Wasserstoff", null, { colSpan: 2 }), arrow("p", "i", "h", "zahlt Prämie"), arrow("q", "h", "k", "liefert Brennstoff")]];
const ids = (els) => els.map((e) => e.id);
const lesson = (id, title, seen) => ({ schemaVersion: 1, id, title, topic: title, language: "de", cloud: false, asOf: "2026-12-01", status: seen ? "researched" : "quick", sourceType: "research",
  sources: [{ title: "Beispiel", url: "https://learn.microsoft.com/", kind: "vendor", date: "2026-11-20" }], terms: [], cards: [], next: [], issues: [], practice: { requirements: [], pitfalls: [] },
  steps: SCENES.map((elements, k) => ({ title: k ? "Lange Wörter" : "Die Bausteine im Überblick", scene: { elements }, lines: [{ text: "Der Domain Controller regelt, wer auf die Profile zugreifen darf.", reveal: ids(elements) }] })) });
const TITLES = ["Azure Virtual Desktop", "FSLogix Profile Container", "Wärmepumpen im Winter richtig einstellen", "Windows 365", "Kerberos", "Netzwerksegmentierung mit VLAN"];

// Im Browser: wirksame Grösse jedes sichtbaren Textes und wie weit er aus seinem Kasten ragt (in px)
const measure = ([sel, kasten]) => [...document.querySelectorAll(`${sel} text`)].filter((t) => t.getBoundingClientRect().width > 0 && !t.closest(".check-mark, .fade-mark, .old-mark")).map((t) => {
  const r = t.getBoundingClientRect(), k = t.closest(".el-arrow-label") ? null : t.closest(kasten)?.querySelector("rect")?.getBoundingClientRect();
  return { text: t.textContent, px: parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a, over: k ? Math.max(k.left - r.left, r.right - k.right, r.bottom - k.bottom - 1) : 0 };
});

(async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${srv.address().port}/index.html`, browser = await chromium.launch(), problems = [];
  await Promise.all(["chalk", "slate", "flexunite", "modern", "paper"].map(async (theme) => {
    const seed = { "settings/main": { autoPlay: false, autoChosen: true, profileAsk: false, lastBackup: "2026-12-05T20:00:00.000Z", calm: true, voice: "off", theme },
      ...Object.fromEntries(TITLES.map((t, i) => [`lessons/l${i}`, lesson(`l${i}`, t, i % 2 === 0)])) };
    const main = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: out ? 2 : 1 });
    const page = main; page.on("pageerror", (e) => problems.push(`${theme}: ${e.message}`));
    await page.addInitScript(`localStorage.setItem('wandtafel.theme', '${theme}'); window.__seed = ${JSON.stringify(seed)};${STUB}`);
    const check = async (where, sel, kasten, strict = theme !== "chalk", page = main) => {
      const all = await page.evaluate(measure, [sel, kasten]), low = all.filter((x) => x.px < 11.95), over = all.filter((x) => x.over > 0.5);
      if (!all.length) problems.push(`${theme} ${where}: kein Text gemessen`);
      console.log(`${theme} ${where}: ${all.length} Texte, kleinster ${Math.min(...all.map((x) => x.px)).toFixed(1)} px, unter 12 px: ${low.length}, über den Kasten: ${over.length}`);
      if (strict) for (const x of [...low, ...(theme === "chalk" ? [] : over)]) problems.push(`${theme} ${where}: «${x.text}» ${x.px.toFixed(1)} px, ragt ${x.over.toFixed(1)} px hinaus`);
    };
    await page.goto(url); await page.waitForSelector("svg.map .node"); await page.waitForTimeout(500);
    await check("Tafel", "svg.map", ".node");
    if (out) await page.screenshot({ path: path.join(out, `tafel-${theme}.png`) });
    await page.locator('svg.map [data-id="l0"]').click(); await page.waitForSelector("svg.board [data-el]", { state: "attached" });
    for (const k of [0, 1]) {
      await page.keyboard.press(String(k + 1)); await page.waitForTimeout(400);
      await page.evaluate(() => { document.activeElement?.blur(); document.querySelectorAll("svg.board:not(.mini) .hidden").forEach((n) => n.classList.remove("hidden")); });
      await check(`Schritt ${k + 1}`, "svg.board:not(.mini)", ".el-box");
      if (out) await page.screenshot({ path: path.join(out, `lektion-${k + 1}-${theme}.png`) });
    }
    await page.close();
    // Spickzettel: er zeigt das vollste Tafelbild, darum je Bild eine Lektion mit einem einzigen Schritt
    const db = { "settings/main": seed["settings/main"] };
    for (const k of [0, 1]) { const l = lesson(`s${k}`, TITLES[k], true); db[`lessons/s${k}`] = { ...l, steps: [l.steps[k]] }; }
    for (const k of [0, 1]) {
      const p = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: out ? 2 : 1 });
      p.on("pageerror", (e) => problems.push(`${theme}: ${e.message}`));
      await p.addInitScript(`localStorage.setItem('wandtafel.theme', '${theme}'); window.__seed = ${JSON.stringify(db)};${STUB}`);
      await p.goto(url); await p.locator(`svg.map [data-id="s${k}"]`).click(); await p.waitForSelector("svg.board [data-el]", { state: "attached" });
      await p.locator("#lesson-more summary").click(); await p.locator('[data-act="sheet"]').first().click(); await p.waitForSelector("#sheet svg.board"); await p.waitForTimeout(400);
      await check(`Spickzettel ${k + 1}`, "#sheet svg.board", ".el-box", true, p);
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 0) problems.push(`${theme} Spickzettel ${k + 1}: Seite ${wide} px zu breit`);
      if (out) { await p.locator("#sheet .sheet-board").scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, `spickzettel-${k + 1}-${theme}.png`) }); }
      await p.close();
    }
  }));
  await browser.close(); srv.close();
  if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
})();
