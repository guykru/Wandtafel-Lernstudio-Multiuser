// Prüfung 6: Befunde rund um die Lektion (Neu erzeugen, Bild hinzufügen, Wiedergabe, Fragen, Drucken, Übersetzung) (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { createPlayer } from "../src/player.js";
import { createVoice } from "../src/voice.js";
import { validateLesson } from "../src/schema.js";
import { emptyImageStep, generateImageStep } from "../src/generate.js";
import { renderCards } from "../src/cards.js";
import { createTranslator } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { makeDom, makeSvg } from "./dom.js";
import { fakeDb, noWait, fakeAssets, withImages, fakeSynth, FakeUtterance, VOICES } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-30T09:00:00Z");
async function boot(caps, { settings = { autoPlay: false, voice: "off" }, lesson = sampleLesson(), before = () => {}, wait = noWait } = {}) {
  const db = caps.db ?? fakeDb();
  db.data.set("lessons/l1", { ...lesson, id: "l1" }); db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  before(win);
  const all = { ...caps, db };
  await startApp({ claude: { use: async (n) => all[n] ?? null }, document: win.document, now: () => NOW, wait, shrink: async (f) => f, undoMs: 25 });
  await tick(30);
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  const open = async () => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="play"]')); await tick(20); };
  return { win, db, $, $$, open };
}
const tr = (t) => EN.get(t) ?? EN_PATTERNS.map(([re, to]) => (re.test(t) ? t.replace(re, to) : null)).find(Boolean) ?? null;

// ---------- 1: «Bild hinzufügen» sperrt «Neu erzeugen» ----------
test("Prüfung 6/1: während ein Bild bei Claude ist, startet «Neu erzeugen» nicht, und das Bild landet in der bestehenden Fassung", async () => {
  const fresh = sampleLesson(); fresh.steps[0].title = "Neu gebaut";
  const gates = {}, kinds = [];
  const sample = withImages(async (input, opts) => {
    const kind = opts?.images ? "img" : "regen"; kinds.push(kind);
    await new Promise((r) => { gates[kind] = r; });
    return { text: kind === "img" ? JSON.stringify({ title: "Bild", image: { index: 0, alt: "", spots: [] }, lines: [{ text: "Schau.", language: "de", reveal: [] }] }) : JSON.stringify(fresh) };
  });
  const { win, db, $, open } = await boot({ sample, assets: fakeAssets() });
  await open();
  const input = $("#add-image-file"); Object.defineProperty(input, "files", { value: [new win.File(["x"], "a.png", { type: "image/png" })], configurable: true });
  $('[data-act="add-image"]').click(); await waitFor(() => gates.img);
  $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]').click(); await tick(30);
  assert.deepEqual(kinds, ["img"], "«Neu erzeugen» darf nicht starten, solange das Bild läuft");
  assert.match($("#lesson-msg").textContent, /Bild/);
  gates.img(); await waitFor(() => db.data.get("lessons/l1").steps.length === 6);
  assert.equal(db.data.get("lessons/l1").steps[0].title, "Schritt 1");
});
test("Prüfung 6/1: wurde die Lektion inzwischen ersetzt, überschreibt das Bild die neue Fassung nicht", async () => {
  let gate; const fresh = sampleLesson(); fresh.steps[0].title = "Andere Fassung";
  const sample = withImages(async () => { await new Promise((r) => { gate = r; }); return { text: JSON.stringify({ title: "Bild", image: { index: 0, alt: "", spots: [] }, lines: [{ text: "Schau.", language: "de", reveal: [] }] }) }; });
  const assets = fakeAssets();
  const { win, db, $, open } = await boot({ sample, assets });
  await open();
  const input = $("#add-image-file"); Object.defineProperty(input, "files", { value: [new win.File(["x"], "a.png", { type: "image/png" })], configurable: true });
  $('[data-act="add-image"]').click(); await waitFor(() => gate);
  // Ein anderes Fenster hat inzwischen eine neue Fassung gespeichert (der Abgleich übernimmt sie).
  await db.doc("lessons/l1").set({ ...fresh, id: "l1" }); await tick(40);
  gate(); await tick(80);
  const saved = db.data.get("lessons/l1");
  assert.equal(saved.steps[0].title, "Andere Fassung");
  assert.equal(saved.steps.length, 5);
  assert.deepEqual(assets.deleted, ["asset001"]);
});

