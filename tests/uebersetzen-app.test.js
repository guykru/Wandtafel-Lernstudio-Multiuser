// Lektionen übersetzen in der App (6.12.2026): Hinweis, Menü «Mehr», «Deutsch behalten», Einstellungen «Alle übersetzen».
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { cardKey } from "../src/review.js";

const startApp = (o) => startStepwise(startAppRaw, o);
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T11:00:00Z");
async function boot(caps) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
// Übersetzt jeden Text mit «EN:» davor; zählt die Aufrufe. hold: Promise, auf das jeder Aufruf wartet.
function translator({ hold } = {}) {
  const fn = async (input) => {
    fn.calls.push(input);
    if (hold) await hold;
    const t = JSON.parse(input.slice(input.indexOf("<<<TEXTE") + 8, input.indexOf("TEXTE>>>")));
    return { text: JSON.stringify({ t: t.map((x) => `EN:${x}`) }) };
  };
  fn.calls = [];
  return fn;
}
function db2({ language = "en", extra = {} } = {}) {
  const db = fakeDb();
  db.data.set("settings/main", { language, uiLanguage: "de", lastBackup: "2026-12-05" });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de", ...extra });
  return db;
}
const open1 = async ($, win) => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => win.location.hash === "#lektion" && $('[data-act="regenerate"]')); await tick(20); };

test("Hinweis in einer deutschen Lektion bei Englisch für neue Lektionen; Übersetzen speichert und behält den Kartenstand", async () => {
  const db = db2(), sample = translator();
  const key = cardKey(sampleLesson().cards[0]);
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-05", cards: { [key]: { box: 3, due: "2026-12-20T00:00:00.000Z" } } });
  const { $, win } = await boot({ db, sample });
  await open1($, win);
  assert.ok($("#translate-hint"), "Hinweis da");
  assert.match($("#translate-hint p").textContent, /Diese Lektion ist auf Deutsch/);
  assert.ok($('#lesson-more [data-act="translate"]'), "Eintrag im Menü «Mehr»");
  $('[data-act="translate-hint"]').click();
  await waitFor(() => db.data.get("lessons/l1").language === "en");
  const saved = db.data.get("lessons/l1");
  assert.equal(saved.title, "EN:Azure Virtual Desktop");
  assert.equal(saved.steps[0].lines[0].language, "en");
  assert.equal(sample.calls.length, 1);
  const p = db.data.get("progress/l1");
  assert.ok([0, 1].every((i) => p.seen.includes(i)), "Fortschritt bleibt");
  const newKey = cardKey(saved.cards[0]);
  assert.notEqual(newKey, key);
  assert.equal(p.cards[newKey]?.box, 3, "Kartenstand zieht mit");
  assert.ok(!p.cards[key], "alter Schlüssel weg");
  await waitFor(() => $(".frame h2")?.textContent === "EN:Azure Virtual Desktop");
  assert.equal($("#translate-hint"), null, "kein Hinweis mehr");
});

test("«Deutsch behalten» merkt sich die Lektion; ohne Englisch kein Hinweis", async () => {
  const db = db2(), sample = translator();
  const { $, win } = await boot({ db, sample });
  await open1($, win);
  $('[data-act="translate-keep"]').click();
  await waitFor(() => (db.data.get("settings/main").keepLang ?? []).includes("l1"));
  assert.equal($("#translate-hint"), null);
  $('a[href="#karte"]').click(); await tick(30);
  await open1($, win);
  assert.equal($("#translate-hint"), null, "bleibt weg");
  assert.ok($('#lesson-more [data-act="translate"]'), "im Menü weiterhin möglich");
  assert.equal(sample.calls.length, 0);
  const de = db2({ language: "de" });
  const b = await boot({ db: de, sample });
  await open1(b.$, b.win);
  assert.equal(b.$("#translate-hint"), null, "deutsche Lektion bei Deutsch: kein Hinweis");
});

