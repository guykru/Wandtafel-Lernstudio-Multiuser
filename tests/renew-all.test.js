// Alle Lektionen erneuern (30.11.2026): über die Warteschlange oder sofort im Fenster.
import test from "node:test";
import assert from "node:assert/strict";
import { renewPlan, renewQueued, renewNow } from "../src/renew-all.js";
import { sampleLesson } from "./helpers.js";

const L = (id, extra = {}) => ({ ...sampleLesson(), id, title: `Lektion ${id}`, topic: `Thema ${id}`, sourceType: "claude", status: "quick", ...extra });
const withImage = (l) => ({ ...l, steps: [{ ...l.steps[0], image: { assetId: "x" } }, ...l.steps.slice(1)] });

test("Plan: Warteschlange nimmt alle ausser Lektionen mit eigenen Bildern und schon wartenden; sofort nur Schnellversionen aus Claude-Wissen", () => {
  const lessons = [L("a"), L("b", { status: "researched" }), withImage(L("c")), L("d", { sourceType: "document" }), L("e")];
  const queue = [{ lessonId: "e", status: "open" }];
  const p = renewPlan(lessons, { pending: (id) => queue.find((q) => q.lessonId === id) });
  assert.deepEqual(p.queued.map((l) => l.id), ["a", "b", "d"]);
  assert.deepEqual(p.now.map((l) => l.id), ["a", "e"]);
  assert.deepEqual(p.skippedImages.map((l) => l.id), ["c"]);
  const { sourceType, ...old } = L("x"); // ältere Lektionen ohne Feld gelten als Claude-Wissen
  assert.deepEqual(renewPlan([old]).now.map((l) => l.id), ["x"]);
});

test("Warteschlange: ein Auftrag pro Lektion (Schnellversion: research, recherchiert: refresh), danach einmal starten", async () => {
  const added = []; let started = 0;
  const r = await renewQueued([L("a"), L("b", { status: "researched" })], { enqueue: async (item) => { added.push(item); return "q" + added.length; }, start: async () => { started++; return "Der Lauf startet."; },
    base: { profile: "Citrix", length: "auto", language: "de", mode: "clear" } });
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
  assert.deepEqual(saved.map((l) => l.id), ["a", "b"]);
  assert.deepEqual(saved[0].practice.guide, [{ title: "G" }]);
  assert.deepEqual(reset, ["a", "b"]);
  assert.deepEqual(notes.slice(0, 1), ["Lektion 1 von 2 wird neu erzeugt: Lektion a"]);
  assert.deepEqual(r, { done: 2, kept: 0, stopped: false, error: null });
});

test("Sofort: eine unvollständige neue Fassung ersetzt die alte nicht; Abbrechen hört nach der laufenden Lektion auf; Limit stoppt", async () => {
  let stop = false;
  const gen = async (args) => (args.title === "Lektion a" ? { lesson: sampleLesson(), incomplete: true } : { lesson: sampleLesson(), incomplete: false });
  const saved = [];
  const r1 = await renewNow([L("a"), L("b"), L("c")], { generate: async (x) => { const g = await gen(x); if (x.title === "Lektion b") stop = true; return g; }, save: async (l) => saved.push(l.id), resetProgress: async () => {}, say: () => {}, cancelled: () => stop });
  assert.deepEqual(saved, ["b"]);
  assert.deepEqual(r1, { done: 1, kept: 1, stopped: true, error: null });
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
  db.data.set("lessons/a", L("a")); db.data.set("lessons/b", L("b", { status: "researched" })); db.data.set("settings/main", { voice: "off" });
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
  assert.match($("#renew-msg").textContent, /2 Lektionen in die Warteschlange stellen\?/);
  $('[data-act="renew-confirm"]').click();
  await waitFor(() => [...db.data.keys()].filter((k) => k.startsWith("queue/")).length === 2);
  await waitFor(() => /2 Lektionen stehen in der Warteschlange/.test($("#renew-msg").textContent));
});
test("Einstellungen: «Sofort» erzeugt die Schnellversion neu und meldet das Ergebnis", async () => {
  const { $, db, calls } = await settings();
  db.data.set("progress/a", { lessonId: "a", seen: [0, 1], lastVisit: "2026-11-29T10:00:00Z" });
  $('[data-act="renew-now"]').click();
  assert.match($("#renew-msg").textContent, /1 Schnellversion neu erzeugen\?/);
  $('[data-act="renew-confirm"]').click();
  await waitFor(() => /Fertig: 1 Lektion neu erzeugt\./.test($("#renew-msg").textContent), { timeout: 4000 });
  assert.ok(calls.length >= 1);
  assert.deepEqual(db.data.get("progress/a")?.seen ?? [], []);
});
