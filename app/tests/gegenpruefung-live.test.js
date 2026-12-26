// Probe 24.12.2026 (Guy): Das Ergebnis der Gegenprüfung erscheint in der offenen Lektion ohne Neuladen,
// und oben steht «In Prüfung», solange Aussagen auf die Gegenprüfung warten.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson } from "../src/schema.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-24T10:30:00Z"), D = "2026-12-24";
const SRC = { title: "Amt", url: "https://www.bag.admin.ch/k", kind: "vendor", grade: "primary", authority: true, supports: [1] };
const lesson = () => { const l = sampleLesson();
  return validateLesson({ ...l, id: "l1", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [SRC],
    steps: l.steps.map((s, i) => (i === 0 ? { ...s, claims: [{ text: "Das Amt nennt 400 mg.", cites: [{ url: SRC.url, quote: "Bis zu 400 mg am Tag.", firm: true }] }] } : s)) }).lesson; };
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" }); win.localStorage.setItem("wandtafel.crossTask", "trig_crossAAAA11"); // schon bestätigt (A-5)
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]), mcp: { callTool: async () => ({}) } })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(20);
  return { win, $ };
}
const summary = ($) => (/(\d+ von \d+ Aussagen belegt)\s*(\d+ belegt · .*? nicht belegt)/.exec($("#app").textContent) ?? []).slice(1).join(" | ");

test("Ergebnis der Gegenprüfung erscheint in der offenen Lektion, ohne Neuladen; Fortschritt bleibt", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lesson());
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: NOW.toISOString() });
  const { $ } = await boot(db);
  assert.match(summary($), /0 von 1 Aussagen belegt.*1 nicht geprüft/); // Schalter aus: es läuft nichts, darum nicht «in Prüfung» (Meldung Guy, 24.12.2026)
  const now = structuredClone(db.data.get("lessons/l1"));
  now.steps[0].claims[0].checked = D; now.crossCheck = { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 };
  await db.doc("lessons/l1").update({ steps: now.steps, crossCheck: now.crossCheck }); await tick(80);
  await waitFor(() => /1 von 1 Aussagen belegt/.test(summary($)), { timeout: 2000 }).catch(() => {});
  assert.match(summary($), /1 von 1 Aussagen belegt/, "die Aussage zeigt das Ergebnis");
  assert.doesNotMatch(summary($), /1 (in Prüfung|nicht geprüft)/);
  assert.ok(db.data.get("progress/l1").seen.length >= 2, "der Fortschritt bleibt");
});

