// Vierte Ideenrunde (16.12.2026): Ansichten in der App – wechselnde Formulierung, Einprägehilfe, Fehlerheft.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { renderReview } from "../src/cards.js";
import { cardKey } from "../src/review.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const NOW = new Date("2026-12-16T09:00:00");
const C = (f, b) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" } });
const CARDS = [C("Was fragt ein Client zuerst?", "Den eigenen DNS-Cache"), C("Was ist ein TTL?", "Wie lange ein Eintrag im Cache bleibt")];
function seed(db, { settings = {}, cards = {}, extras = null } = {}) {
  db.data.set("lessons/l1", { ...sampleLesson(), cards: CARDS });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-12-10T10:00:00.000Z", cards });
  if (extras) db.data.set("extras/l1", { lessonId: "l1", ...extras });
  db.data.set("settings/main", { voice: "off", purpose: "learn", autoPlay: false, autoChosen: true, listenThrough: false, mode: "normal", ...settings });
}
async function boot(db, sample = fakeSample([]), caps = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  return { win, doc: win.document, $, $$, sample };
}
async function openCards(t) {
  t.$('svg.map [data-id="l1"]').dispatchEvent(new t.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => t.win.location.hash === "#lektion");
  t.win.location.hash = "#karten";
  await waitFor(() => t.$('[data-act="review-reveal"]'));
}
const due = (box) => ({ box, due: "2026-12-15T09:00:00.000Z", rated: "2026-12-12T09:00:00.000Z" });

// ---------- renderReview: Fassung ----------
test("Karte: andere Fassung mit Hinweis, «Ursprüngliche Frage zeigen» holt die ursprüngliche zurück; Rückseite unverändert", () => {
  const win = makeDom("<!DOCTYPE html><body><div id=r></div></body>"), el = win.document.getElementById("r");
  renderReview(el, CARDS, { due: [0, 1], onRate: () => NOW.toISOString(), frontOf: (i) => (i === 0 ? { text: "Wen fragt der Laptop als Erstes?", k: 2, n: 3 } : null) });
  const q = (s) => el.querySelector(s);
  assert.equal(q(".card > span").textContent, "Wen fragt der Laptop als Erstes?");
  assert.equal(q(".card-variant").textContent, "anders gefragt · Fassung 2 von 3"); assert.equal(q(".card-variant").hidden, false);
  q('[data-act="card-original"]').click();
  assert.equal(q(".card > span").textContent, "Was fragt ein Client zuerst?"); assert.equal(q(".card-variant").hidden, true);
  assert.equal(win.document.activeElement, q(".card"), "der Fokus bleibt auf der Karte");
  q('[data-act="review-reveal"]').click();
  assert.equal(q(".card > span").textContent, "Den eigenen DNS-Cache"); assert.equal(q('[data-act="card-original"]').hidden, true);
  q('[data-act="review-known"]').click();
  assert.equal(q(".card > span").textContent, "Was ist ein TTL?", "nächste Karte ohne Fassung"); assert.equal(q(".card-variant").hidden, true);
});

// ---------- App: Fassungen bestellen und zeigen ----------
test("App: nach der ersten Wiederholung einmal Fassungen bestellen, danach zeigen; nicht bei «Klar strukturiert»", async () => {
  const db = fakeDb(); seed(db, { cards: { [cardKey(CARDS[0])]: due(1), [cardKey(CARDS[1])]: due(1) } });
  const answer = JSON.stringify({ v: [{ i: 0, q: ["Wen fragt der Laptop als Erstes?", "Wo schaut ein Rechner zuerst nach?"] }, { i: 1, q: ["Wofür steht TTL?"] }] });
  const t = await boot(db, fakeSample([answer]));
  await openCards(t);
  await waitFor(() => db.data.get("extras/l1")?.learn4?.varSig);
  assert.equal(t.sample.calls.filter((c) => String(c.input).includes("andere Fassungen ihrer Frage")).length, 1);
  assert.equal(Object.keys(db.data.get("extras/l1").learn4.variants).length, 2);
  // Neu öffnen: kein zweiter Aufruf; je nach Tag steht eine Fassung oder die ursprüngliche Frage
  t.win.location.hash = "#karte"; await waitFor(() => t.$('svg.map [data-id="l1"]'));
  t.win.location.hash = "#karten"; await waitFor(() => t.$('[data-act="review-reveal"]'));
  assert.equal(t.sample.calls.filter((c) => String(c.input).includes("andere Fassungen ihrer Frage")).length, 1, "derselbe Kartensatz kostet nur einmal");
  const clear = fakeDb(); seed(clear, { settings: { mode: "clear" }, cards: { [cardKey(CARDS[0])]: due(1) } });
  const t2 = await boot(clear, fakeSample([answer]));
  await openCards(t2);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(t2.sample.calls.filter((c) => String(c.input).includes("andere Fassungen ihrer Frage")).length, 0, "«Klar strukturiert»: keine Fassungen");
  assert.equal(t2.$(".card-variant").hidden, true);
});

