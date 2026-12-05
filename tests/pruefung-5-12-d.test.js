// Vertiefte Prüfung vom 5.12.2026 (Nachmittag), Abschnitt «Klein»: je Befund ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson, coverage } from "../src/schema.js";
import { createStore } from "../src/store.js";
import { generateQuick, generateFromImages } from "../src/generate.js";
import { classifyInput } from "../src/sources.js";
import { createUsage, USAGE_KEY } from "../src/usage.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";
import { startApp as rawApp } from "../src/app.js";
import { makeDom } from "./dom.js";

const NOW = new Date("2026-12-05T10:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot({ hash = "", lessons = { l1: { ...sampleLesson(), id: "l1" } }, settings = {}, db = fakeDb(), caps = {}, now = () => NOW } = {}) {
  for (const [id, l] of Object.entries(lessons)) db.data.set(`lessons/${id}`, l);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null }, document: win.document, now, wait: noWait, shrink: async (f) => f });
  const doc = win.document, $ = (sel) => doc.querySelector(sel);
  return { win, doc, db, $ };
}
const openL1 = async ($, win) => { await waitFor(() => $('svg.map [data-id="l1"]')); $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => win.location.hash === "#lektion" && $('[data-act="next"]')); await tick(10); };

// ---------- K1: veraltete Stellen wandern mit, wenn ein kaputter Schritt wegfällt ----------
test("K1: «outdated» wandert beim Wegfall eines kaputten Schritts mit; Schrittnummern ausserhalb fallen weg", () => {
  const l = sampleLesson();
  const raw = { ...l, sourceType: "document", steps: [l.steps[0], "kaputt", ...l.steps.slice(1, 5)],
    outdated: [{ step: 3, note: "Alt", url: "https://learn.microsoft.com/a" }, { step: 2, note: "Weg", url: "https://learn.microsoft.com/b" }, { step: 99, note: "Zu hoch", url: "https://learn.microsoft.com/c" }] };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps.length, 5);
  assert.deepEqual(lesson.outdated.map((x) => [x.step, x.note]), [[2, "Alt"]]);
});

// ---------- K2: «check» belegt nie Schritte, auch nicht bei einer eigenen Unterlage ----------
test("K2: neue Quellen eines «check» bringen bei einer eigenen Unterlage keine Schrittbelege mit", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-12-05T10:00:00Z") });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "document", sources: [] });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", topic: "AVD", status: "done",
    result: { checkedAt: "2026-12-05", issues: [], sources: [{ title: "Neu", url: "https://learn.microsoft.com/neu", kind: "vendor", supports: [1, 2, 3, "issues"] }] } });
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  const l = db.data.get("lessons/l1");
  const neu = l.sources.find((x) => x.url === "https://learn.microsoft.com/neu");
  assert.ok(neu, "die neue Quelle ist da");
  assert.deepEqual((neu.supports ?? []).filter(Number.isInteger), [], "keine Schrittnummern");
  assert.equal(coverage(validateLesson(l).lesson)?.n ?? 0, 0, "kein Schritt gilt als belegt");
});

// ---------- K3: eine Modell-Antwort macht keinen Schritt zur Abzweigung ----------
test("K3: Abzweigungen kommen nie aus einer Modell-Antwort", async () => {
  const l = sampleLesson();
  l.steps[2] = { ...l.steps[2], branch: { question: "Was wäre, wenn?", id: "b1" } };
  const { lesson } = await generateQuick(fakeSample([JSON.stringify(l)]), { topic: "AVD", today: "2026-12-05" });
  assert.equal(lesson.steps.length, 5);
  assert.ok(lesson.steps.every((st) => !st.branch), "kein Schritt ist eine Abzweigung");
});

