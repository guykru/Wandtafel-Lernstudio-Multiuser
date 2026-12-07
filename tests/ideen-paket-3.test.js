// Ideen-Paket 3 (6.12.2026, Mockup von Guy freigegeben): Zeitregler, Selbst zeichnen, Aufräumen nach Nutzung.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { stationText } from "../src/flow-scrub.js";
import { setInk, inkOf, cleanExtras, mergeExtras, isEmpty, stepSig } from "../src/extras.js";
import { arrange, readUse, countUse, resetUse } from "../src/menu-tidy.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
const flowLesson = () => { const l = { ...sampleLesson(), id: "l1", language: "de" }; l.steps[0] = { ...l.steps[0], flow: ["a", "b"], lines: [{ text: "Der Benutzer meldet sich an.", reveal: ["a"], focus: "a" }, { text: "Er landet im Host Pool.", reveal: ["b", "ab"] }] }; return l; };
async function boot({ lesson = flowLesson(), extraDb = {}, settings = {}, store = null } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", lesson);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", ...settings });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  if (store) for (const [k, v] of Object.entries(store)) win.localStorage.setItem(k, v);
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}
async function openLesson(app) {
  app.$('svg.map [data-id="l1"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(30);
}
const en = (t) => lookup(EN, EN_PATTERNS, t);

// ---------- 3: Zeitregler ----------
test("Zeitregler: Satz zur Station (Fokus, sonst Erscheinen, sonst Beschriftung)", () => {
  const l = flowLesson();
  assert.equal(stationText(l, 0, "a"), "Der Benutzer meldet sich an.");
  assert.equal(stationText(l, 0, "b"), "Er landet im Host Pool.");
  const bare = { ...l, steps: [{ ...l.steps[0], lines: [{ text: "x", reveal: [] }] }] };
  assert.equal(stationText(bare, 0, "b"), "Host Pool");
});

test("Ablauf über die Player-Leiste (Rückmeldung Guy 7.12.2026): kein eigener Zeitregler mehr; der Satzregler läuft nach den Sätzen weiter durch die Stationen, ohne Bewegung, und hält die Wiedergabe an", async () => {
  const app = await boot();
  await openLesson(app);
  assert.equal(app.$(".flow-scrub"), null, "kein zweiter Regler mit ◀ ▶");
  const seek = app.$("#seek"), change = () => seek.dispatchEvent(new app.win.Event("change", { bubbles: true }));
  assert.equal(seek.max, "3", "2 Sätze + 2 Stationen");
  seek.value = "2"; change();
  assert.equal(app.$("#seek-label").textContent, "Ablauf 1 / 2");
  assert.ok(app.$("svg.board .flowdot.still"));
  assert.ok(app.$('svg.board [data-el="a"]').classList.contains("station"));
  assert.equal(seek.getAttribute("aria-valuetext"), "Station 1 von 2: Der Benutzer meldet sich an.");
  seek.value = "3"; change();
  assert.ok(app.$('svg.board [data-el="b"]').classList.contains("station"));
  assert.ok(!app.$('svg.board [data-el="a"]').classList.contains("station"));
  assert.ok(!app.$('svg.board [data-el="b"]').classList.contains("hidden"), "die Station ist sichtbar");
  assert.equal(app.$$("svg.board .flowdot").length, 1);
  assert.equal(seek.getAttribute("aria-valuetext"), "Station 2 von 2: Er landet im Host Pool.");
  assert.equal(app.$('[data-act="play"]').textContent, "Wiedergabe");
  seek.value = "2"; seek.dispatchEvent(new app.win.Event("input", { bubbles: true }));
  assert.equal(app.$("#seek-label").textContent, "Ablauf 1 / 2", "beim Ziehen steht die Station schon da");
  seek.value = "0"; change(); await tick();
  assert.match(app.$("#seek-label").textContent, /^Satz \d \/ 2$/, "zurück bei den Sätzen");
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  assert.equal(String(Number(seek.max) + 1), app.$("#seek-label").textContent.match(/\/ (\d+)$/)?.[1], "Schritt ohne Ablauf: nur Sätze");
});

// ---------- 11: Selbst zeichnen ----------
test("Striche: sauber gespeichert je Schritt, Unsinn fällt weg, zusammenführen, leer zählt nicht", () => {
  const x = setInk({}, "1.a", [{ t: "pen", p: [[1, 2], [3.6, 4]] }, { t: "arrow", a: [0, 0], b: [50, 50] }, { t: "note", x: 5, y: 6, text: " Hallo " }, { t: "pen", p: [[1, 1]] }, { t: "kreis" }]);
  assert.deepEqual(inkOf(x, "1.a"), [{ t: "pen", p: [[1, 2], [4, 4]] }, { t: "arrow", a: [0, 0], b: [50, 50] }, { t: "note", x: 5, y: 6, text: "Hallo" }]);
  assert.ok(!isEmpty(x));
  assert.ok(isEmpty(setInk(x, "1.a", [])));
  assert.equal(cleanExtras({ ink: { "BÖSE KEY": [{ t: "note", x: 1, y: 1, text: "x" }] } }).ink, undefined);
  const other = setInk({}, "2.b", [{ t: "note", x: 1, y: 1, text: "B" }]);
  const m = mergeExtras(setInk({}, "2.b", [{ t: "note", x: 9, y: 9, text: "A" }]), mergeExtras(other, x));
  assert.equal(inkOf(m, "2.b")[0].text, "A", "der eigene Stand geht vor");
  assert.equal(inkOf(m, "1.a").length, 3);
});

test("Zeichnen in der Lektion: Notiz per Tastatur, Stift mit dem Zeiger, gespeichert je Schritt; Radierer; Fertig gibt den Fokus zurück; Striche ein- und ausblendbar", async () => {
  const app = await boot();
  await openLesson(app);
  const btn = app.$('[data-act="ink"]');
  assert.ok(btn.closest("#lesson-more .menu-tiles"), "im Menü «Mehr»");
  btn.click();
  assert.ok(!app.$(".ink-bar").hidden);
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  assert.ok(app.$("svg.board rect.ink-pad"));
  app.$('[data-act="ink-note"]').click();
  assert.equal(app.doc.activeElement, app.$('[data-act="ink-text"]'));
  app.$('[data-act="ink-text"]').value = "wie bei Citrix UPM!";
  app.$('[data-act="ink-text"]').dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await waitFor(() => inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).length === 1);
  assert.equal(app.$("svg.board g.ink .ink-note").textContent, "wie bei Citrix UPM!");
  // Stift: Zeiger über die Tafel ziehen
  app.$('[data-act="ink-pen"]').click();
  const svg = app.$("svg.board"), P = (type, x, y) => { const e = new app.win.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }); e.pointerId = 1; return e; };
  app.$("svg.board rect.ink-pad").dispatchEvent(P("pointerdown", 0.01, 0.01)); svg.dispatchEvent(P("pointermove", 0.02, 0.02)); svg.dispatchEvent(P("pointermove", 0.03, 0.025)); svg.dispatchEvent(P("pointerup", 0.04, 0.03)); // Test-DOM: Tafel 1 px gross
  await waitFor(() => inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).length === 2);
  assert.equal(inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0))[1].t, "pen");
  // Radierer
  app.$('[data-act="ink-erase"]').click();
  app.$("svg.board g.ink .ink-note").dispatchEvent(P("pointerdown", 0, 0));
  await waitFor(() => inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).length === 1);
  app.$('[data-act="ink-done"]').click();
  assert.ok(app.$(".ink-bar").hidden);
  assert.ok(!app.$("svg.board rect.ink-pad"));
  assert.equal(app.doc.activeElement, app.$("#lesson-more > summary"), "Menü geschlossen: Fokus auf «Mehr»");
  assert.ok(app.$("svg.board g.ink polyline"), "Striche bleiben sichtbar");
  // ausblenden
  btn.click(); app.$('[data-act="ink-show"]').click(); app.$('[data-act="ink-done"]').click();
  assert.ok(!app.$("svg.board g.ink"));
  // anderer Schritt: keine Striche
  app.$('[data-act="ink-show"]').click();
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  assert.ok(!app.$("svg.board g.ink"));
});

