// Guy, 26.12.2026: Recherche und Gegenprüfung zählen in der Verbrauchsanzeige und in den Kosten mit (Richtwert je Lauf).
import test from "node:test";
import assert from "node:assert/strict";
import { createUsage, TASK_COST } from "../src/usage.js";
import { usageBox } from "../src/usage-view.js";
import { createCrossCheck } from "../src/crosscheck-run.js";
import { makeDom } from "./dom.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const memStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };
const at = () => new Date("2026-12-26T10:00:00");
const h = (doc) => (tag, props = {}, ...kids) => {
  const n = doc.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "text") n.textContent = v; else if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids) if (c) n.append(c);
  return n;
};
const box = (u) => { const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), b = usageBox({ h: h(win.document), usage: u }); win.document.body.append(b); return b; };
const rows = (b, part = "tbody") => [...b.querySelectorAll(`${part} tr`)].map((r) => [...r.children].map((c) => c.textContent));
const job = (id, type, extra = {}) => ({ id, type, status: "done", run: "abcd1234", startedAt: "2026-12-26T08:00:00Z", finishedAt: "2026-12-26T08:05:00Z", ...extra });

test("recordCross: jeder gestartete Lauf zählt; nicht als Auftrag der Recherche", () => {
  const u = createUsage({ storage: memStorage(), now: at });
  u.recordCross(); u.recordCross();
  const s = u.summary(7);
  assert.equal(s.tasks.cross.n, 2);
  assert.equal(s.task.total, 0, "der Satz zum Recherche-Task zählt sie nicht");
  assert.equal(s.task.avgMs, null);
});
test("summary: Tokens und Kosten der Tasks aus dem Richtwert je Lauf, «Prüfen» mit eigenem Wert", () => {
  const u = createUsage({ storage: memStorage(), now: at });
  u.recordQueue([job("a", "research"), job("b", "url"), job("c", "check")]); u.recordCross();
  const { research, cross } = u.summary(7).tasks;
  assert.equal(research.n, 3);
  assert.equal(research.tokens, 2 * TASK_COST.research.tokens + TASK_COST.check.tokens);
  assert.ok(Math.abs(research.chf - (2 * TASK_COST.research.chf + TASK_COST.check.chf)) < 1e-9);
  assert.equal(cross.tokens, TASK_COST.cross.tokens); assert.equal(cross.chf, TASK_COST.cross.chf);
});
test("Speicher: gezählte Gegenprüfungen bleiben nach dem Neuladen und gehen mit «Zähler zurücksetzen» weg", () => {
  const st = memStorage();
  createUsage({ storage: st, now: at }).recordCross();
  const u = createUsage({ storage: st, now: at });
  assert.equal(u.summary(7).tasks.cross.n, 1);
  u.reset(); assert.equal(u.summary(7).tasks.cross.n, 0);
});
test("Anzeige: Zeilen «Recherche» und «Gegenprüfung» mit Kosten, die Summe rechnet sie ein", () => {
  const u = createUsage({ storage: memStorage(), now: at });
  u.record({ name: "Lektion", tier: "default", sent: 350000, recv: 350000 }); // 200 k Tokens
  u.recordQueue([job("a", "research")]); u.recordCross();
  u.setPrice(10);
  const b = box(u), chf = (n) => `CHF ${n.toFixed(2)}`, all = 2 + TASK_COST.research.chf + TASK_COST.cross.chf;
  assert.equal(b.querySelector("thead tr").lastElementChild.textContent, "ca. CHF");
  const by = Object.fromEntries(rows(b).map((r) => [r[0], r]));
  assert.equal(by.Lektion.at(-1), "2.00");
  assert.deepEqual([by.Recherche[1], by.Recherche[2], by.Recherche[3], by.Recherche.at(-1)], ["1", "–", "–", TASK_COST.research.chf.toFixed(2)]);
  assert.equal(by["Gegenprüfung"].at(-1), TASK_COST.cross.chf.toFixed(2));
  assert.equal(rows(b, "tfoot")[0][1], "3"); assert.equal(rows(b, "tfoot")[0].at(-1), all.toFixed(2));
  assert.equal(b.querySelector("#usage-cost").textContent, chf(all));
  assert.doesNotMatch(b.textContent, /nicht eingerechnet/);
  assert.match(b.querySelector("#usage-cost-box").textContent, /Recherche und Gegenprüfung sind mit einem Richtwert je Lauf eingerechnet/);
});
test("Anzeige: ohne Preis keine Kostenspalte; nur Tasks ohne App-Aufruf stehen auch in der Tabelle", () => {
  const u = createUsage({ storage: memStorage(), now: at });
  u.recordCross();
  const b = box(u);
  assert.deepEqual(rows(b).map((r) => r[0]), ["Gegenprüfung"]);
  assert.ok(!/CHF/.test(b.querySelector("thead").textContent)); assert.ok(!b.querySelector("#usage-cost"));
});
test("englische Texte sind übersetzt", () => {
  for (const t of ["Recherche", "Gegenprüfung", "ca. CHF", "Recherche und Gegenprüfung sind mit einem Richtwert je Lauf eingerechnet (API-Preis, Stand 26.12.2026)."])
    assert.ok(lookup(EN, EN_PATTERNS, t), t);
});
test("die Gegenprüfung zählt einen Lauf nur, wenn der Start geklappt hat", async () => {
  const id = "trig_crossAAAA11", storage = memStorage(); storage.setItem("wandtafel.crossTask", id); storage.setItem("wandtafel.crossOn", "1");
  let n = 0, fail = true;
  const store = { ready: true, getCross: async () => ({ task: id, on: true }), markCrossCheck: async () => true,
    listCrossChecks: async () => [], setCrossCheck: async () => {}, hasLesson: async () => true };
  const mcp = { callTool: async () => { if (fail) throw { code: "server_unavailable" }; return {}; } };
  const c = createCrossCheck({ mcp, store, win: { localStorage: storage }, now: () => at().getTime(), lessons: () => [{ id: "l1", status: "researched", trust: 2, steps: [{ claims: [{ text: "A.", cites: [{ url: "https://a.example/x" }] }] }] }], onChange() {},
    usage: { recordCross: () => { n++; } }, timers: { set: () => null, clear() {} } });
  assert.equal(await c.retry(), "failed"); assert.equal(n, 0);
  fail = false;
  assert.equal(await c.retry(), "started"); assert.equal(n, 1);
});
