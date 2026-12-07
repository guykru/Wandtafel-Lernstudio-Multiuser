// Prüfer A, Befund a-5: Wettlauf Abgleich gegen eigene Änderung. Während «Markierungen speichern» noch schreibt, ändert sich irgendeine ANDERE Lektion
// (Task, anderes Fenster, eine hier entstehende Lektion): der Abgleich liefert die eigene Lektion noch mit dem alten Stand.
import test from "node:test";
import assert from "node:assert/strict";

const { startApp: startAppRaw } = await import("../src/app.js");
const { startStepwise, sampleLesson, waitFor } = await import("./helpers.js");
const { makeDom } = await import("./dom.js");
const { fakeDb, noWait, fakeAssets } = await import("./fakes.js");
const startApp = (o) => startStepwise(startAppRaw, o);
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-07T09:00:00Z");

test("a-5: ein Abgleich mitten im eigenen Speichern setzt den Fortschritt zurück und ersetzt die Ansicht durch die alte Fassung", async () => {
  const l = sampleLesson();
  l.steps[0] = { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "A", text: "B", next: false }] }, lines: [{ text: "Schau.", language: "de", reveal: [] }] };
  const db = fakeDb();
  db.data.set("lessons/l1", { ...l, id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Andere", topic: "Andere" });
  db.data.set("settings/main", { autoPlay: false, voice: "off" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2, 3], lastVisit: "2026-12-06T09:00:00.000Z" });
  // Das Schreiben der eigenen Lektion dauert (wie in der echten Datenbank); solange lässt es sich aufhalten
  let gate = null, held = false; const doc0 = db.doc.bind(db);
  db.doc = (p) => { const d = doc0(p); return p === "lessons/l1" ? { ...d, set: async (v) => { if (held) await new Promise((r) => { gate = r; }); return d.set(v); } } : d; };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, assets: fakeAssets() })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick(30);
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="play"]')); await tick(20);
  $("#steps button").click(); await tick(10);
  $('[data-act="edit-spots"]').click();
  held = true;
  $('[data-act="spots-save"]').click();
  await waitFor(() => gate !== null); // die eigene Änderung ist unterwegs, aber noch nicht gespeichert
  // Jetzt ändert sich eine andere Lektion: die Sammlung meldet sich, l1 kommt mit dem alten Stand
  await doc0("lessons/l2").update({ checkedAt: "2026-12-07" });
  await tick(40);
  const mid = structuredClone(db.data.get("progress/l1") ?? null);
  console.log("Fortschritt während des Speicherns:", JSON.stringify(mid), "| Meldung:", JSON.stringify($("#lesson-msg")?.textContent));
  held = false; gate(); await tick(80);
  console.log("Fortschritt danach:", JSON.stringify(db.data.get("progress/l1") ?? null), "| Meldung:", JSON.stringify($("#lesson-msg")?.textContent));
  for (const i of [0, 1, 2, 3]) assert.ok(mid?.seen?.includes(i), "der Abgleich darf den Fortschritt wegen der eigenen, noch laufenden Änderung nicht zurücksetzen");
  for (const i of [0, 1, 2, 3]) assert.ok(db.data.get("progress/l1")?.seen?.includes(i), "der Fortschritt bleibt auch nach dem Speichern");
  assert.doesNotMatch($("#lesson-msg")?.textContent ?? "", /neue Fassung|anderen Fenster/, "keine Meldung über eine fremde Fassung");
  await waitFor(() => db.data.get("lessons/l1").editedAt); // die eigene Änderung ist gespeichert
});

// Der Merker selbst (sync.js): gezählt, übergeht nur die eigene Lektion, holt nach einem Fehler den übergangenen Stand nach.
test("a-5: ownEdit zählt, gibt frei und holt nach einem Fehler nach", async () => {
  const { ownEdit } = await import("../src/sync.js");
  let resynced = 0; const state = { resync: () => { resynced++; } };
  const a = ownEdit(state, "l1"), b = ownEdit(state, "l1");
  assert.ok(state.ownEdits.has("l1"));
  a(); a(); assert.ok(state.ownEdits.has("l1"), "zwei Änderungen: die erste Freigabe (auch doppelt) löst die zweite nicht");
  state.ownEdits.get("l1").skipped = true; // der Abgleich hat sie inzwischen übergangen
  b(true); assert.equal(state.ownEdits.has("l1"), false); assert.equal(resynced, 1, "nach einem Fehler wird der übergangene Stand nachgeholt");
  const c = ownEdit(state, "l1"); state.ownEdits.get("l1").skipped = true; c(); assert.equal(resynced, 1, "nach Erfolg kommt der eigene Snapshot ohnehin");
});