test("App: neue Karte zeigt die Einprägehilfe, speichern zeigt die eigene Merkhilfe; bewertete Karten fragen nicht", async () => {
  const db = fakeDb(); seed(db, { cards: { [cardKey(CARDS[1])]: due(2) } });
  const t = await boot(db);
  await openCards(t);
  t.$('[data-act="review-reveal"]').click();
  await waitFor(() => t.$(".memo-q"));
  assert.equal(t.$('[data-act="memo-way"][aria-pressed="true"]').dataset.way, "link");
  t.$('[data-act="memo-way"][data-way="example"]').click();
  assert.match(t.$(".memo-box .meta[id^=memo-hint]").textContent, /schon begegnet/);
  t.$(".memo-box textarea").value = "Wie ein Telefonbuch";
  t.$('[data-act="memo-save"]').click();
  await waitFor(() => t.$(".memo-own"));
  assert.match(t.$(".memo-own").textContent, /Deine Merkhilfe: Wie ein Telefonbuch/);
  assert.equal(t.doc.activeElement?.dataset.act, "memo-edit", "der Fokus geht nicht verloren");
  assert.equal(db.data.get("extras/l1").learn4.memo[cardKey(CARDS[0])].how, "example");
  t.$('[data-act="review-known"]').click();
  t.$('[data-act="review-reveal"]').click();
  assert.equal(t.$(".memo-q"), null, "schon bewertete Karte: keine Frage");
});

test("App: «Nie fragen» schaltet die Einprägehilfe aus", async () => {
  const db = fakeDb(); seed(db);
  const t = await boot(db);
  await openCards(t);
  t.$('[data-act="review-reveal"]').click();
  await waitFor(() => t.$('[data-act="memo-never"]'));
  t.$('[data-act="memo-never"]').click();
  await waitFor(() => db.data.get("settings/main")?.aidMemo === false);
  assert.match(t.doc.activeElement?.textContent ?? "", /Einprägehilfe ist aus/);
});

test("App: «Nochmals» bei einer Karte kommt ins Fehlerheft, «Gewusst» nimmt sie heraus; die Wandtafel zeigt «Meine Fehler»", async () => {
  const db = fakeDb(); seed(db, { settings: { aidMemo: false }, cards: { [cardKey(CARDS[0])]: due(1), [cardKey(CARDS[1])]: due(1) } });
  const t = await boot(db);
  await openCards(t);
  t.$('[data-act="review-reveal"]').click(); t.$('[data-act="review-again"]').click();
  await waitFor(() => db.data.get("extras/l1")?.learn4?.errors?.length === 1);
  const e = db.data.get("extras/l1").learn4.errors[0];
  assert.equal(e.src, "card"); assert.equal(e.key, cardKey(CARDS[0]));
  t.win.location.hash = "#karte";
  await waitFor(() => t.$("#errors-all") && !t.$("#errors-all").hidden);
  assert.match(t.$("#errors-all").textContent, /Meine Fehler/); assert.match(t.$("#errors-all").textContent, /Was fragt ein Client zuerst\?/);
  // Nochmals versuchen: aufdecken, gewusst → der Eintrag ist weg
  t.$('#errors-all [data-act="error-again"]').click();
  t.$('#errors-all [data-act="error-show"]').click(); t.$('#errors-all [data-act="error-known"]').click();
  await waitFor(() => !db.data.get("extras/l1")?.learn4?.errors?.length);
  assert.ok(t.$("#errors-all").contains(t.doc.activeElement), "Fokus im Kasten");
});

test("App: im Modus «Entdecken» gibt es weder Fehlerheft noch Einprägehilfe", async () => {
  const db = fakeDb(); seed(db, { settings: { purpose: "explore" }, extras: { learn4: { errors: [{ src: "mc", q: "Q?", mine: "A", right: "B", at: "2026-12-15T09:00:00.000Z" }] } } });
  const t = await boot(db);
  assert.ok(!t.$("#errors-all") || t.$("#errors-all").hidden);
});