test("Zeichnen: Schrittwechsel beendet das Zeichnen; Escape in der Werkzeugleiste ebenso", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="ink"]').click();
  app.$('[data-act="ink-pen"]').dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.ok(app.$(".ink-bar").hidden);
  assert.equal(app.doc.activeElement, app.$("#lesson-more > summary"));
  app.$('[data-act="ink"]').click();
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  assert.ok(app.$(".ink-bar").hidden);
  assert.ok(!app.$("svg.board rect.ink-pad"));
});

// ---------- 12: Aufräumen nach Nutzung ----------
test("Aufräumen: oft Benutztes vorne; nie Benutztes erst nach 30 Tagen unter «Seltener benutzt»", () => {
  const acts = ["listen-all", "overview", "sheet", "cards"];
  assert.deepEqual(arrange(acts, { since: "2026-12-01T00:00:00Z", n: { sheet: 3, cards: 1 } }, NOW), { order: ["sheet", "cards", "listen-all", "overview"], rare: [] });
  const old = "2026-11-01T00:00:00Z", seen = { "listen-all": old, overview: old, sheet: old, cards: old };
  assert.deepEqual(arrange(acts, { since: old, n: { sheet: 3 }, seen }, NOW).rare, ["listen-all", "overview", "cards"]);
  assert.deepEqual(arrange(acts, { since: old, n: { sheet: 3 }, seen: { ...seen, cards: "2026-12-05T00:00:00Z" } }, NOW).rare, ["listen-all", "overview"], "eine neue Kachel ist nicht gleich selten");
  assert.deepEqual(arrange(acts, { since: old, n: {}, seen: {} }, NOW).rare, [], "noch nie gesehen: nicht selten");
  const store = new Map(), win = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
  countUse(win, "sheet", NOW); countUse(win, "sheet", NOW);
  assert.equal(readUse(win, NOW).n.sheet, 2);
  resetUse(win, NOW);
  assert.deepEqual(readUse(win, NOW).n, {});
  store.set("wandtafel.menuUse", "kaputt");
  assert.deepEqual(readUse(win, NOW).n, {});
});

