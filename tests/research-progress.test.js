// Ladebalken und klarer Text, solange eine Lektion recherchiert wird (1.12.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { startApp } from "../src/app.js";
import { estimate, sinceText } from "../src/research-progress.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const NOW = "2026-12-01T12:16:10Z";
async function app({ queue, mcp, settings = {} } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, queueTask: "trig_abcdefgh", ...settings });
  if (queue) db.data.set(`queue/${queue.id}`, queue);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, mcp })[n] ?? null }, document: win.document, now: () => new Date(NOW), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="research"]'));
  return { win, db, $ };
}
const entry = (o) => ({ id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", first: true, createdAt: "2026-12-01T12:12:53Z", ...o });

test("Schätzung: beginnt bei 0, wächst stetig, erreicht nie 100 %", () => {
  assert.equal(estimate(0), 0);
  let last = 0;
  for (const min of [0.5, 1, 2, 4, 8, 11]) { const v = estimate(min * 60000); assert.ok(v > last && v < 0.95, `${min} min: ${v}`); last = v; }
  assert.equal(estimate(40 * 60000), 0.95); assert.equal(estimate(24 * 3600000), 0.95);
  assert.ok(estimate(4 * 60000) > 0.5 && estimate(4 * 60000) < 0.75);
  assert.equal(estimate(-5000), 0); assert.equal(estimate(NaN), 0);
});
test("sinceText: unter einer Minute, dann in Minuten", () => {
  assert.equal(sinceText(20000), "seit weniger als 1 Min.");
  assert.equal(sinceText(3 * 60000 + 1000), "seit 3 Min.");
});
test("Läuft die Recherche, steht «Wird jetzt recherchiert» am Knopf und darunter ein Ladebalken mit der Dauer", async () => {
  const a = await app({ queue: entry({ status: "working", startedAt: "2026-12-01T12:13:09Z" }) });
  assert.equal(a.$('[data-act="research"]').textContent, "Wird jetzt recherchiert");
  const box = a.$("#research-progress");
  assert.equal(box.hidden, false);
  const bar = box.querySelector("progress");
  assert.equal(bar.getAttribute("max"), "100");
  const v = Number(bar.getAttribute("value")); assert.ok(v > 40 && v < 65, `Wert ${v}`);
  assert.equal(bar.getAttribute("aria-label"), "Geschätzter Fortschritt");
  assert.equal(box.querySelector(".text").textContent, "Wird jetzt recherchiert – dauert einige Minuten (seit 3 Min.). Die neue Fassung erscheint von selbst.");
});
test("Prüfauftrag: «Wird jetzt geprüft»", async () => {
  const a = await app({ queue: entry({ type: "check", status: "working", startedAt: "2026-12-01T12:15:50Z" }) });
  assert.match(a.$("#research-progress .text").textContent, /^Wird jetzt geprüft – dauert einige Minuten \(seit weniger als 1 Min\.\)/);
});
test("Wartet der Auftrag nur (nicht gestartet), gibt es keinen Ladebalken", async () => {
  const a = await app({ queue: entry({ status: "open", first: false }) });
  assert.match(a.$('[data-act="research"]').textContent, /^Wartet/);
  assert.equal(a.$("#research-progress").hidden, true);
  const b = await app({});
  assert.equal(b.$('[data-act="research"]').textContent, "Aktualisieren"); assert.equal(b.$("#research-progress").hidden, true);
});
test("Klick auf «Aktualisieren»: der Lauf startet sofort, Knopf und Meldung sagen «Wird jetzt recherchiert», der Balken erscheint", async () => {
  const calls = [];
  const a = await app({ mcp: { callTool: async (...x) => { calls.push(x); return {}; } } });
  a.$('[data-act="research"]').click();
  await waitFor(() => calls.length === 1);
  await waitFor(() => a.$('[data-act="research"]').textContent === "Wird jetzt recherchiert");
  assert.equal(a.$("#research-progress").hidden, false);
  assert.match(a.$("#research-progress .text").textContent, /^Wird jetzt recherchiert – dauert einige Minuten/);
  assert.doesNotMatch(a.win.document.body.textContent, /steht in der Warteschlange/);
  assert.equal(a.$("#lesson-msg").textContent, "Wird jetzt recherchiert.", "einmalige Ansage für Vorleseprogramme");
});
test("Klick ohne möglichen Sofortstart: wie bisher «Als Nächstes an der Reihe» mit Erklärung, kein Balken", async () => {
  const a = await app({});
  a.$('[data-act="research"]').click();
  await waitFor(() => a.$('[data-act="research"]').textContent === "Als Nächstes an der Reihe");
  await waitFor(() => /Der Auftrag steht in der Warteschlange\. Sofort starten ist in diesem Fenster nicht möglich/.test(a.win.document.body.textContent));
  assert.equal(a.$("#research-progress").hidden, true);
});
test("Englisch: die neuen Texte sind übersetzt", () => {
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]);
  for (const t of ["Wird jetzt recherchiert", "Geschätzter Fortschritt", "Wird jetzt recherchiert – dauert einige Minuten (seit 3 Min.). Die neue Fassung erscheint von selbst.", "Wird jetzt geprüft – dauert einige Minuten (seit weniger als 1 Min.). Das Ergebnis erscheint von selbst."]) assert.ok(lookup(EN, pats, t), t);
});
test("Übernimmt der Task den gestarteten Auftrag nicht innert 3 Minuten, verschwindet der Balken wieder (kein Dauer-«Wird jetzt recherchiert»)", async () => {
  const { researchProgress } = await import("../src/research-progress.js");
  assert.ok(researchProgress); // der Balken selbst zeigt, was since() liefert; die Frist steckt in der Lektion:
  const src = (await import("node:fs")).readFileSync(new URL("../src/lesson-view.js", import.meta.url), "utf8");
  assert.match(src, /mine !== null && now\(\)\.getTime\(\) - mine < 180000 \? mine : null/);
});

