// Gegenprüfung: Befunde der unabhängigen Prüfung vom 26.12.2026 (D-1 bis D-3, A-2/B-1, B-2, B-4, B-5, V-1, V-3).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCrossCheck, crossState } from "../src/crosscheck-run.js";
import { crossResult } from "../src/crosscheck-settings.js";
import { merge } from "../src/crosscheck-again.js";
import { createStore } from "../src/store.js";
import { validateLesson, coverage } from "../src/schema.js";
import { EN } from "../src/i18n-en.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const D = "2026-12-26", TASK = "trig_crossAAAA11", KEY = "crosscheck/l1", MIN = 60000, Q = (n) => `Der Reaktor misst laut Stelle ${n} genau 30 Meter.`;
const S = (host) => ({ title: host, url: `https://${host}/a`, kind: "science", supports: [1] });
const A = S("www.ipp.mpg.de"), B = S("www.iaea.org"), C = S("world-nuclear.org"), TEXT = "Der Reaktor misst 30 Meter.", TWO = "Der Mantel misst 30 Meter.";
const lesson = (id = "l1", texts = [TEXT]) => { const l = sampleLesson();
  return validateLesson({ ...l, id, title: `Reaktor ${id}`, language: "de", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [A, B, C],
    steps: l.steps.map((s, i) => (i ? s : { ...s, lines: [{ ...s.lines[0], text: texts.join(" ") }],
      claims: texts.map((text) => ({ text, cites: [A, B].map((x) => ({ url: x.url, quote: "Stelle der Recherche zum Reaktor." })) })) })) }).lesson; };