// ---------- K4: saveEdit behält, was eine Änderungsprüfung inzwischen geschrieben hat ----------
test("K4: saveEdit übernimmt confirmedAt und changedReason aus dem frisch gelesenen Stand", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-12-05T10:00:00Z") });
  const opened = { ...sampleLesson(), id: "l1" };
  const reason = { at: "2026-12-05", asOf: opened.asOf, changed: [{ url: "", claim: "Alte Angabe", finding: "Neue Version" }] };
  db.data.set("lessons/l1", { ...opened, confirmedAt: "2026-12-05", changedReason: reason });
  await s.saveEdit({ ...opened, title: "Neu" });
  const l = db.data.get("lessons/l1");
  assert.equal(l.title, "Neu");
  assert.equal(l.confirmedAt, "2026-12-05");
  assert.deepEqual(l.changedReason, reason);
});

// ---------- K5: importAll begrenzt «seen» ----------
test("K5: importAll übernimmt in «seen» nur Schritte, die es gibt, je einmal", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-12-05T10:00:00Z") });
  const seen = [0, 2, 2, 4, 5, 99, ...Array.from({ length: 3000 }, (_, i) => i + 1000)];
  await s.importAll({ app: "wandtafel-lernstudio", lessons: [{ ...sampleLesson(), id: "l1" }], progress: [{ lessonId: "l1", seen }] });
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 2, 4]);
});

// ---------- K6: «Neu erzeugen» schützt Abzweigungen wie Bilder ----------
test("K6: eine Lektion mit eigener Abzweigung bietet «Neu erzeugen» nicht an (ohne Abzweigung schon)", async () => {
  const plain = await boot();
  await openL1(plain.$, plain.win);
  assert.equal(plain.$('[data-act="regenerate"]').hidden, false, "Gegenprobe: ohne Abzweigung sichtbar");
  const l = { ...sampleLesson(), id: "l1" };
  l.steps.splice(2, 0, { ...l.steps[1], title: "Was wäre, wenn?", branch: { question: "Was wäre, wenn?", id: "b1" } });
  const { $, win } = await boot({ lessons: { l1: l } });
  await openL1($, win);
  assert.equal($('[data-act="regenerate"]').hidden, true);
});

// ---------- K7: Verbrauchsanzeige zählt jeden Lauf genau einmal, auch gescheiterte und zweite Läufe ----------
test("K7: gescheiterte Läufe und zweite Läufe nach «Nochmals versuchen» zählen, jeder Lauf genau einmal", () => {
  const m = new Map(), storage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
  const usage = createUsage({ storage, now: () => new Date("2026-12-05T11:00:00") });
  const t0 = "2026-12-05T09:00:00Z", t1 = "2026-12-05T09:05:00Z", t2 = "2026-12-05T10:00:00Z", t3 = "2026-12-05T10:04:00Z";
  // erster Lauf: arbeitet, scheitert, wird zweimal gesehen
  usage.recordQueue([{ id: "q1", type: "research", status: "working", startedAt: t0, run: "aaaa1111" }]);
  usage.recordQueue([{ id: "q1", type: "research", status: "error", startedAt: t0, finishedAt: t1, run: "aaaa1111", error: "x" }]);
  usage.recordQueue([{ id: "q1", type: "research", status: "error", startedAt: t0, finishedAt: t1, run: "aaaa1111", error: "x" }]);
  // «Nochmals versuchen»: zweiter Lauf desselben Eintrags gelingt
  usage.recordQueue([{ id: "q1", type: "research", status: "done", startedAt: t2, finishedAt: t3, run: "bbbb2222" }]);
  usage.recordQueue([{ id: "q1", type: "research", status: "done", startedAt: t2, finishedAt: t3, run: "bbbb2222" }]);
  // ein Eintrag mit Fehler, der nie lief (kein run, kein startedAt), zählt nicht
  usage.recordQueue([{ id: "q2", type: "check", status: "error", error: "nie gelaufen" }]);
  const t = usage.summary(7).task;
  assert.equal(t.total, 2, "zwei Läufe");
  assert.deepEqual(t.byType, { research: 2 });
  assert.ok(!m.get(USAGE_KEY).includes("nie gelaufen"), "keine Inhalte im Speicher");
});

