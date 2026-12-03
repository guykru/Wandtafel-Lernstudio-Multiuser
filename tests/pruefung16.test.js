// Prüfung 16 (3.12.2026): Befunde der unabhängigen Prüfer, je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as rawApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { validateLesson, blockedSource } from "../src/schema.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-03T10:00:00Z");
async function boot({ lessons = { l1: { ...sampleLesson(), id: "l1" } }, settings = {}, sample = fakeSample([]), db = fakeDb(), caps = {}, hash = "" } = {}) {
  for (const [id, l] of Object.entries(lessons)) db.data.set(`lessons/${id}`, l);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const doc = win.document, $ = (s) => doc.querySelector(s), $$ = (s) => [...doc.querySelectorAll(s)];
  const open = async (id = "l1") => { await waitFor(() => $(`svg.map [data-id="${id}"]`)); $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#steps button")); };
  return { win, doc, db, $, $$, open };
}

// Lektion, wie sie der Recherche-Task speichert: nicht durch validateLesson gegangen (ohne colSpan, language, demo …)
const rawLesson = () => ({ id: "l1", title: "AVD", topic: "AVD", status: "quick", steps: [
  { title: "Weg", scene: { elements: [{ type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" },
    { type: "box", id: "s", col: 2, row: 0, label: "Session Host" }, { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] },
    lines: [{ text: "Der Benutzer kommt über das Gateway auf den Session Host.", reveal: ["u", "g", "a1", "s", "a2"] }] },
  { title: "Zwei", scene: { elements: [{ type: "box", id: "k", col: 0, row: 0, label: "K" }] }, lines: [{ text: "K." }] }] });
const answer = JSON.stringify({ steps: [{ title: "Warum es dauert", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "VHDX einhängen" }, { type: "arrow", id: "b1", from: "s", to: "n1" }] },
  lines: [{ text: "Beim Anmelden hängt der Session Host das Profil ein.", reveal: ["n1", "b1"], focus: "s" }] }] });

test("P16-C1: «Als Abzweigung anhängen» klappt auch bei einer Lektion, die nicht in der Form von validateLesson gespeichert ist (Recherche-Task)", async () => {
  assert.notDeepEqual(validateLesson(rawLesson()).lesson.steps, rawLesson().steps, "Voraussetzung: validateLesson ergänzt etwas");
  const a = await boot({ lessons: { l1: rawLesson() }, sample: fakeSample([answer], { board: true }) });
  await a.open();
  a.$("#steps button").click();
  a.$("#ask-input").value = "Warum dauert die Anmeldung?"; a.$('[data-act="ask-send"]').click();
  await waitFor(() => a.$("#draft-bar"));
  a.$('[data-act="branch-keep"]').click();
  await waitFor(() => a.db.data.get("lessons/l1").steps.length === 3 || /inzwischen geändert/.test(a.doc.body.textContent));
  assert.doesNotMatch(a.doc.body.textContent, /inzwischen geändert/);
  assert.equal(a.db.data.get("lessons/l1").steps[1].title, "Warum es dauert");
});

test("P16-C1b: ein Störfall zur aktuellen Fassung kommt in die Runde, auch wenn die Lektion nicht in der Form von validateLesson gespeichert ist", async () => {
  const { planRound } = await import("../src/round.js");
  const sig = (x) => { const t = JSON.stringify(x.steps); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${h >>> 0}.${t.length}`; }; // wie app.js: kurze Prüfsumme der Schritte
  assert.notEqual(sig(rawLesson()), sig(validateLesson(rawLesson()).lesson), "Voraussetzung: die beiden Formen unterscheiden sich");
  const raw = { ...rawLesson(), practice: { pitfalls: [{ symptom: "S", cause: "C", fix: "F" }] } };
  const inc = { step: 0, situation: "S", rounds: [{ question: "Q", options: [{ label: "a", el: "", finding: "", verdict: "cause", explain: "x" }, { label: "b", el: "", finding: "", verdict: "ok", explain: "y" }] }], cause: "C" };
  const extras = { l1: { incident: inc, incidentSig: sig(validateLesson(raw).lesson) } }; // aids-view speichert die Kennung der gezeigten (geprüften) Fassung
  const tasks = planRound({ lessons: [raw], progress: { l1: { seen: [0], lastVisit: "x" } }, extras, now: NOW, rnd: () => 0, signature: sig });
  assert.ok(tasks.some((t) => t.kind === "incident"), JSON.stringify(tasks.map((t) => t.kind)));
});