test("Aufräumen im Menü «Mehr»: zählt Klicks, ordnet, «Seltener benutzt (N) anzeigen»; ausgeschaltet bleibt alles", async () => {
  const use = JSON.stringify({ since: "2026-10-01T00:00:00Z", n: { cards: 5 }, seen: { overview: "2026-10-01T00:00:00Z", "listen-all": "2026-10-01T00:00:00Z" } });
  const app = await boot({ store: { "wandtafel.menuUse": use } });
  await openLesson(app);
  const tiles = app.$("#lesson-more .menu-tiles");
  assert.equal(tiles.firstElementChild.getAttribute("data-act"), "cards");
  const rare = app.$("#lesson-more details.menu-rare");
  assert.ok(rare);
  assert.match(rare.querySelector("summary").textContent, /^Seltener benutzt \(\d+\) anzeigen$/);
  assert.ok(rare.querySelector('[data-act="overview"]'));
  assert.ok(!rare.querySelector('[data-act="ink"]'), "neue Kachel «Zeichnen» bleibt vorne");
  rare.querySelector('[data-act="overview"]').click();
  assert.equal(readUse(app.win, NOW).n.overview, 1);
  const off = await boot({ store: { "wandtafel.menuUse": use }, settings: { menuTidy: false } });
  await openLesson(off);
  assert.ok(!off.$("#lesson-more details.menu-rare"));
  assert.notEqual(off.$("#lesson-more .menu-tiles").firstElementChild.getAttribute("data-act"), "cards");
});

test("Aufräumen: Schalter und «Zählung zurücksetzen» in den Einstellungen", async () => {
  const app = await boot({ store: { "wandtafel.menuUse": JSON.stringify({ since: "2026-10-01T00:00:00Z", n: { cards: 5 } }) } });
  app.win.location.hash = "#profil";
  await waitFor(() => app.$("#set-menu-tidy"));
  assert.equal(app.$("#set-menu-tidy").checked, true);
  app.$('[data-act="menu-use-reset"]').click();
  assert.deepEqual(readUse(app.win, NOW).n, {});
  app.$("#set-menu-tidy").click();
  app.$("#set-menu-tidy").dispatchEvent(new app.win.Event("change", { bubbles: true }));
  await waitFor(() => app.db.data.get("settings/main")?.menuTidy === false);
});

test("Paket 3: englische Oberfläche", () => {
  assert.equal(en("Zeichnen"), "Draw");
  assert.equal(en("Radierer"), "Eraser");
  assert.equal(en("Station 2 von 4 ·"), "Station 2 of 4 ·");
  assert.equal(en("Seltener benutzt (3) anzeigen"), "Used less often (3) – show");
  assert.match(en("Ablauf mit 3 Stationen: zieh den Regler oder nimm ◀ ▶."), /^Flow with 3 stations/);
  for (const [, v] of [...EN].filter(([k]) => /Seltener|Nutzung|Notiz|Striche/.test(k))) assert.doesNotMatch(v, /[«»]/);
});

// ---------- Befunde der unabhängigen Prüfung (6.12.2026) ----------
test("Prüfung P3-1: Neuzeigen desselben Schritts verliert keinen noch nicht gespeicherten Strich", async () => {
  const app = await boot();
  await openLesson(app);
  const orig = app.db.doc.bind(app.db);
  app.db.doc = (p) => { const d = orig(p); if (p.startsWith("extras/")) { const s = d.set; d.set = async (v) => { await tick(200); return s(v); }; } return d; };
  app.$('[data-act="ink"]').click();
  const txt = app.$('[data-act="ink-text"]'), enter = () => txt.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  txt.value = "A"; enter();
  await tick(5);
  app.$('[data-act="replay"]').click();
  await tick(5);
  txt.value = "B"; enter();
  await waitFor(() => inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).length === 2, 3000);
  assert.deepEqual(inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).map((x) => x.text), ["A", "B"]);
});

