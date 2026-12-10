import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-11-28T11:00:00Z");
const base = () => ({ ...sampleLesson(), id: "l1", status: "researched", asOf: "2026-10-01",
  issues: [{ title: "Altes Problem", text: "ist behoben" }],
  sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }],
  practice: { requirements: ["Alte Voraussetzung."], pitfalls: [{ symptom: "S", cause: "C", fix: "F" }], guide: [{ title: "Erster Schritt", action: "Tu das.", check: "Prüf das." }], guideVia: "cli" } });
const result = { checkedAt: "2026-11-28", issues: [{ title: "Neues Problem", text: "seit November" }], requirements: ["Neue Voraussetzung."], pitfalls: [{ symptom: "S2", cause: "C2", fix: "F2" }],
  sources: [{ title: "Known Issues", url: "https://learn.microsoft.com/b" }, { title: "Doku", url: "https://learn.microsoft.com/a" }, { title: "böse", url: "javascript:alert(1)" }] };
const setup = async (res = result, entry = {}) => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", base());
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", topic: "AVD", status: "done", result: res, ...entry });
  return { db, s };
};

test("validateLesson behält checkedAt, wenn es ein Datum ist", () => {
  assert.equal(validateLesson({ ...sampleLesson(), checkedAt: "2026-11-28" }).lesson.checkedAt, "2026-11-28");
  assert.equal(validateLesson({ ...sampleLesson(), checkedAt: "gestern" }).lesson.checkedAt, "");
  assert.equal(validateLesson(sampleLesson()).lesson.checkedAt, "");
});
test("applyChecks: Probleme und Praxis werden ersetzt, Quellen ergänzt, das Datum gesetzt, der Eintrag gelöscht", async () => {
  const { db, s } = await setup();
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.issues, [{ title: "Neues Problem", text: "seit November" }]);
  assert.deepEqual(l.practice.requirements, ["Neue Voraussetzung."]);
  assert.equal(l.practice.pitfalls[0].symptom, "S2");
  assert.equal(l.checkedAt, "2026-11-28");
  assert.deepEqual(l.sources.map((x) => x.url), ["https://learn.microsoft.com/b", "https://learn.microsoft.com/a"], "neue Quellen zuerst, keine doppelt, nichts ohne https");
  assert.equal(db.data.has("queue/q1"), false);
});
test("applyChecks: Schritte, Stand, Karten und die Anleitung bleiben unverändert", async () => {
  const { db, s } = await setup();
  const before = structuredClone(db.data.get("lessons/l1"));
  await s.applyChecks();
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.steps, before.steps);
  assert.equal(l.status, "researched"); assert.equal(l.asOf, "2026-10-01");
  assert.deepEqual(l.cards, before.cards);
  assert.deepEqual(l.practice.guide, before.practice.guide); assert.equal(l.practice.guideVia, "cli");
});
test("applyChecks: keine Probleme mehr → die Liste wird leer; leere Praxis-Listen lassen das Bisherige stehen", async () => {
  const { db, s } = await setup({ checkedAt: "2026-11-28", issues: [], requirements: [], pitfalls: [], sources: [{ title: "Known Issues", url: "https://learn.microsoft.com/b" }] });
  await s.applyChecks();
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.issues, []);
  assert.deepEqual(l.practice.requirements, ["Alte Voraussetzung."]);
  assert.equal(l.practice.pitfalls.length, 1);
  assert.equal(l.checkedAt, "2026-11-28");
});
test("applyChecks: ohne Datum im Ergebnis gilt heute", async () => {
  const a = await setup({ issues: [], sources: [{ title: "Known Issues", url: "https://learn.microsoft.com/b" }] });
  await a.s.applyChecks();
  assert.equal(a.db.data.get("lessons/l1").checkedAt, "2026-11-28");
});
test("applyChecks: ein unbrauchbares oder leeres Ergebnis ändert die Lektion nicht; der Eintrag zeigt den Fehler", async () => {
  for (const bad of ["kaputt", {}, { issues: "x" }, null, [1]]) {
    const b = await setup(bad);
    assert.deepEqual(await b.s.applyChecks(), []);
    const l = b.db.data.get("lessons/l1");
    assert.equal(l.issues[0].title, "Altes Problem"); assert.equal(l.checkedAt, undefined);
    const q = b.db.data.get("queue/q1");
    assert.equal(q.status, "error"); assert.match(q.error, /unbrauchbar/); assert.equal(q.result, undefined);
    assert.equal(q.type, "check"); assert.equal(q.lessonId, "l1");
  }
});
test("applyChecks: neue Quellen kommen auch bei voller Liste hinein; Quellen ohne Adresse bleiben", async () => {
  const { db, s } = await setup();
  db.data.set("lessons/l1", { ...base(), sources: [{ title: "Eigenes PDF", url: "" }, ...Array.from({ length: 12 }, (_, i) => ({ title: `Alt${i}`, url: `https://example.com/alt${i}` }))] });
  await s.applyChecks();
  const src = db.data.get("lessons/l1").sources;
  assert.equal(src.length, 15); // seit Prüfung 10 fällt keine bisherige Quelle still weg (Grenze 30)
  assert.ok(src.some((x) => x.url === "https://learn.microsoft.com/b"));
  assert.ok(src.some((x) => x.title === "Eigenes PDF"));
});
test("applyChecks: eine Kennung mit Pfadzeichen wird nicht gelesen, der Eintrag verschwindet", async () => {
  const { db, s } = await setup(result, { lessonId: "../settings/main" });
  db.data.set("settings/main", { profile: "x" });
  assert.deepEqual(await s.applyChecks(), []);
  assert.deepEqual(db.data.get("settings/main"), { profile: "x" });
  assert.equal(db.data.has("queue/q1"), false);
});
test("applyChecks: offene, laufende und fehlgeschlagene Einträge sowie andere Typen bleiben liegen", async () => {
  const { db, s } = await setup(result, { status: "working" });
  db.data.set("queue/q2", { id: "q2", type: "refresh", lessonId: "l1", status: "done" });
  db.data.set("queue/q3", { id: "q3", type: "check", lessonId: "l1", status: "error", error: "x" });
  assert.deepEqual(await s.applyChecks(), []);
  assert.ok(db.data.has("queue/q1")); assert.ok(db.data.has("queue/q2")); assert.ok(db.data.has("queue/q3"));
});
test("applyChecks: gelöschte Lektion → nur der Eintrag verschwindet", async () => {
  const { db, s } = await setup();
  db.data.delete("lessons/l1");
  assert.deepEqual(await s.applyChecks(), []);
  assert.equal(db.data.has("lessons/l1"), false);
  assert.equal(db.data.has("queue/q1"), false);
});
test("applyChecks: bisherige Quellen bleiben, höchstens 30", async () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ title: `Q${i}`, url: `https://example.com/${i}` }));
  const { db, s } = await setup({ ...result, sources: many });
  await s.applyChecks();
  assert.equal(db.data.get("lessons/l1").sources.length, 21);
});

