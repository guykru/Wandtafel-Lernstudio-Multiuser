// Befunde der unabhängigen Prüfung vom 26.12.2026 (Prüfer B und C): Pico, Verbrauch, Gegenprüfung, Tippflächen, Sprechblase.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { choicesFor } from "../src/pico.js";
import { createUsage, TASK_COST } from "../src/usage.js";
import { usageBox } from "../src/usage-view.js";
import { createStore } from "../src/store.js";
import { createCrossCheck, CROSS_KEY } from "../src/crosscheck-run.js";
import { crossBox } from "../src/crosscheck-settings.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { createTranslator, lookup } from "../src/i18n.js";
import { startApp } from "../src/app.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const de = (text) => ({ text, language: "de" }), card = (f, b) => ({ front: de(f), back: de(b) });
const maker = (doc) => (tag, attrs = {}, ...kids) => {
  const n = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c);
  return n;
};
const storageOf = (entries = []) => { const m = new Map(entries);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };
const seeded = (s = 7) => () => (s = (s * 9301 + 49297) % 233280) / 233280;

// ---------- B-6 ----------
const wrongOf = (choices) => choices.filter((c) => !c.right).map((c) => c.side.text).sort();
test("B-6: Pico 6–8: die falschen Antworten wechseln, zuerst aus derselben Lektion", () => {
  const own = { id: "a", cards: ["Ei", "Raupe", "Puppe", "Blatt", "Falter"].map((t, i) => card(`Frage ${i}?`, t)) };
  const other = { id: "b", cards: [card("x?", "Merkur"), card("y?", "Saturn")] }, rnd = seeded(), pairs = new Set();
  for (let i = 0; i < 200; i++) {
    const c = choicesFor({ lessonId: "a", card: own.cards[4] }, [other, own], rnd);
    assert.equal(c.filter((x) => x.right).length, 1); assert.equal(c.length, 3);
    pairs.add(wrongOf(c).join("|"));
  }
  assert.deepEqual([...pairs].sort(), ["Blatt|Ei", "Blatt|Puppe", "Blatt|Raupe", "Ei|Puppe", "Ei|Raupe", "Puppe|Raupe"]);
  const small = { id: "k", cards: [card("1?", "Ei"), card("2?", "Raupe")] }, seen = new Set();
  for (let i = 0; i < 100; i++) { const w = wrongOf(choicesFor({ lessonId: "k", card: small.cards[0] }, [other, small], rnd)); assert.ok(w.includes("Raupe")); seen.add(w.join("|")); }
  assert.deepEqual([...seen].sort(), ["Merkur|Raupe", "Raupe|Saturn"]);
});
test("B-6: eine Antwort, die in der richtigen steckt oder sie enthält, ist keine falsche", () => {
  const own = { id: "a", cards: [card("1?", "Die Raupe"), card("2?", "Raupe"), card("3?", "Die Raupe frisst"), card("4?", "die raupe!"), card("5?", "Ei"), card("6?", "Puppe")] };
  for (let i = 0, rnd = seeded(); i < 50; i++) assert.deepEqual(wrongOf(choicesFor({ lessonId: "a", card: own.cards[0] }, [own], rnd)), ["Ei", "Puppe"]);
  const signs = { id: "s", cards: [card("1?", "+"), card("2?", "−"), card("3?", "=")] };
  assert.deepEqual(wrongOf(choicesFor({ lessonId: "s", card: signs.cards[0] }, [signs])), ["=", "−"].sort(), "reine Zeichen bleiben unterscheidbar");
});

