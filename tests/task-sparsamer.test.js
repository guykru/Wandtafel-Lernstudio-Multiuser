// Recherche-Task sparsamer (4.12.2026, Design docs/superpowers/specs/2026-12-04-task-sparsamer-design.md):
// ein Auftrag pro Lauf, schlankes Protokoll, Recherche mit Budget; jeder gezielte Start setzt "first".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { drainMessage } from "../src/queue-drain.js";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const flat = prompt.replace(/\s+/g, " ");

test("Task-Text: genau ein Auftrag pro Lauf, danach Ende mit einem Satz", () => {
  assert.match(flat, /genau einen Auftrag/);
  assert.match(flat, /beendest dich danach mit einem Satz/);
});
test("Task-Text: Reihenfolge – zuerst first (jüngstes createdAt), sonst der älteste; first gilt für alle types", () => {
  assert.match(flat, /zuerst ein offener Eintrag mit "first": true \(der mit dem jüngsten createdAt\), sonst der älteste offene/);
  assert.match(flat, /"first" gilt für alle types/);
  assert.doesNotMatch(flat, /zuletzt/); // «url und pdf zuletzt» entfällt
});
test("Task-Text: verlorener oder mehrfach abgebrochener Eintrag → nächster Kandidat, höchstens drei", () => {
  assert.match(flat, /nimm den nächsten offenen/);
  assert.match(flat, /höchstens drei Kandidaten/);
});
test("Task-Text: schlankes Protokoll – reservieren in einem Schreiben, einmal zurücklesen, einmal vor dem ersten Schreiben des Ergebnisses", () => {
  assert.match(flat, /Reservieren in einem Schreiben: status "working", startedAt, "run" [^.]*"attempts" um 1/);
  assert.match(flat, /Steht "attempts" schon bei 2 oder höher[^.]*\. [^.]*error "Mehrfach abgebrochen\."/);
  assert.match(flat, /Lies den Eintrag einmal zurück/);
  assert.match(flat, /Vor dem ersten Schreiben des Ergebnisses liest du den Eintrag einmal \(Eigentum\)/);
  assert.match(flat, /lessons\/\{lessonId\}[^.]*gelöscht[^.]*eigene Bilder/);
  assert.match(flat, /ohne weiteres Nachlesen/);
  assert.match(flat, /Uhrzeit ein zweites Mal/);
  assert.match(flat, /"result" und status "done" mit finishedAt in einem Schreiben/);
  assert.match(flat, /Fehlerweg: [^.]*einmal[^.]*Eigentum[^.]*error/);
});
test("Task-Text: bleibt – «offen» mit 45 Minuten, Feldliste, Uhrzeit nur aus date -u", () => {
  assert.match(flat, /älter als 45 Minuten/);
  assert.match(flat, /nur status, startedAt, finishedAt, error, result, attempts und run/);
  assert.match(flat, /date -u \+%Y-%m-%dT%H:%M:%SZ/);
  assert.match(flat, /Schätze die Zeit nie/);
});
test("Task-Text: Recherche mit Budget – planen, gezielt lesen, Richtwerte, Qualität geht vor, aufhören", () => {
  assert.match(flat, /Erst planen, dann suchen/);
  assert.match(flat, /Kern, aktuelle Probleme, Voraussetzungen, häufige Fehler, Umbenennungen/);
  assert.match(flat, /zuerst beim Hersteller/);
  assert.match(flat, /gezielte Frage/);
  assert.match(flat, /Keine Seite rufst du zweimal ab/);
  assert.match(flat, /"research" und "refresh", normal und "auto": 6 Suchen, 5 Seiten/);
  assert.match(flat, /"research" und "refresh" mit "length": "long": 10 Suchen, 8 Seiten/);
  assert.match(flat, /"check" und "verify": 4 Suchen, 3 Seiten/);
  assert.match(flat, /"watch" zusätzlich: 1 Suche, 2 Seiten/);
  assert.match(flat, /Qualität geht vor: [^.]*Kernaussage[^.]*«Aktuelle Probleme»[^.]*"requirements" und "pitfalls"[^.]*Anderthalbfachen des Richtwerts/);
  assert.match(flat, /Danach gilt «Ohne Beleg keine Aussage»/);
  assert.match(flat, /Aufhören, wenn es reicht: [^.]*suchst du nicht weiter/);
  assert.match(flat, /"url" und "pdf" brauchen kein Budget/);
});
test("Task-Text: keine Regel zum Mehrfach-Lauf mehr, und kürzer als vorher (37 207 Zeichen)", () => {
  for (const re of [/alle offenen Einträge/, /einen nach dem anderen/, /vor jedem Eintrag/i, /mach mit dem nächsten/, /Sobald du in diesem Lauf/, /pro Lauf höchstens einmal/, /nie mehrere im Voraus/])
    assert.doesNotMatch(flat, re);
  assert.ok(prompt.length < 37207, `Länge ${prompt.length}`);
});

