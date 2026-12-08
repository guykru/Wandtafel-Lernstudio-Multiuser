// Vierte Prüfung der ganzen App (30.11.2026): Befunde und ihre Korrekturen.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { classifyInput } from "../src/sources.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const SET = { autoPlay: false, voice: "off" };
function seeded(extra = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "FSLogix Profile", topic: "FSLogix Profile" });
  db.data.set("settings/main", { ...SET, ...extra });
  return db;
}
async function boot({ db = seeded(), sample = fakeSample([]), now = () => new Date("2026-11-30T09:00:00Z"), undoMs = 10000 } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now, wait: noWait, undoMs });
  await tick();
  return { win, db, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const nodes = (win) => [...win.document.querySelectorAll("svg.map .node")].map((n) => n.getAttribute("data-id")).sort();

// ---------- Wandtafel ----------
test("ein langsames älteres Neuzeichnen der Karte überschreibt kein neueres: eine eben gelöschte Lektion kommt nicht zurück", async () => {
  const db = seeded();
  let t = Date.parse("2026-11-30T09:00:00Z"), gate = null;
  const orig = db.collection.bind(db);
  db.collection = (name) => { const c = orig(name); if (name !== "edges") return c; return { ...c, get: async () => { const g = gate; if (g) await g; return c.get(); } }; };
  const { win, $ } = await boot({ db, now: () => new Date(t) });
  let release; gate = new Promise((r) => { release = r; });
  t += 5000;
  await db.doc("lessons/l3").set({ ...sampleLesson(), id: "l3", title: "Dritte" }); await tick(30); // Neuzeichnen, das auf die Datenbank wartet
  gate = null; t += 5000;
  $('svg.map [data-id="l1"] .trash').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  assert.deepEqual(nodes(win), ["l2", "l3"]);
  release(); await tick(40);
  assert.deepEqual(nodes(win), ["l2", "l3"], "das ältere Neuzeichnen bringt l1 nicht zurück");
});
test("Merkliste: eine Änderung liest die gespeicherte Liste frisch – ein Eintrag aus einem anderen Fenster geht nicht verloren", async () => {
  const db = seeded(); db.data.set("settings/later", { items: ["Alpha"] });
  const { win, $$ } = await boot({ db });
  db.data.set("settings/later", { items: ["Alpha", "Aus Fenster B"] });
  $$('[data-act="later-remove"]')[0].click(); await tick(40);
  assert.deepEqual(db.data.get("settings/later").items, ["Aus Fenster B"]);
  assert.ok(win.document.activeElement && win.document.activeElement !== win.document.body, "der Fokus fällt nicht auf die Seite");
});
test("ein Thema auf der Merkliste erscheint nicht noch einmal als Tipp", async () => {
  const db = seeded(); db.data.set("settings/later", { items: ["Windows 365"] });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", next: [{ topic: "Windows 365", why: "Alternative." }, { topic: "Intune", why: "Geräte." }] });
  const { $$ } = await boot({ db });
  assert.deepEqual($$("#tips .tip-title").map((n) => n.textContent), ["Intune"]);
});
test("die letzte Lektion mit der Tastatur löschen: der Fokus geht ins Themenfeld der offenen Eingabe", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", SET);
  const { win, $ } = await boot({ db });
  const g = $('svg.map [data-id="l1"]'); g.focus();
  g.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true })); await tick(40);
  assert.equal(win.document.activeElement, $("#new-topic"));
});
test("Lernpfade: hervorgehoben ist der oberste sichtbare offene Pfad", async () => {
  const { renderPaths } = await import("../src/paths-view.js");
  const win = makeDom(); const doc = win.document;
  const h = (tag, a = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(a)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } for (const c of kids.flat()) if (c) el.append(c); return el; };
  const done = (t) => ({ title: t, done: 2, lessons: [{}, {}], next: null, started: true });
  const box = doc.createElement("section");
  renderPaths(h, box, [done("A"), done("B"), done("C"), { title: "D", done: 0, lessons: [{}, {}], next: { id: "x", title: "X" }, started: false }]);
  assert.equal(box.querySelector(".path-next.primary"), null, "kein Hervorheben einer verborgenen Zeile");
  renderPaths(h, box, [done("A"), { title: "D", done: 0, lessons: [{}, {}], next: { id: "x", title: "X" }, started: false }]);
  assert.ok(box.querySelector(".path-next.primary"));
});