test("Karten bearbeiten: eigene Karte darf anders gefragt werden (Schalter), Karten der Lektion haben keinen", async () => {
  const db = fakeDb(); seed(db, { extras: { cards: [{ front: "Eigene Frage?", back: "Eigene Antwort" }] } });
  const t = await boot(db);
  await openCards(t);
  t.$("#card-edit").open = true;
  const btns = t.$$('#card-edit [data-act="card-variants"]');
  assert.equal(btns.length, 1, "nur bei der eigenen Karte");
  btns[0].click();
  await waitFor(() => db.data.get("extras/l1")?.learn4?.varOwn?.length === 1);
  await waitFor(() => t.$('#card-edit [data-act="card-variants"]')?.textContent === "Nicht mehr anders fragen");
});

test("Multiple Choice: falsche Wahl kommt ins Fehlerheft (mit Schritt), richtige nimmt sie heraus; Kachel «Meine Fehler» im Reiter «Üben»", async () => {
  const quiz = [{ q: "Was ist ein Host Pool?", options: ["Gruppe von Session Hosts", "Ein Benutzer", "Ein Netz", "Ein Speicher"], correct: 0, why: "" },
    { q: "Was ist ein Scaling Plan?", options: ["Automatisches Skalieren", "Ein Benutzer", "Ein Netz", "Ein Speicher"], correct: 0, why: "" },
    { q: "Wer meldet sich an?", options: ["Der Benutzer", "Der Host", "Das Netz", "Der Speicher"], correct: 0, why: "" }];
  const db = fakeDb(); seed(db, { extras: { quiz } });
  const t = await boot(db);
  t.$('svg.map [data-id="l1"]').dispatchEvent(new t.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => t.$("#mc") && t.$("#errors"));
  t.$("#mc").open = true; t.$("#mc").dispatchEvent(new t.win.Event("toggle"));
  await waitFor(() => t.$("#mc .mc-option"));
  const wrong = t.$$("#mc .mc-option").find((b) => b.textContent !== quiz.find((x) => x.q === t.$("#mc-question").textContent).options[0]);
  wrong.click();
  await waitFor(() => db.data.get("extras/l1")?.learn4?.errors?.length === 1);
  assert.equal(db.data.get("extras/l1").learn4.errors[0].src, "mc");
  t.$("#errors").open = true; t.$("#errors").dispatchEvent(new t.win.Event("toggle"));
  await waitFor(() => t.$("#errors .errors-item"));
  t.$('#errors [data-act="error-again"]').click();
  const right = t.$$("#errors .confuse-pair button").find((b) => quiz.some((x) => x.options[0] === b.textContent));
  right.click();
  await waitFor(() => !db.data.get("extras/l1")?.learn4?.errors?.length);
});

// ---------- Vorwissens-Check ----------
const PRIOR = JSON.stringify({ qs: [{ step: 0, q: "Wo meldet sich der Benutzer an?", options: ["Im Host Pool", "Im Netz", "Im Speicher"], correct: 0 },
  { step: 1, q: "Wohin kommt er danach?", options: ["Ins Netz", "In den Host Pool", "Nirgends"], correct: 1 },
  { step: 2, q: "Was folgt im dritten Schritt?", options: ["A", "B", "C"], correct: 2 }] });
