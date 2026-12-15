// Kindgerechte Recherche (Guy, 13.12.2026): «Gründlich recherchieren» geht auch bei Lektionen für Kinder. Der Auftrag trägt nur die feste
// Altersregel, nur Wissenschaft, Hochschulen, Museen, Behörden und Hersteller zählen, keine Videos; umstrittene Themen erst ab 12 Jahren.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { CONTENT_RULE, AUDIENCE_PROFILE } from "../src/pico.js";
import { K_TITLE, K_DONE, kidsConfirmText } from "../src/whole-research.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-13T09:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const KIDS = { kidsOn: true, purpose: "kids", kidsAge: "6-8", profile: "Citrix-Admin", profileOn: true, interests: "Segeln" };
const kidLesson = (extra = {}) => ({ ...sampleLesson(), id: "s", title: "Vom Ei zum Schmetterling", topic: "Schmetterling", status: "quick", audience: "kids", ...extra });
const jobs = (db) => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
function storeWith(settings = KIDS, lessons = [kidLesson()]) {
  const db = fakeDb();
  for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  db.data.set("settings/main", settings);
  return { db, store: createStore(db, { now: () => NOW }) };
}

test("Auftrag: Lektion für Kinder geht an die Recherche, nur mit der festen Altersregel, nie mit dem Profil der Erwachsenen", async () => {
  const { db, store } = storeWith();
  await store.enqueue({ type: "research", lessonId: "s", topic: "Schmetterling", profile: "Citrix-Admin. Besondere Interessen: Segeln" });
  const [q] = jobs(db);
  assert.equal(q.audience, "kids");
  assert.equal(q.profile, "Zielgruppe-Kinder:6-8");
  assert.equal(q.contested, undefined);
  for (const type of ["refresh"]) { await store.enqueue({ type, lessonId: "s", topic: "Schmetterling", ifChanged: true }); }
  assert.ok(jobs(db).every((j) => j.audience === "kids" && j.profile === "Zielgruppe-Kinder:6-8"));
});

test("Auftrag: «Nur Probleme und Praxis prüfen», Prüfung und Abschnitte bleiben für Kinder gesperrt", async () => {
  const { db, store } = storeWith();
  for (const type of ["check", "verify"]) await assert.rejects(store.enqueue({ type, lessonId: "s", topic: "Schmetterling", terms: ["x"] }), { code: "kids_research" }, type);
  assert.equal(jobs(db).length, 0);
});

test("Auftrag: umstrittene Themen für 6–8 und 9–12 nicht, für 12–18 streng (contested)", async () => {
  for (const age of ["6-8", "9-12"]) {
    const { db, store } = storeWith({ ...KIDS, kidsAge: age }, [kidLesson({ id: "k", title: "Der Krieg in der Ukraine", topic: "Krieg in der Ukraine" })]);
    await assert.rejects(store.enqueue({ type: "research", lessonId: "k", topic: "Krieg in der Ukraine" }), { code: "kids_contested" }, age);
    assert.equal(jobs(db).length, 0);
  }
  const { db, store } = storeWith({ ...KIDS, kidsAge: "12-18" }, [kidLesson({ id: "k", title: "Der Krieg in der Ukraine", topic: "Krieg in der Ukraine" })]);
  await store.enqueue({ type: "research", lessonId: "k", topic: "Krieg in der Ukraine" });
  assert.equal(jobs(db)[0].contested, true);
  assert.equal(jobs(db)[0].profile, "Zielgruppe-Kinder:12-18");
  // auch eine Lektion, die schon als umstritten gilt
  const b = storeWith({ ...KIDS, kidsAge: "9-12" }, [kidLesson({ contested: true })]);
  await assert.rejects(b.store.enqueue({ type: "research", lessonId: "s", topic: "Schmetterling" }), { code: "kids_contested" });
});

test("Auftrag: «audience» setzt nur die App, und nur für Lektionen für Kinder", async () => {
  const { db, store } = storeWith(KIDS, [{ ...sampleLesson(), id: "e", title: "Citrix" }]);
  await store.enqueue({ type: "research", lessonId: "e", topic: "Citrix", audience: "kids", profile: "Citrix-Admin" });
  await store.enqueue({ type: "research", topic: "Neues Thema", audience: "kids" });
  for (const j of jobs(db)) assert.equal(j.audience, undefined);
});