// ---------- Eingabe ----------
test("eine Website-Adresse im Themenfeld wird wie eine Website behandelt", () => {
  assert.deepEqual(classifyInput({ topic: "https://learn.microsoft.com/de-de/windows-365/" }), { route: "queue", queueType: "url", url: "https://learn.microsoft.com/de-de/windows-365/" });
  assert.deepEqual(classifyInput({ topic: "Was ist https?" }), { route: "quick" });
});
test("gemischte Quellen werden abgelehnt statt still verworfen", () => {
  assert.throws(() => classifyInput({ url: "https://a.ch", text: "Text" }), { code: "mixed_sources" });
  assert.throws(() => classifyInput({ url: "https://a.ch", pdfText: "PDF" }), { code: "mixed_sources" });
  assert.throws(() => classifyInput({ text: "Text", pdfText: "PDF" }), { code: "mixed_sources" });
});

// ---------- Lektion und Erzeugen ----------
import { generateQuick, buildLessonPrompt } from "../src/generate.js";
import { createLive } from "../src/live-create.js";

test("ein zweites Fenster setzt den Fortschritt einer Lektion nicht zurück, die gerade entsteht (Entwürfe sind markiert)", async () => {
  const db = seeded();
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: "2026-11-30T08:00:00Z" });
  await boot({ db }); // das zweite Fenster
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", building: true, buildingAt: "2026-11-30T08:59:00Z", steps: sampleLesson().steps.slice(0, 3) }); await tick(30);
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", building: true, buildingAt: "2026-11-30T08:59:30Z", steps: sampleLesson().steps.slice(0, 4) }); await tick(30);
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1" }); await tick(30);
  assert.deepEqual(db.data.get("progress/l1")?.seen, [0, 1]);
});
test("live-create: Entwürfe werden mit building gespeichert, die fertige Fassung ohne; ein Löschen wartet auf den laufenden Entwurf", async () => {
  const saved = []; let slow = null;
  const state = { current: null };
  const live = createLive({ state, keepLesson: async (l) => { if (slow) await slow; saved.push({ ...l }); return "x1"; }, openLesson: async () => {}, signature: () => "s", stopCurrent: () => {}, showLesson: () => {}, onLessonView: () => false, incompleteText: "", hasStore: () => true });
  const s = live.start();
  const L = sampleLesson();
  s.draft({ ...L, steps: L.steps.slice(0, 1) }, { outline: [] }); await tick();
  let release; slow = new Promise((r) => { release = r; });
  s.draft({ ...L, steps: L.steps.slice(0, 2) }, { outline: [] }); await tick();
  let cancelled = false; const c = live.cancel("x1").then(() => { cancelled = true; });
  await tick(); assert.equal(cancelled, false, "wartet auf den Entwurf, der gerade gespeichert wird");
  release(); await c;
  assert.equal(saved.length, 2); assert.equal(saved[0].building, true); assert.equal(saved[1].building, true);
  await s.finish({ ...L, terms: [], cards: [], next: [], issues: [] }, {});
  assert.equal(saved.length, 2, "nach dem Löschen wird nichts mehr gespeichert");
});
test("live-create: wird der erste Entwurf nicht gespeichert, gilt die Lektion nicht als geöffnet", async () => {
  let n = 0;
  const live = createLive({ state: { current: null }, keepLesson: async () => { if (++n === 1) throw { code: "x" }; return "x1"; }, openLesson: async () => {}, signature: () => "s", stopCurrent: () => {}, showLesson: () => {}, onLessonView: () => false, incompleteText: "", hasStore: () => true });
  const s = live.start();
  s.draft({ ...sampleLesson(), steps: sampleLesson().steps.slice(0, 1) }, {}); await tick();
  assert.equal(s.opened(), false);
});
test("bricht ein späterer Teil ab, bleiben die schon gestreamten Schritte dieses Teils erhalten", async () => {
  const L = sampleLesson(); const o = ["A", "B", "C", "D", "E", "F"];
  const st = (t) => ({ ...L.steps[0], title: t });
  const p1 = JSON.stringify({ title: "Lang", topic: "Lang", cloud: false, outline: o, steps: o.slice(0, 4).map(st) });
  const p2 = '{"steps":[' + JSON.stringify(st("E")) + ',' + JSON.stringify(st("F")).slice(0, 30);
  let call = 0;
  const sample = async (prompt, opts) => {
    if (/Alle Schritte gibt es schon/.test(prompt)) return { text: JSON.stringify({ terms: L.terms, cards: L.cards }), truncated: false };
    call++;
    if (call === 1) { opts?.onText?.({ text: p1 }); return { text: p1, truncated: false }; }
    opts?.onText?.({ text: p2 }); throw { code: "failed" };
  };
  const r = await generateQuick(sample, { topic: "Lang", today: "2026-11-30", length: "long" });
  assert.deepEqual(r.lesson.steps.map((s) => s.title), ["A", "B", "C", "D", "E"]);
  assert.equal(r.incomplete, true);
});
test("die Regel zu Produktnamen gilt auch für den Anhang (Begriffe, Karten, Tipps)", () => {
  const tail = buildLessonPrompt({ topic: "Azure AD", today: "2026-11-30", part: { outline: ["a"], tail: true } });
  assert.match(tail, /Produktnamen/);
});