// ---------- Einzelstarts setzen "first" ----------
const NOW = new Date("2026-11-28T11:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  return { win, $ };
}
const queued = (db) => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);

test("«Nur Probleme und Praxis prüfen» setzt first auch bei einer Lektion aus einer Website", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "website", sources: [{ title: "Seite", url: "https://learn.microsoft.com/a" }] });
  const { $, win } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="check"]'));
  $('[data-act="check"]').click(); await waitFor(() => queued(db).length === 1);
  assert.equal(queued(db)[0].type, "check"); assert.equal(queued(db)[0].first, true);
});
test("ein neuer Auftrag aus einer Website setzt first", async () => {
  const db = fakeDb();
  const { $, win } = await boot(db);
  $("#new-url").value = "https://learn.microsoft.com/azure/virtual-desktop/";
  $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => queued(db).length === 1);
  assert.equal(queued(db)[0].type, "url"); assert.equal(queued(db)[0].first, true);
});
test("ein neuer Auftrag aus einem PDF setzt first (gleicher Weg wie Website: ein Auftrag aus der Warteschlange)", () => {
  const src = readFileSync(new URL("../src/map-create.js", import.meta.url), "utf8");
  const line = src.split("\n").find((l) => l.includes("const item = { type: route.queueType"));
  assert.match(line, /first: true/);
});

// ---------- Meldungen deutsch und englisch ----------
test("Meldungen des Abarbeitens gibt es deutsch und englisch", () => {
  const texts = [
    drainMessage({ kind: "running", runs: 2, total: 5, open: 3, working: 1 }),
    drainMessage({ kind: "running", runs: 0, open: 3, working: 1 }),
    drainMessage({ kind: "stopped" }),
    drainMessage({ kind: "stalled", open: 2 }),
    drainMessage({ kind: "limit", open: 2 }),
    drainMessage({ kind: "done" }), drainMessage({ kind: "done", failed: 1 }),
  ];
  assert.equal(texts[0], "Arbeitet ab: Auftrag 2 von 5. Lass dieses Fenster offen, bis alles erledigt ist.");
  assert.equal(texts[2], "Abarbeiten angehalten. Der Auftrag, der gerade läuft, wird noch fertig; die übrigen warten.");
  for (const t of texts) assert.ok(lookup(EN, EN_PATTERNS, t), `ohne Übersetzung: ${t}`);
});
test("Einstellungen, Recherche-Task: ein Satz zu «Automatisch» (ein Auftrag pro Lauf), deutsch und englisch", () => {
  const src = readFileSync(new URL("../src/task-box.js", import.meta.url), "utf8");
  const s = "Jeder geplante Lauf erledigt einen Auftrag; die übrigen warten auf den nächsten Lauf oder auf «Jetzt abarbeiten».";
  assert.ok(src.includes(s));
  const desc = src.match(/id: "task-auto-desc", class: "meta", text: "([^"]+)"/)[1];
  assert.ok(lookup(EN, EN_PATTERNS, desc), "Beschreibung «Automatisch» übersetzt");
});

// ---------- «Alle Lektionen erneuern → Über die Warteschlange» arbeitet Lauf um Lauf ab ----------
test("«Alle Lektionen erneuern» über die Warteschlange startet das Abarbeiten (Lauf um Lauf), nicht nur einen Lauf", async () => {
  const db = fakeDb(); const calls = [];
  const L = (id) => ({ ...sampleLesson(), id, title: "T" + id, topic: "T" + id });
  db.data.set("lessons/a", L("a")); db.data.set("lessons/b", L("b"));
  db.data.set("settings/main", { voice: "off", queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss" });
  const mcp = { callTool: async (...a) => { calls.push(a); return {}; } };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]), mcp })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#renew-all"));
  $('[data-act="renew-queue"]').click();
  assert.match($("#renew-ask").textContent, /ein Auftrag pro Lauf/);
  assert.doesNotMatch($("#renew-ask").textContent, /in einem Lauf/);
  $('[data-act="renew-confirm"]').click();
  await waitFor(() => /Arbeitet ab: Auftrag 1 von 2\./.test($("#renew-msg").textContent));
  assert.equal(calls.length, 1, "ein Lauf, der nächste erst nach dem ersten");
});