test("Nochmals versuchen: auch ein eingelesener Auftrag mit Erwachsenen-Profil geht nur mit der Altersregel an den Task", async () => {
  const { db, store } = storeWith({ ...KIDS, kidsAge: "9-12" });
  db.data.set("queue/a", { id: "a", type: "research", lessonId: "s", topic: "Schmetterling", profile: "Citrix-Admin", status: "error", error: "x" });
  await store.retryQueue("a");
  const q = db.data.get("queue/a");
  assert.equal(q.status, "open"); assert.equal(q.audience, "kids"); assert.equal(q.profile, "Zielgruppe-Kinder:9-12");
  db.data.set("queue/b", { id: "b", type: "check", lessonId: "s", topic: "Schmetterling", status: "error", error: "x" });
  await assert.rejects(store.retryQueue("b"), { code: "kids_research" });
});

test("Lektion für Kinder: nur Quellen von Herstellern, Behörden und Wissenschaft, keine Videos (auch wenn der Task anderes schreibt)", () => {
  const src = (kind, n) => ({ title: `Quelle ${n}`, url: `https://example${n}.org/a`, kind, date: "2026-11-01", supports: [1] });
  const raw = { ...kidLesson(), status: "researched", sourceType: "research", asOf: "2026-12-13", sources: [src("science", 1), src("vendor", 2), src("expert", 3), src("press", 4), src("", 5)],
    watch: [{ title: "Video", url: "https://www.youtube.com/watch?v=x", kind: "video" }] };
  const l = validateLesson(raw).lesson;
  assert.deepEqual(l.sources.map((s) => s.kind), ["science", "vendor"]);
  assert.deepEqual(l.watch, []);
  assert.equal(l.audience, "kids");
  const adult = validateLesson({ ...raw, audience: undefined }).lesson;
  assert.equal(adult.sources.length, 5, "Erwachsene: unverändert"); assert.equal(adult.watch.length, 1);
  // ohne erlaubte Quelle ist sie nicht «recherchiert»
  const none = validateLesson({ ...raw, sources: [src("press", 1)] }).lesson;
  assert.equal(none.status, "quick");
});

