// Das Suchfeld wird zur Lektions-Eingabe (Guy, 19.12.2026): kein zweites Feld unter der Suche, Etikett «Neue Lektion ✕»,
// Länge und Quellen in einer Zeile darunter; eine Quelle reicht, das Thema ist dann freiwillig.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

async function boot(settings = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-19T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const q = (s) => win.document.querySelector(s), all = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => q("#map-search"));
  return { win, q, all, doc: win.document };
}
const type = (win, el, v) => { el.value = v; el.dispatchEvent(new win.Event("input", { bubbles: true })); };
const key = (win, el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
const startNew = ({ q, all }) => { q("#map-search").focus(); all("#map-suggest li")[0].click(); };
const wrapHidden = (q) => q("#map-search").closest(".search-wrap").hidden;

test("Kompakt: die Eingabe steht an der Stelle der Suche; die Suche ist solange verborgen", async () => {
  const app = await boot(), { q } = app;
  assert.equal(q("#new-form").hidden, true);
  assert.equal(wrapHidden(q), false);
  startNew(app);
  assert.equal(q("#new-form").hidden, false);
  assert.ok(q(".maptools #new-form"), "die Eingabe sitzt in der Werkzeugzeile");
  assert.equal(q("#new-form").previousElementSibling, q("#map-search").closest(".search-wrap"), "gleich nach dem Platz der Suche");
  assert.equal(wrapHidden(q), true, "kein zweites Feld: die Suche weicht");
});
test("Etikett «Neue Lektion ✕» schliesst die Eingabe; die Suche kommt zurück und hat den Fokus", async () => {
  const app = await boot(), { q, doc } = app;
  startNew(app);
  const tag = q('#new-form [data-act="new-close"]');
  assert.ok(tag, "Etikett vorhanden");
  assert.match(tag.textContent, /Neue Lektion/);
  assert.equal(tag.getAttribute("aria-label"), "Neue Lektion schliessen");
  tag.click();
  assert.equal(q("#new-form").hidden, true);
  assert.equal(wrapHidden(q), false);
  assert.equal(doc.activeElement, q("#map-search"));
});
test("Escape im Themenfeld: ebenso zurück zur Suche", async () => {
  const app = await boot(), { q, win, doc } = app;
  startNew(app);
  key(win, q("#new-topic"), "Escape");
  assert.equal(wrapHidden(q), false);
  assert.equal(doc.activeElement, q("#map-search"));
});
test("Länge und Quellen in einer Zeile unter dem Feld; im Feld nur Etikett, Thema und Knopf", async () => {
  const app = await boot(), { q } = app;
  startNew(app);
  assert.ok(q("#new-form .new-opts > #new-length"), "Länge in der Zeile der Quellen");
  assert.ok(q("#new-form .new-opts > .sources"), "Quellen in derselben Zeile");
  assert.equal(q(".sources #new-length"), null, "die Länge gehört nicht zur Gruppe «Lektion aus einer Quelle»");
  const row = q("#new-form > .row");
  const kids = [...row.children];
  assert.equal(kids.length, 3);
  assert.equal(kids[0].getAttribute("data-act"), "new-close");
  assert.equal(kids[1], q("#new-topic"));
  assert.equal(kids[2].getAttribute("type"), "submit");
});
test("Ohne Thema und ohne Quelle wirkt «Lektion erstellen» ruhend; Thema oder Quelle machen ihn aktiv, das Thema wird mit Quelle freiwillig", async () => {
  const app = await boot(), { q, win } = app;
  startNew(app);
  const go = q('#new-form button[type="submit"]');
  assert.ok(go.classList.contains("idle"), "ruhend");
  assert.match(q("#new-topic").placeholder, /^Thema eingeben/);
  type(win, q("#new-topic"), "Vulkane");
  assert.equal(go.classList.contains("idle"), false);
  type(win, q("#new-topic"), "");
  q('[data-act="source"][data-source="url"]').click();
  type(win, q("#new-url"), "https://example.org/a");
  assert.equal(go.classList.contains("idle"), false, "eine Quelle reicht");
  assert.equal(q("#new-topic").placeholder, "Thema (freiwillig)");
  type(win, q("#new-url"), "");
  assert.ok(go.classList.contains("idle"));
});
test("Ausführlicher Kopf bleibt wie bisher: Eingabe offen über der Werkzeugzeile, ohne Etikett", async () => {
  const { q } = await boot({ mapHeader: "full" });
  assert.equal(q("#new-form").hidden, false);
  assert.equal(q(".maptools #new-form"), null);
  assert.equal(q('[data-act="new-close"]'), null);
  assert.equal(q("#map-search").closest(".search-wrap").hidden, false);
});
