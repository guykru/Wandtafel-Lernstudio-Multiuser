// Unabhängige Prüfung PR 289 (Fable 5.2, 24.12.2026): K1, W1–W4, Klein 3 und 4.
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson } from "../src/schema.js";
import { startApp } from "../src/app.js";
import { applyResult, claimsPrint, cleanResult, crossItems } from "../src/crosscheck-apply.js";
import { createCrossCheck } from "../src/crosscheck-run.js";
import { CROSS_PART } from "../src/cross-live.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-24T10:00:00Z"), D = "2026-12-24";
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const SRC = { title: "Amt", url: "https://www.bag.admin.ch/k", kind: "vendor", grade: "primary", authority: true, supports: [1, 2] };
const claim = (text, extra = {}) => ({ text, cites: [{ url: SRC.url, quote: "Bis zu 400 mg am Tag sind es.", firm: true }], ...extra });
const researched = (claims, sources = [SRC]) => { const l = sampleLesson();
  return validateLesson({ ...l, id: "l1", language: "de", status: "researched", sourceType: "research", asOf: D, trust: 2, sources,
    steps: l.steps.map((s, i) => (claims[i] ? { ...s, claims: claims[i] } : s)) }).lesson; };
const INSIDE = JSON.stringify({ steps: [{ title: "Host Pool von innen", scene: { elements: [
  { type: "group", id: "g", col: 0, row: 0, colSpan: 6, rowSpan: 4, label: "Host Pool" }, { type: "box", id: "r", col: 0, row: 1, label: "RD Agent" },
  { type: "box", id: "f", col: 2, row: 1, label: "FSLogix" }, { type: "arrow", id: "rf", from: "r", to: "f", label: "lädt" }] },
  lines: [{ text: "Im Host Pool läuft der RD Agent.", reveal: ["g", "r"] }, { text: "FSLogix lädt das Profil.", reveal: ["f", "rf"] }] }] });
async function boot(lesson, cross = null) {
  const db = fakeDb(); db.data.set("lessons/l1", lesson); if (cross) db.data.set("settings/crosscheck", cross);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-23" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" }), $ = (q) => win.document.querySelector(q);
  const sample = async () => ({ text: INSIDE, truncated: false }), mcp = { callTool: async () => ({}) };
  await startApp({ claude: { use: async (n) => ({ db, sample, mcp })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]')); await tick(30);
  const zoom = async () => { $('svg.board [data-el="b"]').dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true })); await waitFor(() => $("#draft-bar")); };
  return { win, db, $, zoom, msg: () => $("#lesson-msg").textContent };
}
const other = (app) => app.db.doc("lessons/l2").set({ ...sampleLesson(), id: "l2", title: "Andere" });
const claimsIn = (db) => db.data.get("lessons/l1").steps.map((s) => [s.title, (s.claims ?? []).map((c) => c.text)]);

test("K1: offener Entwurf ohne Aussagen, eine andere Lektion ändert sich: keine Meldung der Gegenprüfung", async () => {
  const app = await boot({ ...sampleLesson(), id: "l1", language: "de" }); await app.zoom();
  const before = app.msg(); await other(app); await tick(100);
  assert.equal(app.msg(), before); assert.ok(app.$("#draft-bar"));
});
test("K1: der eingefügte Schritt bekommt nie Aussagen; das Ergebnis landet beim richtigen Schritt, auch nach dem Anhängen", async () => {
  const two = () => [[claim("Aussage eins nennt 400 mg.")], [claim("Aussage zwei nennt 400 mg.", { checked: D })]];
  const app = await boot(researched(two())); await app.zoom();
  await other(app); await tick(60); assert.doesNotMatch(app.msg(), /Gegenprüfung/);
  const now = structuredClone(app.db.data.get("lessons/l1")); now.steps[0].claims[0].checked = D;
  now.crossCheck = { at: D, checked: 2, confirmed: 2, weakened: 0, removed: 0 };
  await app.db.doc("lessons/l1").update({ steps: now.steps, crossCheck: now.crossCheck });
  await waitFor(() => /Die Gegenprüfung hat die Aussagen geprüft/.test(app.msg()));
  app.$("#draft-bar button").click(); await waitFor(() => app.db.data.get("lessons/l1").steps.length === now.steps.length + 1);
  const saved = claimsIn(app.db), at = saved.findIndex(([t]) => t === "Host Pool von innen");
  assert.ok(at > 0); assert.deepEqual(saved[at][1], [], "eingefügter Schritt ohne Aussagen");
  assert.deepEqual(saved.flatMap(([, c]) => c), ["Aussage eins nennt 400 mg.", "Aussage zwei nennt 400 mg."]);
  assert.equal(app.db.data.get("lessons/l1").steps[0].claims[0].checked, D, "das Ergebnis bleibt beim Anhängen");
});
test("W1: eine als ungelesen gemeldete Seite zählt nie, auch nicht mit Belegstelle", () => {
  const A = "https://www.ethz.ch/a", B = "https://www.epfl.ch/b", q = "Koffein wirkt nach 30 Minuten am stärksten.";
  const l = researched([[{ text: q, cites: [{ url: A, quote: q }, { url: B, quote: q }] }]],
    [A, B].map((url) => ({ title: url, url, kind: "science", supports: [1] })));
  const print = claimsPrint(l), items = crossItems(l);
  const run = (cites) => applyResult(l, { createdAt: `${D}T09:00:00Z`, print, items, result: { at: D, print, items: [{ step: 0, k: 0, verdict: "confirmed", cites }] } }, D).lesson.steps[0].claims[0];
  const one = run([{ url: A, quote: q }, { url: B, quote: q, firm: true, unread: true }]);
  assert.equal(one.checked, D); assert.deepEqual(one.cites.map((c) => c.quote), [q, ""]);
  const none = run([{ url: A, quote: q, unread: true }]); assert.equal(none.checked, undefined); assert.equal(none.cross, "unreachable");
});
test("Klein 3: widerspricht eine gelesene Seite ausdrücklich, bleibt «nicht belegt», auch wenn eine andere ungelesen blieb", () => {
  const items = [{ step: 0, k: 0, cites: [{ url: "https://a.ch/x" }, { url: "https://b.ch/y" }] }];
  const of = (contradicted) => cleanResult({ at: D, items: [{ step: 0, k: 0, verdict: "notfound", contradicted,
    cites: [{ url: "https://a.ch/x", quote: "" }, { url: "https://b.ch/y", quote: "", unread: true }] }] }, items).items[0].verdict;
  assert.equal(of(true), "notfound"); assert.equal(of(false), "unreachable");
});
test("W2: kam nichts Neues heraus, behauptet keine Meldung eine Prüfung; bei einem Teil kein Versprechen", async () => {
  const app = await boot(researched([[claim("Das Amt nennt 400 mg.")], [claim("Das Amt nennt 300 mg.")]]), { task: "trig_crossAAAA11", on: true });
  const put = async (f) => { const now = structuredClone(app.db.data.get("lessons/l1")); f(now);
    now.crossCheck = { at: D, checked: 0, confirmed: 0, weakened: 0, removed: 0 }; await app.db.doc("lessons/l1").update({ steps: now.steps, crossCheck: now.crossCheck }); };
  const before = app.msg();
  await put((n) => { n.steps[0].claims[0].cross = "unreachable"; });
  await waitFor(() => /Quelle war nicht lesbar/.test(app.$("details.claims").textContent)); assert.equal(app.msg(), before);
  await put((n) => { delete n.steps[0].claims[0].cross; n.steps[0].claims[0].checked = D; });
  await waitFor(() => app.msg() === CROSS_PART); assert.doesNotMatch(CROSS_PART, /folgt/);
});
test("Klein 4: der Fokus in einer aufgeklappten Belegstelle bleibt dort", async () => {
  const app = await boot(researched([[claim("Das Amt nennt 400 mg."), claim("Das Amt nennt 300 mg.")]]));
  app.$("details.claims").open = true; const src = () => app.win.document.querySelectorAll("details.claims .claim-src")[1];
  src().open = true; src().querySelector("summary").focus();
  const now = structuredClone(app.db.data.get("lessons/l1")); now.steps[0].claims[0].checked = D; now.crossCheck = { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 };
  const old = src(); await app.db.doc("lessons/l1").update({ steps: now.steps, crossCheck: now.crossCheck });
  await waitFor(() => src() !== old); assert.equal(app.win.document.activeElement, src().querySelector("summary"));
});

