// Offenes Poster: refreshMap zeichnet das Poster neu, BEVOR state.edges den neuen Stand hat (map-view.js Zeilen 56/57).
import test from "node:test";
import assert from "node:assert/strict";
const T = "./";
const { tick, waitFor, box, lessonOf } = await import(T + "p6-c-helpers.js");
const { startApp } = await import(T + "../src/app.js");
const { makeDom } = await import(T + "dom.js");
const { fakeDb, fakeSample, noWait } = await import(T + "fakes.js");
let clock = new Date("2026-12-06T10:00:00").getTime();
async function boot({ lessons }) {
  const db = fakeDb();
  for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date(clock), wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}
const l1 = lessonOf("l1", "Microsoft 365", [[box("a", 0, 1, "Alpha"), box("b", 1, 1, "Beta"), box("c", 2, 1, "Gamma")]]);
const l2 = lessonOf("l2", "Defender", [[box("a", 0, 1, "Alpha"), box("e", 1, 1, "Epsilon"), box("f", 2, 1, "Phi")]]);
const posterTitle = (app) => app.$("#poster svg title").textContent;
const mapMarkup = (app) => app.$("svg.map").childElementCount;

test("P1: neue Verbindung l1 nach l2 kommt an, die Wandtafel zeichnet neu: das offene Poster zeigt 2 Lektionen", async () => {
  const app = await boot({ lessons: [l1, l2] });
  await waitFor(() => app.$('svg.map [data-id="l2"]'));
  app.$('[data-act="poster"]').click();
  await waitFor(() => app.$("#poster svg title"));
  const sel = app.$('[data-act="poster-topic"]');
  sel.value = "l1";
  sel.dispatchEvent(new app.win.Event("change", { bubbles: true }));
  assert.equal(posterTitle(app), "Microsoft 365 · 1 Lektion");
  const before = mapMarkup(app);
  clock += 5000; // die gemerkte Liste der Verbindungen gilt 2 Sekunden (store.js)
  app.db.data.set("edges/e1", { id: "e1", from: "l1", to: "l2" }); // z. B. im anderen Fenster verzweigt
  await app.db.doc("lessons/l2").set({ ...l2, asOf: "2026-12-06" }); // löst den Abgleich und das Neuzeichnen aus
  await tick(200);
  console.log("Elemente der Wandtafel vorher/nachher:", before, mapMarkup(app), "| Poster:", posterTitle(app));
  assert.notEqual(mapMarkup(app), before, "Kontrolle: die Wandtafel zeigt die neue Verbindung");
  assert.equal(posterTitle(app), "Microsoft 365 · 2 Lektionen");
});
