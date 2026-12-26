// Gegenprüfung in zwei Fenstern (26.12.2026): Ein Fenster mit altem Stand löschte den neuen Versuch des anderen. Der Zähler begann
// wieder bei 0, der Task startete endlos für Quellen, die sich nicht lesen lassen. Seit dem 26.12.2026 startet nur noch «Jetzt prüfen».
import test from "node:test";
import assert from "node:assert/strict";
import { createCrossCheck } from "../src/crosscheck-run.js";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const U = "https://a.example.org/s", TASK = "trig_crossAAAA11", KEY = "crosscheck/l1";
async function setup() {
  const db = fakeDb(), l = sampleLesson(), s = { db, starts: 0, t: Date.parse("2026-12-26T08:00:00Z") };
  await db.doc("settings/crosscheck").set({ task: TASK, on: true });
  db.data.set("lessons/l1", { ...l, id: "l1", status: "researched", sourceType: "research", asOf: "2026-12-25", trust: 2,
    sources: [{ title: "Studie", url: U, kind: "science", grade: "study", supports: [1] }],
    steps: l.steps.map((st, i) => ({ ...st, claims: i ? [] : [{ text: st.lines[0].text, cites: [{ url: U, quote: "Stelle der Recherche" }] }] })) });
  s.open = (wrap = () => {}) => {
    const m = new Map([["wandtafel.crossTask", TASK]]), store = createStore(db, { now: () => new Date(s.t) }); wrap(store);
    return createCrossCheck({ mcp: { callTool: async () => { s.starts++; return {}; } }, store, now: () => s.t,
      win: { localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) } },
      timers: { set: () => 0, clear() {} }, lessons: () => [validateLesson(db.data.get("lessons/l1")).lesson] });
  };
  s.unreachable = () => { const e = db.data.get(KEY); if (e?.status !== "open") return false;
    db.data.set(KEY, { ...e, status: "done", result: { at: "2026-12-26", print: e.print,
      items: [{ step: 0, k: 0, verdict: "unreachable", cites: [{ url: U, unread: true }] }] } });
    s.t += 660000; return true; };
  return s;
}

test("Zwei Fenster: Das eine liest die Liste, bevor das andere das Ergebnis einträgt; das Teilergebnis bleibt, nichts startet von selbst", async () => {
  const s = await setup(), first = s.open();
  let between = null;
  const second = s.open((store) => { const list = store.listCrossChecks;
    store.listCrossChecks = async () => { const r = structuredClone(await list()), go = between; between = null; if (go) await go(); return r; }; });
  await first.check("l1"); s.unreachable();
  between = () => first.update(false); await second.update(false);
  for (let i = 0; i < 4; i++) { await second.update(false); await first.update(false); s.t += 660000; }
  const e = s.db.data.get(KEY); assert.equal(e.status, "gave_up"); assert.equal(e.before.length, 1); assert.equal(s.starts, 1);
});

test("Zwei Fenster: Trägt das andere dasselbe Ergebnis während des Eintragens ein, geht das Teilergebnis nicht verloren", async () => {
  const s = await setup(), first = s.open(); await first.check("l1"); s.unreachable();
  const second = s.open((store) => { const apply = store.applyCrossNow.bind(store);
    store.applyCrossNow = async (...a) => { // das andere Fenster schreibt zwischen den beiden Lesungen der Lektion
      const doc = s.db.doc; let n = 0;
      s.db.doc = (p) => { const d = doc.call(s.db, p); if (p !== "lessons/l1") return d;
        return { ...d, get: async () => { if (++n === 2) { s.db.doc = doc; await first.update(false); } return d.get(); } }; };
      try { return await apply(...a); } finally { s.db.doc = doc; } }; });
  await second.update(false);
  assert.equal(s.db.data.get(KEY).status, "gave_up"); assert.equal(s.db.data.get(KEY).before.length, 1);
});
