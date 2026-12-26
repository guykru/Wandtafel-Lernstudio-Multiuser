// Nachbefunde der vierzehnten Prüfung (26.12.2026): N-1 bis N-4, Auftragstext, Härtung des Vermerks "applied".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCrossCheck } from "../src/crosscheck-run.js";
import { crossResult } from "../src/crosscheck-settings.js";
import { runText } from "../src/queue-run.js";
import { claimsPrint } from "../src/crosscheck-apply.js";
import { clean, cleanShown } from "../src/claims.js";
import { cleanQuiz } from "../src/extras.js";
import { cleanOrder } from "../src/kids-order.js";
import { parseGuess } from "../src/kids-make.js";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { EN } from "../src/i18n-en.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const D = "2026-12-26", TASK = "trig_crossAAAA11", KEY = "crosscheck/l1", MIN = 60000, HOUR = 60 * MIN;
const S = (host) => ({ title: host, url: `https://${host}/a`, kind: "science", supports: [1] });
const A = S("www.ipp.mpg.de"), B = S("www.iaea.org"), TEXT = "Der Reaktor misst 30 Meter.", Q = "Der Reaktor misst laut dieser Stelle genau 30 Meter.";
const lesson = () => { const l = sampleLesson();
  return validateLesson({ ...l, id: "l1", title: "Reaktor", language: "de", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [A, B],
    steps: l.steps.map((s, i) => (i ? s : { ...s, lines: [{ ...s.lines[0], text: TEXT }],
      claims: [{ text: TEXT, cites: [A, B].map((x) => ({ url: x.url, quote: "Stelle der Recherche zum Reaktor." })) }] })) }).lesson; };
function world() {
  const w = { db: fakeDb(), calls: 0, t: Date.parse(`${D}T08:00:00Z`), broken: false };
  w.db.data.set("settings/crosscheck", { task: TASK, on: true }); w.db.data.set("lessons/l1", lesson());
  const doc = w.db.doc.bind(w.db);
  w.db.doc = (p) => { const d = doc(p); return p !== "lessons/l1" ? d
    : { ...d, update: async (v) => { if (w.broken) throw { code: "server_unavailable" }; return d.update(v); } }; };
  const kept = new Map([["wandtafel.crossTask", TASK]]);
  w.store = createStore(w.db, { now: () => new Date(w.t) });
  w.cross = createCrossCheck({ store: w.store, now: () => w.t, timers: { set: () => 0, clear() {} }, onChange() {},
    win: { localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) } },
    mcp: { callTool: async () => { w.calls++; return {}; } }, lessons: () => [validateLesson(w.db.data.get("lessons/l1")).lesson] });
  w.entry = () => w.db.data.get(KEY); w.put = (more) => w.db.data.set(KEY, { ...w.entry(), ...more });
  w.claim = () => w.db.data.get("lessons/l1").steps[0].claims[0];
  w.done = (more) => w.put({ status: "done", result: { at: D, print: w.entry().print,
    items: [{ step: 0, k: 0, verdict: "confirmed", cites: [A, B].map((x) => ({ url: x.url, quote: Q, firm: false })) }] }, ...more });
  return w;
}

// ---------- N-1 ----------
test("N-1: Uhr des Geräts 20 Minuten nach: der begonnene Eintrag bleibt, ein Klick startet nicht nochmals", async () => {
  const w = world(); assert.equal(await w.cross.check("l1"), "started");
  w.put({ status: "working", run: "abc12345", startedAt: new Date(w.t + 20 * MIN).toISOString() }); w.t += MIN;
  assert.equal(await w.cross.update(false), "running"); assert.equal(w.entry().status, "working"); assert.equal(w.entry().run, "abc12345");
  assert.equal(await w.cross.check("l1"), "running"); assert.equal(w.calls, 1);
});
test("N-1: Uhr des anderen Geräts 20 Minuten vor: sein offener Eintrag bleibt; ein Tag voraus gilt weiter als liegen geblieben (B-5)", async () => {
  for (const [status, key] of [["open", "createdAt"], ["working", "startedAt"]]) {
    const w = world(); await w.cross.check("l1");
    w.put({ status, [key]: new Date(w.t + 20 * MIN).toISOString() }); await w.cross.update(false); assert.equal(w.entry().status, status);
    w.put({ status, [key]: new Date(w.t + 24 * HOUR).toISOString() }); await w.cross.update(false); assert.equal(w.entry().status, "gave_up");
    assert.equal(await w.cross.check("l1"), "started"); assert.equal(w.calls, 2);
  }
});