test("Prüfung P3-2: Obergrenzen – der zuletzt bearbeitete Schritt bleibt, eigene gehen beim Zusammenführen vor, Tippen ist kein Strich", () => {
  let x = {};
  for (let k = 0; k < 40; k++) x = setInk(x, `s${k}`, [{ t: "note", x: 1, y: 1, text: `n${k}` }]);
  x = setInk(x, "neu", [{ t: "note", x: 1, y: 1, text: "neu" }]);
  assert.equal(inkOf(x, "neu").length, 1, "der neue Schritt wird gespeichert");
  assert.equal(Object.keys(x.ink).length, 40);
  let backup = {};
  for (let k = 0; k < 40; k++) backup = setInk(backup, `b${k}`, [{ t: "note", x: 1, y: 1, text: "b" }]);
  const own = setInk({}, "mein", [{ t: "note", x: 1, y: 1, text: "mein" }]);
  assert.equal(inkOf(mergeExtras(own, backup), "mein").length, 1, "eigene Striche gehen vor");
  assert.equal(cleanExtras({ ink: { k: [{ t: "pen", p: [[5, 5], [5, 5]] }] } }).ink, undefined, "ein Tippen ist kein Strich");
});

test("Prüfung P3-2: volle Tafel meldet es statt still zu verwerfen", async () => {
  const items = Array.from({ length: 120 }, (_, k) => ({ t: "note", x: 1, y: 1, text: `n${k}` }));
  const app = await boot({ extraDb: { "extras/l1": { ink: { [stepSig(flowLesson(), 0)]: items } } } });
  await openLesson(app);
  app.$('[data-act="ink"]').click();
  const txt = app.$('[data-act="ink-text"]');
  txt.value = "zuviel"; txt.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.match(app.doc.body.textContent, /höchstens 120/);
  assert.equal(txt.value, "zuviel", "der Text bleibt stehen");
});

test("Prüfung P3-3: auf einer Station ⏭ drücken: der nächste Schritt hat wieder nur Sätze, der Fokus bleibt in der Lektion", async () => {
  const app = await boot();
  await openLesson(app);
  const seek = app.$("#seek"); seek.focus(); seek.value = "2"; seek.dispatchEvent(new app.win.Event("change", { bubbles: true }));
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  assert.match(app.$("#seek-label").textContent, /^Satz /);
  assert.ok(app.$(".frame").contains(app.doc.activeElement));
});
test("Prüfung P3-6/7: zweiter Finger stört den Strich nicht, Abbruch verwirft ihn; Notizen sind lesbar; «Rückgängig» per Tastatur", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="ink"]').click(); app.$('[data-act="ink-pen"]').click();
  const svg = app.$("svg.board"), P = (type, x, y, id = 1) => { const e = new app.win.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }); e.pointerId = id; return e; };
  // Test-DOM ohne Layout: die Tafel ist 1 px gross, Bruchteile ergeben Tafel-Koordinaten (0.02 → 19)
  app.$("svg.board rect.ink-pad").dispatchEvent(P("pointerdown", 0.01, 0.01)); svg.dispatchEvent(P("pointermove", 0.02, 0.02)); svg.dispatchEvent(P("pointermove", 0.5, 0.5, 2)); svg.dispatchEvent(P("pointerup", 0.03, 0.03));
  await waitFor(() => inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).length === 1);
  assert.ok(inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0))[0].p.every(([x]) => x < 100), "kein Punkt vom zweiten Finger");
  app.$("svg.board rect.ink-pad").dispatchEvent(P("pointerdown", 0.01, 0.01)); svg.dispatchEvent(P("pointermove", 0.06, 0.06)); svg.dispatchEvent(P("pointercancel", 0, 0));
  await tick(30);
  assert.equal(inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).length, 1, "abgebrochener Strich zählt nicht");
  const txt = app.$('[data-act="ink-text"]'); txt.value = "Merke"; txt.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  const note = app.$("svg.board g.ink .ink-note");
  assert.ok(!note.closest("[aria-hidden='true']"), "Notiz ist für Vorleseprogramme lesbar");
  app.$('[data-act="ink-undo"]').click();
  await waitFor(() => inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).length === 1);
  assert.equal(inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0))[0].t, "pen");
});

test("Prüfung P3-4: englische Texte des Zeitreglers und der neuen Meldungen", () => {
  assert.equal(en("Ablauf 2 / 5"), "Flow 2 / 5");
  assert.equal(en("Station 2 von 5: Er landet im Host Pool."), "Station 2 of 5: Er landet im Host Pool.");
  assert.ok(en("Letzten rückgängig"));
  assert.ok(en("Auf diesem Schritt ist kein Platz mehr (höchstens 120 Striche und Notizen). Radiere zuerst etwas weg."));
  assert.ok(en("Rückgängig gemacht."));
});