// ---------- 2: «Neu erzeugen», weg und wieder zurück ----------
test("Prüfung 6/2: nach Neu erzeugen, Wegblättern und erneutem Öffnen ist der Knopf gesperrt und am Ende steht die neue Fassung da", async () => {
  const fresh = sampleLesson(); fresh.steps[0].title = "Neu gebaut";
  let release; const gate = new Promise((r) => { release = r; });
  const calls = [];
  const sample = async (input) => { calls.push(input); await gate; return { text: JSON.stringify(fresh), truncated: false }; };
  const { win, db, $, open } = await boot({ sample });
  await open();
  $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]').click(); await tick(20);
  win.location.hash = "#karte"; await tick(30);
  await open();
  assert.equal($('[data-act="regenerate"]').disabled, true, "zweiter Lauf darf nicht startbar sein");
  $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]')?.click(); await tick(20);
  assert.equal(calls.length, 1);
  release();
  await waitFor(() => $("#steps button .step-name")?.textContent === "Neu gebaut");
  assert.equal(db.data.get("lessons/l1").steps[0].title, "Neu gebaut");
  assert.equal($('[data-act="regenerate"]').disabled, false);
});

// ---------- 3: Fokus auf einem Begriff bleibt beim Satzwechsel ----------
test("Prüfung 6/3: beim Satzwechsel bleibt der Tastaturfokus auf einem Begriff im Erklärtext", async () => {
  const raw = sampleLesson(); raw.steps[0].lines[0].text = "Der Benutzer nutzt einen Scaling Plan.";
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); const d = win.document;
  const textEl = d.createElement("div"), demoEl = d.createElement("div"); d.body.append(textEl, demoEl);
  let release = () => {}; const gate = () => new Promise((r) => { release = r; });
  const voice = createVoice({ mode: "off", wait: gate });
  const player = createPlayer({ lesson, svg, textEl, demoEl, voice, wait: noWait, terms: ["Scaling Plan"] });
  player.go(0); await tick(5);
  const b = textEl.querySelector("button.term"); b.focus();
  assert.equal(d.activeElement, b);
  release(); await tick(5);
  assert.equal(b.isConnected, true);
  assert.equal(d.activeElement, b);
  // Der gerade gesprochene Satz ist trotzdem markiert.
  assert.equal(textEl.querySelectorAll("p.now").length, 1);
  assert.equal(textEl.querySelector("p.now").textContent, "Er landet im Host Pool.");
});

// ---------- 4: Tempowechsel beendet «Am Stück anhören» nicht ----------
test("Prüfung 6/4: ein Tempowechsel während «Am Stück anhören» lässt die Lektion bis zum Schluss weiterlaufen", async () => {
  const synth = fakeSynth(); synth.voices = VOICES; synth.auto = false;
  const { $, win, open } = await boot({}, { settings: { autoPlay: false, voice: "system" }, before: (w) => { w.speechSynthesis = synth; w.SpeechSynthesisUtterance = FakeUtterance; } });
  await open();
  $('[data-act="listen-all"]').click(); await tick(10);
  $("#rate").value = "1.3"; $("#rate").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(10);
  for (let n = 0; n < 60; n++) { const u = synth.pending.shift(); if (!u) { await tick(5); continue; } u.onend?.(); await tick(5); }
  assert.equal($("#steps [aria-current]")?.querySelector(".step-name").textContent, "Schritt 5");
});

// ---------- 5: zweimal Enter fragt nur einmal; neu Getipptes bleibt stehen ----------
test("Prüfung 6/5: zweimal Enter stellt die Frage nur einmal, und was inzwischen getippt wurde, bleibt im Feld", async () => {
  const calls = [], rel = [];
  const sample = async (i) => { if (String(i).includes("Beantworte die Frage an der Wandtafel")) return { text: "" }; calls.push(i); await new Promise((r) => rel.push(r)); return { text: JSON.stringify({ answer: "Antwort " + calls.length }) }; }; // seit 1.12.2026 zuerst die Tafel-Antwort (hier leer: Textweg)
  const { win, $, open } = await boot({ sample });
  await open();
  $("#ask-input").value = "Was ist ein Host Pool?";
  const enter = () => $("#ask-input").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  enter(); enter(); await tick(10);
  assert.equal(calls.length, 1);
  $("#ask-input").value = "Und ein Scaling Plan?";
  rel.forEach((r) => r()); await waitFor(() => /Antwort 1/.test($("#panel-ask")?.textContent ?? ""));
  assert.equal($("#ask-input").value, "Und ein Scaling Plan?");
  // Danach geht die nächste Frage wieder.
  enter(); await tick(10);
  assert.equal(calls.length, 2);
  rel.at(-1)(); await waitFor(() => $("#ask-input").value === "");
});

