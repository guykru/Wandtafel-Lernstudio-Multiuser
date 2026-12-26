// Entscheid Guy, 24.12.2026: Der grüne Haken am Abzeichen erscheint erst, wenn jede Aussage geprüft ist. Solange etwas offen ist, steht das auch
// in der Liste, auf der Karte und in der geteilten Datei.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson } from "../src/schema.js";
import { startApp } from "../src/app.js";
import { shareHtml, DEFAULT_LABELS } from "../src/share.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-24T12:00:00Z"), D = "2026-12-24", OPEN = "Recherchiert · nicht gegengeprüft", BUSY = "Recherchiert · Gegenprüfung läuft";
const SRC = { title: "Amt", url: "https://www.bag.admin.ch/k", kind: "vendor", grade: "primary", authority: true, supports: [1] };
const lesson = (checked = false) => { const l = sampleLesson();
  return validateLesson({ ...l, id: "l1", language: "de", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [SRC], steps: l.steps.map((s, i) => (i ? s
    : { ...s, claims: [{ text: "Das Amt nennt 400 mg.", ...(checked ? { checked: D } : {}), cites: [{ url: SRC.url, quote: "Bis zu 400 mg am Tag.", firm: true }] }] })) }).lesson; };
async function boot(cross, run = false) {
  const db = fakeDb(); db.data.set("lessons/l1", lesson()); if (run) db.data.set("crosscheck/l1", { lessonId: "l1", status: "working", startedAt: NOW.toISOString(), items: [] }); // gestartet
  if (cross) db.data.set("settings/crosscheck", cross);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, lastBackup: "2026-12-23" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" }), $ = (q) => win.document.querySelector(q); win.localStorage.setItem("wandtafel.crossTask", "trig_crossAAAA11"); // schon bestätigt (A-5)
  await startApp({ claude: { use: async (n) => ({ db, mcp: { callTool: async () => ({}) } })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await waitFor(() => $('svg.map [data-id="l1"]'));
  const finish = () => { const v = lesson(true); return db.doc("lessons/l1").update({ steps: v.steps, crossCheck: { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 } }); };
  return { db, win, $, node: () => $('svg.map [data-id="l1"]'), finish };
}
const ON = { task: "trig_crossAAAA11", on: true };

test("Karte: offene Gegenprüfung steht am Punkt und im Vorlesetext, danach nicht mehr", async () => {
  const app = await boot(ON, true);
  await waitFor(() => /Recherchiert · Gegenprüfung läuft/i.test(app.node().getAttribute("aria-label")));
  assert.equal(app.node().querySelector(".check-mark text").textContent, "Prüfung läuft");
  await app.finish(); await waitFor(() => !app.node().querySelector(".check-mark"));
  assert.match(app.node().getAttribute("aria-label"), /– recherchiert$/);
});
test("Karte: Schalter aus heisst «nicht geprüft»", async () => {
  const app = await boot(null);
  await waitFor(() => app.node().querySelector(".check-mark text")?.textContent === "nicht geprüft");
  assert.match(app.node().getAttribute("aria-label"), /recherchiert · nicht gegengeprüft$/);
});
test("Lektion: ohne Haken (Klasse pending), solange Aussagen offen sind; danach mit", async () => {
  const app = await boot(ON, true); app.node().dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  const badge = () => app.$(".lesson-meta > .badge");
  await waitFor(() => badge()?.textContent === BUSY); assert.ok(badge().classList.contains("pending"));
  await app.finish(); await waitFor(() => badge().textContent === "Recherchiert"); assert.ok(!badge().classList.contains("pending")); assert.ok(badge().classList.contains("researched"));
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.lesson-meta > \.badge\.researched\.pending::before \{ content: none; \}/);
});
test("Liste: der Zusatz steht in der Spalte", async () => {
  const { buildList } = await import("../src/listview.js"), doc = makeDom("<!DOCTYPE html><body></body>").document;
  const cell = (l) => { const box = doc.createElement("div"); box.append(buildList(doc, { lessons: [l] })); return box.querySelectorAll("tbody td")[1].textContent; };
  assert.match(cell(lesson()), /^Recherchiert · (nicht gegengeprüft|Gegenprüfung läuft)$/); assert.equal(cell(lesson(true)), "Recherchiert");
  assert.equal(cell({ ...lesson(), trust: undefined }), "Recherchiert", "alte Lektion unverändert");
});
test("Geteilte Datei: «nicht gegengeprüft», übersetzt; geprüft wieder «Recherchiert»", async () => {
  const of = (l) => /<span class="badge">([^<]*)</.exec(shareHtml({ lesson: l }))[1], { EN } = await import("../src/i18n-en.js");
  assert.ok(of(lesson()).startsWith(OPEN)); assert.ok(of(lesson(true)).startsWith("Recherchiert · Quellen"));
  assert.equal(EN.get(DEFAULT_LABELS.unchecked), "Researched · not cross-checked"); assert.ok(EN.has("Prüfung läuft") && EN.has("nicht geprüft"));
});