// ---------- Übergreifendes ----------
import { EN } from "../src/i18n-en.js";
test("eine ungültige Task-ID verhindert nicht das Speichern der übrigen Einstellungen; der Hinweis steht beim Feld und nennt die Länge", async () => {
  const { win, db, $ } = await boot();
  win.location.hash = "#profil"; await tick(40);
  const task = $("#set-queue-task"); task.value = "trig_abc"; task.dispatchEvent(new win.Event("change", { bubbles: true }));
  const calm = $("#set-calm"); calm.checked = false; calm.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(60);
  assert.equal(db.data.get("settings/main").calm, false);
  assert.notEqual(db.data.get("settings/main").queueTask, "trig_abc");
  assert.equal(task.getAttribute("aria-invalid"), "true");
  const hint = win.document.getElementById(task.getAttribute("aria-describedby"));
  assert.match(hint.textContent, /6 bis 64/);
});
test("eine unbekannte Stimme in den Einstellungen fällt auf die natürliche Stimme zurück", async () => {
  const { win, $ } = await boot({ db: seeded({ voice: "xyz" }) });
  win.location.hash = "#profil"; await tick(40);
  assert.equal($("#set-voice").value, "claude");
});
test("fehlende englische Texte sind ergänzt", () => {
  for (const k of ["Stimme: 1 Eintrag in dieser Sitzung", "Karten der offenen Lektion", "Das hat nicht geklappt."]) assert.ok(EN.has(k), k);
});
test("Suchtreffer: der Ausschnitt beginnt nicht mit einem Satzzeichen nach dem «…»", async () => {
  const { searchContent } = await import("../src/search.js");
  const L = sampleLesson();
  L.steps[0].lines[0].text = "Erster Satz mit vielen Wörtern davor und noch mehr Wörtern, damit der Text lang genug wird. Die Suche findet das Kerberos-Wort hier in der Mitte des Satzes und danach kommt noch viel mehr Text bis zum Ende.";
  const r = searchContent([{ ...L, id: "x" }], {}, "kerberos");
  const t = r[0].hits[0].text;
  assert.doesNotMatch(t, /^…[\s.,;:]/);
});