async function openNew(settings) {
  const db = fakeDb(); seed(db, { settings });
  db.data.set("progress/l1", { lessonId: "l1", seen: [], lastVisit: "2026-12-10T10:00:00.000Z" });
  db.data.set("lessons/l1", { ...sampleLesson(), cards: [...CARDS, ...sampleLesson().cards] }); // «Host Pool?» passt zum ersten Schritt
  const t = await boot(db, fakeSample([PRIOR]));
  t.$('svg.map [data-id="l1"]').dispatchEvent(new t.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => t.win.location.hash === "#lektion");
  return { ...t, db };
}
test("Vorwissens-Check: Standard aus – keine Fragen, kein Aufruf", async () => {
  const t = await openNew({});
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(t.$("#prior"), null);
  assert.equal(t.sample.calls.filter((c) => String(c.input).includes("Auswahlfragen, die prüfen")).length, 0);
});
test("Vorwissens-Check: eingeschaltet – drei Fragen, Bekanntes wird markiert, Start beim ersten unbekannten Schritt, Karten bekannter Schritte im Fach 1", async () => {
  const t = await openNew({ priorCheck: true });
  await waitFor(() => t.$$("#prior .prior-q").length === 3);
  assert.equal(t.sample.calls[0].opts?.modelTier, "quick");
  const pick = (n, text) => [...t.$$("#prior .prior-q")[n].querySelectorAll("button")].find((b) => b.textContent === text).click();
  pick(0, "Im Host Pool"); pick(1, "In den Host Pool"); pick(2, "A");
  await waitFor(() => t.$('[data-act="prior-start"]'));
  assert.match(t.$("#prior").textContent, /2 von 3 richtig\. Bekannt: Schritt 1, 2\./);
  assert.equal(t.$('[data-act="prior-start"]').textContent, "Bei Schritt 3 beginnen");
  t.$('[data-act="prior-start"]').click();
  await waitFor(() => !t.$("#prior") && t.$$("#steps .known-tag").length === 2);
  assert.deepEqual(t.db.data.get("extras/l1").learn4.prior.known, [0, 1]);
  assert.match(t.$(".pb-status").textContent, /Schritt 3 \//);
  // die eine Karte der Lektion passt zum Schritt mit «Host Pool»: Fach 1 statt neu
  const hp = cardKey(sampleLesson().cards[0]);
  await waitFor(() => t.db.data.get("progress/l1")?.cards?.[hp]?.box === 1);
  assert.equal(t.db.data.get("progress/l1").cards[cardKey(CARDS[0])], undefined, "Karten ohne bekannten Schritt bleiben neu");
});
test("Vorwissens-Check: «Überspringen» speichert, ohne zu werten, und fragt bei dieser Lektion nie wieder", async () => {
  const t = await openNew({ priorCheck: true });
  await waitFor(() => t.$('[data-act="prior-skip"]'));
  t.$('[data-act="prior-skip"]').click();
  await waitFor(() => !t.$("#prior"));
  assert.deepEqual(t.db.data.get("extras/l1").learn4.prior.known, []);
  t.win.location.hash = "#karte"; await waitFor(() => t.$('svg.map [data-id="l1"]'));
  t.$('svg.map [data-id="l1"]').dispatchEvent(new t.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => t.win.location.hash === "#lektion");
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(t.$("#prior"), null);
});

// ---------- 7 Karten einlesen und ausgeben ----------
test("Karten einlesen: Liste mit Tabulator, Vorschau mit übersprungenen Zeilen, übernehmen als eigene Karten; ausgeben als Datei", async () => {
  const db = fakeDb(), saved = [];
  seed(db);
  const t = await boot(db, fakeSample([]), { downloads: { save: async (f) => { saved.push(f); } } });
  await openCards(t);
  const area = t.$("#port-text");
  area.value = "Was macht ein Resolver?\tFragt für den Client die DNS-Server ab.\nWofür steht MX?\nWas ist ein TTL?\tSchon da\n<b>Fett</b>?\tA&amp;B";
  area.dispatchEvent(new t.win.Event("input", { bubbles: true }));
  assert.equal(t.$("#port-sep").textContent, "Erkannt: Tabulator");
  assert.equal(t.$$(".port-table tbody tr").length, 4);
  assert.match(t.$$(".port-table tbody tr")[1].textContent, /keine Antwort, wird übersprungen/);
  assert.match(t.$$(".port-table tbody tr")[2].textContent, /gibt es schon/);
  assert.equal(t.$(".port-table b"), null, "HTML bleibt Text");
  assert.equal(t.$('[data-act="port-take"]').textContent, "2 Karten übernehmen");
  t.$('[data-act="port-take"]').click();
  await waitFor(() => /2 Karten übernommen/.test(t.$("#port-msg")?.textContent ?? ""));
  const own = db.data.get("extras/l1").cards.map((c) => c.front.text ?? c.front);
  assert.deepEqual(own, ["Was macht ein Resolver?", "Fett?"]);
  assert.ok(t.$("#cards-port").open, "Bereich bleibt offen");
  t.$('[data-act="port-save"]').click();
  await waitFor(() => saved.length === 1);
  assert.equal(saved[0].filename, "karteikarten.txt");
  assert.match(saved[0].data, /^Was fragt ein Client zuerst\?\tDen eigenen DNS-Cache$/m);
  assert.match(saved[0].data, /^Fett\?\tA&B$/m);
});