// ---------- B-7 ----------
const NOW = () => new Date("2026-12-26T10:00:00");
const job = (id, extra = {}) => ({ id, type: "research", status: "done", run: "abcd1234", startedAt: "2026-12-26T08:00:00Z", finishedAt: "2026-12-26T08:05:00Z", ...extra });
test("B-7: abgebrochene Läufe des Recherche-Tasks zählen mit (höchstens 3), der Auftrag bleibt einer; nichts doppelt", () => {
  const storage = storageOf(), u = createUsage({ storage, now: NOW }), list = [job("a", { attempts: 3 })];
  u.recordQueue(list); u.recordQueue(list); createUsage({ storage, now: NOW }).recordQueue(list);
  const s = u.summary(7);
  assert.equal(s.tasks.research.n, 3); assert.equal(s.tasks.research.tokens, 3 * TASK_COST.research.tokens);
  assert.ok(Math.abs(s.tasks.research.chf - 3 * TASK_COST.research.chf) < 1e-9);
  assert.equal(s.task.total, 1, "der Satz darunter zählt Aufträge"); assert.deepEqual(s.task.byType, { research: 1 });
  assert.equal(s.task.avgMs, 5 * 60000);
  for (const [attempts, n] of [[1, 1], [2, 2], [99, 3], [0, 1], [-2, 1], [1.5, 1], ["3", 1], [undefined, 1], [null, 1]]) {
    const v = createUsage({ storage: storageOf(), now: NOW }); v.recordQueue([job("b", { attempts })]);
    assert.equal(v.summary(7).tasks.research.n, n, `attempts ${attempts}`);
  }
  // «Nochmals versuchen» beginnt den Zähler des Tasks neu (store.js retryQueue): der zweite Durchgang zählt für sich
  u.recordQueue([job("a", { attempts: 1, run: "zweiter1" })]);
  assert.equal(u.summary(7).tasks.research.n, 4); assert.equal(u.summary(7).task.total, 2);
});
test("B-7: ein Ende in der Zukunft zählt heute, ohne die mittlere Dauer zu verfälschen", () => {
  const storage = storageOf(), u = createUsage({ storage, now: NOW });
  u.recordQueue([job("a"), job("z", { finishedAt: "2026-12-29T08:00:00Z" }), job("y", { status: "error", startedAt: "2027-02-01T08:00:00Z", finishedAt: undefined })]);
  const s = u.summary(7);
  assert.equal(s.task.total, 3); assert.equal(s.tasks.research.n, 3); assert.equal(s.task.avgMs, 5 * 60000);
  assert.deepEqual(Object.keys(JSON.parse(storage.getItem("wandtafel.usage")).days), ["2026-12-26"]);
});

// ---------- B-8 ----------
test("B-8: Task-ID der Gegenprüfung: scheitert das Lesen, bleibt der Schalter, und die Ansicht meldet «Nicht gespeichert»", async () => {
  const id = "trig_crossAAAA11", db = fakeDb(), store = createStore(db), doc0 = db.doc.bind(db);
  await db.doc("settings/crosscheck").set({ task: id, on: true });
  const cross = createCrossCheck({ mcp: { callTool: async () => ({}) }, store, win: { localStorage: storageOf([[CROSS_KEY, id]]) }, now: () => 0, lessons: () => [] });
  await cross.load();
  let fail = false;
  db.doc = (p) => { const d = doc0(p);
    return p === "settings/crosscheck" ? { ...d, get: async () => { if (fail) throw { code: "server_unavailable" }; return d.get(); } } : d; };
  const win = makeDom("<!DOCTYPE html><body></body>"), box = crossBox(maker(win.document), cross); win.document.body.append(box);
  const input = box.querySelector("#set-cross-task"), msg = () => box.querySelector("#set-cross-msg").textContent;
  await waitFor(() => input.value === id);
  fail = true; input.value = "trig_crossBBBB22"; input.dispatchEvent(new win.Event("change"));
  await waitFor(msg);
  assert.equal(msg(), "Nicht gespeichert. Versuch es nochmals.");
  assert.deepEqual(db.data.get("settings/crosscheck"), { task: id, on: true }); assert.equal(cross.taskId(), id);
  fail = false; input.dispatchEvent(new win.Event("change"));
  await waitFor(() => msg() === "Gespeichert");
  assert.deepEqual(db.data.get("settings/crosscheck"), { task: "trig_crossBBBB22", on: true });
});

// ---------- B-9 ----------
test("B-9: Englisch heisst die Zeile der Verbrauchstabelle «Research»; als Herkunft einer Lektion bleibt es «research»", () => {
  const u = createUsage({ storage: storageOf(), now: NOW }); u.recordQueue([job("a")]); u.recordCross();
  const win = makeDom("<!DOCTYPE html><body></body>"), doc = win.document, box = usageBox({ h: maker(doc), usage: u });
  const other = doc.createElement("span"); other.textContent = "Recherche"; doc.body.append(box, other);
  const names = () => [...box.querySelectorAll("tbody th")].map((t) => t.textContent);
  assert.deepEqual(names(), ["Recherche", "Gegenprüfung"]);
  const tr = createTranslator(doc.body, EN, EN_PATTERNS); tr.enable();
  assert.deepEqual(names(), ["Research", "Cross-check"]); assert.equal(other.textContent, "research");
  tr.disable(); assert.deepEqual(names(), ["Recherche", "Gegenprüfung"]); assert.equal(other.textContent, "Recherche");
});

