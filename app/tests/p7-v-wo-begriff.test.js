// Unterlektion aus der Lektion heraus angelegt (Klick auf einen Begriff): «Wo bin ich?» kennt die neue Verbindung nicht.
import test from "node:test";
import assert from "node:assert/strict";
const R = "../";
const { startApp } = await import(R + "src/app.js");
const { makeDom } = await import(R + "tests/dom.js");
const { fakeDb, fakeSample, noWait } = await import(R + "tests/fakes.js");
const { sampleLesson, waitFor } = await import(R + "tests/helpers.js");
const { box, lessonOf } = await import(R + "tests/p6-c-helpers.js");
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

test("B3: Begriff anklicken legt die Unterlektion an und öffnet sie: der Weg nennt das Hauptthema", async () => {
  const db = fakeDb();
  const parent = { ...lessonOf("l1", "Azure Virtual Desktop", [[box("a", 0, 1, "Alpha"), box("b", 1, 1, "Beta"), box("c", 2, 1, "Gamma")]]), terms: [{ term: "Scaling Plan", hint: "regelt die Anzahl" }] };
  db.data.set("lessons/l1", parent);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" });
  const child = lessonOf("x", "Scaling Plan", [[box("a", 0, 1, "Alpha"), box("s", 1, 1, "Zeitplan"), box("t", 2, 1, "Lastgrenze")]]);
  delete child.id;
  const sample = fakeSample([JSON.stringify({ ...child, topic: "Scaling Plan" })]);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" }); win.localStorage.setItem("wandtafel.whereMini", "open"); // die Karte ist seit 24.12.2026 anfangs zu
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $(".where-path"));
  assert.equal($(".where-path").textContent, "Azure Virtual Desktop");
  $(".chips .chip").click();
  await waitFor(() => $(".frame h2")?.textContent === "Scaling Plan");
  await tick(80);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("edges/")).length, 1, "die Verbindung ist gespeichert");
  assert.equal($(".where-path").textContent, "Azure Virtual Desktop › Scaling Plan");
  assert.equal($(".where-pos").textContent, "Lektion 2 von 2 im Thema · Schritt 1 von 1");
});
