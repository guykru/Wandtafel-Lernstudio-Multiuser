// Lektion als eigenständige Datei teilen (Mockup 9.12.2026, Entscheid Guy: Design des Absenders)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { shareHtml, shareFilename, shareInfo, boardCss, shareSources, SHARE_FORMAT } from "../src/share.js";

const startApp = (o) => startStepwise(startAppRaw, o);
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-09T11:00:00Z");
const QUIZ = [{ q: "Was ist ein Host Pool?", options: ["Gruppe von Session Hosts", "Ein Benutzer", "Eine Lizenz", "Ein Netzwerk"], correct: 0, why: "Er fasst gleiche Hosts zusammen." },
  { q: "Wer betreibt die Control Plane?", options: ["Du", "Microsoft", "Citrix", "Niemand"], correct: 1, why: "" }];
const parse = (html, run = false) => new JSDOM(html, run ? { runScripts: "dangerously", pretendToBeVisual: true } : {}).window;
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const svgs = (l) => l.steps.map((_, i) => `<svg xmlns="http://www.w3.org/2000/svg" class="board"><g data-el="a" class="el"><text>A${i}</text></g><g data-el="b" class="el"><text>B</text></g><g data-el="ab" class="el"></g><g data-of="ab" class="el el-arrow-label"><text>fragt</text></g></svg>`);