// ---------- in der App ----------
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeSample, noWait } from "./fakes.js";
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db, hash = "") {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  return { win, $ };
}
const openL1 = async ($, win) => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(20); }; // Prüfung 12: auf die Lektion warten

test("«Nur Probleme und Praxis prüfen» stellt einen Auftrag vom Typ check in die Warteschlange", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db);
  await openL1($, win);
  $('[data-act="check"]').click(); await tick(30);
  const q = [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
  assert.equal(q.length, 1);
  assert.equal(q[0].type, "check"); assert.equal(q[0].lessonId, "l1"); assert.equal(q[0].status, "open");
  assert.match($("#lesson-msg").textContent, /Schritte, Bilder und dein Fortschritt bleiben/);
  $('[data-act="check"]').click(); await tick(30);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 1, "kein zweiter Auftrag, solange einer wartet");
});
test("eigene Unterlagen haben den Knopf nicht", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...base(), sourceType: "document" });
  const { $, win } = await boot(db);
  await openL1($, win);
  assert.equal($('[data-act="check"]').hidden, true);
});
test("beim Start wird ein fertiges Ergebnis übernommen, bevor erledigte Einträge verschwinden", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result });
  const { $, win } = await boot(db);
  assert.equal(db.data.get("lessons/l1").checkedAt, "2026-11-28");
  assert.equal(db.data.has("queue/q1"), false);
  await openL1($, win);
  assert.match($("#issues").textContent, /Neues Problem/);
  assert.match($("#issues").textContent, /Geprüft am 28\.11\.2026/);
});
test("Ergebnis kommt bei offener Lektion an: Kästen sind neu, Fortschritt und Schritt bleiben", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: NOW.toISOString() });
  const { $, win } = await boot(db);
  await openL1($, win);
  assert.match($("#issues").textContent, /Altes Problem/);
  await db.doc("queue/q1").set({ id: "q1", type: "check", lessonId: "l1", status: "done", result }); await tick(80);
  assert.match($("#issues").textContent, /Neues Problem/);
  assert.match($("#lesson-msg").textContent, /wurden geprüft/);
  assert.ok(db.data.get("progress/l1").seen.length >= 2, "der Fortschritt wurde nicht zurückgesetzt");
  assert.equal(db.data.has("queue/q1"), false);
});
test("Task-Text beschreibt die Teil-Aktualisierung: Ergebnis im Eintrag, Lektion und Fortschritt unberührt", async () => {
  const fs = await import("node:fs");
  const md = fs.readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(md, /- "check": Teil-Aktualisierung/);
  assert.match(md, /im Feld "result"/);
  assert.match(md, /ändere weder lessons\/\{lessonId\} noch progress\/\{lessonId\}/);
  assert.match(md, /behält dabei alle bisherigen Felder/); assert.match(md, /Bei type "check" und "verify" schreibst du "result" und status "done" mit finishedAt in einem Schreiben/);
});
test("zweite Prüfung am selben Tag: die offene Lektion zeigt das neue Ergebnis", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...base(), checkedAt: "2026-11-28" });
  const { $, win } = await boot(db);
  await openL1($, win);
  await db.doc("queue/q1").set({ id: "q1", type: "check", lessonId: "l1", status: "done", result: { ...result, issues: [{ title: "Zweites Problem", text: "neu" }] } }); await tick(80);
  assert.match($("#issues").textContent, /Zweites Problem/);
});
test("Ergebnis kommt an, während eine Frage getippt wird: nichts geht verloren, ein Hinweis erscheint", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db);
  await openL1($, win);
  $("#ask-input").value = "Halb getippt";
  await db.doc("queue/q1").set({ id: "q1", type: "check", lessonId: "l1", status: "done", result }); await tick(80);
  assert.equal($("#ask-input").value, "Halb getippt");
  assert.match($("#lesson-msg").textContent, /wurden geprüft\. Du siehst sie, sobald du die Lektion neu öffnest/);
  assert.equal(db.data.get("lessons/l1").issues[0].title, "Neues Problem");
});
test("Ergebnis kommt an, während «Karteikarten» offen ist: die Ansicht bleibt bedienbar", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db);
  await openL1($, win); win.location.hash = "#karten"; await tick(30);
  await db.doc("queue/q1").set({ id: "q1", type: "check", lessonId: "l1", status: "done", result }); await tick(80);
  const [f, b] = win.document.querySelectorAll(".card-new input");
  f.value = "Neu?"; b.value = "Ja";
  $(".card-new").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
  assert.equal(win.document.querySelectorAll(".card-row").length, 2);
});