// ---------- C-1, C-3, C-4 (gemessen im Browser; hier gegen Rückfall gesperrt) ----------
test("C-1: Unterzeile der Aktivitäten unter dem Zeiger in voller Schriftfarbe", () => {
  const rule = css.indexOf(".k-act:hover small { color: var(--chalk); }");
  assert.ok(rule > css.indexOf(".k-act small { display: block;"), "steht nach der Grundregel");
});
test("C-3, C-4: Kindermodus: 44 px auch mit Maus; Knöpfe der Lektions-Kopfzeile auf dem Handy", () => {
  const lines = css.split("\n"), at = (start) => lines.findIndex((l) => l.startsWith(start));
  assert.match(lines[at(".pico-page :is(.pico-read, summary) {")], /min-height: 44px;/, "ohne Medienabfrage");
  const small = at("  .head-acts > button.where-toggle, .lesson-info.head-acts > .research-top:not([data-state=\"busy\"]) { font-size: 0; width: 40px;");
  const kids = at("  :root.kids-mode .head-acts > :is(button.where-toggle, .research-top:not([data-state=\"busy\"])) {");
  assert.ok(small > 0 && kids > small);
  assert.match(lines[kids], /width: 44px; min-width: 44px; height: 44px;/);
  assert.equal(lines.slice(small, kids).some((l) => l.startsWith("}")), false, "im selben Block für schmale Fenster");
});

// ---------- C-5 ----------
const S = sampleLesson(), full = JSON.stringify({ title: "Vulkane", topic: "x", outline: S.steps.map((s) => s.title), steps: S.steps });
const GUESS = { q: "Was kommt aus einem Vulkan?", options: ["Heisses Gestein", "Wasser", "Holz"], correct: 0, why: "Man nennt es Lava." };
async function making({ settings = {}, fail = false } = {}) {
  let first, rest; const one = new Promise((r) => { first = r; }), all = new Promise((r) => { rest = r; });
  const sample = async (prompt, o = {}) => {
    if (/<<<THEMA/.test(prompt)) return { text: JSON.stringify(GUESS) };
    if (/Alle Schritte gibt es schon/.test(prompt)) return { text: JSON.stringify({ terms: S.terms, cards: S.cards, next: [] }) };
    if (/"order"/.test(prompt)) return { text: "{}" };
    await one; o.onText?.({ text: full.slice(0, full.indexOf('{"title":"Schritt 3"')) }); await all; if (fail) throw { code: "failed" };
    return { text: full, truncated: false };
  };
  const db = fakeDb(), kid = { ...sampleLesson(), id: "k", title: "Vom Ei zum Schmetterling", topic: "Schmetterling", audience: "kids", next: [] };
  db.data.set("lessons/k", kid); db.data.set("progress/k", { lessonId: "k", seen: [0], lastVisit: "2026-12-24T20:00:00.000Z" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", kidsOn: true, purpose: "kids", kidsAge: "9-12", kidsMoved: true, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'), $ = (s) => win.document.querySelector(s), text = (s) => $(s)?.textContent ?? "";
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: NOW, wait: noWait });
  await waitFor(() => $('[data-act="kids-new"]')); $('[data-act="kids-new"]').click();
  $("#pico-topic").value = "Lava"; $("#pico-own-form").querySelector("button").click();
  await waitFor(() => $('[data-act="kids-guess"]'));
  return { $, text, first, rest };
}
test("C-5: ist die Lektion fertig, sagt auch die Sprechblase nicht mehr «entsteht gerade»", async () => {
  const a = await making(); assert.match(a.text("#pico-say"), /entsteht gerade/);
  a.first(); await waitFor(() => a.$('[data-act="kids-first"]')); assert.match(a.text("#pico-say"), /entsteht gerade/, "der Rest entsteht noch");
  const btn = a.$('[data-act="kids-first"]'); btn.focus();
  a.rest(); await waitFor(() => /ist fertig/.test(a.text("#pico-making")));
  assert.equal(a.text("#pico-say"), "«Lava» – schau mal! Du kannst deine Lektion jetzt ansehen.");
  assert.equal(a.$("#pico-say [translate='no']").textContent, "«Lava»");
  assert.equal(btn.ownerDocument.activeElement, btn, "der Fokus bleibt");
});
test("C-5: «Ruhig und vorhersehbar» und unvollständige Lektion: sachlicher Satz, nichts heisst fertig, was es nicht ist; Englisch vorhanden", async () => {
  const a = await making({ settings: { kidsLiteral: true, kidsAge: "12-18" }, fail: true });
  a.first(); await waitFor(() => a.$('[data-act="kids-first"]')); a.rest(); await waitFor(() => /Ein Teil der Lektion ist da/.test(a.text("#pico-making")));
  assert.equal(a.text("#pico-say"), "«Lava». Du kannst deine Lektion jetzt ansehen.");
  for (const t of ["– schau mal!", "Du kannst deine Lektion jetzt ansehen."]) assert.ok(lookup(EN, EN_PATTERNS, t), t);
});
