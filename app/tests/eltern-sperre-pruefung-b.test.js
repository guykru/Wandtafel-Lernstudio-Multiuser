// Unabhängige Prüfung der Eltern-Sperre (9.12.2026), Teil B: Ruhe-Regeln im CSS, Start ohne lesbare Einstellungen,
// KI-Aufruf im gesperrten Zustand, Sicherung und Lernstand «Kind».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { createStore, DEFAULT_SETTINGS } from "../src/store.js";
import { makeLock } from "../src/kids-lock.js";
import { zoomPart, zoomBusy } from "../src/zoom-in.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const CSS = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const NOW = () => new Date("2026-12-09T10:00:00.000Z");
const L = (id, audience) => ({ ...sampleLesson(), id, ...(audience ? { audience } : {}) });
const D = (b) => ({ box: b, due: "2026-12-20T10:00:00.000Z" });
const KEY = "wandtafel.kidsLock";
let LOCK = null;
const lockFields = async () => (LOCK ??= await makeLock("1234"));

test("CSS: keine geleerten Regeln; die Regeln, die Bewegung abschalten, stehen wieder (PR 233 hatte sie geleert)", () => {
  assert.doesNotMatch(CSS, /\{\s*\}/, "kein leerer Regelblock in styles.css");
  const must = [
    "@media (prefers-reduced-motion: reduce) { .demo .switch .knob, .demo .switch .knob::after { transition: none; } }",
    "svg.board .flowdot.still { transition: none; }",
    "@media (prefers-reduced-motion: reduce) { svg.board .pointer, svg.board .flowdot { transition: none; } }",
    ":root.no-anim-swap svg.board .gone { transition: none; }",
    "svg.board .gone { transition: none; } }",
    "svg.board .gone.now { transition: none; }",
    "svg.board .flowdot { animation: none; transition: none; } svg.map .node .trash { transition: none; } }",
    "#usage .usage-range button { border: 0; border-radius: 0; padding: 4px 12px; font-size: 14px; min-height: 0; transition: none; }",
    ":root.narr-calm .demo .switch .knob, :root.narr-calm .demo .switch .knob::after { transition: none; }",
  ];
  for (const rule of must) assert.ok(CSS.includes(rule), rule);
});

