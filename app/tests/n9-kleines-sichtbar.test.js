// Neunte Prüfung (8.12.2026), von Guy freigegebene sichtbare Kleinigkeiten:
// A8 Kalendertage überall, D9 Kopfzähler ohne Abzweigungen, E6 Poster beendet den Löschmodus, E9 Tipps-Karte nie leer.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { calendarDays } from "../src/days.js";
import { recapOf } from "../src/recap.js";
import { stateText } from "../src/practice-tiles.js";

const NOW = new Date("2026-11-28T11:00:00Z");
async function boot({ db = fakeDb(), sample = fakeSample([]), now = NOW } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => now, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $("svg.map"));
  return { win, $, $$, db };
}
function dbWith(n, settings = {}, lesson = () => ({})) {
  const db = fakeDb();
  for (let i = 0; i < n; i++) { const id = "l" + i; db.data.set("lessons/" + id, { ...sampleLesson(), id, title: "Lektion " + i, topic: "T" + i, ...lesson(i) }); db.data.set("progress/" + id, { lessonId: id, seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" }); }
  db.data.set("settings/main", { autoPlay: false, ...settings });
  return db;
}

test("A8 Kalendertage: Samstag 20 Uhr bis Dienstag 8 Uhr sind 3 Tage, für Kachel und Rückblick gleich", () => {
  const at = new Date(2026, 11, 5, 20, 0), now = new Date(2026, 11, 8, 8, 0);
  assert.equal(calendarDays(at, now), 3);
  assert.equal(calendarDays(new Date(2026, 11, 8, 0, 1), new Date(2026, 11, 8, 23, 59)), 0);
  assert.equal(calendarDays(new Date(2026, 11, 7, 23, 59), new Date(2026, 11, 8, 0, 1)), 1);
  assert.match(stateText({ at: at.toISOString() }, now), /vor 3 Tagen/);
  const info = recapOf({ lastVisit: at.toISOString(), seen: new Set([0]), steps: [1, 2, 3], now });
  assert.equal(info?.days, 3, "der Rückblick zählt wie die Kachel");
  assert.equal(recapOf({ lastVisit: new Date(2026, 11, 8, 23, 0).toISOString(), seen: new Set([0]), steps: [1, 2, 3], now: new Date(2026, 11, 9, 1, 0) }), null, "zwei Stunden über Mitternacht sind erst 1 Tag");
});

test("A8 Sicherungs-Hinweis zählt Kalendertage in Ortszeit", async () => {
  const last = new Date(2026, 10, 10, 20, 0), now = new Date(2026, 10, 28, 8, 0); // 18 Kalendertage, 17,5 mal 24 Stunden
  const { $ } = await boot({ db: dbWith(3, { lastBackup: last.toISOString() }), now });
  await waitFor(() => $("#backup-hint") && !$("#backup-hint").hidden);
  assert.match($("#backup-hint").textContent, /ist 18 Tage her/);
});

test("D9 Kopf der Lektion zählt Schritte ohne Abzweigungen wie der Schrittzähler", async () => {
  const l = sampleLesson(); l.steps = l.steps.slice(0, 3);
  l.steps.splice(1, 0, { ...l.steps[0], title: "Antwort", branch: { question: "Warum?", id: "q1" } });
  const { $, win } = await boot({ db: dbWith(1, {}, () => ({ steps: l.steps })) });
  await waitFor(() => $("svg.map .node"));
  $("svg.map .node").dispatchEvent(new win.MouseEvent("click", { bubbles: true })); // Lektion über die Wandtafel öffnen
  await waitFor(() => $("#lesson-plan"));
  assert.match($("#lesson-plan").textContent, /^3 Schritte/);
});

test("E6 Poster öffnen beendet den Löschmodus und leert die Auswahl", async () => {
  const { $, $$, win } = await boot({ db: dbWith(3) });
  $('[data-act="tidy"]').click(); await waitFor(() => $('[data-act="tidy"]').getAttribute("aria-pressed") === "true");
  $$("svg.map .node")[0].dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('#map-delete-box [data-act="delete-picked"]'));
  $('[data-act="poster"]').click();
  await waitFor(() => $("#poster").hidden === false);
  await waitFor(() => $('[data-act="tidy"]').getAttribute("aria-pressed") === "false" && !$('#map-delete-box [data-act="delete-picked"]'));
  assert.equal($('[data-act="tidy"]').textContent, "Lektionen löschen");
  assert.equal($('[data-act="tidy"]').closest(".tidy-row").querySelector(".meta").hidden, true, "Hinweis zum Löschmodus weg");
});

test("E9 Tipps-Karte ohne Tipps und ohne KI-Zugriff ist verborgen; mit Zugriff bleibt sie", async () => {
  const off = await boot({ db: dbWith(2), sample: null });
  await waitFor(() => off.$("svg.map .node"));
  await waitFor(() => off.$("#tips").hidden === true);
  const on = await boot({ db: dbWith(2) });
  await waitFor(() => on.$("svg.map .node"));
  assert.equal(on.$("#tips").hidden, false, "mit KI-Zugriff steht «Neue Tipps» da");
});