test("Datei: eigenständig, mit Schutzregel, Daten als JSON und allen Teilen", () => {
  const l = sampleLesson();
  const html = shareHtml({ lesson: l, extras: { quiz: QUIZ }, svgs: svgs(l), theme: "modern", sharedAt: "2026-12-09" });
  assert.match(html, /^<!DOCTYPE html>/);
  const w = parse(html), d = w.document;
  assert.equal(d.documentElement.getAttribute("data-theme"), "modern");
  assert.match(d.querySelector('meta[http-equiv="Content-Security-Policy"]').content, /default-src 'none'/);
  assert.equal(d.title, "Azure Virtual Desktop");
  assert.equal(d.querySelectorAll(".sx-step").length, 5);
  assert.equal(d.querySelectorAll(".sx-step svg.board").length, 5);
  assert.equal(d.querySelectorAll(".sx-q").length, 2);
  assert.match(d.querySelector(".sx-flip").textContent, /Host Pool\?/);
  assert.match(d.body.textContent, /Scaling Plan/);
  assert.match(d.querySelector(".sx-foot").textContent, /Geteilt am 9\.12\.2026/);
  const data = JSON.parse(d.getElementById("sx-data").textContent);
  assert.equal(data.format, SHARE_FORMAT); assert.equal(data.version, 1);
  assert.deepEqual(data.steps[0].lines[1].reveal, ["b", "ab"]);
  // nichts von fremden Servern
  assert.doesNotMatch(html, /\s(src|href)="(https?:)?\/\//);
});

test("Datei: Inhalte aus der Lektion werden nie zu Markup oder Skript", () => {
  const evil = '</script><script>window.pwned=1</script><img src=x onerror="window.pwned=2">';
  const l = sampleLesson(); l.title = evil; l.steps[0].title = evil; l.steps[0].lines[0].text = evil; l.terms = [{ term: evil, hint: evil }];
  l.cards = [{ front: evil, back: evil }];
  const html = shareHtml({ lesson: l, extras: { quiz: [{ ...QUIZ[0], q: evil, why: evil }], notes: [{ question: evil, answer: evil }] }, svgs: [], withNotes: true });
  const d = parse(html).document;
  assert.equal(d.querySelectorAll("script").length, 2); // Daten und Player
  assert.equal(d.querySelectorAll("img").length, 0);
  assert.equal([...d.querySelectorAll("*")].filter((n) => [...n.attributes].some((a) => /^on/i.test(a.name))).length, 0);
  assert.equal(JSON.parse(d.getElementById("sx-data").textContent).title, evil);
  const w = parse(html, true);
  assert.equal(w.pwned, undefined);
});

test("Datei: Bilder nur als echte Bild-Daten, auf Wunsch weggelassen", () => {
  const l = sampleLesson();
  l.steps[1] = { title: "Portal", image: { assetId: "asset1", alt: "Portal", spots: [] }, lines: [{ text: "Schau.", language: "de", reveal: [] }] };
  const on = parse(shareHtml({ lesson: l, images: new Map([["asset1", PIXEL]]), withImages: true })).document;
  assert.equal(on.querySelectorAll("img.sx-img").length, 1);
  assert.equal(on.querySelector("img.sx-img").getAttribute("alt"), "Portal");
  const off = parse(shareHtml({ lesson: l, images: new Map([["asset1", PIXEL]]), withImages: false })).document;
  assert.equal(off.querySelectorAll("img").length, 0);
  assert.match(off.body.textContent, /Bild weggelassen/);
  const bad = parse(shareHtml({ lesson: l, images: new Map([["asset1", 'javascript:alert(1)" onload="x']]), withImages: true })).document;
  assert.equal(bad.querySelectorAll("img").length, 0);
  assert.deepEqual(shareInfo(l, {}).images, 1);
});

test("Datei: nur Quellen, die die App als Beleg zeigt; Notizen nur auf Wunsch", () => {
  const l = sampleLesson(); l.status = "researched"; l.sourceType = "research";
  l.sources = [{ title: "Doku", url: "https://learn.microsoft.com/azure/virtual-desktop/", kind: "vendor", date: "2026-11-20" },
    { title: "Forum", url: "https://www.reddit.com/r/x", kind: "" }, { title: "Alt", url: "http://example.com/a" }, { title: "Gesperrt", url: "https://example.org/b", blocked: true }];
  assert.deepEqual(shareSources(l).map((s) => s.title), ["Doku"]);
  const html = shareHtml({ lesson: l, extras: { notes: [{ question: "Meine Frage", answer: "Meine Antwort" }] } });
  const d = parse(html).document;
  assert.equal(d.querySelectorAll(".sx-src a").length, 1);
  assert.equal(d.querySelector(".sx-src a").getAttribute("rel"), "noopener noreferrer");
  assert.match(d.querySelector(".badge").textContent, /Recherchiert · Quellen: 1/);
  assert.doesNotMatch(d.body.textContent, /Meine Antwort/);
  assert.match(parse(shareHtml({ lesson: l, extras: { notes: [{ question: "Meine Frage", answer: "Meine Antwort" }] }, withNotes: true })).document.body.textContent, /Meine Antwort/);
});

test("Datei: der Player zeigt einen Schritt, blättert, deckt beim Vorlesen Satz für Satz auf; Testfragen geben Rückmeldung", async () => {
  const l = sampleLesson();
  const html = shareHtml({ lesson: l, extras: { quiz: QUIZ }, svgs: svgs(l) });
  const w = parse(html.replace("<script>(", "<script>window.speechSynthesis={spoken:[],speak(u){this.spoken.push(u.text);setTimeout(()=>u.onend&&u.onend(),1)},cancel(){},getVoices(){return[]}};window.SpeechSynthesisUtterance=function(t){this.text=t};("), true);
  const d = w.document, $ = (s) => d.querySelector(s);
  await waitFor(() => !$(".sx-bar").hidden);
  const visible = () => [...d.querySelectorAll(".sx-step")].filter((s) => !s.hidden).map((s) => s.getAttribute("data-step"));
  assert.deepEqual(visible(), ["0"]);
  assert.equal($(".sx-count").textContent, "Schritt 1 / 5 · Schritt 1");
  $('[data-sx="next"]').click();
  assert.deepEqual(visible(), ["1"]);
  d.querySelectorAll(".sx-steps button")[3].click();
  assert.deepEqual(visible(), ["3"]);
  assert.equal(d.querySelectorAll(".sx-steps button")[3].getAttribute("aria-current"), "step");
  $('[data-sx="prev"]').click(); $('[data-sx="prev"]').click(); $('[data-sx="prev"]').click();
  assert.equal($('[data-sx="play"]').hidden, false);
  $('[data-sx="play"]').click();
  // erster Satz: «b» ist noch verborgen
  const svg0 = d.querySelector('.sx-step[data-step="0"] svg');
  assert.ok(svg0.querySelector('[data-el="b"]').classList.contains("hidden"));
  assert.ok(svg0.querySelector('[data-of="ab"]').classList.contains("hidden")); // Beschriftung folgt dem Pfeil
  assert.ok(d.querySelector('.sx-step[data-step="0"] .sx-text p').classList.contains("now"));
  await waitFor(() => w.speechSynthesis.spoken.length >= 2, { timeout: 3000 });
  assert.ok(!svg0.querySelector('[data-el="b"]').classList.contains("hidden"));
  $('[data-sx="play"]').click(); // anhalten: der Schritt steht wieder ganz da
  assert.equal(d.querySelectorAll(".sx-step:not([hidden]) svg .hidden").length, 0);
  assert.equal(d.querySelectorAll(".sx-step:not([hidden]) .sx-text p.now, .sx-step:not([hidden]) .sx-text p.later").length, 0);
  // Testfragen
  const qs = [...d.querySelectorAll(".sx-q")];
  assert.equal(qs[1].hidden, true);
  assert.ok($(".sx").classList.contains("sx-js")); // Lösung am Bildschirm ausgeblendet (.sx-js .sx-sol), im Druck sichtbar
  assert.equal(d.querySelectorAll(".sx-sol").length, 2);
  qs[0].querySelectorAll(".mc-option")[2].click();
  assert.match(qs[0].querySelector(".mc-why").textContent, /Nicht ganz/);
  qs[0].querySelectorAll(".mc-option")[0].click();
  assert.match(qs[0].querySelector(".mc-why").textContent, /Richtig\. Er fasst/);
  assert.equal($(".sx-qbar").hidden, false);
  assert.equal($('[data-sx="nextq"]').textContent, "Nächste Frage");
  $('[data-sx="nextq"]').click();
  assert.equal(qs[1].hidden, false);
  qs[1].querySelectorAll(".mc-option")[1].click();
  assert.equal($('[data-sx="nextq"]').textContent, "Nochmals von vorn"); // letzte Frage
  w.close();
});

test("Datei ohne Skript: alle Schritte und die Lösungen sind lesbar", () => {
  const l = sampleLesson();
  const d = parse(shareHtml({ lesson: l, extras: { quiz: QUIZ }, svgs: svgs(l) })).document;
  assert.equal([...d.querySelectorAll(".sx-step")].filter((s) => s.hidden).length, 0);
  assert.equal(d.querySelectorAll(".sx-sol").length, 2);
});

test("Stile der Tafel: Designs und svg.board, ohne Druck und Spickzettel", () => {
  const w = makeDom("<!DOCTYPE html><head><style></style></head><body></body>");
  w.document.querySelector("style").textContent = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const css = boardCss([{ href: "https://x.example/app/styles.css", cssRules: w.document.styleSheets[0].cssRules }]);
  assert.match(css, /svg\.board \.hidden/);
  assert.match(css, /:root\[data-theme="modern"\]/);
  assert.match(css, /--accent/);
  assert.doesNotMatch(css, /#print-root|\.sheet svg/);
  assert.doesNotMatch(css, /<\/style/i);
  assert.equal(boardCss([{ href: "https://x.example/styles.css", get cssRules() { throw new Error("fremd"); } }]), "");
  assert.equal(boardCss([{ href: null, cssRules: w.document.styleSheets[0].cssRules }]), ""); // eingefügte <style> (Erweiterung, Host) zählen nicht
});

test("Dateiname aus dem Titel", () => {
  assert.equal(shareFilename("FSLogix Profile Container"), "lektion-fslogix-profile-container.html");
  assert.equal(shareFilename("Grösse & Maß"), "lektion-grosse-mass.html");
  assert.equal(shareFilename(""), "lektion-wandtafel.html");
});

async function boot(lesson, extra = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const db = fakeDb(); db.data.set("lessons/l1", { ...lesson, id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  const claude = { use: async (n) => ({ db, sample: fakeSample([]), ...extra })[n] ?? null };
  await startApp({ claude, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="share"]'));
  return { win, $ };
}

test("App: «Teilen» im Menü öffnet den Kasten und lädt die Datei herunter", async () => {
  const saved = [];
  const l = sampleLesson(); for (const st of l.steps) st.scene.elements[2].label = "fragt";
  const { $ } = await boot(l, { downloads: { save: async (f) => { saved.push(f); } } });
  assert.ok($('.menu-tiles [data-act="share"]'));
  $('[data-act="share"]').click(); await tick();
  assert.equal($('[data-act="share"]').getAttribute("aria-pressed"), "true");
  assert.match($(".share-panel").textContent, /ohne App, ohne Konto und ohne Internet/);
  assert.equal($(".share-warn"), null); // keine eigene Unterlage, keine Bilder
  assert.equal($("#share-no-images"), null);
  $('[data-act="share-save"]').click();
  await waitFor(() => saved.length === 1);
  assert.equal(saved[0].filename, "lektion-azure-virtual-desktop.html");
  assert.match(saved[0].data, /^<!DOCTYPE html>/);
  const d = parse(saved[0].data).document;
  assert.equal(d.querySelectorAll(".sx-step svg.board").length, 5);
  assert.ok(d.querySelector('.sx-step svg [data-el="a"]'));
  // Pfeilbeschriftung sichtbar wie ihr Pfeil (in der App folgt sie über einen Beobachter, hier sofort)
  const lab = d.querySelector('.sx-step svg [data-of="ab"]'), arrow = d.querySelector('.sx-step svg [data-el="ab"]');
  assert.equal(lab.classList.contains("hidden"), arrow.classList.contains("hidden"));
  assert.ok(!arrow.classList.contains("hidden"));
  assert.match($("#share-msg").textContent, /Datei übergeben/);
  $('[data-act="share-close"]').click();
  assert.equal($(".share-panel"), null);
});

test("App: eigene Unterlage mit Bildern warnt, Bilder sind standardmässig weggelassen", async () => {
  const saved = [];
  const l = sampleLesson(); l.sourceType = "document";
  l.steps[1] = { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen", next: false }] }, lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] };
  const { $ } = await boot(l, { downloads: { save: async (f) => { saved.push(f); } } });
  $('[data-act="share"]').click(); await tick();
  assert.match($(".share-warn").textContent, /eigenen Unterlage und enthält Bilder/);
  assert.equal($("#share-no-images").checked, true);
  $('[data-act="share-save"]').click();
  await waitFor(() => saved.length === 1);
  assert.match(saved[0].data, /Bild weggelassen/);
  assert.doesNotMatch(saved[0].data, /<img/);
});

test("App: ohne Herunterladen eine klare Meldung", async () => {
  const { $ } = await boot(sampleLesson());
  $('[data-act="share"]').click(); await tick();
  $('[data-act="share-save"]').click(); await tick();
  assert.match($("#share-msg").textContent, /nicht möglich/);
});

// Befunde der unabhängigen Prüfung (9.12.2026)
const runFile = async (html) => { const w = parse(html, true); await waitFor(() => !w.document.querySelector(".sx-bar").hidden); return w; };

test("Prüfung: beim Blättern bleibt der Fokus auf dem Knopf (Leiste wandert mit)", async () => {
  const l = sampleLesson();
  const w = await runFile(shareHtml({ lesson: l, svgs: svgs(l) })), d = w.document;
  const next = d.querySelector('[data-sx="next"]'); next.focus(); next.click();
  assert.equal(d.activeElement, next);
  const chip = d.querySelectorAll(".sx-steps button")[3]; chip.focus(); chip.click();
  assert.equal(d.activeElement, chip);
  w.close();
});

test("Prüfung: Zähler wie in der App, Abzweigungen zählen nicht mit", async () => {
  const l = sampleLesson(); l.steps = [l.steps[0], { ...l.steps[1], branch: { id: "b1", question: "?" } }, l.steps[2]];
  const w = await runFile(shareHtml({ lesson: l, svgs: svgs(l) })), d = w.document;
  d.querySelector('[data-sx="next"]').click();
  assert.equal(d.querySelector(".sx-count").textContent, "Schritt 1a / 2 · Schritt 2");
  d.querySelector('[data-sx="next"]').click();
  assert.equal(d.querySelector(".sx-count").textContent, "Schritt 2 / 2 · Schritt 3");
  w.close();
});

test("Prüfung: Bild-Schritt ohne «Tafelbild»-Rolle, Markierungen als Liste", () => {
  const l = sampleLesson();
  l.steps[1] = { title: "Portal", image: { assetId: "asset1", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen" }] }, lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] };
  const d = parse(shareHtml({ lesson: l, svgs: svgs(l), images: new Map([["asset1", PIXEL]]), withImages: true })).document;
  assert.doesNotMatch(shareHtml({ lesson: l, withImages: false }), /Anlegen/); // ohne Bild auch ohne Markierungen
  const wrap = d.querySelector('.sx-step[data-step="1"] .boardwrap');
  assert.equal(wrap.getAttribute("role"), null);
  assert.match(d.querySelector(".sx-spots").textContent, /Create: Anlegen/);
  assert.equal(d.querySelector('.sx-step[data-step="0"] .boardwrap').getAttribute("role"), "img");
});

test("Prüfung: Druck schwarz auf weiss, auch mit Skript mit Schrittüberschriften", () => {
  const html = shareHtml({ lesson: sampleLesson() });
  const print = html.slice(html.indexOf("@media print"));
  assert.match(print, /svg\.board text\{fill:#000!important/);
  assert.match(print, /body,\.frame,\.sx-card\{background:#fff!important;color:#000!important/);
  assert.match(print, /\.sx-js \.sx-h\{display:block!important\}/);
});

test("Prüfung: Verlauf von fleXunite kommt mit, die kleine Tafel nicht", () => {
  const w = makeDom("<!DOCTYPE html><head><style></style></head><body></body>");
  w.document.querySelector("style").textContent = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const css = boardCss([{ href: "https://x.example/app/styles.css", cssRules: w.document.styleSheets[0].cssRules }]);
  assert.match(css, /data-theme="flexunite"\] svg\.board:not\(\.mini\)[^{]*\{[^}]*radial-gradient/);
  assert.doesNotMatch(css, /svg\.board\.mini/);
});

test("Prüfung: Schutzregel erlaubt nur das eingebettete Skript (Hash, auch ohne crypto.subtle)", async () => {
  const { PLAYER_JS, PLAYER_HASH } = await import("../src/share.js");
  const { createHash } = await import("node:crypto");
  const sha = (t) => "sha256-" + createHash("sha256").update(t).digest("base64");
  assert.equal(PLAYER_HASH, sha(PLAYER_JS));
  const html = shareHtml({ lesson: sampleLesson() });
  const d = parse(html).document, csp = d.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  assert.ok(csp.includes(`script-src '${PLAYER_HASH}'`));
  assert.doesNotMatch(csp, /unsafe-inline'; base|script-src 'unsafe/);
  assert.equal(sha([...d.querySelectorAll("script:not([type])")][0].textContent), PLAYER_HASH);
});

test("Prüfung: Website-Lektion warnt, Adressen ohne Abfrageteil; Karten wie in der App", async () => {
  const l = sampleLesson(); l.sourceType = "website"; l.sources = [{ title: "Seite", url: "https://firma.example.ch/doc?e=GEHEIMTOKEN#frag" }];
  const html = shareHtml({ lesson: l, cards: [{ front: { text: "Eigene Frage?" }, back: { text: "Eigene Antwort" } }] });
  assert.doesNotMatch(html, /GEHEIMTOKEN|#frag/);
  assert.match(html, /https:\/\/firma\.example\.ch\/doc"/);
  assert.match(html, /Eigene Frage\?/); assert.doesNotMatch(html, /Host Pool\?/);
  const saved = [];
  const { $ } = await boot(l, { downloads: { save: async (f) => { saved.push(f); } } });
  $('[data-act="share"]').click(); await tick();
  assert.match($(".share-warn").textContent, /aus einer Website/);
});

test("Prüfung: Abzweigungen werden im Kasten erwähnt; Pfeiltasten nur ohne Zusatztaste", async () => {
  const l = sampleLesson(); l.steps = [l.steps[0], { ...l.steps[1], branch: { id: "b1", question: "?" } }, l.steps[2]];
  const { $ } = await boot(l, { downloads: { save: async () => {} } });
  $('[data-act="share"]').click(); await tick();
  assert.match($(".share-panel").textContent, /Abzweigungen/);
  const w = await runFile(shareHtml({ lesson: l, svgs: svgs(l) })), d = w.document;
  d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
  assert.match(d.querySelector(".sx-count").textContent, /Schritt 1 \//);
  d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  assert.match(d.querySelector(".sx-count").textContent, /Schritt 1a \//);
  assert.equal(d.querySelector('[data-sx="prev"]').getAttribute("aria-disabled"), "false");
  w.close();
});

test("Fehler 10.12.: «Teilen» und «Spickzettel» holen ihren Kasten ins Bild (er steht unter der Bedienleiste, oft ausserhalb)", async () => {
  const { win, $ } = await boot(sampleLesson(), { downloads: { save: async () => {} } });
  const seen = [];
  const orig = win.Element.prototype.scrollIntoView;
  win.Element.prototype.scrollIntoView = function (o) { seen.push([this.className || this.id, o]); };
  try {
    $('[data-act="share"]').click(); await tick();
    assert.ok(seen.some(([c, o]) => /share-panel/.test(c) && o?.block === "nearest"), JSON.stringify(seen));
    seen.length = 0;
    $('[data-act="sheet"]').click(); await tick();
    assert.ok(seen.some(([c, o]) => /sheet-box|sheet/.test(c) && o?.block === "nearest"), JSON.stringify(seen));
  } finally { win.Element.prototype.scrollIntoView = orig; }
});