test("CSS der Sperre: Platz für die Meldung, «Wo bin ich?» und Entwurfsleiste verborgen, Pause ohne Hover, keine Übergänge", () => {
  const lockCss = CSS.slice(CSS.indexOf("/* Eltern-Sperre des Kinder-Modus"));
  assert.doesNotMatch(lockCss, /\.lock-msg:empty\s*\{[^}]*min-height:\s*0/, "die Meldung behält ihren Platz: das Tastenfeld springt nicht");
  const hide = lockCss.split("\n").find((l) => l.includes(":root.kids-locked #view > .frame:not(.lock-page):not(.pico) :is("));
  assert.ok(hide.includes(".where-mini") && hide.includes("#draft-bar") && !hide.includes(".where-box"));
  assert.match(lockCss, /:root\.kids-locked[^{]*button\.term[^{]*\{[^}]*cursor: text[^}]*border-bottom: 0/);
  assert.match(lockCss, /\.lock-pad button\[aria-disabled="true"\]:hover/);
  assert.match(lockCss, /\.pin-field \{[^}]*-webkit-text-security: disc/);
  assert.match(lockCss, /@media[^{]*height <= 600px[^{]*\{[^}]*\.lock-key/);
  assert.doesNotMatch(lockCss, /transition:(?!\s*none)|animation:(?!\s*none)/, "keine Übergänge in den Regeln der Sperre");
});

async function start({ settings, failSettings = false, flag = null, hash = "" } = {}) {
  const db = fakeDb();
  db.data.set("lessons/s", { ...sampleLesson(), id: "s", title: "Schmetterling", audience: "kids" });
  if (settings) db.data.set("settings/main", { autoPlay: false, voice: "off", ...settings });
  if (failSettings) { const orig = db.doc.bind(db); db.doc = (p) => { const r = orig(p); if (p === "settings/main") r.get = async () => { throw { code: "unavailable" }; }; return r; }; }
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" });
  if (flag !== null) win.localStorage.setItem(KEY, flag);
  if (hash) win.location.hash = hash;
  const sample = fakeSample([]);
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  return { win, db, sample, $: (s) => win.document.querySelector(s) };
}

test("Start: Einstellungen nicht lesbar und auf dem Gerät galt die Sperre → Seite «noch einmal versuchen» statt der App der Erwachsenen", async () => {
  const a = await start({ settings: { kidsOn: true, purpose: "kids", kidsAge: "6-8", ...(await lockFields()) }, failSettings: true, flag: "1", hash: "#profil" });
  await waitFor(() => a.$("#load-failed")); const page = a.$("#load-failed");
  assert.match(page.textContent, /Die Einstellungen konnten nicht geladen werden\./);
  assert.equal(a.$("#load-failed button").textContent, "Noch einmal versuchen");
  assert.equal(a.$("#purpose"), null, "kein Modus-Schalter");
  assert.equal(a.$("#set-kids-lock-row"), null, "keine Einstellungen");
  assert.equal(a.win.localStorage.getItem(KEY), "1", "der Merker bleibt");
  for (const t of ["Die Einstellungen konnten nicht geladen werden.", "Noch einmal versuchen", page.querySelector("p").textContent]) assert.notEqual(lookup(EN, EN_PATTERNS, t), null, `englisch: ${t}`);
});

test("Start: ohne Merker bleibt es wie bisher (Standardwerte für diese Sitzung)", async () => {
  const a = await start({ settings: { kidsOn: true, purpose: "kids", kidsAge: "6-8" }, failSettings: true });
  await waitFor(() => a.$("#purpose"));
  assert.equal(a.$("#load-failed"), null);
});

test("Merker je Gerät: gesetzt, wenn die gelesenen Einstellungen eine Sperre tragen; gelöscht, wenn nicht", async () => {
  const a = await start({ settings: { kidsOn: true, purpose: "kids", kidsAge: "6-8", ...(await lockFields()) } });
  await waitFor(() => a.win.localStorage.getItem(KEY) === "de"); // der Wert trägt die Sprache der Oberfläche
  const b = await start({ settings: { kidsOn: true, purpose: "kids", kidsAge: "6-8" }, flag: "1" });
  await waitFor(() => b.win.localStorage.getItem(KEY) === null);
  const c = await start({ settings: { kidsOn: true, purpose: "kids", kidsAge: "12-18", ...(await lockFields()) }, flag: "1" }); // 12–18: keine Sperre
  await waitFor(() => c.win.localStorage.getItem(KEY) === null);
});

test("Gesperrt: «Hineinschauen» (Doppelklick auf einen Kasten) ruft die KI nicht auf", async () => {
  const a = await start({ settings: { kidsOn: true, purpose: "kids", kidsAge: "9-12", ...(await lockFields()) } });
  await waitFor(() => a.$('[data-act="pico-teach"]')); a.$('[data-act="pico-teach"]').click();
  await waitFor(() => a.$("svg.board .el-box[data-el]")); const box = a.$("svg.board .el-box[data-el]");
  assert.ok(a.win.document.documentElement.classList.contains("kids-locked"));
  const before = a.sample.calls.length;
  box.dispatchEvent(new a.win.MouseEvent("dblclick", { bubbles: true, cancelable: true }));
  assert.equal(zoomBusy.size, 0, "kein Aufruf begonnen (zoom() merkt sich die Lektion sofort)");
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  assert.equal(a.sample.calls.length, before, "kein KI-Aufruf");
  assert.equal(a.$("#draft-bar"), null);
  // Gegenprobe ohne Sperre: derselbe Doppelklick fragt die KI
  const b = await start({ settings: { kidsOn: true, purpose: "kids", kidsAge: "9-12" } });
  await waitFor(() => b.$('[data-act="pico-teach"]')); b.$('[data-act="pico-teach"]').click();
  await waitFor(() => b.$("svg.board .el-box[data-el]"));
  b.$("svg.board .el-box[data-el]").dispatchEvent(new b.win.MouseEvent("dblclick", { bubbles: true, cancelable: true }));
  await waitFor(() => b.sample.calls.length > 0);
});

test("Kopfzeile: gesperrt, noch bevor die Lektionen geladen sind", async () => {
  const db = fakeDb(); let open; const gate = new Promise((r) => { open = r; });
  db.data.set("lessons/s", { ...sampleLesson(), id: "s", title: "Schmetterling", audience: "kids" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", kidsOn: true, purpose: "kids", kidsAge: "6-8", ...(await lockFields()) });
  const coll = db.collection.bind(db); db.collection = (name) => { const c = coll(name); if (name !== "lessons") return c; const get = c.get.bind(c); return { ...c, get: async () => { await gate; return get(); } }; };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" });
  const started = startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await waitFor(() => win.document.querySelector("#lock-bar"));
  assert.ok(win.document.documentElement.classList.contains("kids-locked"), "gesperrt, während die Lektionen noch laden");
  assert.equal(win.document.querySelector("#lock-bar").hidden, false);
  assert.equal(win.document.querySelector(".pico-page"), null, "die Ansicht steht noch nicht");
  open(); await started;
  assert.ok(readFileSync(new URL("../src/app.js", import.meta.url), "utf8").split("\n").length < 450, "app.js bleibt unter 450 Zeilen");
});

test("Wächter in zoom(): gesperrt beginnt kein KI-Aufruf, auch wenn ein Weg am Filter der Sperre vorbeiführte", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" }), doc = win.document;
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"); doc.body.appendChild(svg);
  const said = [], sample = async () => ({ text: "" });
  const part = () => zoomPart({ h: () => doc.createElement("button"), sample, doc, profile: () => "", languageOf: () => "de", clearMode: () => false, messageOf: (e) => String(e), onLesson: () => {} },
    { id: "z", draft: null }, { steps: [{ image: "x" }] }, { svg, say: (t) => said.push(t), index: () => 0, pause: () => {}, ok: () => true, show: () => {}, topicOf: () => "Kasten" });
  doc.documentElement.classList.add("kids-locked");
  part().zoom("Kasten");
  assert.deepEqual(said, [], "gesperrt: zoom() kehrt sofort zurück"); assert.equal(zoomBusy.size, 0);
  doc.documentElement.classList.remove("kids-locked");
  part().zoom("Kasten");
  assert.equal(said.length, 1, "Gegenprobe ohne Sperre: zoom() läuft bis zu seiner ersten Meldung");
});

test("Sicherung: alte Datei ohne Kinder-Stand bringt Picos Stand zurück (cards → kidsCards), auch nach der Übernahme", async () => {
  const db = fakeDb(), s = createStore(db, { now: NOW });
  db.data.set("settings/main", { ...DEFAULT_SETTINGS, kidsOn: true, kidsMoved: true });
  const old = { app: "wandtafel-lernstudio", version: 2, lessons: [L("k", "kids"), L("a")], settings: { kidsOn: true, kidsAge: "6-8" },
    progress: [{ lessonId: "k", seen: [0], cards: { c_0000000a: D(4), c_0000000b: D(3) } }, { lessonId: "a", seen: [0], cards: { c_0000000a: D(2) } }] };
  await s.importAll(old);
  assert.deepEqual(Object.keys(db.data.get("progress/k").kidsCards), ["c_0000000a", "c_0000000b"]);
  assert.equal(db.data.get("progress/k").kidsCards.c_0000000a.box, 4);
  assert.equal(db.data.get("progress/a").kidsCards, undefined, "Lektionen für Erwachsene werden nicht kopiert");
  assert.equal(db.data.get("progress/a").cards.c_0000000a.box, 2);
});

test("Sicherung: neue Datei (kidsMoved: true oder eigener Kinder-Stand) und ein vorhandener Kinder-Stand lösen keine Kopie aus", async () => {
  const dump = (settings, pr) => ({ app: "wandtafel-lernstudio", version: 2, lessons: [L("k", "kids")], settings, progress: [{ lessonId: "k", seen: [0], cards: { c_0000000a: D(4) }, ...pr }] });
  { const db = fakeDb(), s = createStore(db, { now: NOW }); await s.importAll(dump({ kidsMoved: true }, {})); assert.deepEqual(db.data.get("progress/k").kidsCards, {}, "keine Kopie; der leere Merker hält fest, dass auch später nichts übernommen wird"); }
  { const db = fakeDb(), s = createStore(db, { now: NOW }); await s.importAll(dump({}, { kidsCards: { c_0000000b: D(1) } })); assert.deepEqual(Object.keys(db.data.get("progress/k").kidsCards), ["c_0000000b"]); }
  { const db = fakeDb(), s = createStore(db, { now: NOW }); db.data.set("progress/k", { lessonId: "k", seen: [], kidsCards: { c_0000000c: D(2) } }); await s.importAll(dump({}, {})); assert.deepEqual(Object.keys(db.data.get("progress/k").kidsCards), ["c_0000000c"]); }
});

test("Sicherung: «Lernstand des Kindes gelöscht» bleibt gelöscht; kidsMoved kommt nie aus der Datei", async () => {
  for (const withProgress of [true, false]) {
    const db = fakeDb(), s = createStore(db, { now: NOW });
    db.data.set("settings/main", { ...DEFAULT_SETTINGS, kidsOn: true, kidsMoved: true });
    db.data.set("lessons/k", L("k", "kids"));
    db.data.set("progress/k", { lessonId: "k", seen: [0], cards: { c_0000000a: D(4) }, kidsCards: {} }); // gelöscht: leerer Merker
    await s.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [L("k", "kids")], settings: { kidsMoved: false },
      progress: withProgress ? [{ lessonId: "k", seen: [0], cards: { c_0000000a: D(4) } }] : [] });
    assert.deepEqual(db.data.get("progress/k").kidsCards, {}, `der Merker bleibt (${withProgress ? "mit" : "ohne"} Fortschritt in der Datei)`);
    assert.equal(db.data.get("settings/main").kidsMoved, true);
    assert.equal(await s.adoptKidsCards(["k"]), 0, "nichts wird erneut übernommen");
  }
  const db = fakeDb(), s = createStore(db, { now: NOW });
  await s.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [L("k", "kids")], settings: { kidsMoved: true }, progress: [] });
  assert.equal(db.data.get("settings/main").kidsMoved, false, "eine Datei unterdrückt die Übernahme hier nicht");
});

