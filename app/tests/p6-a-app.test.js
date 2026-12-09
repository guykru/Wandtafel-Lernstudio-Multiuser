// Sechste Prüfung (6.12.2026), Bereich A: Rückblick, Anders erklären, Cmd+K in der App.
import test from "node:test";
import assert from "node:assert/strict";
const { startApp } = await import("../src/app.js");
const { makeDom } = await import("./dom.js");
const { fakeDb, noWait } = await import("./fakes.js");
const { sampleLesson, waitFor } = await import("./helpers.js");
const { findActions, ACTIONS } = await import("../src/quick-open.js");

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
const OTHER = JSON.stringify({ steps: [{ title: "Wie ein Hotel", scene: { elements: [{ type: "box", id: "h", col: 0, row: 0, label: "Hotel" }, { type: "box", id: "z", col: 2, row: 0, label: "Zimmer" }] },
  lines: [{ text: "Der Host Pool ist wie ein Hotel.", reveal: ["h"] }, { text: "Jedes Zimmer ist ein Host.", reveal: ["z"] }] }] });

async function boot({ extraDb = {}, hash = "", sample = null, before = () => {}, lesson = sampleLesson() } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...lesson, id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" + hash });
  before(win);
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}
async function openLesson(app, id = "l1") {
  if (!app.$("svg.map")) { app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map")); }
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(20);
}
// Claude-Attrappe, deren Antwort der Test freigibt
function slowSample() { const fn = (input) => new Promise((resolve) => { fn.calls.push(input); fn.release.push(() => resolve({ text: OTHER, truncated: false })); }); fn.calls = []; fn.release = []; return fn; }
const OLD = { "progress/l1": { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-01T08:00:00.000Z" } };

test("A1 Rückblick: erscheint auch, wenn die App nach der Pause direkt in der Lektion startet (#lektion, zuletzt offene Lektion)", async () => {
  const viaMap = await boot({ extraDb: OLD }); await openLesson(viaMap);
  assert.ok(viaMap.$("#recap"), "Kontrolle: über die Wandtafel erscheint der Rückblick");
  const app = await boot({ extraDb: OLD, hash: "#lektion", before: (win) => win.localStorage.setItem("wandtafel.lesson", "l1") });
  await waitFor(() => app.$('[data-act="play"]'));
  assert.ok(app.$("#recap"), "beim Start in #lektion fehlt der Rückblick (state.current ohne lastVisit, app.js:429)");
});

test("A2 Anders erklären: eine inzwischen getippte Frage geht nicht verloren, wenn der Entwurf ankommt", async () => {
  const sample = slowSample(), app = await boot({ sample }); await openLesson(app);
  app.$('[data-act="other-simple"]').click();
  await waitFor(() => sample.calls.length === 1);
  const ask = app.$("#ask-input") ?? app.$('#panel-ask textarea, #panel-ask input[type="text"], #panel-ask input:not([type])');
  assert.ok(ask, "Kontrolle: Fragefeld gefunden");
  ask.focus(); ask.value = "Was passiert bei einem Ausfall des Brokers?"; ask.dispatchEvent(new app.win.Event("input", { bubbles: true }));
  sample.release[0](); await waitFor(() => app.$("#draft-bar"));
  const now = app.$(`#${ask.id}`) ?? app.$('#panel-ask textarea, #panel-ask input:not([type])');
  assert.equal(now?.value, "Was passiert bei einem Ausfall des Brokers?", "der Entwurf baut die Ansicht neu auf: das Getippte ist weg");
});

test("A3 Anders erklären: nach Verlassen und Zurückkehren startet kein zweiter KI-Aufruf (wie zoomBusy)", async () => {
  const sample = slowSample(), app = await boot({ sample }); await openLesson(app);
  app.$('[data-act="other-simple"]').click();
  await waitFor(() => sample.calls.length === 1);
  app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map"));
  app.win.location.hash = "#lektion"; await waitFor(() => app.$('[data-act="other-analogy"]'));
  app.$('[data-act="other-analogy"]').click(); await tick(30);
  assert.equal(sample.calls.length, 1, `zweiter Aufruf läuft parallel (busy lebt nur in der alten Ansicht): ${sample.calls.length} Aufrufe`);
  assert.match(app.$("#lesson-msg").textContent, /erklärt schon anders/);
  sample.release[0](); await waitFor(() => app.$("#draft-bar")); // der Entwurf kommt in der neuen Ansicht an; die Sperre (je Lektion, im Modul) ist wieder frei
});

test("A5 Cmd+K: «Wandtafel» wird nicht angeboten, wenn man schon auf der Wandtafel ist (Start ohne #)", async () => {
  const app = await boot(); await waitFor(() => app.$("svg.map"));
  assert.ok(["", "#karte"].includes(app.win.location.hash), "ohne Adresse gestartet; seit der zehnten Prüfung trägt der Start die gezeigte Ansicht ein, wo ein Verlauf möglich ist");
  const acts = findActions(app.doc, "Wandtafel").map((a) => a.title);
  assert.ok(!acts.includes("Wandtafel"), "Aktion «Wandtafel» steht in der Liste und tut nichts (Hash leer = Wandtafel)");
});

test("A6 Rückblick: verschwindet, sobald «Ablauf abspielen» auf der Tafel dahinter läuft", async () => {
  const l = sampleLesson(); l.steps[1].flow = ["a", "b"];
  const app = await boot({ extraDb: { ...OLD, "settings/main": { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", calm: false, mode: "normal", narration: "classic" } }, lesson: l }); await openLesson(app);
  assert.ok(app.$("#recap"), "Kontrolle: Rückblick offen");
  const flow = app.$('[data-act="flow"]'); assert.ok(flow && !flow.hidden, "Kontrolle: «Ablauf abspielen» ist da");
  flow.click(); await tick(20);
  assert.ok(!app.$("#recap"), "die Karte verdeckt die Tafel weiter, während der Ablauf dahinter abgespielt wird");
});

test("B2 Cmd+K: der schon gewählte Modus wird nicht als Aktion angeboten", async () => {
  const app = await boot(); await waitFor(() => app.$("svg.map"));
  const pressed = app.$('[data-purpose][aria-pressed="true"]'); assert.ok(pressed, "Kontrolle");
  const label = ACTIONS.find(([, sel]) => sel === `[data-purpose="${pressed.getAttribute("data-purpose")}"]`)[0];
  assert.ok(!findActions(app.doc, "Modus").some((a) => a.title === label), `«${label}» steht in der Liste, ist aber schon aktiv`);
});


test("Anders erklären: lag der Fokus im Fragefeld, bleibt er beim Eintreffen des Entwurfs dort", async () => {
  const sample = slowSample(), app = await boot({ sample }); await openLesson(app);
  app.$('[data-act="other-simple"]').click();
  await waitFor(() => sample.calls.length === 1);
  app.$("#tab-ask").click();
  const ask = app.$("#ask-input"); ask.focus(); ask.value = "Und der Broker?";
  sample.release[0](); await waitFor(() => app.$("#draft-bar")); await tick(20);
  assert.equal(app.doc.activeElement?.id, "ask-input");
  assert.equal(app.doc.activeElement.value, "Und der Broker?");
  assert.equal(app.$("#tab-ask").getAttribute("aria-selected"), "true");
});

test("Moment merken: beim 61. Moment steht die Meldung in der Lektion, nichts geht verloren", async () => {
  const moments = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, step: 0, line: 0, text: `Satz ${i}`, stepTitle: "S", sig: "1.a", at: new Date(Date.parse("2026-12-01T10:00:00Z") + i * 1000).toISOString() }));
  const app = await boot({ extraDb: { "extras/l1": { lessonId: "l1", moments } } }); await openLesson(app);
  app.$('[data-act="moment"]').click();
  await waitFor(() => /schon 60 Momente/.test(app.$("#lesson-msg").textContent));
  assert.equal(app.db.data.get("extras/l1").moments.length, 60);
  assert.ok(app.db.data.get("extras/l1").moments.some((m) => m.text === "Satz 0"));
});