// ---------- Stimme in der App ----------
test("Limit der natürlichen Stimme mit ausgeschaltetem Einspringen: keine eingebaute Stimme, die Schritte laufen ohne Ton von selbst weiter und die Meldung nennt die Wartezeit", async () => {
  const { fakeSynth, FakeUtterance } = await import("./fakes.js");
  const db = fakeDb(); db.data.set("lessons/l1", base()); db.data.set("settings/main", { voiceTakeover: false, autoPlay: true, autoChosen: true }); // Weiterlaufen selbst gewählt (in «Klar strukturiert» sonst aus)
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const synth = fakeSynth(); win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance;
  const tts = { calls: 0, onLine() {}, onState() {}, async speak() { tts.calls++; throw { code: "rate_limited", retryAfterMs: 25 * 60000 }; }, stop() {}, pause() {}, resume() {} };
  await startApp({ claude: { use: async (n) => ({ db, tts })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  await openL1($, win);
  $('[data-act="play"]').click(); await tick(60);
  assert.equal(tts.calls, 1, "ein Versuch, danach kein neuer pro Schritt");
  assert.equal(synth.spoken.length, 0, "die eingebaute Stimme springt nicht ein");
  assert.match($("#voice-hint").textContent, /Limit erreicht und ist etwa um \d{2}:\d{2} Uhr wieder frei\. Bis dahin läuft die Lektion ohne Ton/);
  assert.doesNotMatch($("#lesson-msg").textContent, /Limit erreicht/, "der Grund steht nur einmal da");
  assert.equal($("#voice-mode").value, "claude");
  assert.ok(db.data.get("progress/l1").seen.length >= 2, "die Schritte sind von selbst weitergegangen");
  win.location.hash = "#profil"; await tick(30);
  assert.match($("#voice-log").textContent, /Limit der natürlichen Stimme erreicht · Lektion läuft ohne Ton weiter/);
});
test("Standard: bei Limit springt die eingebaute Stimme ein, mit Hinweis; der Schalter lässt sich ausschalten", async () => {
  const { fakeSynth, FakeUtterance } = await import("./fakes.js");
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const synth = fakeSynth(); win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance;
  const tts = { onLine() {}, onState() {}, async speak() { throw { code: "rate_limited", retryAfterMs: 10 * 60000 }; }, stop() {}, pause() {}, resume() {} };
  await startApp({ claude: { use: async (n) => ({ db, tts })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  await openL1($, win);
  $('[data-act="play"]').click(); await tick(40);
  assert.ok(synth.spoken.length >= 1, "die eingebaute Stimme spricht");
  assert.match($("#voice-hint").textContent, /Limit erreicht und ist etwa um \d{2}:\d{2} Uhr wieder frei\. Bis dahin spricht die eingebaute Stimme/);
  assert.doesNotMatch($("#lesson-msg").textContent, /Limit erreicht/, "der Grund steht nur einmal da");
  win.location.hash = "#profil"; await tick(30);
  assert.equal($("#set-voice-fallback").checked, true, "Standard: ein");
  $("#set-voice-fallback").checked = false;
  $("#set-voice-fallback").closest("form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
  assert.equal(db.data.get("settings/main").voiceTakeover, false);
});
test("Einstellung «nach Demo oder Bild warten»: Standard ein; ausgeschaltet läuft die Wiedergabe über die Demo hinweg", async () => {
  const l = base(); l.steps[1].demo = { type: "toggle", prompt: "Was passiert?", switches: [{ id: "s", label: "Schalter", on: false }], outcomes: [{ when: { s: true }, text: "Folge", highlight: [] }], fallback: "Normal" };
  const db = fakeDb(); db.data.set("lessons/l1", l); db.data.set("settings/main", { autoPlay: true, autoChosen: true });
  const { $, win } = await boot(db, "#profil");
  assert.equal($("#set-pause-demo").checked, true);
  $("#set-pause-demo").checked = false;
  $("#set-pause-demo").closest("form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
  assert.equal(db.data.get("settings/main").pauseAtDemo, false);
  win.location.hash = "#karte"; await tick(30);
  await openL1($, win);
  $('[data-act="play"]').click(); await tick(80);
  assert.ok(db.data.get("progress/l1").seen.includes(2), "Schritt 3 wurde erreicht: " + JSON.stringify(db.data.get("progress/l1").seen));
});
test("Hinweis zur Stimme steht dauerhaft unter den Bedienknöpfen – auch in der nächsten Lektion und wenn die Meldezeile überschrieben wird", async () => {
  const { fakeSynth, FakeUtterance } = await import("./fakes.js");
  const db = fakeDb(); db.data.set("lessons/l1", base()); db.data.set("lessons/l2", { ...base(), id: "l2", title: "Zweite", topic: "Zweite" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const synth = fakeSynth(); win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance;
  const tts = { onLine() {}, onState() {}, async speak() { throw { code: "rate_limited", retryAfterMs: 10 * 60000 }; }, stop() {}, pause() {}, resume() {} };
  await startApp({ claude: { use: async (n) => ({ db, tts })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  await openL1($, win); await tick(40); // öffnet und spielt ab: der erste Versuch scheitert am Limit
  assert.equal($("#voice-hint").hidden, false);
  assert.match($("#voice-hint").textContent, /Die natürliche Stimme hat ihr Limit erreicht und ist etwa um \d{2}:\d{2} Uhr wieder frei\. Bis dahin spricht die eingebaute Stimme\./);
  win.location.hash = "#karte"; await tick(30);
  $('svg.map [data-id="l2"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(40);
  assert.equal($(".frame h2").textContent, "Zweite");
  assert.equal($("#voice-hint").hidden, false, "auch in der nächsten Lektion sichtbar");
  $("#voice-mode").value = "system"; $("#voice-mode").dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal($("#voice-hint").hidden, true, "bei ausdrücklich gewählter eingebauter Stimme kein Hinweis");
});
test("Einstellungen speichern sofort bei einer Änderung, ohne Knopf", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db, "#profil");
  assert.equal($('#settings-form button[type="submit"]'), null);
  $("#set-autoplay").checked = true;
  $("#set-autoplay").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(40);
  assert.equal(db.data.get("settings/main").autoPlay, true);
  assert.equal($("#settings-msg").textContent, "Gespeichert");
});
test("Lektion: «Ablauf abspielen» und «Gesamtbild zeigen» liegen im Menü «Mehr», die Bedienleiste ist als solche markiert, Begriffe sind eine Liste", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db);
  await openL1($, win);
  assert.ok($("#lesson-more .moremenu-items").contains($('[data-act="flow"]')));
  assert.ok($("#lesson-more .moremenu-items").contains($('[data-act="overview"]')));
  assert.ok($(".playbar").contains($('[data-act="play"]')));
  // Die Satzleiste gehört zur angehefteten Bedienleiste, sonst rutscht sie unter den Bildschirmrand
  assert.ok($(".playbar").contains($(".seekbar")));
  assert.equal($(".playbar").firstElementChild, $(".seekbar"));
  assert.equal(win.document.querySelectorAll("#glossary").length, 1);
  assert.equal($("#glossary dt .chip").tagName, "BUTTON");
  assert.equal(win.document.querySelectorAll("#glossary dt").length, win.document.querySelectorAll("#glossary dd").length);
});
test("Kopf der Lektion: Angaben stehen in einer Zeile, Hinweise nebeneinander; nichts fehlt", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db);
  await openL1($, win);
  const meta = $(".lesson-meta"), links = $(".lesson-links"); // seit «weitere Teile» 2: Angaben-Zeile und Reiter darunter
  assert.ok(meta.contains($("#lesson-plan")) && meta.contains($("#issues")), "Umfang und Probleme in der Angaben-Zeile");
  assert.ok(links.contains($("#practice")), "Praxis bei den Reitern");
  assert.ok($(".step-title").textContent.length > 0);
});
test("Quellen sind zugeklappt: zu sehen ist nur die Anzahl, die Liste steht im aufklappbaren Teil; ohne Quellen gibt es ihn nicht", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...base(), sources: [{ title: "Doku A", url: "https://learn.microsoft.com/a" }, { title: "Doku B", url: "https://learn.microsoft.com/b" }] });
  db.data.set("lessons/l2", { ...base(), id: "l2", title: "Ohne", sources: [] });
  const { $, win } = await boot(db);
  await openL1($, win);
  const box = $("#sources");
  assert.equal(box.tagName, "DETAILS"); assert.equal(box.open, false);
  assert.equal(box.querySelector("summary").textContent, "2 Quellen");
  assert.equal(box.querySelectorAll("li a").length, 2);
  assert.doesNotMatch($("#sources > summary").textContent, /Doku A/);
  win.location.hash = "#karte"; await tick(30);
  $('svg.map [data-id="l2"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(40);
  assert.equal($("#sources"), null);
});
test("applyChecks: Datum und Art einer bestehenden Quelle bleiben, wenn das Prüfergebnis dieselbe Adresse ohne sie nennt", async () => {
  const { db, s } = await setup();
  db.data.set("lessons/l1", { ...base(), sources: [{ title: "Doku", url: "https://learn.microsoft.com/a", date: "2026-09-01", kind: "vendor" }] });
  await s.applyChecks();
  const a = db.data.get("lessons/l1").sources.find((x) => x.url === "https://learn.microsoft.com/a");
  assert.deepEqual([a.date, a.kind], ["2026-09-01", "vendor"]);
});

// Menü «Mehr» als Kacheln (Variante B, Entscheid Guy 1.12.2026)
test("Menü «Mehr»: Stimme und Tempo oben, Kacheln mit Symbol, KI-Aufrufe getrennt darunter", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db);
  await openL1($, win);
  const m = $("#lesson-more .moremenu-items");
  const sel = m.querySelector(".menu-selects");
  assert.ok(sel && sel.querySelector("#voice-mode, select") && sel.querySelectorAll("label").length === 2, "Stimme und Tempo nebeneinander");
  const tiles = [...m.querySelectorAll(".menu-tiles > [data-act]")].map((b) => b.getAttribute("data-act"));
  assert.deepEqual(tiles, ["listen-all", "step-wise", "ink", "flow", "overview", "sheet", "share", "cards"]);
  const claude = m.querySelector(".menu-claude");
  assert.equal(claude.querySelector(".menu-head").textContent, "Ruft die KI auf");
  assert.ok(claude.contains($('[data-act="check"]')));
  assert.ok(!m.querySelector(".menu-tiles").contains($('[data-act="check"]')));
  const css = (await import("node:fs")).readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.menu-tiles\s*\{[^}]*display:\s*grid/);
  for (const a of ["listen-all", "step-wise", "ink", "flow", "overview", "sheet", "share", "cards"]) assert.match(css, new RegExp(`\\.menu-tiles > \\[data-act="${a}"\\]::before`), a);
  const block = css.slice(css.indexOf("/* Menü «Mehr» als Kacheln"));
  assert.doesNotMatch(block.slice(0, block.indexOf("/* Ende Menü")), /transition|animation/);
  assert.ok((await import("../src/i18n-en.js")).EN.has("Ruft die KI auf"));
});

// «Am Stück» ist Standard: die Kachel dreht um (Wunsch Guy, 1.12.2026)
test("Menü «Mehr»: mit «am Stück» als Standard heisst die Kachel «Schritt für Schritt anhören» und schaltet um", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db);
  await openL1($, win);
  const step = $('[data-act="step-wise"]'), all = $('[data-act="listen-all"]');
  assert.equal(step.hidden, false); assert.equal(all.hidden, true);
  assert.equal(step.textContent, "Schritt für Schritt anhören");
  assert.equal(step.getAttribute("aria-pressed"), "false");
  step.click(); await tick(30);
  assert.equal($('[data-act="step-wise"]').getAttribute("aria-pressed"), "true");
  assert.match($("#lesson-msg").textContent, /hält nach jedem Schritt an/);
  $('[data-act="step-wise"]').click(); await tick(30);
  assert.equal($('[data-act="step-wise"]').getAttribute("aria-pressed"), "false");
  assert.match($("#lesson-msg").textContent, /wieder am Stück/);
  const { EN } = await import("../src/i18n-en.js");
  assert.ok(EN.has("Schritt für Schritt anhören"));
});
test("Menü «Mehr»: ist «am Stück» ausgeschaltet, bleibt die Kachel «Am Stück anhören»", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base()); db.data.set("settings/main", { listenThrough: false });
  const { $, win } = await boot(db);
  await openL1($, win);
  assert.equal($('[data-act="listen-all"]').hidden, false);
  assert.equal($('[data-act="step-wise"]').hidden, true);
});