const mem = () => { const m = new Map([["wandtafel.crossTask", TASK]]); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
function world(lessons = [lesson()], { callTool = async () => ({}), timeoutMs = 20000 } = {}) {
  const w = { db: fakeDb(), calls: 0, counted: 0, t: Date.parse(`${D}T08:00:00Z`) };
  w.db.data.set("settings/crosscheck", { task: TASK, on: true });
  for (const l of lessons) w.db.data.set(`lessons/${l.id}`, l);
  w.open = () => { const store = createStore(w.db, { now: () => new Date(w.t) });
    return { store, cross: createCrossCheck({ store, now: () => w.t, win: { localStorage: mem() }, timers: { set: () => 0, clear() {} }, onChange() {}, timeoutMs,
      usage: { recordCross: () => { w.counted++; } }, mcp: { callTool: (...a) => { w.calls++; return callTool(...a); } },
      lessons: () => lessons.map((l) => validateLesson(w.db.data.get(`lessons/${l.id}`)).lesson) }) }; };
  Object.assign(w, w.open());
  w.entry = (id = "l1") => w.db.data.get(`crosscheck/${id}`);
  w.claim = (k = 0) => w.db.data.get("lessons/l1").steps[0].claims[k];
  w.done = (items, at = D) => { const e = w.entry(); w.db.data.set(KEY, { ...e, status: "done", result: { at, print: e.print, items } }); };
  w.answer = async (items) => { w.done(items); w.t += MIN; await w.cross.update(false); };
  w.level = () => coverage(validateLesson(w.db.data.get("lessons/l1")).lesson).claims;
  // Schreiben in einem Dokument n-mal scheitern lassen
  w.failWrite = (path, n) => { const doc = w.db.doc.bind(w.db); w.db.doc = (p) => { const d = doc(p); if (p !== path) return d;
    return { ...d, update: async (v) => { if (n-- > 0) throw { code: "server_unavailable" }; return d.update(v); } }; }; };
  return w;
}
const got = (s, more) => ({ url: s.url, quote: Q(s.title), firm: false, ...more }), none = (s) => ({ url: s.url, quote: "", firm: false }), shut = (s) => ({ ...none(s), unread: true });
const item = (verdict, cites, more) => ({ step: 0, k: 0, verdict, cites, tentative: false, contradicted: false, ...more });
const quotes = (w) => w.claim().cites.map((x) => [x.url, x.quote]);
const twoRuns = async (first, second) => { const w = world(); await w.cross.check("l1"); await w.answer([first]); assert.equal(w.entry().status, "gave_up");
  assert.equal(await w.cross.check("l1"), "started"); await w.answer([second]); return w; };

// ---------- D-1 ----------
test("D-1: eine Stelle zu «weak» zählt auch nach dem zweiten Lauf nicht als Beleg", async () => {
  const w = await twoRuns(item("weak", [got(A), shut(B)]), item("confirmed", [got(B)]));
  assert.equal(w.claim().checked, D); assert.deepEqual(quotes(w), [[A.url, ""], [B.url, Q(B.title)]]);
  assert.equal(w.level().ok, 0); assert.equal(w.level().one, 1);
});
test("D-1: erster Lauf bestätigt über eine weitere Quelle, der zweite sagt «weak» mit Stelle: diese Stelle zählt nicht", async () => {
  const w = await twoRuns(item("confirmed", [none(A), shut(B), got(C)]), item("weak", [got(B)]));
  assert.equal(w.claim().checked, D); assert.deepEqual(quotes(w).filter(([, q]) => q), [[C.url, Q(C.title)]]);
  assert.equal(w.level().ok, 0); assert.equal(w.level().one, 1);
});
test("D-1: «confirmed» ohne eigene Stelle macht aus einem späteren «weak» keine Bestätigung", async () => {
  for (const cite of [none(A), got(A, { quote: "30 Meter" })]) {
    const w = await twoRuns(item("confirmed", [cite, shut(B)]), item("weak", [got(B)]));
    assert.equal(w.claim().checked, undefined); assert.equal(w.claim().cross, "weak"); assert.equal(w.level().ok + w.level().one, 0); assert.equal(w.entry(), undefined);
  }
});
test("D-1: Gegenprobe: Tragen beide Läufe je eine Stelle zu «confirmed», bleiben es zwei Belege und «belegt»", async () => {
  // Trägt A schon, ist die Aussage geprüft; nochmals gelesen wird B, wenn eine Meldung oder Mitprüfung sie offen hält. Darum hier direkt:
  const run = (verdict, cites, more) => new Map([["0:0", { step: 0, k: 0, verdict, cites, tentative: false, contradicted: false, ...more }]]);
  const r = merge(run("confirmed", [got(A), shut(B)], { at: D }), run("confirmed", [got(B)])).get("0:0");
  assert.equal(r.verdict, "confirmed"); assert.deepEqual(r.cites.map((x) => x.quote), [Q(A.title), Q(B.title)]);
  // und durch die ganze App: C trägt im ersten Lauf, B im zweiten
  const w = await twoRuns(item("confirmed", [none(A), shut(B), got(C)]), item("confirmed", [got(B)]));
  assert.equal(w.claim().checked, D); assert.deepEqual(quotes(w).map(([, q]) => q).filter(Boolean).sort(), [Q(B.title), Q(C.title)].sort()); assert.equal(w.level().ok, 1);
});

// ---------- D-2 ----------
test("D-2: ein fertiges Ergebnis, das sich gerade nicht eintragen lässt, überschreibt der Klick nicht; der nächste trägt es ein", async () => {
  const w = world(); await w.cross.check("l1"); w.done([item("confirmed", [got(A), got(B)])]); w.t += MIN; w.failWrite("lessons/l1", 1);
  assert.equal(await w.cross.check("l1"), "failed"); assert.equal(w.calls, 1); assert.equal(w.entry().status, "done"); assert.ok(w.entry().result);
  await w.cross.check("l1"); assert.equal(w.calls, 1); assert.equal(w.claim().checked, D); assert.equal(w.entry(), undefined);
});
test("D-2: ist ein anderes Fenster am Eintragen, meldet der Klick «läuft schon»; andere Lektionen starten trotzdem", async () => {
  const w = world([lesson("l1"), lesson("l2")]); await w.cross.check("l1"); w.done([item("confirmed", [got(A), got(B)])]); w.t += MIN;
  w.store.applyCrossCheck = async () => null;
  assert.equal(await w.cross.check("l1"), "running"); assert.equal(w.calls, 1); assert.equal(w.entry().status, "done");
  assert.equal(await w.cross.retry(), "started"); assert.equal(w.calls, 2); assert.equal(w.entry().status, "done"); assert.equal(w.entry("l2").status, "open");
});

// ---------- D-3 ----------
test("D-3: Start über dem Zeitlimit: Der Eintrag bleibt offen, der Lauf zählt, die Meldung sagt «unklar»; ein zweiter Klick startet nichts", async () => {
  let fired = 0, go; const w = world(undefined, { timeoutMs: 20, callTool: () => new Promise((res) => { go = () => { fired++; res({}); }; }) });
  assert.equal(await w.cross.check("l1"), "unclear"); go(); await waitFor(() => fired === 1);
  assert.equal(w.entry().status, "open"); assert.equal(crossState(lesson()), "on"); assert.equal(w.counted, 1);
  assert.equal(await w.cross.check("l1"), "running"); assert.equal(w.calls, 1);
  assert.match(crossResult("unclear"), /^Unklar, ob der Lauf gestartet ist\./); assert.ok(new Map(EN).get(crossResult("unclear")));
  w.t += 46 * MIN; await w.cross.update(false); assert.equal(w.entry().status, "gave_up", "verfällt wie jeder andere");
});
test("D-3: Lehnt der Connector ab, ist nichts gestartet: Eintrag zu, nicht gezählt", async () => {
  const w = world(undefined, { callTool: async () => { throw { code: "server_not_connected" }; } });
  assert.equal(await w.cross.check("l1"), "failed"); assert.equal(w.entry().status, "gave_up"); assert.equal(w.counted, 0);
});

// ---------- A-2 / B-1 ----------
const mixed = [item("confirmed", [got(A), shut(B)]), item("unreachable", [none(A), shut(B)], { k: 1 })];
test("A-2/B-1: gemischtes Ergebnis, das zweite Fenster liest nach dem Schreiben der Lektion: Eintrag und Teilergebnis bleiben", async () => {
  const w = world([lesson("l1", [TEXT, TWO])]), other = w.open(); await w.cross.check("l1"); w.done(mixed); w.t += MIN;
  const set = w.store.setCrossCheck; let second;
  w.store.setCrossCheck = async (...a) => { if (a[1].status === "gave_up") { second = await other.store.applyCrossCheck("l1", D); await other.cross.update(false); } return set(...a); };
  await w.cross.update(false); assert.equal(second, null);
  assert.equal(w.entry().status, "gave_up"); assert.equal(w.entry().before.length, 1); w.store.setCrossCheck = set;
  assert.equal(await w.cross.check("l1"), "started"); assert.deepEqual(w.entry().items.map((x) => x.cites.map((c) => c.url)), [[B.url]]); assert.deepEqual(w.entry().sources, []);
});
test("A-2/B-1: gemischtes Ergebnis, das andere Fenster schreibt zwischen den beiden Lesungen", async () => {
  const w = world([lesson("l1", [TEXT, TWO])]), other = w.open(); await w.cross.check("l1"); w.done(mixed); w.t += MIN;
  const doc = w.db.doc; let n = 0;
  w.db.doc = (p) => { const d = doc.call(w.db, p); if (p !== "lessons/l1") return d;
    return { ...d, get: async () => { if (++n === 2) { w.db.doc = doc; await other.store.applyCrossCheck("l1", D); } return d.get(); } }; };
  assert.equal(await w.store.applyCrossCheck("l1", D), null); w.db.doc = doc; assert.equal(w.claim(0).checked, D); assert.equal(w.entry().status, "done");
});
test("A-2/B-1: Ging das andere Fenster vor dem Vermerk zu, schliesst ein späterer Blick den Eintrag ab, mit Teilergebnis", async () => {
  const w = world([lesson("l1", [TEXT, TWO])]); await w.cross.check("l1"); w.done(mixed); w.t += MIN;
  await w.store.applyCrossCheck("l1", D); // geschrieben, danach zu
  await w.cross.update(false); assert.equal(w.entry().status, "done");
  w.t += 3 * MIN; await w.cross.update(false); assert.equal(w.entry().status, "gave_up"); assert.equal(w.entry().before.length, 1); assert.equal(w.calls, 1);
});
test("A-2/B-1: Hat sich die Lektion wirklich geändert, geht der Eintrag weiterhin weg", async () => {
  const w = world(); await w.cross.check("l1"); w.done([item("confirmed", [got(A), got(B)])]); w.db.data.get("lessons/l1").steps[0].claims[0].text = "Der Reaktor misst 31 Meter.";
  await w.cross.update(false); assert.equal(w.entry(), undefined); assert.equal(w.claim().checked, undefined);
});

// ---------- B-2 ----------
test("B-2: zwei Fenster klicken gleichzeitig auf dieselbe Lektion: ein Start", async () => {
  const w = world(), other = w.open();
  assert.deepEqual((await Promise.all([w.cross.check("l1"), other.cross.check("l1")])).sort(), ["running", "started"]);
  assert.equal(w.calls, 1); assert.equal(w.entry().status, "open");
});

// ---------- B-4 ----------
const change = (w, text) => { const s = w.db.data.get("lessons/l1").steps[0]; s.claims[0].text = text; s.lines[0].text = text; };
test("B-4: Ändert sich die Lektion, bevor der Lauf beginnt, trägt der offene Eintrag die neue Aussage", async () => {
  const w = world(); await w.cross.check("l1"); change(w, "Der Reaktor misst 31 Meter."); w.t += MIN;
  await w.cross.update(false); assert.equal(w.entry().status, "open"); assert.equal(w.entry().items[0].text, "Der Reaktor misst 31 Meter."); assert.equal(crossState(lesson()), "on");
  const at = w.entry().createdAt; w.t += MIN; await w.cross.update(false); assert.equal(w.entry().createdAt, at, "unverändert: bleibt stehen"); assert.equal(w.calls, 1);
});
test("B-4: Ist nichts mehr offen, geht der Eintrag weg; einen begonnenen fasst die App nicht an", async () => {
  const w = world(); await w.cross.check("l1"); delete w.db.data.get("lessons/l1").steps[0].claims; await w.cross.update(false);
  assert.equal(w.entry(), undefined); assert.notEqual(crossState(lesson()), "on");
  const x = world(); await x.cross.check("l1"); change(x, "Der Reaktor misst 31 Meter.");
  const print = x.store.crossPrint; // der Task beginnt genau zwischen Lesen und Vormerken
  x.store.crossPrint = async (id) => { const r = await print(id); Object.assign(x.entry(), { status: "working", run: "abcd1234", startedAt: new Date(x.t).toISOString() }); return r; };
  await x.cross.update(false); assert.equal(x.entry().status, "working"); assert.equal(x.entry().run, "abcd1234");
});
test("B-4: Scheitert das Nachführen, startet ein Klick nichts doppelt", async () => {
  const w = world(); await w.cross.check("l1"); w.store.crossPrint = async () => { throw { code: "server_unavailable" }; };
  assert.equal(await w.cross.check("l1"), "running"); assert.equal(w.calls, 1);
});

// ---------- B-5 ----------
test("B-5: Zeit weit in der Zukunft gilt als liegen geblieben, «Jetzt prüfen» geht wieder; wenige Stunden voraus läuft weiter (N-1)", async () => {
  for (const [status, key] of [["working", "startedAt"], ["open", "createdAt"]]) {
    const w = world(); await w.cross.check("l1"); const put = (min) => w.db.data.set(KEY, { ...w.entry(), status, [key]: new Date(w.t + min * MIN).toISOString() });
    put(11 * 60); assert.equal(await w.cross.update(false), "running"); assert.equal(await w.cross.check("l1"), "running");
    put(13 * 60); await w.cross.update(false); assert.equal(w.entry().status, "gave_up"); assert.equal(await w.cross.check("l1"), "started"); assert.equal(w.calls, 2);
  }
});

// ---------- V-3 ----------
test("V-3: Uhr des Geräts 30 s voraus über Mitternacht UTC: Das Ergebnis vom Tag davor gilt; zwei Tage davor nicht", async () => {
  const run = async (at) => { const w = world([{ ...lesson(), asOf: "2026-12-20" }]); w.t = Date.parse("2026-12-27T00:00:20Z"); await w.cross.check("l1");
    w.done([item("confirmed", [got(A), got(B)])], at); w.t += MIN; await w.cross.update(false); return w; };
  const w = await run("2026-12-26"); assert.equal(w.claim().checked, "2026-12-26"); assert.equal(w.entry(), undefined); assert.equal(w.level().ok, 1);
  const x = await run("2026-12-25"); assert.equal(x.claim().checked, undefined); assert.equal(x.entry().status, "gave_up");
});
test("V-3: vor dem Stand der Recherche gilt ein Ergebnis nie", async () => {
  const w = world(); await w.cross.check("l1"); w.done([item("confirmed", [got(A), got(B)])], "2026-12-25"); await w.cross.update(false);
  assert.equal(w.claim().checked, undefined); assert.equal(w.entry().status, "gave_up");
});

// ---------- V-1, B-5 im Auftrag ----------
const t = readFileSync(new URL("../task/crosscheck-prompt.md", import.meta.url), "utf8"), last = t.split("\n").pop();
test("V-1: Der Werkzeug-Satz nennt die Ausnahme der Nachricht aufs Handy", () => {
  assert.match(t, /Nutze ausser Datenbank, Websuche, Seitenabruf und der Uhrzeit keine Werkzeuge; einzige Ausnahme ist «PushNotification» für die eine Nachricht bei einem Abbruch/);
});
test("V-1: ohne Uhrzeit: keine Änderung und eine Nachricht", () => {
  assert.match(t, /gibt es beides nicht, ändere nichts, sende die eine Nachricht für einen Abbruch \(letzter Absatz\) und beende den Lauf/);
  assert.match(last, /keine Uhrzeit/);
});
test("V-1: höchstens eine Nachricht je Lauf, auch wenn mehrere Einträge scheitern", () => {
  assert.match(last, /höchstens eine Nachricht je Lauf/); assert.match(last, /auch wenn mehrere Einträge scheitern: bei einem Abbruch sofort, sonst am Schluss des Laufs/);
  assert.match(last, /Ein Lauf ohne offenen Eintrag ist kein Abbruch/); assert.match(t, /7\. Fehlerweg: [^\n]*danach nimmst du den nächsten/);
});
test("B-5: Schritt 1 des Auftrags zählt «working» mit ungültiger Zeit oder mehr als 15 Minuten in der Zukunft als offen", () => {
  assert.match(t, /status "working", dessen startedAt fehlt, kein gültiger Zeitstempel ist, älter als 45 Minuten ist oder mehr als 15 Minuten in der Zukunft liegt/);
});