test("wartender Auftrag oder Änderung unterwegs: nichts gespeichert, Meldung", async () => {
  const db = db2();
  db.data.set("queue/q1", { id: "q1", type: "research", status: "open", lessonId: "l1", topic: "AVD", language: "de", createdAt: "2026-12-06T10:00:00Z" });
  const sample = translator();
  const { $, win } = await boot({ db, sample });
  await open1($, win);
  $('#lesson-more [data-act="translate"]').click();
  await waitFor(() => /wartet ein Auftrag/.test($("#msg, .msg[role=status], [role=status]")?.textContent ?? "") || [...win.document.querySelectorAll("[role=status]")].some((e) => /wartet ein Auftrag/.test(e.textContent)));
  assert.equal(db.data.get("lessons/l1").language, "de"); assert.equal(sample.calls.length, 0);

  let release; const hold = new Promise((r) => { release = r; });
  const db3 = db2(), s3 = translator({ hold });
  const c = await boot({ db: db3, sample: s3 });
  await open1(c.$, c.win);
  c.$('[data-act="translate-hint"]').click();
  await waitFor(() => s3.calls.length === 1);
  db3.data.set("lessons/l1", { ...db3.data.get("lessons/l1"), steps: db3.data.get("lessons/l1").steps.slice(0, 3) }); // anderes Fenster
  release();
  await waitFor(() => [...c.win.document.querySelectorAll("[role=status]")].some((e) => /inzwischen geändert/.test(e.textContent)));
  assert.equal(db3.data.get("lessons/l1").language, "de");
});

test("Einstellungen: alle Lektionen in die Sprache neuer Lektionen übersetzen", async () => {
  const db = db2();
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Scaling Plan", topic: "Scaling Plan", language: "de" });
  db.data.set("lessons/l3", { ...sampleLesson(), id: "l3", title: "Already", topic: "Already", language: "en" });
  const sample = translator();
  const { $, win } = await boot({ db, sample });
  win.location.hash = "#profil";
  await waitFor(() => $('[data-act="translate-all"]'));
  assert.match($("#translate-all").textContent, /2 Lektionen sind auf Deutsch, neue Lektionen entstehen auf Englisch\./);
  assert.equal($('[data-act="translate-all"]').textContent, "2 Lektionen auf Englisch übersetzen");
  $('[data-act="translate-all"]').click();
  await waitFor(() => /Fertig: 2 Lektionen übersetzt\./.test($("#translate-all").textContent));
  assert.equal(sample.calls.length, 2);
  for (const id of ["l1", "l2"]) assert.equal(db.data.get(`lessons/${id}`).language, "en");
  assert.equal(db.data.get("lessons/l3").title, "Already");
  assert.match($("#translate-all").textContent, /Alle Lektionen sind auf Englisch\./);
});

test("Einstellungen: ohne fremdsprachige Lektionen kein Kasten", async () => {
  const db = db2({ language: "de" });
  const { $, win } = await boot({ db, sample: translator() });
  win.location.hash = "#profil";
  await waitFor(() => $("#set-tech"));
  assert.equal($("#translate-all").hidden, true);
});

test("Einstellungen: am Limit hört «Alle übersetzen» auf und sagt es", async () => {
  const db = db2();
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Scaling Plan", topic: "Scaling Plan", language: "de" });
  const sample = async () => { sample.n = (sample.n ?? 0) + 1; throw { code: "rate_limited" }; };
  const { $, win } = await boot({ db, sample });
  win.location.hash = "#profil";
  await waitFor(() => $('[data-act="translate-all"]'));
  $('[data-act="translate-all"]').click();
  await waitFor(() => /Fertig: 0 Lektionen übersetzt\. 1 Lektion nicht: Claude hat gerade sein Limit erreicht/.test($("#translate-all").textContent));
  assert.equal(sample.n, 1, "kein zweiter Versuch");
  assert.equal(db.data.get("lessons/l1").language, "de");
});