test("Sicherung: bei gesetzter Sperre schaltet eine Datei weder den eigenen Lernstand aus noch alle Lektionen frei", async () => {
  const file = { app: "wandtafel-lernstudio", version: 2, lessons: [L("k", "kids")], settings: { kidsOwn: false, kidsAllLessons: true }, progress: [] };
  const db = fakeDb(), s = createStore(db, { now: NOW });
  db.data.set("settings/main", { ...DEFAULT_SETTINGS, kidsOn: true, kidsAge: "6-8", ...(await lockFields()) });
  await s.importAll(file);
  assert.equal(db.data.get("settings/main").kidsOwn, true); assert.equal(db.data.get("settings/main").kidsAllLessons, false);
  const db2 = fakeDb(), s2 = createStore(db2, { now: NOW }); // ohne Sperre wie bisher
  await s2.importAll(file);
  assert.equal(db2.data.get("settings/main").kidsOwn, false); assert.equal(db2.data.get("settings/main").kidsAllLessons, true);
});

test("Ohne Datenbank-Sperre: eine Antwort des Kindes braucht gleich viele Schreibvorgänge wie eine der Erwachsenen", async () => {
  const writes = async (kid) => {
    const db = fakeDb(); const orig = db.doc.bind(db); db.doc = (p) => { const r = orig(p); delete r.acquire; return r; };
    const s = createStore(db, { now: NOW });
    db.data.set("progress/k", { lessonId: "k", seen: [], cards: { c_0000000a: D(1) }, kidsCards: { c_0000000a: D(1) } });
    const w = db.writes; await s.rateCard("k", "c_0000000b", true, kid ? { kid: true } : undefined);
    assert.ok(db.data.get("progress/k")[kid ? "kidsCards" : "cards"].c_0000000b);
    return db.writes - w;
  };
  assert.equal(await writes(true), await writes(false));
});