test("Kopf: «Recherchiert · Gegenprüfung läuft», solange sie läuft; danach wieder «Recherchiert»", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lesson());
  await db.doc("settings/crosscheck").set({ task: "trig_crossAAAA11", on: true });
  const { $ } = await boot(db);
  await waitFor(() => $(".cross-ask")?.hidden === false); assert.equal($(".lesson-meta > .badge").textContent, "Recherchiert · nicht gegengeprüft"); $(".cross-ask button").click();
  await waitFor(() => $(".lesson-meta > .badge").textContent === "Recherchiert · Gegenprüfung läuft");
  const now = structuredClone(db.data.get("lessons/l1"));
  now.steps[0].claims[0].checked = D; now.crossCheck = { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 };
  await db.doc("lessons/l1").update({ steps: now.steps, crossCheck: now.crossCheck });
  await waitFor(() => $(".lesson-meta > .badge")?.textContent === "Recherchiert", { timeout: 2000 }).catch(() => {});
  assert.equal($(".lesson-meta > .badge").textContent, "Recherchiert");
  assert.match($("#lesson-msg").textContent, /Die Gegenprüfung hat die Aussagen geprüft/);
});
test("Kopf: ausgeschaltete Gegenprüfung mit offenen Aussagen heisst «nicht gegengeprüft», nie nur «Recherchiert»", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lesson());
  const { $ } = await boot(db);
  await waitFor(() => $(".lesson-meta > .badge").textContent === "Recherchiert · nicht gegengeprüft");
});
test("Während der Wiedergabe: Aussagen, Abzeichen und Quellen ohne Unterbruch nachgeführt; Aufgeklapptes und Fokus bleiben", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lesson()); await db.doc("settings/crosscheck").set({ task: "trig_crossAAAA11", on: true });
  const { $, win } = await boot(db), frame = $(".frame h2");
  const box = $("details.claims"), src = $("#sources"); box.open = true; src.open = true;
  $('[data-act="play"]').click(); await tick(5); box.querySelector("summary").focus();
  const now = structuredClone(db.data.get("lessons/l1"));
  now.steps[0].claims[0].checked = D; now.crossCheck = { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 };
  await db.doc("lessons/l1").update({ steps: now.steps, crossCheck: now.crossCheck });
  await waitFor(() => /1 von 1 Aussagen belegt/.test(summary($)));
  assert.equal($(".frame h2"), frame, "kein Neuaufbau"); assert.equal($("details.claims"), box);
  assert.ok(box.open && src.open); assert.equal(win.document.activeElement, box.querySelector("summary"));
});
test("Neu nicht belegt: der Hinweis-Satz kommt mit dem Neuaufbau, die Aussagen bleiben aufgeklappt", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lesson()); const { $ } = await boot(db);
  $("details.claims").open = true;
  const now = structuredClone(db.data.get("lessons/l1")); Object.assign(now.steps[0].claims[0], { cross: "weak", crossAt: D, weakened: true });
  now.crossCheck = { at: D, checked: 1, confirmed: 0, weakened: 1, removed: 0 };
  await db.doc("lessons/l1").update({ steps: now.steps, crossCheck: now.crossCheck });
  await waitFor(() => /1 nicht belegt/.test(summary($)));
  if ($('[data-act="play"]').dataset.state === "pause") $('[data-act="play"]').click();
  await waitFor(() => /trägt ihre Quelle laut Gegenprüfung nicht/.test($("#app").textContent), { timeout: 5000 });
  assert.equal($("details.claims").open, true);
});
test("Englisch: neue Texte der Probe sind übersetzt", async () => {
  const { EN } = await import("../src/i18n-en.js"), c = await import("../src/cross-live.js"), { NOT_HELD } = await import("../src/claims-view.js");
  for (const t of [c.CROSS_DONE, c.CROSS_PART, c.CROSS_BUSY, c.CROSS_OPEN, NOT_HELD.trim()]) assert.ok(EN.has(t), t);
});
test("Nachlesen: alle 20 s, solange etwas läuft, sonst alle 90 s; ein liegen gebliebener Auftrag zählt nicht", async () => {
  const { createLiveRefresh, liveBusy } = await import("../src/live-refresh.js");
  let t = 1e12, n = 0, on = false, fn = null; const timers = { set: (f) => { fn = f; return {}; }, clear() {} };
  const r = createLiveRefresh({ store: { pollWatchers: async () => { n++; } }, doc: { visibilityState: "visible" }, win: null, now: () => t, timers, busy: () => on });
  const beat = async () => { t += 20000; fn(); await tick(1); };
  for (let i = 0; i < 4; i++) await beat(); assert.equal(n, 0);
  await beat(); assert.equal(n, 1, "nach 100 s"); on = true;
  await beat(); await beat(); assert.equal(n, 3, "läuft etwas: jeder Takt"); r.stop();
  const iso = (min) => new Date(t - min * 60000).toISOString();
  assert.equal(liveBusy([{ status: "working", startedAt: iso(3) }], t), true);
  assert.equal(liveBusy([{ status: "working", startedAt: iso(50) }, { status: "open", createdAt: iso(60) }, { status: "done" }], t), false);
  assert.equal(liveBusy(undefined, t), false);
});
test("Eine Seite ungelesen und keine andere trägt die Aussage: neuer Versuch statt «nicht belegt»", async () => {
  const { cleanResult } = await import("../src/crosscheck-apply.js");
  const items = [{ step: 0, k: 0, cites: [{ url: "https://a.ch/x" }, { url: "https://b.ch/y" }] }];
  const of = (verdict, unread) => cleanResult({ at: D, items: [{ step: 0, k: 0, verdict, cites: [{ url: "https://a.ch/x", quote: "" }, { url: "https://b.ch/y", quote: "", unread }] }] }, items).items[0].verdict;
  assert.equal(of("weak", true), "unreachable"); assert.equal(of("notfound", true), "unreachable");
  assert.equal(of("weak", undefined), "weak"); assert.equal(of("confirmed", true), "confirmed");
  assert.match(readFileSync(new URL("../task/crosscheck-prompt.md", import.meta.url), "utf8"), /"unread": true/);
});
