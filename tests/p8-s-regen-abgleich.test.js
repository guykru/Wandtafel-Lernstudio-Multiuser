// Prüfung 8, a-5 (Teil «Neu erzeugen»): Ändert sich eine andere Lektion, während die neu erzeugte Fassung noch geschrieben wird,
// hält der Abgleich die alte, noch gespeicherte Fassung nicht für eine fremde Änderung.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

test("a-5: Abgleich während «Neu erzeugen» schreibt – keine Meldung über eine fremde Fassung, die neue Fassung erscheint", async () => {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Andere", topic: "Andere" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-06" });
  let gate = null, held = false; const doc0 = db.doc.bind(db);
  db.doc = (p) => { const d = doc0(p); return p === "lessons/l1" ? { ...d, set: async (v) => { if (held) await new Promise((r) => { gate = r; }); return d.set(v); } } : d; };
  const fresh = sampleLesson(); fresh.title = "Anders"; fresh.steps[0].title = "Neu gebaut";
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([JSON.stringify(fresh)]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-07T10:00:00"), wait: noWait, shrink: async (f) => f });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="regenerate"]'));
  const more = $("#lesson-more"); if (more) more.open = true;
  $('[data-act="regenerate"]').click(); await waitFor(() => $('[data-act="regenerate-confirm"]'));
  held = true; $('[data-act="regenerate-confirm"]').click();
  await waitFor(() => gate !== null);
  await doc0("lessons/l2").update({ checkedAt: "2026-12-07" }); // eine andere Lektion ändert sich: l1 kommt noch mit dem alten Stand
  await new Promise((r) => setTimeout(r, 40));
  // ohne Marke: der Abgleich hält die alte Fassung für eine fremde, baut die Lektion mitten im Erzeugen neu auf und löscht den Fortschritt
  assert.match($("#lesson-msg")?.textContent ?? "", /wird neu erzeugt/);
  assert.ok(db.data.get("progress/l1"), "der Fortschritt bleibt, bis die neue Fassung gespeichert ist");
  held = false; gate();
  await waitFor(() => db.data.get("lessons/l1").steps[0].title === "Neu gebaut");
  await waitFor(() => /Neu gebaut/.test(win.document.body.textContent));
  assert.doesNotMatch($("#lesson-msg")?.textContent ?? "", /anderen Fenster/);
});
