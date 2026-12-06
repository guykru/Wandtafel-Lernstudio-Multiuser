// Fünfte Prüfung (6.12.2026), Bereich Ansicht: Fokus und Reiter in der Lektion, Navigation (ganze App).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, fakeTts, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
async function boot({ settings = {}, lessons, hash = "", sample, extraDb = {}, caps = {} } = {}) {
  const db = fakeDb();
  for (const l of lessons ?? [{ ...sampleLesson(), id: "l1", language: "de" }]) db.data.set("lessons/" + l.id, l);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", ...settings });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" + hash });
  const smp = sample ?? fakeSample([]);
  await startApp({ claude: { use: async (n) => ({ db, sample: smp, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)], sample: smp };
}
async function openLesson(app, id = "l1") {
  if (!app.$("svg.map")) { app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map")); }
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(20);
}
const lost = (doc) => !doc.activeElement || doc.activeElement === doc.body || !doc.activeElement.isConnected;
// Antwortet erst, wenn go() gerufen wird.
function heldAnswer(text = "Ein Host Pool ist eine Gruppe.") {
  let go; const fn = (input) => { fn.calls.push(input); return new Promise((r) => { go = () => r({ text, truncated: false }); }); };
  fn.calls = []; fn.go = () => go?.();
  return fn;
}
// Schritt 1 mit Befehl, Demo und Ablauf; Schritt 2 mit nur einem Satz und ohne alles.
function richLesson() {
  const l = { ...sampleLesson(), id: "l1", language: "de" };
  l.steps[0] = { ...l.steps[0], flow: ["a", "b"], commands: [{ shell: "PowerShell", code: "Get-Item x", note: "" }], demo: JSON.parse(readFileSync(new URL("./smoke/lesson.json", import.meta.url), "utf8")).steps[0].demo };
  l.steps[1] = { ...l.steps[1], lines: [{ text: "Nur ein Satz.", language: "de", reveal: ["a", "b", "ab"] }] };
  return l;
}
const toStep1 = async (app) => { app.$("#steps button").click(); await tick(); };
const next = async (app) => { app.$$("#steps button")[1].click(); await waitFor(() => app.$('#steps [aria-current="step"] b').textContent === "2"); await tick(); };

// ---------- A1 ----------
test("Antwort trifft ein, während in einem anderen Reiter getippt wird: kein Umschalten, Punkt am Reiter und Meldung", async () => {
  const sample = heldAnswer();
  const app = await boot({ sample }); await openLesson(app);
  app.$("#tab-ask").click(); app.$("#ask-input").value = "Was ist ein Host Pool?";
  app.$('[data-act="ask-send"]').click(); await waitFor(() => sample.calls.length === 1);
  app.$("#tab-text").click();
  const field = app.doc.createElement("textarea"); app.$("#panel-text").appendChild(field); field.focus(); // ein Feld in einem anderen Bereich
  await waitFor(() => { sample.go(); return app.$("#panel-ask .answer"); }); // zuerst der Versuch an der Tafel, dann die Antwort als Text
  await tick();
  assert.equal(app.$('[role="tab"][aria-selected="true"]').id, "tab-text", "der Reiter bleibt");
  assert.equal(app.doc.activeElement, field, "der Fokus bleibt im Feld");
  assert.ok(app.$("#tab-ask").classList.contains("has"), "Punkt am Reiter");
  assert.match(app.$("#lesson-msg").textContent, /Die Antwort steht im Reiter «Fragen und Notizen»\./);
  assert.equal(app.$("#lesson-msg").getAttribute("role"), "status");
});
test("Antwort trifft ein, Fokus auf einem Knopf im Bereich «Erklärung»: der Reiter wechselt, der Fokus geht auf den Reiterknopf", async () => {
  const sample = heldAnswer();
  const app = await boot({ sample }); await openLesson(app);
  app.$("#tab-ask").click(); app.$("#ask-input").value = "Was ist ein Host Pool?";
  app.$('[data-act="ask-send"]').click(); await waitFor(() => sample.calls.length === 1);
  app.$("#tab-text").click();
  const b = app.doc.createElement("button"); app.$("#panel-text").appendChild(b); b.focus();
  await waitFor(() => { sample.go(); return app.$("#panel-ask .answer"); }); // zuerst der Versuch an der Tafel, dann die Antwort als Text
  await tick();
  assert.equal(app.$('[role="tab"][aria-selected="true"]').id, "tab-ask");
  assert.equal(app.doc.activeElement.id, "tab-ask", "nicht auf body");
});
test("Antwort trifft ein, ohne dass anderswo gearbeitet wird: der Reiter «Fragen und Notizen» öffnet sich wie bisher", async () => {
  const sample = heldAnswer();
  const app = await boot({ sample }); await openLesson(app);
  app.$("#tab-ask").click(); app.$("#ask-input").value = "Was ist ein Host Pool?"; app.$("#ask-input").focus();
  app.$('[data-act="ask-send"]').click(); await waitFor(() => sample.calls.length === 1);
  await waitFor(() => { sample.go(); return app.$("#panel-ask .answer"); }); // zuerst der Versuch an der Tafel, dann die Antwort als Text
  assert.equal(app.$('[role="tab"][aria-selected="true"]').id, "tab-ask");
  assert.equal(app.doc.activeElement.id, "ask-input");
});

// ---------- A2 ----------
test("Schrittwechsel sperrt den Reiter «Ausprobieren»: der Fokus aus seinem Bereich geht auf den Schritttitel", async () => {
  const app = await boot({ lessons: [richLesson()] }); await openLesson(app); await toStep1(app);
  app.$("#tab-demo").click(); app.$("#panel-demo").focus();
  await next(app);
  assert.ok(!lost(app.doc), "Fokus nicht verloren");
  assert.ok(app.doc.activeElement.classList.contains("step-title"), "Schritttitel, wie bei «Kopieren» (Prüfung 7)");
  assert.equal(app.$('[role="tab"][aria-selected="true"]').id, "tab-text");
  await toStep1(app); app.$("#tab-commands").click(); app.$("#panel-commands").focus();
  await next(app);
  assert.ok(app.doc.activeElement.classList.contains("step-title"), "auch aus dem Bereich «Befehle»");
  // Ein Bedienelement in der Demo: der Schrittwechsel ersetzt die Demo, der Fokus fällt nicht auf die Seite.
  await toStep1(app); app.$("#tab-demo").click(); const link = app.doc.createElement("a"); link.href = "#x"; app.$("#panel-demo .demo").appendChild(link); link.focus();
  assert.equal(app.doc.activeElement, link);
  await next(app);
  assert.ok(app.doc.activeElement.classList.contains("step-title"), "auch aus der Demo");
});
test("Schrittwechsel versteckt «Ablauf abspielen»: der Fokus geht auf den Schritttitel", async () => {
  const app = await boot({ settings: { calm: false, mode: "normal" }, lessons: [richLesson()] }); await openLesson(app); await toStep1(app);
  const flow = app.$('[data-act="flow"]'); assert.equal(flow.hidden, false);
  for (let p = flow.parentElement; p; p = p.parentElement) if (p.tagName === "DETAILS") p.open = true;
  flow.focus(); assert.equal(app.doc.activeElement, flow);
  await next(app);
  assert.equal(flow.hidden, true);
  assert.ok(app.doc.activeElement.classList.contains("step-title"), "Fokus auf dem Schritttitel");
});
test("Spul-Balken: bei einem Schritt mit einem Satz bleibt er fokussierbar (aria-disabled statt disabled)", async () => {
  const app = await boot({ lessons: [richLesson()] }); await openLesson(app); await toStep1(app);
  const seek = app.$("#seek"); seek.focus();
  assert.equal(seek.getAttribute("aria-disabled"), "false");
  await next(app);
  assert.equal(seek.disabled, false, "nicht gesperrt: ein gesperrtes Feld verliert im Browser den Fokus");
  assert.equal(seek.getAttribute("aria-disabled"), "true");
  assert.equal(seek.max, "0", "ohne Wirkung: es gibt nur eine Stellung");
  assert.equal(app.doc.activeElement, seek);
});

// ---------- A5 ----------
test("Probehören verstummt beim Wechsel zu «Lektion» ohne offene Lektion", async () => {
  const tts = fakeTts(); tts.speak = (lines) => { tts.calls.push(lines); return new Promise(() => {}); }; // spricht, bis jemand anhält
  const app = await boot({ settings: { voice: "claude" }, caps: { tts }, hash: "#profil" });
  await waitFor(() => app.$('[data-act="preview-claude-voice"]'));
  app.$('[data-act="preview-claude-voice"]').click(); await waitFor(() => tts.calls.length === 1);
  const before = tts.stopped;
  app.win.location.hash = "#lektion"; await waitFor(() => app.$("#view .empty"));
  assert.ok(tts.stopped > before, "die Stimme wurde angehalten");
});

// ---------- Ln8 ----------
test("In der laufenden Runde führt der Navigationslink «Wandtafel» zurück zur Wandtafel", async () => {
  const cards = ["A", "B"].map((x) => ({ front: { text: `Frage ${x}?`, language: "de" }, back: { text: `Antwort ${x}`, language: "de" } }));
  const app = await boot({ settings: { purpose: "learn" }, lessons: [{ ...sampleLesson(), id: "l1", language: "de", cards }], hash: "#karte", extraDb: { "progress/l1": { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString() } } });
  await waitFor(() => app.$('[data-act="round"]'));
  app.$('[data-act="round"]').click(); await waitFor(() => app.$("#round"));
  const link = app.$$("nav a").find((a) => a.getAttribute("href") === "#karte");
  link.focus(); link.click();
  await waitFor(() => app.$("svg.map"));
  assert.equal(app.$("#round"), null, "die Runde ist weg");
  assert.ok(!lost(app.doc));
  // Auf der Wandtafel selbst baut der Klick nichts neu auf.
  const map = app.$("svg.map"); link.click(); await tick();
  assert.equal(app.$("svg.map"), map);
});
