// Entscheide Guy, 26.12.2026: Die Gegenprüfung startet nur, wenn die Person es ausdrücklich will («Jetzt prüfen»), nie von selbst.
// Eine Wiederholung liest nur die Quellen, die beim letzten Lauf nicht lesbar waren; was schon gelesen ist, bleibt gemerkt.
import test from "node:test";
import assert from "node:assert/strict";
import { createCrossCheck, crossState } from "../src/crosscheck-run.js";
import { createStore } from "../src/store.js";
import { validateLesson, coverage } from "../src/schema.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const D = "2026-12-26", TASK = "trig_crossAAAA11", Q = (n) => `Der Reaktor misst laut Stelle ${n} genau 30 Meter.`;
const S = (host, more) => ({ title: host, url: `https://${host}/a`, kind: "science", supports: [1], ...more });
const A = S("www.ipp.mpg.de"), B = S("www.iaea.org"), C = S("world-nuclear.org");
const TEXT = "Der Reaktor misst 30 Meter.";
const lesson = (id = "l1", cites = [A, B], texts = [TEXT]) => { const l = sampleLesson();
  return validateLesson({ ...l, id, title: `Reaktor ${id}`, language: "de", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [A, B, C],
    steps: l.steps.map((s, i) => (i ? s : { ...s, lines: [{ ...s.lines[0], text: texts.join(" ") }],
      claims: texts.map((text) => ({ text, cites: cites.map((x) => ({ url: x.url, quote: "Stelle der Recherche zum Reaktor." })) })) })) }).lesson; };