// ---------- 6: #print-root bleibt nicht liegen ----------
test("Prüfung 6/6: die Druckkopie des Spickzettels verschwindet nach dem Drucken, beim Zuklappen und beim Verlassen der Lektion", async () => {
  const { win, $, open } = await boot({}, { before: (w) => { w.print = () => { w.dispatchEvent(new w.Event("beforeprint")); }; } });
  await open();
  const print = () => { $('[data-act="sheet-print"]').click(); assert.ok($("#print-root")); };
  $('[data-act="sheet"]').click(); print();
  win.dispatchEvent(new win.Event("afterprint"));
  assert.equal($("#print-root"), null, "nach dem Drucken");
  print(); $('[data-act="sheet"]').click();
  assert.equal($("#print-root"), null, "Spickzettel zugeklappt");
  $('[data-act="sheet"]').click(); print();
  win.location.hash = "#karte"; await tick(30);
  assert.equal($("#print-root"), null, "Lektion verlassen");
});

// ---------- 7: Texte der App im Bildschritt werden übersetzt ----------
function imageLesson() {
  const l = sampleLesson();
  l.steps[0] = { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "", text: "Anlegen", next: false }, { id: "s2", x: 40, y: 10, w: 20, h: 6, label: "Speichern", text: "Sichert.", next: true }] }, lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] };
  return l;
}
test("Prüfung 6/7: in der englischen Oberfläche sind die Texte der App im Bildschritt englisch, die Inhalte der Lektion bleiben", async () => {
  const { win, $, $$, open } = await boot({}, { settings: { uiLanguage: "en", autoPlay: false, voice: "off" }, lesson: imageLesson() });
  await open(); await tick(30);
  const spots = $$(".imagestep button.spot");
  assert.equal(spots[0].getAttribute("aria-label"), "Marker 1");
  assert.equal(spots[1].getAttribute("aria-label"), "Speichern", "Beschriftung aus der Lektion bleibt");
  spots[0].click(); await tick(10);
  assert.equal($(".imagestep .spotinfo .label").textContent, "Marker 1");
  assert.equal($(".imagestep .spotinfo .text").textContent, "Anlegen");
  $(".imagestep .shot").dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(10);
  assert.equal($(".imagestep .spotinfo .text").textContent, "The marked spot “Speichern” leads on.");
  // Ohne Bild: der Hinweis der App ist übersetzt.
  $(".imagestep img").dispatchEvent(new win.Event("error")); await tick(10);
  assert.equal($(".imagestep p.meta").textContent, "The image is not available here.");
});

// ---------- 8: Schalter «Datenfluss auf Pfeilen» gilt für den Ablauf ----------
test("Prüfung 6/8: ist «Datenfluss auf Pfeilen» aus, läuft kein Ablauf-Punkt und «Ablauf abspielen» ist versteckt", async () => {
  const { renderScene, revealAll, playFlow } = await import("../src/scene.js");
  const win = makeDom(); const svg = makeSvg(win);
  win.document.documentElement.classList.add("no-anim-flow");
  renderScene(svg, sampleLesson().steps[0].scene); revealAll(svg);
  let waited = 0;
  assert.equal(await playFlow(svg, ["a", "b"], { wait: async () => { waited++; } }), "done");
  assert.equal(waited, 0); assert.equal(svg.querySelector(".flowdot"), null);

  const l = sampleLesson(); l.steps[0].flow = ["a", "b"];
  const app = await boot({}, { settings: { autoPlay: false, voice: "off", calm: false, animFlow: false }, lesson: l });
  await app.open();
  assert.equal(app.$('[data-act="flow"]').hidden, true);
  const on = await boot({}, { settings: { autoPlay: false, voice: "off", calm: false }, lesson: l });
  await on.open();
  assert.equal(on.$('[data-act="flow"]').hidden, false, "eingeschaltet bleibt der Knopf");
});