// ---------- N-2 ----------
test("N-2: kaputte Felder im fertigen Eintrag: Er schliesst ohne Ergebnis, der nächste Klick startet neu", async () => {
  for (const items of [[null], [{ step: 0, k: 0, cites: [null] }]]) {
    const w = world(); await w.cross.check("l1"); w.done({ items }); w.t += MIN;
    await w.cross.update(false); assert.equal(w.entry().status, "gave_up"); assert.equal(w.claim().checked, undefined);
    assert.equal(await w.cross.check("l1"), "started"); assert.equal(w.calls, 2); assert.equal(w.entry().items[0].text, TEXT);
  }
});
test("N-2: Ein Ergebnis, das sich über einen Tag nicht eintragen liess, darf der Klick ersetzen; ein frisches nie (D-2)", async () => {
  const w = world(); await w.cross.check("l1"); w.done(); w.broken = true; w.t += MIN;
  assert.equal(await w.cross.check("l1"), "failed"); const first = w.entry().failedAt; assert.ok(first);
  w.t += 23 * HOUR; assert.equal(await w.cross.check("l1"), "failed"); assert.equal(w.calls, 1); assert.equal(w.entry().status, "done");
  assert.equal(w.entry().failedAt, first, "der erste Fehlschlag zählt");
  w.t += 2 * HOUR; assert.equal(await w.cross.check("l1"), "started"); assert.equal(w.calls, 2);
  assert.equal(w.entry().status, "open"); assert.equal(w.entry().failedAt, undefined);
});
test("N-2: War die App tagelang zu, zählt der erste Fehlschlag, nicht das Alter des Ergebnisses", async () => {
  const w = world(); await w.cross.check("l1"); w.done(); w.broken = true; w.t += 5 * 24 * HOUR;
  assert.equal(await w.cross.check("l1"), "failed"); assert.equal(w.calls, 1); assert.equal(w.entry().status, "done");
  w.broken = false; await w.cross.check("l1"); assert.equal(w.calls, 1); assert.equal(w.claim().checked, D); assert.equal(w.entry(), undefined);
});