// ---------- K8: Geräteuhr hinter der Task-Uhr: ein startedAt in der Zukunft führt nicht zu «Stillstand» ----------
test("K8: Abarbeiten meldet keinen Stillstand, wenn startedAt des laufenden Auftrags 40 Minuten in der Zukunft liegt", async (t) => {
  const pending = []; const orig = globalThis.setTimeout, origClear = globalThis.clearTimeout;
  globalThis.setTimeout = function (fn, ms, ...a) { if (ms >= 1000) { const h = { fn, unref() {} }; pending.push(h); return h; } return orig(fn, ms, ...a); };
  globalThis.clearTimeout = function (h) { const i = pending.indexOf(h); if (i >= 0) { pending.splice(i, 1); return; } return origClear(h); };
  t.after(() => { globalThis.setTimeout = orig; globalThis.clearTimeout = origClear; });
  let clock = NOW.getTime();
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "open", createdAt: "2026-12-05T09:00:00.000Z" });
  const mcp = { callTool: async () => ({ payload: {} }) };
  const { $ } = await boot({ db, settings: { queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss" }, caps: { mcp }, now: () => new Date(clock) });
  await waitFor(() => $('[data-act="run-queue"]') && !$('[data-act="run-queue"]').hidden);
  $('[data-act="run-queue"]').click();
  await waitFor(() => /Arbeitet ab/.test($("#queue-msg").textContent));
  await db.doc("queue/q1").set({ ...db.data.get("queue/q1"), status: "working", startedAt: new Date(clock + 40 * 60000).toISOString(), run: "abcd1234" });
  for (let m = 0; m < 14; m++) {
    clock += 60000;
    const due = pending.splice(0); for (const h of due) h.fn();
    await new Promise((r) => orig(r, 5));
  }
  assert.doesNotMatch($("#queue-msg").textContent, /nichts abgearbeitet/);
  assert.match($("#queue-msg").textContent, /Arbeitet ab/);
});

// ---------- K9: Zeitplan umstellen liest die Task-ID frisch ----------
test("K9: «Automatisch» stellt den Task um, den ein anderes Fenster inzwischen eingetragen hat", async () => {
  const db = fakeDb(), calls = [];
  const mcp = { callTool: async (server, tool, args) => { calls.push({ tool, args }); return { payload: {} }; } };
  const { $, win } = await boot({ db, settings: { queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss" }, caps: { mcp }, hash: "#profil" });
  await waitFor(() => $("#set-task-auto"));
  await tick(30);
  // anderes Fenster: neue ID eingetragen (ohne localStorage gilt die ID aus den Einstellungen)
  db.data.set("settings/main", { ...db.data.get("settings/main"), queueTask: "trig_015bdWM4QxBAXc5r1M4ea2PY" });
  $("#set-task-auto").checked = true;
  $("#set-task-auto").dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => /Umgestellt|nicht|Task/.test($("#task-msg").textContent) && !/wird umgestellt/.test($("#task-msg").textContent));
  const upd = calls.filter((c) => c.tool === "update_trigger");
  assert.equal(upd.length, 1, $("#task-msg").textContent);
  assert.equal(upd[0].args.trigger_id, "trig_015bdWM4QxBAXc5r1M4ea2PY");
});

// ---------- K10: Task-Text ----------
const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8"), flat = md.replace(/\s+/g, " ");
test("K10a: queueText liest und löscht der Task nur zum eigenen Eintrag", () => {
  assert.ok(flat.includes("Lies und lösche in queueText nur die Dokumente des Eintrags, den du gerade bearbeitest; in queueText schreibst du nie."));
  assert.ok(flat.includes("Schreibe oder lösche in lessons und progress nur die Dokumente des Eintrags, den du gerade bearbeitest."), "Bestehendes bleibt");
});
test("K10b: Schutz eigener Bilder und Abzweigungen gilt auch für «research» ohne lessonId", () => {
  const save = flat.slice(flat.indexOf("Lektion speichern (Schritt 5):"));
  // Bestehendes bleibt wörtlich, die Ergänzung folgt direkt darauf
  assert.ok(save.includes('Gibt es bei type "url" oder "pdf" das Dokument lessons/{id} schon und enthält einer seiner Schritte ein Feld "image" oder "branch", schreibe keine Lektion und setze den error wie bei "research". ' + "Dasselbe gilt bei type \"research\" ohne lessonId für ein schon bestehendes lessons/{id} (vor dem Speichern lesen)."));
});
test("K10c: research, refresh und check nie auf eine Lektion aus einer eigenen Unterlage", () => {
  const mat = flat.slice(flat.indexOf("Material je nach type:"), flat.indexOf('- "research" und "refresh":'));
  assert.ok(mat.includes("- Eigene Unterlage: Hat bei \"research\", \"refresh\" oder \"check\" lessons/{lessonId} \"sourceType\": \"document\", suche und schreibe nichts; setze status \"error\" mit error \"Eigene Unterlage: nur mit Suchbegriffen prüfbar.\" (bei \"language\": \"en\": \"Own document: check with search terms only.\"). Eine eigene Unterlage prüft nur \"verify\" gegen das Web."), mat);
  assert.ok(mat.length < 600, "steht vor dem Absatz zu research und refresh");
});

// ---------- K11: Thema ----------
test("K11a: «www.example.com» allein im Themenfeld ist eine Website (https), kein Thema", () => {
  assert.deepEqual(classifyInput({ topic: "www.example.com" }), { route: "queue", queueType: "url", url: "https://www.example.com" });
  assert.deepEqual(classifyInput({ topic: "WWW.Example.com/docs/a?b=1" }), { route: "queue", queueType: "url", url: "https://WWW.Example.com/docs/a?b=1" });
  assert.equal(classifyInput({ topic: "www.example.com Anleitung" }).route, "quick", "mit weiteren Wörtern bleibt es ein Thema");
  assert.equal(classifyInput({ topic: "Node.js" }).route, "quick");
  assert.throws(() => classifyInput({ topic: "www.intranet.local" }), (e) => e.code === "bad_url");
});
test("K11b: ein Thema mit 10 000 Zeichen geht gekürzt in den Prompt und in die Lektion", async () => {
  const long = "Thema" + "x".repeat(10000);
  const sample = fakeSample([JSON.stringify(sampleLesson())]);
  const { lesson } = await generateQuick(sample, { topic: long, title: long, today: "2026-12-05" });
  assert.ok(!sample.calls[0].input.includes("x".repeat(201)), "höchstens 200 Zeichen des Themas im Prompt");
  assert.ok(sample.calls[0].input.includes("Thema" + "x".repeat(195)));
  assert.ok(lesson.topic.length <= 200 && lesson.title.length <= 200);
  const img = fakeSample([JSON.stringify({ ...sampleLesson(), steps: [{ title: "Bild", image: { index: 0, alt: "a", spots: [] }, lines: [{ text: "Sieh hin." }] }] })]);
  await generateFromImages(img, { topic: long, images: [{ assetId: "a1", blob: { size: 1, type: "image/png" }, send: true }], today: "2026-12-05" });
  assert.ok(!img.calls[0].input.includes("x".repeat(201)), "auch bei Bild-Lektionen");
});
test("Prüfer: ein von der alten Fassung schon gezählter Eintrag, der danach auf «error» umgeschrieben wurde, zählt nicht doppelt", () => {
  const m = new Map(), storage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
  const u0 = createUsage({ storage, now: () => new Date("2026-12-05T11:00:00") });
  u0.recordQueue([{ id: "q5", type: "check", status: "done", startedAt: "2026-12-05T09:00:00Z", finishedAt: "2026-12-05T09:03:00Z" }]);
  const data = JSON.parse(m.get(USAGE_KEY)); data.seen = data.seen.map(() => "q5"); m.set(USAGE_KEY, JSON.stringify(data)); // so hat die alte Fassung gemerkt
  const u = createUsage({ storage, now: () => new Date("2026-12-05T11:00:00") });
  u.recordQueue([{ id: "q5", type: "check", status: "error", startedAt: "2026-12-05T09:00:00Z", finishedAt: "2026-12-05T09:03:00Z", run: "cccc3333", error: "unbrauchbar" }]);
  assert.equal(u.summary(7).task.total, 1);
});