// ---------- 9: «Kurz erklären» fragt in der Sprache der Oberfläche bzw. der Lektion ----------
test("Prüfung 6/9: «Kurz erklären» stellt die Frage in der englischen Oberfläche englisch", async () => {
  const calls = [];
  const sample = async (i) => { calls.push(i); return { text: JSON.stringify({ answer: "A plan." }) }; };
  const l = sampleLesson(); l.steps[0].lines[0].text = "Der Benutzer nutzt einen Scaling Plan.";
  const { $, open } = await boot({ sample }, { settings: { uiLanguage: "en", autoPlay: false, voice: "off" }, lesson: l });
  await open();
  $("#panel-text button.term, .spoken button.term").click(); await tick(10);
  $('[data-act="explain"]').click(); await waitFor(() => calls.length === 1);
  assert.match(calls[0], /What is “Scaling Plan” and what role does it play here\?/);
  assert.doesNotMatch(calls[0], /welche Rolle spielt/);
});
test("Prüfung 6/9: «Kurz erklären» fragt bei einer englischen Lektion englisch, sonst deutsch", async () => {
  for (const [language, want] of [["en", /What is “Scaling Plan” and what role does it play here\?/], ["de", /Was ist «Scaling Plan» und welche Rolle spielt es hier\?/]]) {
    const calls = [];
    const sample = async (i) => { calls.push(i); return { text: JSON.stringify({ answer: "A plan." }) }; };
    const l = sampleLesson(); l.language = language; l.steps[0].lines[0].text = "Der Benutzer nutzt einen Scaling Plan.";
    const { $, open } = await boot({ sample }, { lesson: l });
    await open();
    $(".spoken button.term").click(); await tick(10);
    $('[data-act="explain"]').click(); await waitFor(() => calls.length === 1);
    assert.match(calls[0], want);
  }
});

// ---------- 10: Karteikarten: Vorsatz im aria-label wird übersetzt ----------
test("Prüfung 6/10: «Vorderseite»/«Rückseite» im aria-label der Karte wird übersetzt, der Kartentext nicht", async () => {
  const { renderReview } = await import("../src/cards.js");
  const w = makeDom('<!DOCTYPE html><body><div id="r"></div><div id="s"></div></body>');
  const t = createTranslator(w.document.body, EN, EN_PATTERNS); t.enable();
  const cards = [{ front: { text: "Speichern", language: "de" }, back: { text: "Schliessen", language: "de" } }];
  renderCards(w.document.getElementById("r"), cards, {}); renderReview(w.document.getElementById("s"), cards, { due: [0] });
  await tick(5);
  for (const card of w.document.querySelectorAll(".card")) {
    assert.equal(card.getAttribute("aria-label"), "Front: Speichern");
    assert.equal(card.textContent, "Speichern");
    card.click(); await tick(5);
    assert.equal(card.getAttribute("aria-label"), "Back: Schliessen");
    assert.equal(card.textContent, "Schliessen");
  }
});

// ---------- 11: Ersatzzeilen und leerer Bildschritt in der Sprache der Lektion ----------
test("Prüfung 6/11: Ersatzzeilen bekommen die Sprache der Lektion, der leere Bildschritt spricht englisch", async () => {
  const l = sampleLesson(); l.language = "en";
  l.steps[0].lines = []; l.steps[1] = { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [] }, lines: [] };
  const { lesson } = validateLesson(l);
  assert.equal(lesson.steps[0].lines[0].language, "en");
  assert.equal(lesson.steps[1].lines[0].language, "en");
  const empty = emptyImageStep("asset1", "en");
  assert.equal(empty.lines[0].language, "en");
  assert.match(empty.lines[0].text, /no explanation for this image yet/);
  assert.equal(emptyImageStep("asset1").lines[0].language, "de");
  const step = await generateImageStep(null, { lesson: { ...lesson }, stepIndex: 0, language: "en", image: { assetId: "a1", send: false } });
  assert.equal(step.lines[0].language, "en");
  assert.equal(step.title, "Image");
});

test("Prüfung 6: neue Texte sind übersetzt", () => {
  for (const t of ["Es wird gerade ein Bild eingefügt. Warte, bis es fertig ist.", "Die Lektion wurde inzwischen geändert. Öffne sie neu und versuch es nochmals.", "Die Lektion wurde geändert. Die Änderung erscheint, sobald du hier fertig bist.", "Die neue Fassung ist da. Sie erscheint, sobald du hier fertig bist.", "Es läuft schon eine Frage. Warte auf die Antwort."]) assert.ok(tr(t), `nicht übersetzt: ${t}`);
  assert.equal(tr("Was ist «Host Pool» und welche Rolle spielt es hier?"), "What is “Host Pool” and what role does it play here?");
});