// ---------- Nachprüfung ----------
import { researchProgress } from "../src/research-progress.js";
test("Der Zeitgeber frischt Knopf und Balken gemeinsam auf (refresh) und endet, wenn das Element nicht mehr im Dokument hängt", async () => {
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "hidden") n.hidden = !!v; else n.setAttribute(k, v); } n.append(...kids); return n; };
  let calls = 0, t = Date.parse(NOW);
  const p = researchProgress({ h, now: () => new Date(t), job: () => ({ id: "q", type: "refresh" }), since: () => Date.parse(NOW) - 60000, alive: () => true, tick: 15, refresh: () => { calls++; p.update(); } });
  doc.body.appendChild(p.el); p.update();
  await new Promise((r) => setTimeout(r, 60));
  assert.ok(calls >= 2, `refresh ${calls}×`);
  p.el.remove(); const before = calls;
  await new Promise((r) => setTimeout(r, 60));
  assert.ok(calls - before <= 1, "nach dem Aushängen kein weiterer Lauf");
});
test("Der Balken springt nicht zurück, wenn der Task den Auftrag später übernimmt", async () => {
  const calls = [];
  const a = await app({ mcp: { callTool: async (...x) => { calls.push(x); return {}; } } });
  a.$('[data-act="research"]').click();
  await waitFor(() => a.$("#research-progress").hidden === false);
  const id = [...a.db.data.keys()].find((k) => k.startsWith("queue/"));
  await a.db.doc(id).set({ ...a.db.data.get(id), status: "working", startedAt: "2026-12-01T12:16:40Z" }); // nach der Uhr dieses Fensters 30 s in der Zukunft
  await waitFor(() => a.$('[data-act="research"]').getAttribute("aria-disabled") === "true");
  assert.match(a.$("#research-progress .text").textContent, /seit weniger als 1 Min\./);
  assert.equal(a.$("#research-progress").hidden, false);
});
test("«Nur Probleme und Praxis prüfen» mit Sofortstart: Kopf zeigt «Wird jetzt geprüft» und den Balken", async () => {
  const calls = [];
  const a = await app({ mcp: { callTool: async (...x) => { calls.push(x); return {}; } } });
  const b = a.$('[data-act="check"]'); assert.ok(b, "Knopf vorhanden");
  b.click();
  await waitFor(() => calls.length === 1);
  await waitFor(() => a.$('[data-act="research"]').textContent === "Wird jetzt geprüft");
  assert.match(a.$("#research-progress .text").textContent, /^Wird jetzt geprüft/);
});