const mem = () => { const m = new Map([["wandtafel.crossTask", TASK]]); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
function world(lessons = [lesson()], { on = true, fail = false } = {}) {
  const w = { db: fakeDb(), calls: 0, t: Date.parse(`${D}T08:00:00Z`), fail };
  w.db.data.set("settings/crosscheck", { task: TASK, on });
  for (const l of lessons) w.db.data.set(`lessons/${l.id}`, l);
  w.store = createStore(w.db, { now: () => new Date(w.t) });
  w.cross = createCrossCheck({ store: w.store, now: () => w.t, win: { localStorage: mem() }, timers: { set: () => 0, clear() {} }, onChange() {},
    mcp: { callTool: async () => { w.calls++; if (w.fail) throw new Error("x"); return {}; } },
    lessons: () => lessons.map((l) => validateLesson(w.db.data.get(`lessons/${l.id}`)).lesson) });
  w.entry = (id = "l1") => w.db.data.get(`crosscheck/${id}`);
  w.claim = (k = 0, id = "l1") => w.db.data.get(`lessons/${id}`).steps[0].claims[k];
  w.answer = async (items, id = "l1") => { const e = w.entry(id);
    w.db.data.set(`crosscheck/${id}`, { ...e, status: "done", result: { at: D, print: e.print, items } }); w.t += 60000; await w.cross.update(false); };
  return w;
}
const got = (s, more) => ({ url: s.url, quote: Q(s.title), firm: false, ...more }), none = (s) => ({ url: s.url, quote: "", firm: false }), shut = (s) => ({ ...none(s), unread: true });
const item = (verdict, cites, more) => ({ step: 0, k: 0, verdict, cites, tentative: false, contradicted: false, ...more });

test("die App startet nie von selbst: nicht beim Öffnen, nicht nach einem Lauf ohne Ergebnis, nicht nach 10 Minuten", async () => {
  const w = world(); for (let i = 0; i < 4; i++) { await w.cross.update(false); w.t += 700000; }
  assert.equal(w.calls, 0); assert.equal(w.entry(), undefined, "kein Eintrag, den ein anderer Lauf mitnähme");
  assert.equal(crossState(lesson()), "ready"); assert.equal(w.cross.pending(), 1);
  assert.equal(await w.cross.check("l1"), "started"); assert.equal(w.calls, 1); assert.equal(crossState(lesson()), "on");
  await w.answer([item("unreachable", [shut(A), shut(B)])]);
  for (let i = 0; i < 4; i++) { await w.cross.update(false); w.t += 700000; }
  assert.equal(w.calls, 1); assert.equal(w.entry().status, "gave_up"); assert.equal(crossState(lesson()), "gaveUp");
});
test("in der Lektion prüft «Jetzt prüfen» nur diese; läuft sie schon, startet nichts doppelt", async () => {
  const w = world([lesson("l1"), lesson("l2")]);
  assert.equal(await w.cross.check("l2"), "started"); assert.equal(w.entry("l1"), undefined); assert.equal(w.entry("l2").status, "open");
  assert.equal(await w.cross.check("l2"), "running"); assert.equal(w.calls, 1);
  assert.equal(await w.cross.check("fehlt"), "none");
});
test("in den Einstellungen: höchstens drei Lektionen je Klick, wie ein Lauf schafft; der Rest wartet auf den nächsten", async () => {
  const w = world(["l1", "l2", "l3", "l4", "l5"].map((id) => lesson(id)));
  assert.equal(await w.cross.retry(), "started"); assert.equal(w.calls, 1);
  assert.equal([...w.db.data.keys()].filter((k) => k.startsWith("crosscheck/")).length, 3); assert.equal(w.cross.pending(), 2);
  assert.equal(await w.cross.retry(), "started"); assert.equal(w.cross.pending(), 0); assert.equal(await w.cross.retry(), "running");
});
test("gescheiterter Start und liegen gebliebener Eintrag: nichts bleibt offen, was ein späterer Lauf mitnähme", async () => {
  const w = world(undefined, { fail: true }); assert.equal(await w.cross.check("l1"), "failed"); assert.equal(w.entry().status, "gave_up");
  w.fail = false; assert.equal(await w.cross.check("l1"), "started"); assert.equal(w.entry().status, "open");
  w.t += 46 * 60000; await w.cross.update(false); assert.equal(w.entry().status, "gave_up"); assert.equal(w.calls, 2);
});
test("ausgeschaltet startet auch der Klick nichts", async () => {
  const w = world(undefined, { on: false }); assert.equal(await w.cross.check("l1"), "off"); assert.equal(w.calls, 0); assert.equal(w.entry(), undefined);
});
test("«Fehler melden» merkt nur vor; geprüft wird mit «Jetzt prüfen», zusammen mit dem Hinweis", async () => {
  const w = world(); assert.equal(await w.cross.report("l1", { step: 0, text: TEXT, kind: "number", note: "Es sind 28." }), "sent");
  await w.cross.update(false); assert.equal(w.calls, 0); assert.equal(w.entry(), undefined);
  await w.cross.check("l1"); assert.deepEqual(w.entry().items[0].report, { kind: "number", note: "Es sind 28." });
});

test("nochmals prüfen: der Eintrag nennt nur die nicht lesbare Quelle, keine weiteren Quellen", async () => {
  const w = world(); await w.cross.check("l1");
  assert.deepEqual(w.entry().items[0].cites.map((x) => x.url), [A.url, B.url]); assert.equal(w.entry().sources.length, 3, "erster Lauf so gründlich wie bisher");
  await w.answer([item("unreachable", [none(A), shut(B)])]);
  await w.cross.check("l1");
  assert.deepEqual(w.entry().items[0].cites.map((x) => x.url), [B.url]); assert.deepEqual(w.entry().sources, []);
  await w.answer([item("confirmed", [got(B)])]);
  assert.equal(w.claim().checked, D); assert.deepEqual(w.claim().cites.map((x) => x.quote), ["", Q(B.title)]); assert.equal(w.entry(), undefined);
});
test("nochmals prüfen: trägt auch die fehlende Quelle nicht, ist die Aussage «nicht belegt»", async () => {
  const w = world(); await w.cross.check("l1"); await w.answer([item("unreachable", [none(A), shut(B)])]);
  await w.cross.check("l1"); await w.answer([item("notfound", [none(B)])]);
  assert.equal(w.claim().cross, "notfound"); assert.equal(w.claim().checked, undefined); assert.equal(w.entry(), undefined);
});
test("was der erste Lauf fand, geht nicht verloren: abweichende Quelle, Widerspruch und weitere Belegstelle", async () => {
  const w = world(); await w.cross.check("l1");
  await w.answer([item("unreachable", [none(A), shut(B)], { differs: [{ url: A.url, quote: "Der Reaktor misst 28 Meter." }], tentative: true })]);
  await w.cross.check("l1"); await w.answer([item("confirmed", [got(B)])]);
  assert.deepEqual(w.claim().differs.map((d) => d.url), [A.url]); assert.equal(w.claim().contradicted, true, "gleich gute Quelle weicht ab"); assert.equal(w.claim().tentative, true);
  const x = world(); await x.cross.check("l1"); await x.answer([item("confirmed", [none(A), shut(B), got(C)])]);
  assert.equal(x.claim().checked, undefined, "zuerst nochmals versuchen (W5)");
  await x.cross.check("l1"); await x.answer([item("unreachable", [shut(B)])]);
  assert.equal(x.claim().checked, D, "die weitere Quelle aus dem ersten Lauf trägt die Aussage"); assert.equal(coverage(validateLesson(x.db.data.get("lessons/l1")).lesson).claims.one, 1);
});
test("mehrere Aussagen: nur die offene geht nochmals mit; ein dritter Klick bleibt ebenso schmal", async () => {
  const w = world([lesson("l1", [A, B], [TEXT, "Der Mantel misst 30 Meter."])]); await w.cross.check("l1");
  await w.answer([item("confirmed", [got(A), shut(B)]), item("unreachable", [none(A), shut(B)], { k: 1 })]);
  assert.equal(w.claim(0).checked, D); await w.cross.update(false); assert.equal(w.entry().status, "gave_up", "das Eintragen selbst zählt nicht als geänderte Lektion");
  for (let i = 0; i < 2; i++) { assert.equal(await w.cross.check("l1"), "started");
    assert.deepEqual(w.entry().items.map((x) => [x.k, x.cites.map((c) => c.url)]), [[1, [B.url]]]); assert.deepEqual(w.entry().sources, []);
    await w.answer([item("unreachable", [shut(B)], { k: 1 })]); }
  assert.equal(w.entry().status, "gave_up"); assert.equal(w.claim(1).cross, "unreachable");
});
test("ungültiges Ergebnis, geänderte Lektion oder altes Teilergebnis: wieder ganz, mit allen Quellen", async () => {
  const whole = (w) => { assert.deepEqual(w.entry().items[0].cites.map((x) => x.url), [A.url, B.url]); assert.equal(w.entry().sources.length, 3); };
  const a = world(); await a.cross.check("l1"); await a.answer("kaputt"); await a.cross.check("l1"); whole(a);
  const part = async () => { const w = world(); await w.cross.check("l1"); await w.answer([item("unreachable", [none(A), shut(B)])]); return w; };
  const b = await part(); b.db.data.get("lessons/l1").steps[0].claims[0].text = "Der Reaktor misst 31 Meter."; await b.cross.update(false);
  assert.equal(b.entry(), undefined); assert.equal(crossState(lesson()), "ready"); await b.cross.check("l1"); whole(b);
  const c = await part(); c.t += 31 * 86400000; await c.cross.check("l1"); whole(c);
});
test("der Eintrag trägt nie eine Stelle der Recherche, und das Teilergebnis nur im Feld «before»", async () => {
  const w = world(); await w.cross.check("l1"); await w.answer([item("unreachable", [none(A), shut(B)])]); await w.cross.check("l1");
  const { before, ...rest } = w.entry(); assert.equal(before.length, 1); assert.doesNotMatch(JSON.stringify(rest.items), /Stelle/); assert.doesNotMatch(JSON.stringify(w.entry()), /Stelle der Recherche/);
});

async function boot({ kids = false, on = true } = {}) {
  const db = fakeDb(), calls = []; db.data.set("lessons/l1", lesson()); db.data.set("settings/crosscheck", { task: TASK, on });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, lastBackup: D, ...(kids ? { purpose: "kids" } : {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" }), $ = (q) => win.document.querySelector(q);
  win.localStorage.setItem("wandtafel.crossTask", TASK);
  await startApp({ claude: { use: async (n) => ({ db, mcp: { callTool: async (...a) => { calls.push(a); return {}; } } })[n] ?? null }, document: win.document,
    now: () => new Date(`${D}T08:00:00Z`), wait: noWait });
  await waitFor(() => $('svg.map [data-id="l1"]') || kids);
  return { db, win, $, calls, fires: () => calls.filter((c) => c[1] === "fire_trigger").length,
    open: async () => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("details.claims")); } };
}
test("App: Lektion zeigt «nicht geprüft» und den Knopf; ein Klick startet, danach «in Prüfung», am Ende ist die Zeile weg", async () => {
  const app = await boot(); await app.open(); const { $ } = app;
  await waitFor(() => $(".cross-ask") && !$(".cross-ask").hidden); assert.equal(app.fires(), 0);
  assert.equal($(".lesson-meta > .badge").textContent, "Recherchiert · nicht gegengeprüft"); assert.match($("details.claims").textContent, /nicht geprüft · wartet auf «Jetzt prüfen»/);
  assert.match($(".cross-ask").textContent, /1 Aussage wartet auf die Gegenprüfung\./);
  const btn = $('[data-act="cross-check"]'); btn.focus(); btn.click();
  await waitFor(() => /Gegenprüfung läuft/.test($(".cross-ask").textContent)); assert.equal(app.fires(), 1);
  assert.equal(app.win.document.activeElement, btn, "der Fokus bleibt"); assert.equal(btn.getAttribute("aria-disabled"), "true"); btn.click(); assert.equal(app.fires(), 1);
  assert.match($("#lesson-msg").textContent, /Die Gegenprüfung ist gestartet/); assert.equal($(".lesson-meta > .badge").textContent, "Recherchiert · Gegenprüfung läuft");
  const now = structuredClone(app.db.data.get("lessons/l1")); now.steps[0].claims[0].checked = D; now.crossCheck = { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 };
  await app.db.doc("lessons/l1").update({ steps: now.steps, crossCheck: now.crossCheck });
  await waitFor(() => $(".cross-ask").hidden); assert.ok($("details.claims").contains(app.win.document.activeElement), "der Fokus geht nicht verloren");
});
test("App: ausgeschaltet keine Zeile", async () => {
  const app = await boot({ on: false }); await app.open(); await new Promise((r) => setTimeout(r, 30)); assert.equal(app.$(".cross-ask").hidden, true);
});