test("Task-Text: Absatz für Kinder mit fester Altersregel, erlaubten Quellen, ohne Videos, und der Lernstand des Kindes bleibt", () => {
  const t = execFileSync(process.execPath, [new URL("../task/build-prompt.js", import.meta.url).pathname], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  assert.match(t, /Lektionen für Kinder \(Eintrag mit "audience": "kids"/);
  assert.ok(t.includes(CONTENT_RULE), "dieselbe Inhaltsregel wie beim Erzeugen");
  for (const a of Object.keys(AUDIENCE_PROFILE)) assert.ok(t.includes(`bei ${a} `), "jede Altersgruppe"); // knapp gefasst (Grenze 64 KiB für den Task-Text)
  assert.ok(Buffer.byteLength(t) + 36 < 65536, "der Task-Text mit echtem slug passt unter die Grenze von 64 KiB");
  assert.match(t, /"watch" ist eine leere Liste/);
  assert.match(t, /Übernimm "audience": "kids" unverändert/);
  assert.match(t, /nur "kind" "vendor" oder "science"/);
  assert.match(t, /"kidsCards"/, "der Lernstand des Kindes geht beim Neuschreiben nicht verloren");
  assert.equal(readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8"), t, "task/queue-prompt.md ist aus build-prompt.js erzeugt");
});

async function open(settings = KIDS, lesson = kidLesson()) {
  const db = fakeDb(); db.data.set("lessons/s", lesson);
  db.data.set("settings/main", { autoPlay: false, voice: "off", tocShown: true, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.location.hash = "#karte";
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="s"]'));
  $('svg.map [data-id="s"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="next"]')); await tick(10);
  return { $, win, db, doc: win.document };
}

test("Knopf: bei einer Lektion für Kinder zuerst der Kasten mit den Regeln, dann Sicherung und Auftrag", async () => {
  const t = await open();
  const b = t.$('[data-act="research"]');
  assert.equal(b.hidden, false);
  b.click(); await waitFor(() => t.$("#whole-confirm"));
  const box = t.$("#whole-confirm");
  assert.match(box.textContent, new RegExp(K_TITLE.replace(/\?/g, "\\?")));
  assert.ok(box.textContent.includes(kidsConfirmText("6-8")));
  assert.match(box.textContent, /Nie: Foren, soziale Medien, Videos, Nachrichten/);
  assert.equal(t.doc.activeElement, box);
  assert.equal(jobs(t.db).length, 0, "erst nach dem Bestätigen");
  t.$('[data-act="whole-go"]').click();
  await waitFor(() => jobs(t.db).length === 1);
  const q = jobs(t.db)[0];
  assert.equal(q.audience, "kids"); assert.equal(q.profile, "Zielgruppe-Kinder:6-8"); assert.equal(q.lessonId, "s");
  assert.ok(t.db.data.get("former/s"), "frühere Fassung gesichert");
  assert.equal(t.$("[data-act=\"check\"]")?.hidden ?? true, true, "«Nur Probleme und Praxis prüfen» gibt es für Kinder nicht");
});

test("Knopf: umstrittenes Thema bei 6–8 sagt den Grund, ohne Auftrag", async () => {
  const t = await open(KIDS, kidLesson({ title: "Wahlen in der Schweiz", topic: "Wahlen und Abstimmungen" }));
  t.$('[data-act="research"]').click(); await waitFor(() => t.$("#whole-confirm"));
  t.$('[data-act="whole-go"]').click();
  await waitFor(() => /erst ab 12 Jahren/.test(t.doc.body.textContent));
  assert.equal(jobs(t.db).length, 0);
  assert.equal(t.db.data.has("former/s"), false, "keine Sicherung ohne Auftrag");
});

test("Nach der Recherche: Kasten «Für Kinder recherchiert» mit den Quellen als Text und «Frühere Fassung zurückholen»", async () => {
  const t = await open();
  t.$('[data-act="research"]').click(); await waitFor(() => t.$("#whole-confirm"));
  t.$('[data-act="whole-go"]').click();
  await waitFor(() => jobs(t.db).length === 1);
  const q = jobs(t.db)[0];
  const done = { ...kidLesson(), status: "researched", sourceType: "research", asOf: "2026-12-13", steps: kidLesson().steps.map((s, i) => ({ ...s, title: `Neu ${i + 1}` })),
    sources: [{ title: "Museum – Vom Ei zum Falter", url: "https://museum.example.ch/falter", kind: "science", date: "2026-10-01", supports: [1] }] };
  await t.db.doc("lessons/s").set(done); await t.db.doc(`queue/${q.id}`).set({ ...q, status: "done", finishedAt: NOW.toISOString() });
  await waitFor(() => t.$("#whole-done") && !t.$("#whole-done").hidden, 4000);
  const box = t.$("#whole-done");
  assert.match(box.textContent, new RegExp(K_DONE));
  assert.match(box.textContent, /Museum – Vom Ei zum Falter/);
  assert.equal(box.querySelector("a"), null, "keine Links im Kasten");
  assert.ok(box.querySelector('[data-act="whole-back"]'));
});

test("Englisch: neue Texte übersetzt", () => {
  for (const s of [K_TITLE, K_DONE, kidsConfirmText("6-8"), kidsConfirmText("12-18")]) assert.notEqual(lookup(EN, EN_PATTERNS, s), null, s);
});

test("Vergisst der Task «audience», holt die App es zurück (nur wenn die gesicherte Fassung für Kinder war)", async () => {
  const { db, store } = storeWith();
  const { audience: _, ...forgot } = { ...kidLesson(), status: "researched", sourceType: "research" };
  db.data.set("lessons/s", forgot);
  db.data.set("former/s", { lessonId: "s", lesson: kidLesson(), savedAt: NOW.toISOString() });
  const q = { id: "q1", type: "research", lessonId: "s", topic: "Schmetterling", audience: "kids", status: "done" };
  db.data.set("queue/q1", q);
  await store.tidyTaskLessons([q]);
  assert.equal(db.data.get("lessons/s").audience, "kids");
  // ohne gesicherte Fassung für Kinder: nichts (ein Eintrag allein macht keine Lektion zur Kinder-Lektion)
  const b = storeWith(KIDS, [{ ...sampleLesson(), id: "e", title: "Citrix", status: "researched" }]);
  const q2 = { id: "q2", type: "research", lessonId: "e", topic: "Citrix", audience: "kids", status: "done" };
  b.db.data.set("queue/q2", q2);
  await b.store.tidyTaskLessons([q2]);
  assert.equal(b.db.data.get("lessons/e").audience, undefined);
});