// ---------- Nachprüfung der Korrekturen ----------
test("eine hängengebliebene building-Markierung (Fenster mitten im Entstehen geschlossen) gilt nach dem Neuladen nicht: eine neue Fassung setzt den Fortschritt wie üblich zurück", async () => {
  const db = seeded();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", building: true, buildingAt: "2026-11-30T07:00:00Z" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2], lastVisit: "2026-11-30T08:00:00Z" });
  await boot({ db });
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", status: "researched", steps: sampleLesson().steps.slice(0, 2) }); await tick(40);
  assert.deepEqual(db.data.get("progress/l1")?.seen ?? [], []);
});
test("im anderen Fenster offen: kommt die fertige Fassung einer entstehenden Lektion an, zeigt es sie samt Begriffen und Karten", async () => {
  const db = seeded();
  const L = sampleLesson();
  const { win, $ } = await boot({ db });
  await db.doc("lessons/l9").set({ ...L, id: "l9", title: "Neu", building: true, buildingAt: "2026-11-30T09:00:00Z", terms: [], cards: [], next: [] }); await tick(40);
  $('svg.map [data-id="l9"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(40);
  assert.equal($("#glossary")?.children.length ?? 0, 0);
  await db.doc("lessons/l9").set({ ...L, id: "l9", title: "Neu" }); await tick(60);
  assert.ok($("#glossary")?.children.length > 0, "Begriffe sind da");
  assert.doesNotMatch($("#lesson-msg").textContent, /Probleme.*geprüft/);
});
test("eine Antwort, die stehen bleibt, verhindert einen Neuaufbau nur bis zum nächsten Schritt", async () => {
  const sample = fakeSample([JSON.stringify({ answer: "Weil es so ist." })]);
  const { win, db, $ } = await boot({ sample });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(40);
  $("#ask-input").value = "Warum?"; $("[data-act=\"ask-send\"]").click(); await tick(60);
  assert.ok($(".answer"), "die Antwort steht da");
  $('[data-act="next"]').click(); await tick(40);
  win.document.body.focus?.();
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", issues: [{ title: "Neues Problem", text: "Seit heute." }] }); await tick(60);
  assert.match($("#lesson-msg").textContent, /wurden geprüft\.$/, "die Lektion wird neu aufgebaut, nicht erst beim nächsten Öffnen");
});
test("Website und PDF zusammen werden abgelehnt, bevor das PDF gelesen wird", async () => {
  const { win, $ } = await boot();
  $('[data-act="new-lesson"]')?.click();
  const url = $("#new-url") ?? win.document.querySelector('input[type="url"]');
  url.value = "https://learn.microsoft.com/x";
  Object.defineProperty($("#new-pdf") ?? win.document.querySelector('input[type="file"][accept*="pdf"]'), "files", { value: [new win.File(["%PDF"], "a.pdf", { type: "application/pdf" })] });
  $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
  assert.match($("#new-form .msg, #map-msg, .newtopic .msg")?.textContent ?? win.document.body.textContent, /eine Quelle auf einmal/);
});
test("zwei schnelle Änderungen der Merkliste gehen beide durch", async () => {
  const db = seeded(); db.data.set("settings/later", { items: ["A", "B", "C"] });
  const { $$ } = await boot({ db });
  const [a, b] = $$('[data-act="later-remove"]');
  a.click(); b.click(); await tick(60);
  assert.deepEqual(db.data.get("settings/later").items, ["C"]);
});
test("nur eine ungültige Task-ID geändert: es steht nicht «Gespeichert» da", async () => {
  const { win, $ } = await boot();
  win.location.hash = "#profil"; await tick(40);
  const task = $("#set-queue-task"); task.value = "trig_abc"; task.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(40);
  assert.notEqual($("#settings-msg").textContent, "Gespeichert");
});
test("eine http-Adresse allein im Themenfeld gilt als Website und bekommt den Hinweis auf https", () => {
  assert.throws(() => classifyInput({ topic: "http://example.ch/seite" }), { code: "bad_url" });
});
test("die Regel zu Produktnamen gilt auch im letzten Teil einer langen Lektion, der den Anhang liefert", () => {
  const p = buildLessonPrompt({ topic: "Azure AD", today: "2026-11-30", length: "long", part: { outline: ["a", "b", "c", "d", "e", "f"], done: 4, to: 6, last: true } });
  assert.match(p, /Produktnamen/);
});