// ---------- Nachprüfung (9.12.2026) ----------
test("Nachprüfung 1: «gelöscht» bleibt auch in einer frischen Datenbank gelöscht (Merker aus der Datei, kidsMoved: true in der Datei)", async () => {
  // Gerät A: Stand übernommen, dann gelöscht, dann gesichert. In der Datei: kidsCards {} bzw. gar kein Kinder-Stand, kidsMoved: true.
  for (const pr of [{ kidsCards: {} }, {}]) {
    const db = fakeDb(), s = createStore(db, { now: NOW });
    await s.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [L("k", "kids"), L("a")], settings: { kidsOn: true, kidsMoved: true },
      progress: [{ lessonId: "k", seen: [0], cards: { c_0000000a: D(4) }, ...pr }, { lessonId: "a", seen: [0], cards: { c_0000000a: D(2) } }] });
    assert.deepEqual(db.data.get("progress/k").kidsCards, {}, "leerer Merker in der frischen Datenbank");
    assert.equal(db.data.get("progress/k").cards.c_0000000a.box, 4, "die Karteikarten der Erwachsenen bleiben");
    assert.equal(db.data.get("progress/a").kidsCards, undefined, "Lektionen für Erwachsene bekommen keinen Merker");
    assert.equal(db.data.get("settings/main").kidsMoved, false, "kidsMoved kommt weiter nie aus der Datei");
    assert.equal(await s.adoptKidsCards(["k"]), 0, "die Übernahme kopiert den Stand der Erwachsenen nicht wieder hinein");
    assert.deepEqual(db.data.get("progress/k").kidsCards, {});
  }
  // ein eigener Kinder-Stand hier gewinnt gegen den Merker aus der Datei
  const db = fakeDb(), s = createStore(db, { now: NOW });
  db.data.set("progress/k", { lessonId: "k", seen: [], kidsCards: { c_0000000c: D(2) } });
  await s.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [L("k", "kids")], settings: { kidsMoved: true }, progress: [{ lessonId: "k", seen: [0], kidsCards: {} }] });
  assert.deepEqual(Object.keys(db.data.get("progress/k").kidsCards), ["c_0000000c"]);
});

