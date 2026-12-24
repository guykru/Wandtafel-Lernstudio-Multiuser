// «Wo bin ich?» und Poster kennen die Verbindungen (state.edges) erst, nachdem die Wandtafel einmal gezeichnet wurde.
import test from "node:test";
import assert from "node:assert/strict";
const R = "../";
const { startApp } = await import(R + "src/app.js");
const { makeDom } = await import(R + "tests/dom.js");
const { fakeDb, fakeSample, noWait } = await import(R + "tests/fakes.js");
const { waitFor } = await import(R + "tests/helpers.js");
const { box, lessonOf } = await import(R + "tests/p6-c-helpers.js");
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const arrow = (id, from, to) => ({ type: "arrow", id, from, to });
const l1 = lessonOf("l1", "Microsoft 365", [[box("a", 0, 1, "Alpha"), box("b", 1, 1, "Beta"), box("c", 2, 1, "Gamma"), arrow("x", "a", "c")]]);
const l2 = lessonOf("l2", "Defender", [[box("a", 0, 1, "Alpha"), box("e", 1, 1, "Epsilon"), box("f", 2, 1, "Phi"), arrow("z", "a", "e")]]);
const l3 = lessonOf("l3", "Ganz anderes Thema", [[box("q", 0, 1, "Q1"), box("r", 1, 1, "R1"), box("s", 2, 1, "S1")]]);

async function bootAt(hash, last) {
  const db = fakeDb();
  for (const l of [l3, l1, l2]) db.data.set(`lessons/${l.id}`, l);
  db.data.set("edges/e0", { id: "e0", from: "l1", to: "l2" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: `https://x.test/${hash}` }); win.localStorage.setItem("wandtafel.whereMini", "open"); // die Karte ist seit 24.12.2026 anfangs zu
  if (last) win.localStorage.setItem("wandtafel.lesson", last);
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  await tick(40);
  return { win, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}

test("Kontrolle: über die Wandtafel geöffnet stimmt der Weg", async () => {
  const app = await bootAt("", null);
  await waitFor(() => app.$('svg.map [data-id="l2"]'));
  app.$('svg.map [data-id="l2"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.$(".where-path"));
  assert.equal(app.$(".where-path").textContent, "Microsoft 365 › Defender");
  assert.equal(app.$(".where-pos").textContent, "Lektion 2 von 2 im Thema · Schritt 1 von 1");
});

test("B1: App neu geladen in der Lektion (#lektion): Weg und «Lektion k von n» fehlen", async () => {
  const app = await bootAt("#lektion", "l2");
  await waitFor(() => app.$(".where-path"));
  assert.equal(app.$(".where-path").textContent, "Microsoft 365 › Defender");
  assert.equal(app.$(".where-pos").textContent, "Lektion 2 von 2 im Thema · Schritt 1 von 1");
});

test("B2: danach «Ganzes Thema als Poster»: das Poster zeigt das ganze Thema (2 Lektionen)", async () => {
  const app = await bootAt("#lektion", "l2");
  await waitFor(() => app.$('.where-mini [data-act="where-poster"]'));
  app.$('.where-mini [data-act="where-poster"]').click();
  await waitFor(() => app.win.location.hash === "#karte" && app.$("#poster") && !app.$("#poster").hidden);
  await tick(150);
  const sel = app.$('[data-act="poster-topic"]');
  console.log("Thema gewählt:", sel.value, "| Auswahl:", [...sel.options].map((o) => o.textContent).join(", "), "| Titel:", app.$("#poster svg title")?.textContent);
  assert.equal(sel.value, "l1", "Poster des Hauptthemas");
  assert.match(app.$("#poster svg title").textContent, /2 Lektionen/);
});
