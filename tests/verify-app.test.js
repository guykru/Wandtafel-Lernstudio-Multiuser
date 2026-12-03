// Recherche für eigene Unterlagen in der App: Knopf, Dialog mit Suchbegriffen, Auftrag; Anzeige nach Variante B.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-03T11:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
export const docLesson = (o = {}) => ({ ...sampleLesson(), id: "l1", title: "AVD-Betriebshandbuch", sourceType: "document", asOf: "2022-03-14", ...o });
const SUGGEST = '{"terms":["Azure Virtual Desktop","FSLogix Profile Container"]}';

export async function bootDoc(lesson = docLesson(), { answers = [SUGGEST], settings = {}, queue = [] } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", lesson); db.data.set("settings/main", { autoPlay: false, voice: "off", ...settings });
  for (const q of queue) db.data.set(`queue/${q.id}`, q);
  const sample = fakeSample(answers);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(20);
  return { db, win, $, $$, sample };
}
const queued = (db) => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
const key = (win, el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true }));

// ---------- Knopf ----------
test("Unterlage: «Gründlich recherchieren» steht in der Kopfzeile; mit eigenen Bildern oder als Website nicht", async () => {
  let { $ } = await bootDoc();
  assert.equal($('[data-act="research"]').hidden, false);
  assert.equal($('[data-act="research"]').textContent, "Gründlich recherchieren");
  const img = docLesson(); img.steps[1] = { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen", next: false }] }, lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] };
  ({ $ } = await bootDoc(img)); assert.equal($('[data-act="research"]').hidden, true);
  ({ $ } = await bootDoc(docLesson({ sourceType: "website" }))); assert.equal($('[data-act="research"]').hidden, true);
});
test("Unterlage nach einer Prüfung: Knopf heisst «Aktualisieren», die bestätigten Begriffe sind vorbelegt (ohne neuen Vorschlag)", async () => {
  const { $, $$, sample } = await bootDoc(docLesson({ verifiedAt: "2026-12-01", verifyTerms: ["Host Pool"], outdated: [] }));
  assert.equal($('[data-act="research"]').textContent, "Aktualisieren");
  $('[data-act="research"]').click(); await tick(30);
  assert.deepEqual($$('#verify-dialog [data-term]').map((b) => b.getAttribute("data-term")), ["Host Pool"]);
  assert.equal(sample.calls.length, 0);
});

// ---------- Dialog ----------
test("Dialog: öffnet mit Fokus, zeigt Vorschlag, Escape schliesst und gibt den Fokus an den Knopf zurück", async () => {
  const { win, $, $$ } = await bootDoc();
  $('[data-act="research"]').click();
  await waitFor(() => $$('#verify-dialog [data-term]').length === 2);
  const dlg = $("#verify-dialog");
  assert.equal(dlg.getAttribute("role"), "dialog");
  assert.ok(dlg.contains(win.document.activeElement), "Fokus im Dialog");
  assert.match(dlg.textContent, /Unterlage mit Recherche prüfen/);
  assert.match(dlg.textContent, /Das bleibt/); assert.match(dlg.textContent, /Das kommt dazu/);
  assert.match(dlg.textContent, /Das geht ins Web: nur diese Suchbegriffe/);
  assert.match(dlg.textContent, /Claude-Kontingent/);
  assert.equal($$('#verify-dialog [data-act="term-remove"]')[0].getAttribute("aria-label"), "Begriff entfernen: Azure Virtual Desktop");
  key(win, dlg, "Escape"); await tick();
  assert.equal($("#verify-dialog"), null);
  assert.equal(win.document.activeElement, $('[data-act="research"]'));
});
test("Dialog: Begriffe entfernen und ergänzen; Adressen werden mit Grund abgewiesen", async () => {
  const { win, $, $$ } = await bootDoc();
  $('[data-act="research"]').click(); await waitFor(() => $$('#verify-dialog [data-term]').length === 2);
  $$('#verify-dialog [data-act="term-remove"]')[0].click(); await tick();
  assert.deepEqual($$('#verify-dialog [data-term]').map((b) => b.getAttribute("data-term")), ["FSLogix Profile Container"]);
  assert.ok($("#verify-dialog").contains(win.document.activeElement), "Fokus bleibt im Dialog");
  const input = $("#verify-term");
  input.value = "https://intern.firma.ch"; $('[data-act="term-add"]').click(); await tick();
  assert.match($("#verify-msg").textContent, /Adressen/);
  assert.equal($$('#verify-dialog [data-term]').length, 1);
  input.value = "MSOnline PowerShell"; key(win, input, "Enter"); await tick();
  assert.deepEqual($$('#verify-dialog [data-term]').map((b) => b.getAttribute("data-term")), ["FSLogix Profile Container", "MSOnline PowerShell"]);
  assert.equal(input.value, "");
});
test("Dialog: ohne Begriff startet nichts; scheitert der Vorschlag, ist die Liste leer", async () => {
  const { db, $, $$ } = await bootDoc(docLesson(), { answers: [] });
  $('[data-act="research"]').click(); await tick(40);
  assert.equal($$('#verify-dialog [data-term]').length, 0);
  $('[data-act="verify-start"]').click(); await tick(30);
  assert.match($("#verify-msg").textContent, /Gib mindestens einen Suchbegriff an\./);
  assert.equal(queued(db).length, 0);
});
test("Recherche starten: Auftrag verify mit genau den bestätigten Begriffen, ohne Text der Unterlage; Dialog zu, Fokus auf dem Knopf", async () => {
  const { db, win, $, $$ } = await bootDoc();
  $('[data-act="research"]').click(); await waitFor(() => $$('#verify-dialog [data-term]').length === 2);
  $$('#verify-dialog [data-act="term-remove"]')[1].click(); await tick();
  $('[data-act="verify-start"]').click(); await waitFor(() => queued(db).length === 1);
  const q = queued(db)[0];
  assert.equal(q.type, "verify"); assert.equal(q.first, true); assert.equal(q.lessonId, "l1");
  assert.deepEqual(q.terms, ["Azure Virtual Desktop"]);
  assert.deepEqual(Object.keys(q).filter((k) => !["id", "status", "createdAt"].includes(k)).sort(), ["first", "language", "lessonId", "mode", "terms", "type"]);
  await tick(30);
  assert.equal($("#verify-dialog"), null);
  assert.equal(win.document.activeElement, $('[data-act="research"]'));
  assert.notEqual($('[data-act="research"]').textContent, "Gründlich recherchieren", "wartet oder läuft");
});
test("gescheiterte Prüfung: der Grund steht in der Lektion, «Nochmals versuchen» nimmt denselben Auftrag", async () => {
  const fail = { id: "q9", type: "verify", lessonId: "l1", terms: ["AVD"], status: "error", error: "Keine vertrauenswürdige Quelle gefunden.", createdAt: NOW.toISOString() };
  const { db, $ } = await bootDoc(docLesson(), { queue: [fail] });
  assert.equal($('[data-act="research"]').textContent, "Nochmals versuchen");
  assert.match($("#research-fail").textContent, /^Prüfung fehlgeschlagen: Keine vertrauenswürdige Quelle gefunden\./);
  $('[data-act="research"]').click(); await waitFor(() => db.data.get("queue/q9").status === "open");
  assert.equal(queued(db).length, 1);
  assert.equal($("#verify-dialog"), null);
});
test("Warteschlange auf der Wandtafel: der Auftrag heisst «Unterlage prüfen» mit dem Titel der Lektion", async () => {
  const q = { id: "q9", type: "verify", lessonId: "l1", terms: ["AVD"], status: "open", createdAt: NOW.toISOString() };
  const { win, $ } = await bootDoc(docLesson(), { queue: [q] });
  win.location.hash = "#karte"; await waitFor(() => $('[data-q="q9"]'));
  assert.match($('[data-q="q9"]').textContent, /^Unterlage prüfen: AVD-Betriebshandbuch – /);
});
