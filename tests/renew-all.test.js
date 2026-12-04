// Alle Lektionen erneuern (30.11.2026): über die Warteschlange oder sofort im Fenster.
import test from "node:test";
import assert from "node:assert/strict";
import { renewPlan, renewQueued, renewNow } from "../src/renew-all.js";
import { sampleLesson } from "./helpers.js";

const L = (id, extra = {}) => ({ ...sampleLesson(), id, title: `Lektion ${id}`, topic: `Thema ${id}`, sourceType: "claude", status: "quick", ...extra });
const withImage = (l) => ({ ...l, steps: [{ ...l.steps[0], image: { assetId: "x" } }, ...l.steps.slice(1)] });

test("Plan: Warteschlange nur für Claude-Wissen und Recherche (keine eigenen Unterlagen, keine Websites), ohne Bilder, ohne wartende und entstehende; sofort nur Schnellversionen", () => {
  const lessons = [L("a"), L("b", { status: "researched", sourceType: "research", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] }), withImage(L("c")), L("d", { sourceType: "document" }), L("e"), L("f", { sourceType: "website" }), L("g", { building: true })];
  const queue = [{ lessonId: "e", status: "open" }];
  const p = renewPlan(lessons, { pending: (id) => queue.find((q) => q.lessonId === id) });
  assert.deepEqual(p.queued.map((l) => l.id), ["a", "b"]);
  assert.deepEqual(p.now.map((l) => l.id), ["a"]);
  assert.deepEqual(p.skippedImages.map((l) => l.id), ["c"]);
  assert.deepEqual(p.skippedOwn.map((l) => l.id), ["d", "f"]);
  const { sourceType, ...old } = L("x"); // ältere Lektionen ohne Feld gelten als Claude-Wissen
  assert.deepEqual(renewPlan([old]).now.map((l) => l.id), ["x"]);
  assert.deepEqual(renewPlan([L("h")], { building: (id) => id === "h" }).now, []);
});

test("Warteschlange: ein Auftrag pro Lektion (Schnellversion: research, recherchiert: refresh), danach einmal starten", async () => {
  const added = []; let started = 0;
  const r = await renewQueued([L("a"), L("b", { status: "researched", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] })], { enqueue: async (item) => { added.push(item); return "q" + added.length; }, start: async () => { started++; return "Der Lauf startet."; },
    base: () => ({ profile: "Citrix", length: "auto", language: "de", mode: "clear" }) });
  assert.deepEqual(added.map((x) => [x.type, x.lessonId, x.topic]), [["research", "a", "Thema a"], ["refresh", "b", "Thema b"]]);
  assert.equal(added[0].profile, "Citrix"); assert.equal(added[0].mode, "clear");
  assert.equal(started, 1);
  assert.equal(r.count, 2); assert.equal(r.message, "Der Lauf startet.");
});

test("Sofort: nacheinander neu erzeugen, Fortschritt melden, Fortschritt der Lektion zurücksetzen, Anleitung behalten", async () => {
  const saved = [], reset = [], notes = [];
  const a = L("a"); a.practice = { requirements: [], pitfalls: [], guide: [{ title: "G" }], guideVia: "x" };
  const gen = async (args) => ({ lesson: { ...sampleLesson(), title: args.title }, incomplete: false, noAppendix: false });
  const r = await renewNow([a, L("b")], { generate: gen, save: async (l) => saved.push(l), resetProgress: async (id) => reset.push(id), say: (t) => notes.push(t), cancelled: () => false });
  assert.equal(r.skipped, 0);
  assert.deepEqual(saved.map((l) => l.id), ["a", "b"]);
  assert.deepEqual(saved[0].practice.guide, [{ title: "G" }]);
  assert.deepEqual(reset, ["a", "b"]);
  assert.deepEqual(notes.slice(0, 1), ["Lektion 1 von 2 wird neu erzeugt: Lektion a"]);
  assert.equal(r.done, 2); assert.equal(r.error, null);
});

test("Sofort: eine unvollständige neue Fassung ersetzt die alte nicht; Abbrechen hört nach der laufenden Lektion auf; Limit stoppt", async () => {
  let stop = false;
  const gen = async (args) => (args.title === "Lektion a" ? { lesson: sampleLesson(), incomplete: true } : { lesson: sampleLesson(), incomplete: false });
  const saved = [];
  const r1 = await renewNow([L("a"), L("b"), L("c")], { generate: async (x) => { const g = await gen(x); if (x.title === "Lektion b") stop = true; return g; }, save: async (l) => saved.push(l.id), resetProgress: async () => {}, say: () => {}, cancelled: () => stop });
  assert.deepEqual(saved, ["b"]);
  assert.deepEqual([r1.done, r1.kept, r1.stopped, r1.error], [1, 1, true, null]);
  const r2 = await renewNow([L("a"), L("b")], { generate: async () => { throw { code: "rate_limited", message: "Limit erreicht." }; }, save: async () => {}, resetProgress: async () => {}, say: () => {}, cancelled: () => false });
  assert.equal(r2.done, 0); assert.equal(r2.error.code, "rate_limited");
});