// ---------- Nachprüfung ----------
const imgReply = (t) => ({ text: JSON.stringify({ title: t, image: { index: 0, alt: "", spots: [] }, lines: [{ text: "Schau.", language: "de", reveal: [] }] }) });
const pickImage = (win, $) => { const input = $("#add-image-file"); Object.defineProperty(input, "files", { value: [new win.File(["x"], "a.png", { type: "image/png" })], configurable: true }); };
test("Nachprüfung 6/1: Bild läuft, Lektion neu geöffnet: die neue Ansicht zeigt danach das Bild, ein zweites Bild behält das erste", async () => {
  const gates = []; let n = 0;
  const sample = withImages(async () => { const k = ++n; await new Promise((r) => gates.push(r)); return imgReply("Bild" + k); });
  const assets = fakeAssets();
  const { win, db, $, $$, open } = await boot({ sample, assets });
  await open();
  pickImage(win, $); $('[data-act="add-image"]').click(); await waitFor(() => gates.length === 1);
  win.location.hash = "#karte"; await tick(30);
  await open();
  gates[0](); await waitFor(() => db.data.get("lessons/l1").steps.length === 6);
  await waitFor(() => $$("#steps button").length === 6);
  pickImage(win, $); $('[data-act="add-image"]').click(); await waitFor(() => gates.length === 2);
  gates[1](); await waitFor(() => db.data.get("lessons/l1").steps.length === 7);
  const titles = db.data.get("lessons/l1").steps.map((s) => s.title);
  assert.ok(titles.includes("Bild1") && titles.includes("Bild2"), String(titles));
  assert.deepEqual(assets.deleted, []);
});
test("Nachprüfung 6/1: eine veraltete Ansicht speichert keine Änderung über eine neuere Fassung (Bild, Markierungen, Schritt löschen)", async () => {
  const l = sampleLesson();
  l.steps[0] = { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "A", text: "B", next: false }] }, lines: [{ text: "Schau.", language: "de", reveal: [] }] };
  const gates = []; let n = 0;
  const sample = withImages(async () => { const k = ++n; await new Promise((r) => gates.push(r)); return imgReply("Bild" + k); });
  const assets = fakeAssets();
  const { win, db, $, $$, open } = await boot({ sample, assets }, { lesson: l });
  await open();
  // Bild 1 läuft in Ansicht A; die Lektion wird neu geöffnet (Ansicht B), dort wird getippt: B baut sich nicht neu auf.
  pickImage(win, $); $('[data-act="add-image"]').click(); await waitFor(() => gates.length === 1);
  win.location.hash = "#karte"; await tick(30);
  await open();
  $("#ask-input").value = "angefangen";
  gates[0](); await waitFor(() => db.data.get("lessons/l1").steps.length === 6); await tick(30);
  assert.equal($("#ask-input").value, "angefangen", "B wird nicht unter den Händen neu aufgebaut");
  assert.equal($$("#steps button").length, 5);
  assert.match($("#lesson-msg").textContent, /Änderung erscheint/);
  // B ist veraltet: Bild, Markierungen und Schritt löschen speichern nichts.
  pickImage(win, $); $('[data-act="add-image"]').click(); await waitFor(() => gates.length === 2); gates[1](); await tick(60);
  assert.equal(db.data.get("lessons/l1").steps.length, 6);
  assert.ok(db.data.get("lessons/l1").steps.some((s) => s.title === "Bild1"));
  assert.deepEqual(assets.deleted, ["asset002"], "hochgeladenes Bild wieder gelöscht");
  assert.match($("#lesson-msg").textContent, /inzwischen geändert/);
  $("#steps button").click(); await tick(10);
  $('[data-act="edit-spots"]').click(); $('[data-act="spots-save"]').click(); await tick(30);
  assert.equal(db.data.get("lessons/l1").steps.length, 6);
  assert.ok(db.data.get("lessons/l1").steps.some((s) => s.title === "Bild1"));
  $('[data-act="step-delete"]').click(); $('[data-act="step-delete-confirm"]').click(); await tick(30);
  assert.equal(db.data.get("lessons/l1").steps.length, 6);
  // Leeres Feld: B zeigt die gespeicherte Fassung.
  [...win.document.querySelectorAll("#edit-box .controls button")].find((b) => b.textContent === "Abbrechen").click(); // Bearbeiten beenden
  $("#ask-input").value = ""; $("#ask-input").dispatchEvent(new win.Event("input", { bubbles: true }));
  await waitFor(() => $$("#steps button").length === 6);
});
test("Nachprüfung 6/2: Ende von «Neu erzeugen» baut eine neu geöffnete Ansicht nicht unter einer angefangenen Frage neu auf", async () => {
  const fresh = sampleLesson(); fresh.steps[0].title = "Neu gebaut";
  let release; const gate = new Promise((r) => { release = r; });
  const sample = async () => { await gate; return { text: JSON.stringify(fresh), truncated: false }; };
  const { win, $, open } = await boot({ sample });
  await open();
  $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]').click(); await tick(20);
  win.location.hash = "#karte"; await tick(30);
  await open();
  $("#ask-input").value = "Meine halbe Frage";
  release(); await tick(80);
  assert.equal($("#ask-input").value, "Meine halbe Frage");
  assert.equal($("#steps button .step-name").textContent, "Schritt 1");
  assert.match($("#lesson-msg").textContent, /neue Fassung/);
  // Sobald das Feld leer ist, erscheint die neue Fassung.
  $("#ask-input").value = ""; $("#ask-input").dispatchEvent(new win.Event("input", { bubbles: true }));
  await waitFor(() => $("#steps button .step-name")?.textContent === "Neu gebaut");
});
test("Nachprüfung 6/3: eine Sperre wird nur von ihrem eigenen Lauf gelöscht", async () => {
  const fresh = sampleLesson(); fresh.steps[0].title = "Neu gebaut";
  const gates = [], kinds = [];
  const sample = withImages(async (input, opts) => { kinds.push(opts?.images ? "img" : "regen"); await new Promise((r) => gates.push(r)); return opts?.images ? imgReply("Bild") : { text: JSON.stringify(fresh) }; });
  const { win, db, $, open } = await boot({ sample, assets: fakeAssets() });
  await open();
  $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]').click(); await waitFor(() => gates.length === 1);
  gates[0](); await waitFor(() => $("#steps button .step-name")?.textContent === "Neu gebaut");
  // Neuer Lauf in der neuen Ansicht: ein Bild
  pickImage(win, $); $('[data-act="add-image"]').click(); await waitFor(() => gates.length === 2);
  $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]').click(); await tick(30);
  assert.deepEqual(kinds, ["regen", "img"], "das Bild sperrt «Neu erzeugen»");
  gates[1](); await waitFor(() => db.data.get("lessons/l1").steps.length === 6);
});
test("Nachprüfung 6/4: ein Tempowechsel zwischen zwei Schritten bei «Am Stück anhören» wiederholt keinen Satz", async () => {
  const synth = fakeSynth(); synth.voices = VOICES; synth.auto = false;
  let release = null; const wait = (ms) => (ms === 800 ? new Promise((r) => { release = r; }) : Promise.resolve());
  const { $, win, open } = await boot({}, { wait, settings: { autoPlay: false, voice: "system" }, before: (w) => { w.speechSynthesis = synth; w.SpeechSynthesisUtterance = FakeUtterance; } });
  await open();
  $('[data-act="listen-all"]').click(); await tick(10);
  for (let n = 0; n < 20 && !release; n++) { const u = synth.pending.shift(); if (u) u.onend?.(); await tick(5); }
  assert.ok(release, "Pause zwischen den Schritten erreicht");
  const before = synth.spoken.length;
  $("#rate").value = "1.3"; $("#rate").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(10);
  assert.equal(synth.spoken.length, before, "kein Satz noch einmal");
  release(); await tick(20);
  assert.equal($("#steps [aria-current]")?.querySelector(".step-name").textContent, "Schritt 2");
});
test("Nachprüfung 6/5: «Kurz erklären» lässt die Wahl stehen, solange noch eine Frage läuft", async () => {
  const rel = [];
  const sample = async () => { await new Promise((r) => rel.push(r)); return { text: JSON.stringify({ answer: "A." }) }; };
  const l = sampleLesson(); l.steps[0].lines[0].text = "Der Benutzer nutzt einen Scaling Plan.";
  const { win, $, open } = await boot({ sample }, { lesson: l });
  await open();
  $("#ask-input").value = "Was ist ein Host Pool?";
  $("#ask-input").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick(10);
  $(".spoken button.term").click(); await tick(10);
  $('[data-act="explain"]').click(); await tick(10);
  assert.ok($('[data-act="explain"]'), "die Wahl bleibt stehen");
  assert.match($("#lesson-msg").textContent, /läuft schon eine Frage/);
  assert.equal(rel.length, 1);
  rel[0](); await tick(30);
});
