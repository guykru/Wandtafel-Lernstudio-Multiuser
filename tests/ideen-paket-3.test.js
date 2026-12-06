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

test("Zeitregler: nur bei Schritten mit Ablauf; Regler und ◀ ▶ setzen den Punkt an die Station, ohne Bewegung, und halten die Wiedergabe an", async () => {
  const app = await boot();
  await openLesson(app);
  const box = app.$(".flow-scrub");
  assert.ok(box && !box.hidden);
  assert.match(box.textContent, /Ablauf mit 2 Stationen/);
  app.$('[data-act="flow-next"]').click();
  assert.equal(app.$('[data-act="flow-scrub"]').value, "1");
  assert.ok(app.$("svg.board .flowdot.still"));
  assert.ok(app.$('svg.board [data-el="a"]').classList.contains("station"));
  assert.match(box.textContent, /Station 1 von 2 · Der Benutzer meldet sich an\./);
  const range = app.$('[data-act="flow-scrub"]'); range.value = "2"; range.dispatchEvent(new app.win.Event("input", { bubbles: true }));
  assert.ok(app.$('svg.board [data-el="b"]').classList.contains("station"));
  assert.ok(!app.$('svg.board [data-el="a"]').classList.contains("station"));
  assert.ok(!app.$('svg.board [data-el="b"]').classList.contains("hidden"), "die Station ist sichtbar");
  assert.equal(app.$$("svg.board .flowdot").length, 1);
  assert.equal(range.getAttribute("aria-valuetext"), "Station 2 von 2: Er landet im Host Pool.");
  assert.equal(app.$('[data-act="play"]').textContent, "Wiedergabe");
  app.$('[data-act="flow-prev"]').click();
  assert.equal(range.value, "1");
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  assert.ok(box.hidden, "Schritt ohne Ablauf: kein Zeitregler");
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
  app.$("svg.board rect.ink-pad").dispatchEvent(P("pointerdown", 10, 10)); svg.dispatchEvent(P("pointermove", 20, 20)); svg.dispatchEvent(P("pointermove", 30, 25)); svg.dispatchEvent(P("pointerup", 40, 30));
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