// ---------- In den Einstellungen ----------
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { waitFor } from "./helpers.js";
async function settings(answers = []) {
  const db = fakeDb();
  db.data.set("lessons/a", L("a")); db.data.set("lessons/b", L("b", { status: "researched", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] })); db.data.set("settings/main", { voice: "off" });
  const calls = [];
  const sample = async (prompt, opts) => { calls.push(prompt); const t = JSON.stringify({ ...sampleLesson(), outline: [] }); opts?.onText?.({ text: t }); return { text: t, truncated: false }; };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#renew-all"));
  return { db, $, win, calls };
}
test("Einstellungen: «Alle Lektionen erneuern» nennt die Zahlen und fragt vor dem Start nach", async () => {
  const { $, db } = await settings();
  const box = $("#renew-all");
  assert.match(box.textContent, /Über die Warteschlange \(2 Lektionen\)/);
  assert.match(box.textContent, /Sofort in diesem Fenster \(1 Schnellversion\)/);
  $('[data-act="renew-queue"]').click();
  assert.match($("#renew-ask").textContent, /2 Lektionen in die Warteschlange stellen\?/);
  assert.match($("#renew-ask").textContent, /ein Auftrag pro Lauf/); // seit 4.12.2026: ein Auftrag pro Lauf, die App startet Lauf um Lauf
  assert.doesNotMatch($("#renew-ask").textContent, /höchstens 5/);
  $('[data-act="renew-confirm"]').click();
  await waitFor(() => [...db.data.keys()].filter((k) => k.startsWith("queue/")).length === 2);
  await waitFor(() => /2 Lektionen stehen in der Warteschlange/.test($("#renew-msg").textContent));
});
test("Einstellungen: «Sofort» erzeugt die Schnellversion neu und meldet das Ergebnis", async () => {
  const { $, db, calls } = await settings();
  db.data.set("progress/a", { lessonId: "a", seen: [0, 1], lastVisit: "2026-11-29T10:00:00Z" });
  $('[data-act="renew-now"]').click();
  assert.match($("#renew-ask").textContent, /1 Schnellversion neu erzeugen\?/);
  $('[data-act="renew-confirm"]').click();
  await waitFor(() => /Fertig: 1 Lektion neu erzeugt\./.test($("#renew-msg").textContent), { timeout: 4000 });
  assert.ok(calls.length >= 1);
  assert.deepEqual(db.data.get("progress/a")?.seen ?? [], []);
});

test("Sofort: vor dem Erzeugen und vor dem Speichern frisch prüfen – gelöscht, anderswo geändert oder jetzt mit Bildern wird übersprungen", async () => {
  const a = L("a", { editedAt: "1" }), b = L("b"), c = L("c");
  const now = { a: { ...a, editedAt: "2" }, b: null, c };
  const saved = [];
  const r = await renewNow([a, b, c], { generate: async (x) => ({ lesson: { ...sampleLesson(), title: x.title } }), fresh: async (id) => now[id], save: async (l) => saved.push(l.id), resetProgress: async () => {}, cancelled: () => false });
  assert.deepEqual(saved, ["c"]); assert.equal(r.skipped, 2);
  // während des Erzeugens gelöscht: nicht wieder speichern
  let calls = 0;
  const r2 = await renewNow([c], { generate: async () => ({ lesson: sampleLesson() }), fresh: async () => (++calls === 1 ? c : null), save: async () => saved.push("x"), resetProgress: async () => {}, cancelled: () => false });
  assert.equal(r2.skipped, 1); assert.equal(saved.includes("x"), false);
});
test("Sofort: ein Fehler beim Speichern beendet den Lauf mit Meldung statt hängen zu bleiben", async () => {
  const r = await renewNow([L("a")], { generate: async () => ({ lesson: sampleLesson() }), save: async () => { throw { code: "failed", message: "Speichern ging nicht." }; }, resetProgress: async () => {}, cancelled: () => false });
  assert.equal(r.error.message, "Speichern ging nicht."); assert.equal(r.done, 0);
});
test("Einstellungen: ein laufendes «Sofort» übersteht einen Wechsel der Ansicht; ein zweiter Lauf ist dann gesperrt", async () => {
  const db = fakeDb(); db.data.set("lessons/a", L("a")); db.data.set("lessons/b", L("b")); db.data.set("settings/main", { voice: "off" });
  let release; const gate = new Promise((r) => { release = r; });
  const sample = async (prompt, opts) => { await gate; const t = JSON.stringify({ ...sampleLesson(), outline: [] }); opts?.onText?.({ text: t }); return { text: t, truncated: false }; };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#renew-all"));
  $('[data-act="renew-now"]').click(); $('[data-act="renew-confirm"]').click();
  await waitFor(() => /Lektion 1 von 2/.test($("#renew-progress").textContent));
  win.location.hash = "#karte"; await waitFor(() => !$("#renew-all"));
  win.location.hash = "#profil"; await waitFor(() => $("#renew-all"));
  assert.match($("#renew-progress").textContent, /Lektion 1 von 2/);
  assert.equal($('[data-act="renew-now"]').disabled, true);
  assert.ok($('[data-act="renew-stop"]'));
  $('[data-act="renew-stop"]').click(); release();
  await waitFor(() => /Angehalten: 1 Lektion neu erzeugt\./.test($("#renew-msg").textContent), { timeout: 4000 });
});
test("eine Lektion aus einer Website hat kein «Gründlich recherchieren»; bei einer eigenen Unterlage öffnet es nur den Dialog mit den Suchbegriffen (3.12.2026) – der Task recherchiert nie ihr Thema", async () => {
  for (const sourceType of ["website", "document"]) {
    const db = fakeDb(); db.data.set("lessons/a", L("a", { sourceType })); db.data.set("settings/main", { voice: "off", autoPlay: false });
    const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
    await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
    const $ = (s) => win.document.querySelector(s);
    await waitFor(() => $('svg.map [data-id="a"]'));
    $('svg.map [data-id="a"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
    await waitFor(() => $('[data-act="research"]'));
    if (sourceType === "website") { assert.equal($('[data-act="research"]').hidden, true, sourceType); continue; }
    $('[data-act="research"]').click(); await waitFor(() => $("#verify-dialog"));
    assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 0, "kein Auftrag ohne bestätigte Begriffe");
  }
});
