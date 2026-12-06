// Siebte Prüfung: «Wo bin ich?» folgt Datenänderungen (umbenannt, gelöscht, neu).
import test from "node:test";
import assert from "node:assert/strict";
const T = "./";
const { boot, waitFor, openLesson, box, lessonOf } = await import(T + "p6-c-helpers.js");
const arrow = (id, from, to) => ({ type: "arrow", id, from, to });
const l1 = lessonOf("l1", "Microsoft 365", [
  [box("a", 0, 1, "Alpha"), box("b", 1, 1, "Beta"), box("c", 2, 1, "Gamma"), arrow("x", "a", "c")],
  [box("c", 0, 1, "Gamma"), box("d", 1, 1, "Delta"), arrow("y", "c", "d")],
]);
const l2 = lessonOf("l2", "Defender", [[box("a", 0, 1, "Alpha"), box("e", 1, 1, "Epsilon"), arrow("z", "a", "e")]]);
const start = async (id = "l1", settings = {}, extra = []) => { const app = await boot({ lessons: [l1, l2, ...extra], edges: [{ from: "l1", to: "l2" }], settings }); await openLesson(app, id); return app; };
const hints = (app) => app.$$(".where-near .where-hint").map((n) => n.textContent);

test("A1: andere Lektion des Themas wird umbenannt (anderes Fenster) -> Liste zeigt den neuen Titel", async () => {
  const app = await start();
  assert.deepEqual(hints(app), ["Schritt 2", "Lektion «Defender»"]);
  await app.db.doc("lessons/l2").set({ ...l2, title: "Defender XDR" });
  await waitFor(() => hints(app).join("|") === "Schritt 2|Lektion «Defender XDR»");
});
test("A2: andere Lektion des Themas wird gelöscht -> Stelle und Nachbarn stimmen", async () => {
  const app = await start();
  await app.db.doc("lessons/l2").delete();
  await waitFor(() => app.$(".where-pos").textContent === "Schritt 1 von 2");
  assert.deepEqual(hints(app), ["Schritt 2"]);
});
test("A3: eigene Lektion (Unterlektion) – Elternlektion wird umbenannt -> Weg stimmt", async () => {
  const app = await start("l2");
  assert.equal(app.$(".where-path").textContent, "Microsoft 365 › Defender");
  await app.db.doc("lessons/l1").set({ ...l1, title: "M365" });
  await waitFor(() => app.$(".where-path").textContent === "M365 › Defender");
});
test("A4: neue Unterlektion kommt dazu -> «Lektion 1 von 3»", async () => {
  const app = await start();
  const l3 = lessonOf("l3", "Intune", [[box("a", 0, 1, "Alpha"), box("i", 1, 1, "Iota"), arrow("z", "a", "i")]]);
  await app.db.doc("lessons/l3").set(l3); await app.db.doc("edges/e9").set({ id: "e9", from: "l1", to: "l3" });
  await waitFor(() => app.$(".where-pos").textContent === "Lektion 1 von 3 im Thema · Schritt 1 von 2", 4000); // die Verbindung kommt nach der Lektion
});
test("A5: nach dem Löschen kennen weder Wandtafel noch Liste die Lektion (auch nach Schrittwechsel)", async () => {
  const app = await start();
  await app.db.doc("lessons/l2").delete();
  await waitFor(() => hints(app).length === 1);
  app.$$(".where-near button").find((b) => /Delta/.test(b.textContent)).click(); // Schritt 2
  await waitFor(() => app.$("h3.step-title")?.textContent === "S1");
  app.$$(".where-near button").find((b) => /Alpha/.test(b.textContent)).click(); // zurück zu Schritt 1
  await waitFor(() => app.$("h3.step-title")?.textContent === "S0");
  const stale = hints(app);
  app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map"));
  const onMap = !!app.$('svg.map [data-id="l2"]');
  assert.equal(onMap, false, "Wandtafel kennt l2 nicht mehr");
  assert.deepEqual(stale, ["Schritt 2"], "Liste zeigte l2 weiter");
});