test("Nachprüfung 10: Datei mit gemeinsamem Lernstand (kidsOwn: false) legt beim Einlesen keine Kopie kidsCards an", async () => {
  const db = fakeDb(), s = createStore(db, { now: NOW });
  await s.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [L("k", "kids")], settings: { kidsOwn: false }, progress: [{ lessonId: "k", seen: [0], cards: { c_0000000a: D(4) } }] });
  assert.equal(db.data.get("progress/k").kidsCards, undefined);
  assert.equal(db.data.get("progress/k").cards.c_0000000a.box, 4);
});

test("Nachprüfung 4: fehlt die Datenbank ganz und steht der Merker, sagt die Seite das (statt «Prüfe die Verbindung»)", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" });
  win.localStorage.setItem(KEY, "de");
  await startApp({ claude: { use: async () => null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await waitFor(() => win.document.querySelector("#load-failed"));
  const text = win.document.querySelector("#load-failed p").textContent;
  assert.match(text, /Hier fehlt die Datenbank der App\./); assert.doesNotMatch(text, /Verbindung/);
  assert.notEqual(lookup(EN, EN_PATTERNS, text), null, "englisch vorhanden");
});

test("Nachprüfung 5: der Merker trägt die Sprache; mit «en» steht die Seite englisch da, der alte Wert «1» gilt weiter (deutsch)", async () => {
  const lock = { kidsOn: true, purpose: "kids", kidsAge: "6-8", ...(await lockFields()) };
  const a = await start({ settings: { ...lock, uiLanguage: "en" } });
  await waitFor(() => a.win.localStorage.getItem(KEY) === "en");
  const b = await start({ settings: lock, failSettings: true, flag: "en" });
  await waitFor(() => b.$("#load-failed h2")?.textContent === "The settings could not be loaded.");
  assert.equal(b.$("#load-failed button").textContent, "Try again");
  assert.equal(b.$("#load-failed p").textContent, "Check the connection and try again.");
  assert.equal(b.win.document.documentElement.lang, "en");
  const c = await start({ settings: lock, failSettings: true, flag: "1" });
  await waitFor(() => c.$("#load-failed"));
  assert.equal(c.$("#load-failed h2").textContent, "Die Einstellungen konnten nicht geladen werden.");
});
