// Prüfung 10 (1.12.2026), Paket B: Funktion und Ladebalken.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { startApp } from "../src/app.js";
import { runningSince } from "../src/research-progress.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const NOW = "2026-12-01T12:16:10Z", T = Date.parse(NOW);
const SRC = [{ title: "Doku", url: "https://learn.microsoft.com/a" }];
async function app({ queue = [], mcp, lesson = {} } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", sources: SRC, ...lesson });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, queueTask: "trig_abcdefgh" });
  for (const q of queue) db.data.set(`queue/${q.id}`, q);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, mcp })[n] ?? null }, document: win.document, now: () => new Date(NOW), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="research"]'));
  return { win, db, $ };
}
const entry = (o) => ({ id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", first: true, createdAt: "2026-12-01T12:12:53Z", ...o });
const queueDocs = (db) => [...db.data.keys()].filter((k) => k.startsWith("queue/"));

test("runningSince: der Task-Start zählt; ein alter Sofortstart desselben Auftrags verfälscht die Dauer nicht", () => {
  const working = { id: "q1", status: "working", startedAt: new Date(T - 5000).toISOString() };
  assert.equal(runningSince(working, T - 3600000, new Date(T)), T - 5000, "Lauf seit 5 s, Sofortstart vor einer Stunde");
  assert.equal(runningSince(working, T - 40000, new Date(T)), T - 40000, "eben gestartet: die Anzeige springt nicht zurück");
  assert.equal(runningSince(working, null, new Date(T)), T - 5000);
  const open = { id: "q1", status: "open" };
  assert.equal(runningSince(open, T - 60000, new Date(T)), T - 60000);
  assert.equal(runningSince(open, T - 181000, new Date(T)), null, "nach 3 Minuten ohne Übernahme");
  assert.equal(runningSince(open, null, new Date(T)), null);
});
test("Gescheiterte Recherche steht in der Lektion; «Nochmals versuchen» nimmt denselben Auftrag", async () => {
  const calls = [];
  const a = await app({ queue: [entry({ status: "error", error: "Websuche nicht verfügbar." })], mcp: { callTool: async (...x) => { calls.push(x); return {}; } } });
  const fail = a.$("#research-fail");
  assert.equal(fail.hidden, false); assert.equal(fail.textContent, "Recherche fehlgeschlagen: Websuche nicht verfügbar.");
  assert.equal(a.$('[data-act="research"]').textContent, "Nochmals versuchen");
  a.$('[data-act="research"]').click();
  await waitFor(() => calls.length === 1);
  assert.deepEqual(queueDocs(a.db), ["queue/q1"], "kein zweiter Auftrag");
  assert.equal(a.db.data.get("queue/q1").status, "open"); assert.equal(a.db.data.get("queue/q1").error, undefined);
  await waitFor(() => a.$("#research-fail").hidden === true);
});
test("«Mehrfach abgebrochen» nennt das Nutzungslimit als möglichen Grund; ein Prüfauftrag heisst «Prüfung fehlgeschlagen»", async () => {
  const a = await app({ queue: [entry({ type: "check", status: "error", error: "Mehrfach abgebrochen." })] });
  assert.equal(a.$("#research-fail").textContent, "Prüfung fehlgeschlagen: Mehrfach abgebrochen. Möglicherweise war das Nutzungslimit erreicht.");
});
test("Scheitert der laufende Auftrag, verschwindet «Wird jetzt recherchiert.» aus der Meldezeile", async () => {
  const a = await app({ mcp: { callTool: async () => ({}) } });
  a.$('[data-act="research"]').click();
  await waitFor(() => a.$("#lesson-msg").textContent === "Wird jetzt recherchiert.");
  const id = queueDocs(a.db)[0];
  await a.db.doc(id).set({ ...a.db.data.get(id), status: "error", error: "Websuche nicht verfügbar." });
  await waitFor(() => a.$("#research-fail").hidden === false);
  assert.equal(a.$("#lesson-msg").textContent, "");
  assert.equal(a.$("#research-progress").hidden, true);
});
test("Bearbeitet der Task gerade einen anderen Auftrag, behauptet die Lektion nicht «Wird jetzt recherchiert»", async () => {
  const a = await app({ queue: [{ id: "q9", type: "refresh", lessonId: "l2", topic: "Anderes", status: "working", startedAt: "2026-12-01T12:15:10Z", createdAt: "2026-12-01T12:10:00Z" }], mcp: { callTool: async () => ({}) } });
  a.$('[data-act="research"]').click();
  await waitFor(() => /anderen Auftrag/.test(a.$("#lesson-msg").textContent));
  assert.equal(a.$('[data-act="research"]').textContent, "Als Nächstes an der Reihe");
  assert.equal(a.$("#research-progress").hidden, true);
});
test("Neue Fassung, während man eine Frage tippt: Eingabe und Feld bleiben, ein Hinweis sagt es", async () => {
  const a = await app({});
  const input = a.$("#ask-input"); input.value = "Wie hängt der Host Pool"; input.focus();
  const l = a.db.data.get("lessons/l1");
  await a.db.doc("lessons/l1").set({ ...l, asOf: "2026-12-01", steps: [...l.steps].reverse() });
  await waitFor(() => /neue Fassung/.test(a.$("#lesson-msg")?.textContent ?? ""));
  assert.equal(a.$("#ask-input"), input, "dasselbe Feld"); assert.equal(input.value, "Wie hängt der Host Pool");
  input.value = ""; input.blur(); input.dispatchEvent(new a.win.Event("focusout", { bubbles: true }));
  await waitFor(() => a.$("#ask-input") !== input);
  assert.match(a.$("#lesson-msg").textContent, /Recherchierte Fassung ist da\./);
});
test("Unbrauchbare neue Fassung wird nicht als «Recherchierte Fassung» gemeldet; gekürzte nennt es", async () => {
  const a = await app({});
  const l = a.db.data.get("lessons/l1");
  await a.db.doc("lessons/l1").set({ ...l, asOf: "2026-12-01", steps: [] });
  await waitFor(() => /unbrauchbar/.test(a.$("#lesson-msg")?.textContent ?? ""));
  const b = await app({});
  const m = b.db.data.get("lessons/l1");
  await b.db.doc("lessons/l1").set({ ...m, asOf: "2026-12-01", steps: Array.from({ length: 20 }, (_, i) => ({ ...m.steps[i % m.steps.length], title: `S${i}` })) });
  await waitFor(() => /auf 16 Schritte gekürzt/.test(b.$("#lesson-msg")?.textContent ?? ""));
});
test("Website-Lektion: Abzeichen «Aus Website (ungeprüft)» statt «Recherchiert»", async () => {
  const a = await app({ lesson: { sourceType: "website", sources: [{ title: "Seite", url: "https://example.com/a" }] } });
  assert.equal(a.$(".frame .lesson-meta .badge").textContent, "Aus Website (ungeprüft)");
  assert.doesNotMatch(a.$(".frame").textContent, /Schnellversion/);
});
test("CSS: «Animationen aus» stoppt jede Bewegung; der Ladebalken ist im Vollbild verborgen", () => {
  assert.match(css, /:root\.no-anim \*, :root\.no-anim \*::before, :root\.no-anim \*::after \{ animation: none !important; transition: none !important; \}/);
  assert.match(css, /:root\.focus-mode \.research-progress[^{]*\{ display: none; \}/);
  assert.match(css, /:root\.narr-calm \.shot \.spot\.pulse \{ animation: none; \}/);
});
test("Englisch: neue Texte sind übersetzt", () => {
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]);
  for (const t of ["Nochmals versuchen", "Recherche fehlgeschlagen: Websuche nicht verfügbar.", "Prüfung fehlgeschlagen: Mehrfach abgebrochen. Möglicherweise war das Nutzungslimit erreicht.", "Aus Website (ungeprüft)", "kein Beleg", "Redaktion",
    "Die neue Fassung ist da. Sie erscheint, sobald du fertig bist.", "Die neue Fassung war unbrauchbar. Starte die Recherche nochmals."]) assert.ok(lookup(EN, pats, t), t);
});

// ---------- Nachprüfung ----------
test("Wartende neue Fassung geht nicht verloren, wenn dazwischen ein anderer Abgleich kommt (N1)", async () => {
  const a = await app({});
  a.db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Zweite" });
  const input = a.$("#ask-input"); input.value = "Wie"; input.focus();
  const l = a.db.data.get("lessons/l1");
  await a.db.doc("lessons/l1").set({ ...l, asOf: "2026-12-01", steps: [...l.steps].reverse().map((s, i) => ({ ...s, title: `NEU ${i}` })), issues: [{ title: "Neues Problem", text: "Text dazu." }], sources: [{ title: "Neu", url: "https://learn.microsoft.com/neu" }] });
  await waitFor(() => /neue Fassung/.test(a.$("#lesson-msg")?.textContent ?? ""));
  input.value = ""; input.blur(); // noch kein Ereignis, das die Ruhe meldet
  await a.db.doc("lessons/l2").set({ ...a.db.data.get("lessons/l2"), asOf: "2026-11-30" });
  // vor der Korrektur kopierte dieser Abgleich die neuen Angaben in die alte Fassung und verwarf die wartende
  await waitFor(() => /NEU 0/.test(a.win.document.body.textContent));
  assert.match(a.$("#lesson-msg").textContent, /Recherchierte Fassung ist da\./);
});
test("Ein neuer Auftrag löst den gescheiterten derselben Lektion ab (N3)", async () => {
  const a = await app({ queue: [entry({ status: "error", error: "Websuche nicht verfügbar." })] });
  assert.equal(a.$("#research-fail").hidden, false);
  a.$('[data-act="check"]').click();
  await waitFor(() => !a.db.data.has("queue/q1"));
  assert.equal(queueDocs(a.db).length, 1);
  await waitFor(() => a.$("#research-fail").hidden === true);
});
test("Von Hand «Ruhig»: die Klasse steht am Wurzelelement, auch für Bildschritte (N4)", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, narration: "calm", calm: false });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date(NOW), wait: noWait, shrink: async (f) => f });
  await waitFor(() => win.document.querySelector('svg.map [data-id="l1"]'));
  win.document.querySelector('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.document.documentElement.classList.contains("narr-calm"));
});
test("Herabgestufte Recherche (keine gültige Quelle) nennt den Grund und wird nicht sofort aus Claude-Wissen ersetzt (N6)", async () => {
  const { validateLesson } = await import("../src/schema.js"); const { renewPlan } = await import("../src/renew-all.js");
  const raw = { ...sampleLesson(), id: "o1", status: "researched", sources: [{ title: "Wiki", url: "https://de.wikipedia.org/wiki/X" }], watch: [{ title: "Video", url: "https://youtube.com/v", kind: "video" }] };
  const v = validateLesson(raw).lesson;
  assert.equal(v.status, "quick"); assert.equal(v.downgraded, true); assert.equal(v.watch.length, 1, "Links zum Ansehen bleiben");
  assert.deepEqual(renewPlan([raw], { pending: () => false }).now, []);
  const a = await app({ lesson: { sourceType: undefined, sources: raw.sources } });
  assert.equal(a.$("#lesson-age").textContent, "Keine gültige Quelle: gilt als Schnellversion");
});