// ---------- N-3 ----------
const FAMILY = "👨\u200d👩\u200d👧";
test("N-3: Trennzeichen fallen ohne Lücke weg, zusammengesetzte Emojis bleiben ganz, Steuer- und Richtungszeichen sind weg", () => {
  assert.equal(cleanShown("Rau\u00adpe Schmet\u200bter\u200cling\u2060 \ufeffEi", 99), "Raupe Schmetterling Ei");
  for (const e of [FAMILY, "🏳\ufe0f\u200d🌈", "👩🏽\u200d⚕\ufe0f", "❤\ufe0f\u200d🔥", "👨\u200d🦰"]) assert.equal(cleanShown(` ${e} da`, 99), `${e} da`);
  assert.equal(cleanShown("a\u200db 👩\u200dx x\u200d👩 👩\u200b\u200d👧", 99), "ab 👩x x👩 👩👧");
  assert.equal(cleanShown("Was\u202e gilt\u0000?\u2066", 99), "Was gilt ?"); assert.equal(cleanShown(5, 9), "");
  for (let n = 1; n < FAMILY.length; n++) assert.doesNotMatch(cleanShown(FAMILY, n), /\u200d$|[\ud800-\udbff]$/, `gekürzt auf ${n}`);
  assert.equal(clean("Rau\u00adpe", 99), "Rau pe", "Aussagen unverändert: der Fingerabdruck hängt daran");
});
test("N-3: Quiz, «Selber legen» und Ratefrage: «Rau-pe» mit Trennzeichen ist dieselbe Antwort wie «Raupe»", () => {
  const quiz = (options) => cleanQuiz([{ q: "Was\u200b ist es?", options, correct: 0, why: `Pup\u00adpe ${FAMILY}` }]);
  assert.deepEqual(quiz(["Rau\u00adpe", "Raupe", "Ei", "Puppe"]), []);
  assert.deepEqual(quiz(["Rau\u00adpe", FAMILY, "Ei", "Puppe"]), [{ q: "Was ist es?", options: ["Raupe", FAMILY, "Ei", "Puppe"], correct: 0, why: `Puppe ${FAMILY}` }]);
  const order = (items) => cleanOrder({ q: "Was\u00ad zuerst?", items, why: "Dar\u00adum." });
  assert.equal(order(["Ei", "Rau\u00adpe", "Raupe"]), null);
  assert.deepEqual(order(["Ei", "Rau\u00adpe", "Schmetter\u200bling"]), { q: "Was zuerst?", items: ["Ei", "Raupe", "Schmetterling"], why: "Darum." });
  const guess = (options) => parseGuess(JSON.stringify({ q: "Wer\u200b?", options, correct: 0, why: "Dar\u00adum." }));
  assert.equal(guess(["Honig\u00adbiene", "Honigbiene", "Bär"]), null);
  assert.deepEqual(guess(["Honig\u00adbiene", FAMILY, "Bär"]), { q: "Wer?", options: ["Honigbiene", FAMILY, "Bär"], correct: 0, why: "Darum." });
});

// ---------- N-4 ----------
test("N-4: Die Meldung nach unklarem Start nennt die 45 Minuten, auch englisch; beim Recherche-Start bleibt der alte Text", () => {
  assert.equal(crossResult("unclear"), "Unklar, ob der Lauf gestartet ist. Ist in 45 Minuten nichts geprüft, versuch es nochmals.");
  assert.match(new Map(EN).get(crossResult("unclear")), /45 minutes/);
  assert.match(runText("unclear"), /Warte ein paar Minuten/);
});

// ---------- Auftragstext ----------
test("Auftrag: Nachricht bei Abbruch oder Fehlerweg (Entscheid Guy, 26.12.2026: «Nur bei Fehlern»), nie wegen unlesbarer Quellen", () => {
  const last = readFileSync(new URL("../task/crosscheck-prompt.md", import.meta.url), "utf8").split("\n").pop();
  assert.match(last, /Einzige Ausnahme: Der Lauf bricht ab \(Datenbank nicht erreichbar, keine Uhrzeit\), oder mindestens ein Eintrag endet über den Fehlerweg nach Schritt 7\./);
  assert.match(last, /auch nicht, wenn Aussagen nicht bestätigt oder Quellen nicht erreichbar sind/);
});

// ---------- Härtung «applied» ----------
test("Vermerk «applied»: nur mit ganzer Zahl ab 0 und einer Liste als Teilergebnis gilt er", async () => {
  const w = world(); await w.cross.check("l1"); w.done();
  const good = { print: claimsPrint(w.db.data.get("lessons/l1")), open: 1, before: [], at: new Date(w.t - HOUR).toISOString() };
  const apply = (applied) => { w.put({ print: "alt.1", applied }); return w.store.applyCrossCheck("l1", D); };
  assert.deepEqual(await apply(good), { open: 1, before: [], print: good.print });
  for (const bad of [{ open: "1" }, { open: -1 }, { open: 1.5 }, { open: null }, { before: {} }, { before: "x" }, { before: undefined }])
    assert.deepEqual(await apply({ ...good, ...bad }), { changed: true }, JSON.stringify(bad));
});