// W3, W4: Takt der Gegenprüfung mit gestellter Uhr
function rig({ entries, fail = false, apply = null }) {
  let reads = 0, polls = 0, timer = null, t = 1e12; const doc = new EventTarget(); doc.visibilityState = "visible";
  const mem = new Map([["wandtafel.crossTask", "trig_crossAAAA11"]]), localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const store = { ready: true, getCross: async () => ({ task: "trig_crossAAAA11", on: true }), listCrossChecks: async () => { reads++; return structuredClone(entries); },
    applyCrossCheck: async () => apply, dropCrossCheck: async () => { entries.length = 0; }, markCrossCheck: async () => null, hasLesson: async () => true, crossPrint: async () => "p", setCrossCheck: async () => {}, pollWatchers: async () => { polls++; } };
  const cross = createCrossCheck({ mcp: { callTool: async () => { if (fail) throw new Error("x"); return {}; } }, store, win: { localStorage, document: doc }, now: () => t, lessons: () => [{ id: "l1" }],
    timers: { set: (f, ms) => (timer = { f, ms }), clear: () => { timer = null; } } });
  return { cross, doc, reads: () => reads, polls: () => polls, timer: () => timer, pass: (ms) => { t += ms; },
    fire: async () => { const x = timer; timer = null; x.f(); await tick(5); } };
}
const OPEN = () => [{ id: "l1", status: "open", print: "p", createdAt: new Date(1e12).toISOString() }]; // die Uhr von rig
test("W4: verborgen liest die Gegenprüfung nicht; zurück im Fenster sofort", async () => {
  const r = rig({ entries: OPEN() }); await r.cross.update(false); assert.equal(r.timer().ms, 30000);
  r.doc.visibilityState = "hidden"; const n = r.reads(); await r.fire(); assert.equal(r.reads(), n); assert.equal(r.timer(), null);
  r.doc.visibilityState = "visible"; r.doc.dispatchEvent(new Event("visibilitychange")); await tick(5);
  assert.ok(r.reads() > n); assert.equal(r.timer().ms, 30000);
});
test("W4: läuft nichts mehr, fragt auch nichts mehr nach", async () => {
  const f = rig({ entries: [] }); await f.cross.update(false); assert.equal(f.timer(), null);
  const s = rig({ entries: [{ id: "l1", status: "open", createdAt: "2001-01-01T00:00:00Z" }] }); assert.equal(await s.cross.update(false), "none"); assert.equal(s.timer(), null);
});
test("W3: nur ein eingetragenes Ergebnis liest die Lektionen neu, das Warten auf die Gegenprüfung nicht", async () => {
  const { liveBusy } = await import("../src/live-refresh.js"); assert.equal(liveBusy([], 1e12), false);
  const w = rig({ entries: OPEN() }); await w.cross.update(false); assert.equal(w.polls(), 0);
  const d = rig({ entries: [{ id: "l1", status: "done" }], apply: { open: 0 } }); await d.cross.update(false); assert.equal(d.polls(), 1);
});
