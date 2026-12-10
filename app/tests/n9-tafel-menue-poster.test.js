// Neunte Prüfung (8.12.2026), Bereich Wandtafel: Menüs «…», Escape, Zahl am Reiter, Poster, Masonry.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, sampleLesson, waitFor as until } from "./helpers.js";
// wie waitFor, gibt aber zurück, was die Bedingung liefert
const waitFor = async (cond) => { let v; await until(async () => (v = await cond())); return v; };
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const NOW = new Date("2026-11-28T11:00:00Z");
async function boot({ db = fakeDb(), prep } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  prep?.(win);
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $("svg.map"));
  await new Promise((r) => setTimeout(r, 0)); // Laden der Tafel fertig (Fortschritt liest seit dem Prüfungsziel auch settings/goal)
  return { win, $, $$, db, doc: win.document };
}
function dbWith(n, settings = {}) {
  const db = fakeDb();
  for (let i = 0; i < n; i++) { const id = "l" + i; db.data.set("lessons/" + id, { ...sampleLesson(), id, title: "Lektion " + i, topic: "T" + i }); db.data.set("progress/" + id, { lessonId: id, seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" }); }
  db.data.set("settings/main", { autoPlay: false, ...settings });
  return db;
}
const down = (win, el) => el.dispatchEvent(new win.MouseEvent("pointerdown", { bubbles: true }));
const escape = (win, el) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));

test("E1 Menü «…» der Kopfzeile: Tippen daneben schliesst, der Lauscher am Dokument ist danach weg", async () => {
  const { $, win, doc } = await boot({ db: dbWith(2) });
  const more = $('[data-act="topbar-more"]');
  const live = new Set(), add = doc.addEventListener.bind(doc), rem = doc.removeEventListener.bind(doc);
  doc.addEventListener = (t, f, ...a) => { if (t === "pointerdown") live.add(f); return add(t, f, ...a); };
  doc.removeEventListener = (t, f, ...a) => { if (t === "pointerdown") live.delete(f); return rem(t, f, ...a); };
  more.click();
  assert.equal(more.getAttribute("aria-expanded"), "true");
  assert.equal(live.size, 1);
  down(win, more); // auf «…» selbst: bleibt offen, der Klick schliesst
  assert.equal(more.getAttribute("aria-expanded"), "true");
  down(win, $(".topbar h1"));
  assert.equal(more.getAttribute("aria-expanded"), "false");
  assert.equal(live.size, 0, "Lauscher abgemeldet");
  assert.ok(!$(".topbar-menu").classList.contains("open"));
});

test("E1 Menü «…» der Kopfzeile: ein Wechsel der Ansicht schliesst es", async () => {
  const { $, win } = await boot({ db: dbWith(2) });
  const more = $('[data-act="topbar-more"]'); more.click();
  win.location.hash = "#profil";
  await waitFor(() => more.getAttribute("aria-expanded") === "false");
});

test("E1 Menü «…» der Werkzeugleiste: Tippen daneben und Ansichtswechsel schliessen", async () => {
  const { $, win } = await boot({ db: dbWith(2) });
  const more = $('[data-act="map-more"]'); more.click();
  assert.equal(more.getAttribute("aria-expanded"), "true");
  down(win, $("svg.map"));
  assert.equal(more.getAttribute("aria-expanded"), "false");
  more.click(); assert.equal(more.getAttribute("aria-expanded"), "true");
  down(win, $('[data-act="arrange"]')); // im Menü: bleibt offen
  assert.equal(more.getAttribute("aria-expanded"), "true");
  win.location.hash = "#profil";
  await waitFor(() => more.getAttribute("aria-expanded") === "false");
});

test("E2 Escape im Menü der Werkzeugleiste oder im Poster schliesst nicht auch die Anleitung", async () => {
  const { $, win } = await boot({ db: dbWith(2) });
  $('[data-act="intro"]').click(); assert.ok($("#intro"));
  const more = $('[data-act="map-more"]'); more.click(); more.focus();
  escape(win, more);
  assert.equal(more.getAttribute("aria-expanded"), "false");
  assert.ok($("#intro"), "Anleitung bleibt offen");
  $('[data-act="poster"]').click();
  const inPoster = await waitFor(() => $('#poster [data-act="poster-topic"], #poster [data-act="poster-close"]'));
  inPoster.focus(); escape(win, inPoster);
  assert.ok($("#poster").hidden);
  assert.ok($("#intro"), "Anleitung bleibt offen");
  escape(win, win.document.body); // ein Escape, das niemand beansprucht, schliesst sie wie bisher
  assert.equal($("#intro"), null);
});

test("E3 Zahl fälliger Karten am Reiter: «Entdecken» nimmt sie weg (Karteikarten und Einstellungen)", async () => {
  for (const where of ["#karten", "#profil"]) {
    const { $, win } = await boot({ db: dbWith(2, { purpose: "learn" }) });
    const link = $('.topbar a[href="#karten"]');
    await waitFor(() => link.getAttribute("data-count") === "2");
    win.location.hash = where;
    if (where === "#profil") { (await waitFor(() => $("#purpose-explore"))).click(); } else { await waitFor(() => $('[data-act="due-all-review"]')); $('#purpose [data-purpose="explore"]').click(); }
    await waitFor(() => !link.hasAttribute("data-count"));
  }
});

test("E3 Zahl fälliger Karten am Reiter: die gemischte Wiederholung zählt herunter", async () => {
  const { $, $$, win } = await boot({ db: dbWith(2, { purpose: "learn" }) });
  const link = $('.topbar a[href="#karten"]');
  await waitFor(() => link.getAttribute("data-count") === "2");
  win.location.hash = "#karten";
  (await waitFor(() => $('[data-act="due-all-review"]'))).click();
  await waitFor(() => /Gemischte/.test($("#view h2")?.textContent ?? ""));
  const btn = (re) => $$("#view button").find((x) => re.test(x.textContent) && !x.hidden && !x.closest("[hidden]"));
  (await waitFor(() => btn(/Antwort|Umdrehen|zeigen/i))).click();
  (await waitFor(() => btn(/^Gewusst/))).click();
  await waitFor(() => link.getAttribute("data-count") === "1");
  (await waitFor(() => btn(/Antwort|Umdrehen|zeigen/i))).click();
  (await waitFor(() => btn(/^Gewusst/))).click();
  await waitFor(() => !link.hasAttribute("data-count"));
});

test("E5 Die Rückfrage «Tafel aufräumen» bleibt nicht über dem Poster stehen", async () => {
  const { $ } = await boot({ db: dbWith(3) });
  $('[data-act="arrange"]').click();
  assert.ok($('#map-arrange-box [data-act="arrange-confirm"]'));
  $('[data-act="poster"]').click();
  await waitFor(() => !$("#poster").hidden && !$('#map-arrange-box [data-act="arrange-confirm"]'));
});

test("E7 Umschalter Tafel · Liste · Poster: genau eine Ansicht gilt als gewählt", async () => {
  const { $ } = await boot({ db: dbWith(2) });
  const st = () => ["map-view", "list-view", "poster"].map((a) => $(`[data-act="${a}"]`).getAttribute("aria-pressed")).join(",");
  assert.equal(st(), "true,false,false");
  $('[data-act="poster"]').click();
  await waitFor(() => st() === "false,false,true");
  assert.equal($('[data-act="poster"]').hasAttribute("aria-expanded"), false);
  $('[data-act="poster-close"]').click();
  await waitFor(() => st() === "true,false,false");
  $('[data-act="poster"]').click(); await waitFor(() => st() === "false,false,true");
  $('[data-act="list-view"]').click();
  await waitFor(() => st() === "false,true,false");
});

test("E8 Poster mit einem kaputten Lektions-Dokument: die Ansicht bleibt nicht leer, «Schliessen» führt zurück", async () => {
  const db = dbWith(2); db.data.set("lessons/kaputt", { id: "kaputt", title: "Kaputt", steps: "x" });
  const errors = [];
  const { $ } = await boot({ db, prep: (w) => { w.addEventListener("error", (e) => { errors.push(e.message); e.preventDefault(); }); } });
  $('[data-act="poster"]').click();
  const close = await waitFor(() => $('#poster [data-act="poster-close"]'));
  assert.deepEqual(errors, []);
  assert.ok($("#poster").textContent.trim().length > 0);
  close.click();
  assert.ok($("#poster").hidden);
  assert.equal($(".mapwrap").hidden, false);
});

test("E10 Masonry: der ResizeObserver wird beim Verlassen der Wandtafel abgemeldet", async () => {
  let made = 0, gone = 0;
  const { $, win } = await boot({ db: dbWith(3), prep: (w) => { w.ResizeObserver = class { constructor() { made++; } observe() {} disconnect() { gone++; } unobserve() {} }; } });
  for (let i = 0; i < 4; i++) { win.location.hash = "#profil"; await waitFor(() => $("#settings-form")); win.location.hash = "#karte"; await waitFor(() => $("#map-search")); }
  assert.equal(made, 5);
  assert.equal(made - gone, 1, `${made} Beobachter, ${gone} abgemeldet`);
  win.location.hash = "#profil"; await waitFor(() => $("#settings-form"));
  assert.equal(made - gone, 0);
});
