import test from "node:test";
import assert from "node:assert/strict";
import { createStore, DEFAULT_SETTINGS } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const lessonNamed = (id, title) => ({ ...sampleLesson(), id, title });

test("leere DB: listLessons → [], getSettings → Standard", async () => {
  const s = createStore(fakeDb());
  assert.equal(s.ready, true);
  assert.deepEqual(await s.listLessons(), []);
  assert.deepEqual(await s.getSettings(), { profile: "Citrix-/FSLogix-Admin", profileOn: true, profileAsk: true, profileQuiz: "", voice: "claude", autoPlay: null, autoChosen: false, learnOffer: true, voiceTakeover: true, claudeVoice: "buttery", pauseAtDemo: true, recap: true, shortHead: true, voiceCommands: false, inkShow: true, menuTidy: true, listenThrough: true, systemVoice: "", systemVoiceEn: "", naturalVoiceDe: "", naturalVoiceEn: "", theme: "chalk", textSize: "normal", textSpacing: "normal", mapHeader: "compact", purpose: "explore", tutor: null, aidTrouble: true, aidMixed: true, aidExplain: true, aidHard: true, aidQuiz: true, aidRebuild: true, aidExplainBoard: true, aidIncident: true, aidRound: true, aidChalk: true, aidPlan: true, aidFeel: true, aidDraw: true, anim: true, animFlow: true, animState: true, animSwap: true, animZoom: true, animCount: true, animFeedback: true, tocShown: false, lessonLength: "auto", newLessons: "quick", askResearch: "button", rate: 1, language: "de", calm: null, interests: "", trustHosts: "", blockHosts: "", mode: "clear", queueTask: "", taskAuto: false, taskAutoLeft: "", uiLanguage: "de", narration: "story", chalkMotion: "soft", narrationHint: true, lastBackup: "", backupSnooze: "", keepLang: [], kidsOn: false, kidsAge: "6-8", kidsLikes: "", kidsLiteral: false, kidsRead: false, kidsShort: false, kidsAllLessons: false, kidsDay: "", kidsOwn: true, kidsMoved: false, kidsLockSalt: "", kidsLockHash: "", kidsLockFails: 0, kidsLockUntil: "", companyOn: false, predictOn: false, mnemonicOn: false, roleLegend: true, aidFade: true, aidConfuse: true, cardGrades4: false, aidVariants: true, aidMemo: true, aidErrors: true, priorCheck: false });
  assert.deepEqual(DEFAULT_SETTINGS.voice, "claude");
});
test("saveLesson vergibt eine id und getLesson liest sie", async () => {
  const s = createStore(fakeDb());
  const l = sampleLesson(); delete l.id;
  const id = await s.saveLesson(l);
  assert.ok(id.length > 8);
  assert.equal((await s.getLesson(id)).title, "Azure Virtual Desktop");
  assert.equal(await s.getLesson("gibtsnicht"), null);
});
test("linkTerm erzeugt Lektion und Kante", async () => {
  const s = createStore(fakeDb());
  await s.saveLesson(lessonNamed("root", "AVD"));
  const r = await s.linkTerm("root", "Scaling Plan", async () => lessonNamed(undefined, "Scaling Plan"));
  assert.equal(r.created, true);
  const edges = await s.listEdges();
  assert.deepEqual(edges.map((e) => [e.from, e.to, e.term]), [["root", r.id, "Scaling Plan"]]);
});
test("linkTerm mit anderer Schreibweise nutzt die bestehende Lektion; 2 Quellen → 2 Kanten", async () => {
  const s = createStore(fakeDb()); let made = 0;
  const make = async () => { made++; return lessonNamed(undefined, "Scaling Plan"); };
  await s.saveLesson(lessonNamed("r1", "AVD")); await s.saveLesson(lessonNamed("r2", "Host Pool"));
  const a = await s.linkTerm("r1", "Scaling Plan", make);
  const b = await s.linkTerm("r2", " scaling  plan ", make);
  const c = await s.linkTerm("r2", "SCALING PLAN", make);
  assert.equal(made, 1); assert.equal(b.created, false); assert.equal(a.id, b.id); assert.equal(c.id, a.id);
  assert.equal((await s.listEdges()).length, 2);
  assert.equal((await s.listLessons()).length, 3);
});
test("zwei gleichzeitige linkTerm-Aufrufe rufen createLesson einmal", async () => {
  const s = createStore(fakeDb()); let made = 0;
  const make = async () => { made++; await new Promise((r) => setTimeout(r, 5)); return lessonNamed(undefined, "Scaling Plan"); };
  const [a, b] = await Promise.all([s.linkTerm("r1", "Scaling Plan", make), s.linkTerm("r1", "scaling plan", make)]);
  assert.equal(made, 1); assert.equal(a.id, b.id);
  assert.equal((await s.listEdges()).length, 1);
});
test("linkTerm: schlägt createLesson fehl, bleibt nichts hängen und ein neuer Versuch geht", async () => {
  const s = createStore(fakeDb());
  await assert.rejects(s.linkTerm("r1", "X", async () => { throw { code: "rate_limited" }; }), { code: "rate_limited" });
  const r = await s.linkTerm("r1", "X", async () => lessonNamed(undefined, "X"));
  assert.equal(r.created, true);
});
test("store ohne db: ready false, Lesen liefert leer, Schreiben wirft code 'no_db'", async () => {
  const s = createStore(null);
  assert.equal(s.ready, false);
  assert.deepEqual(await s.listLessons(), []);
  assert.deepEqual(await s.listQueue(), []);
  assert.equal((await s.getSettings()).autoPlay, null); // folgt der Version
  await assert.rejects(s.saveLesson(sampleLesson()), { code: "no_db" });
  await assert.rejects(s.enqueue({ type: "url" }), { code: "no_db" });
});
test("markSeen schreibt nur bei Änderung; resetProgress löscht", async () => {
  const db = fakeDb(); const s = createStore(db);
  await s.markSeen("l1", 0); const w = db.writes;
  await s.markSeen("l1", 0);
  assert.equal(db.writes, w);
  await s.markSeen("l1", 2);
  assert.deepEqual((await s.getProgress("l1")).seen, [0, 2]);
  await s.resetProgress("l1");
  assert.deepEqual((await s.getProgress("l1")).seen, []);
});
test("enqueue setzt status open und createdAt; listQueue liefert es", async () => {
  const s = createStore(fakeDb(), { now: () => new Date("2026-11-28T10:00:00Z") });
  const id = await s.enqueue({ type: "url", url: "https://example.com", topic: "x", profile: "" });
  const [item] = await s.listQueue();
  assert.equal(item.id, id); assert.equal(item.status, "open"); assert.equal(item.createdAt, "2026-11-28T10:00:00.000Z");
});
test("enqueue mit langem Text legt queueText-Teile zu je 20000 Zeichen an", async () => {
  const db = fakeDb(); const s = createStore(db);
  const id = await s.enqueue({ type: "pdf", topic: "Handbuch", profile: "" }, "x".repeat(45000));
  const item = (await s.listQueue())[0];
  assert.equal(item.textParts, 3);
  assert.equal(db.data.get(`queueText/${id}_0`).text.length, 20000);
  assert.equal(db.data.get(`queueText/${id}_2`).text.length, 5000);
});
test("saveSettings und savePosition werden gelesen", async () => {
  const s = createStore(fakeDb());
  await s.saveSettings({ profile: "", profileOn: false, voice: "off", autoPlay: false });
  assert.equal((await s.getSettings()).voice, "off");
  await s.savePosition("l1", { x: 10, y: 20 });
  assert.deepEqual(await s.listPositions(), { l1: { x: 10, y: 20 } });
});
test("watchLessons meldet Änderungen und lässt sich abmelden", async () => {
  const s = createStore(fakeDb()); const seen = [];
  const off = s.watchLessons((list) => seen.push(list.length));
  await s.saveLesson(lessonNamed("a", "A")); await new Promise((r) => setTimeout(r, 2));
  off(); await s.saveLesson(lessonNamed("b", "B"));
  assert.equal(seen.at(-1), 1);
});
test("linkTerm findet eine Lektion auch über ihr Thema", async () => {
  const s = createStore(fakeDb()); let made = 0;
  await s.saveLesson({ ...sampleLesson(), id: "root", title: "AVD im Überblick", topic: "Azure Virtual Desktop" });
  await s.saveLesson(lessonNamed("sub", "Host Pool"));
  const r = await s.linkTerm("sub", "azure virtual desktop", async () => { made++; return lessonNamed(undefined, "x"); });
  assert.equal(r.id, "root"); assert.equal(made, 0);
});
test("linkTerm findet eine umbenannte Lektion über die bestehende Kante", async () => {
  const db = fakeDb(); const s = createStore(db); let made = 0;
  await s.saveLesson(lessonNamed("r1", "AVD")); await s.saveLesson(lessonNamed("r2", "Host Pool"));
  const a = await s.linkTerm("r1", "Scaling Plan", async () => lessonNamed(undefined, "Scaling Plan"));
  await db.doc("lessons/" + a.id).set({ ...sampleLesson(), id: a.id, title: "Scaling Plans in AVD", topic: "Autoscale" });
  const b = await s.linkTerm("r2", "Scaling Plan", async () => { made++; return lessonNamed(undefined, "Scaling Plan"); });
  assert.equal(b.id, a.id); assert.equal(made, 0);
});
test("deleteLesson entfernt Lektion, Kanten, Position, Fortschritt und Warteschlangen-Einträge, sonst nichts", async () => {
  const db = fakeDb(); const s = createStore(db);
  await s.saveLesson(lessonNamed("a", "A")); await s.saveLesson(lessonNamed("b", "B")); await s.saveLesson(lessonNamed("c", "C"));
  await db.doc("edges/a_b").set({ from: "a", to: "b", term: "B" });
  await db.doc("edges/b_c").set({ from: "b", to: "c", term: "C" });
  await db.doc("edges/a_c").set({ from: "a", to: "c", term: "C" });
  await s.savePosition("b", { x: 1, y: 2 }); await s.savePosition("c", { x: 3, y: 4 });
  await s.markSeen("b", 0); await s.markSeen("c", 0);
  const q1 = await s.enqueue({ type: "research", lessonId: "b", topic: "B" });
  const q2 = await s.enqueue({ type: "research", lessonId: "c", topic: "C" });
  const q3 = await s.enqueue({ type: "url", url: "https://x.ch", topic: "x" });
  await s.deleteLesson("b");
  const keys = [...db.data.keys()].sort();
  assert.deepEqual(keys, ["edges/a_c", "lessons/a", "lessons/c", "map/c", "progress/c", `queue/${q2}`, `queue/${q3}`].sort());
  assert.equal(db.data.has(`queue/${q1}`), false);
});
test("deleteLesson ohne db wirft 'no_db'; unbekannte id ist kein Fehler", async () => {
  await assert.rejects(createStore(null).deleteLesson("x"), { code: "no_db" });
  await createStore(fakeDb()).deleteLesson("gibtsnicht");
});
test("Tipps werden gespeichert und gelesen; ohne Eintrag leer", async () => {
  const s = createStore(fakeDb());
  assert.deepEqual(await s.getTips(), []);
  await s.saveTips([{ topic: "Windows 365", why: "w" }]);
  assert.deepEqual(await s.getTips(), [{ topic: "Windows 365", why: "w" }]);
  assert.deepEqual(await createStore(null).getTips(), []);
});
test("setSeen schreibt die gesehenen Schritte neu", async () => {
  const s = createStore(fakeDb());
  await s.markSeen("l1", 0); await s.setSeen("l1", [2, 1, 1]);
  assert.deepEqual((await s.getProgress("l1")).seen, [1, 2]);
});
test("retryQueue öffnet einen Fehler-Eintrag wieder; removeQueue löscht ihn samt Text; pruneQueue räumt Erledigtes weg", async () => {
  const db = fakeDb(); const s = createStore(db);
  const id = await s.enqueue({ type: "pdf", topic: "t" }, "x".repeat(25000));
  await db.doc("queue/" + id).update({ status: "error", error: "kaputt" });
  await s.retryQueue(id);
  assert.equal(db.data.get("queue/" + id).status, "open"); assert.equal("error" in db.data.get("queue/" + id), false);
  await s.removeQueue(id);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue")).length, 0);
  const d = await s.enqueue({ type: "research", topic: "a" }); await db.doc("queue/" + d).update({ status: "done" });
  const o = await s.enqueue({ type: "research", topic: "b" });
  await s.pruneQueue();
  assert.deepEqual([...db.data.keys()].filter((k) => k.startsWith("queue/")), ["queue/" + o]);
});

// ---------- Sicherung ----------
test("exportAll und importAll: Lektionen, Verbindungen, Positionen, Fortschritt und Einstellungen wandern verlustfrei", async () => {
  const a = createStore(fakeDb());
  const raw = { ...sampleLesson(), id: "l1" };
  await a.saveLesson(raw); await a.saveLesson({ ...sampleLesson(), id: "l2", title: "Zwei" });
  await a.savePosition("l1", { x: 10, y: 20 }); await a.markSeen("l1", 2);
  await a.saveSettings({ profile: "Admin", rate: 1.15 });
  const dump = await a.exportAll();
  assert.equal(dump.app, "wandtafel-lernstudio"); assert.equal(dump.lessons.length, 2);
  const b = createStore(fakeDb());
  const res = await b.importAll(JSON.parse(JSON.stringify(dump)));
  assert.deepEqual(res, { lessons: 2, skipped: 0, queue: 0 });
  assert.equal((await b.getLesson("l2")).title, "Zwei");
  assert.deepEqual((await b.listPositions()).l1, { x: 10, y: 20 });
  assert.deepEqual((await b.getProgress("l1")).seen, [2]);
  assert.equal((await b.getSettings()).profile, "Admin");
});
test("importAll weist fremde Dateien ab und überspringt unbrauchbare Lektionen", async () => {
  const b = createStore(fakeDb());
  await assert.rejects(b.importAll({ foo: 1 }), { code: "bad_backup" });
  const res = await b.importAll({ app: "wandtafel-lernstudio", version: 1, lessons: [{ id: "ok1", ...sampleLesson(), id2: 1 }, { id: "../x", title: "böse" }, "kaputt"] });
  assert.equal(res.lessons, 1); assert.equal(res.skipped, 2);
});

test("importAll übernimmt nur bekannte, passende Einstellungen, nie die Task-ID einer anderen Installation, und weist gefährliche Kennungen ab", async () => {
  const b = createStore(fakeDb());
  await b.saveSettings({ queueTask: "trig_meinEigener1" });
  const res = await b.importAll({ app: "wandtafel-lernstudio", version: 1,
    lessons: [{ ...sampleLesson(), id: "__proto__" }, { ...sampleLesson(), id: "gut1" }],
    settings: { profile: { a: 1 }, rate: "fast", mode: "normal", theme: "slate", fremd: "x", queueTask: "trig_fremderTask99" } });
  assert.deepEqual(res, { lessons: 1, skipped: 1, queue: 0 });
  const s = await b.getSettings();
  assert.equal(s.mode, "normal"); assert.equal(s.theme, "slate");
  assert.equal(s.profile, DEFAULT_SETTINGS.profile); assert.equal(s.rate, 1);
  assert.equal(s.fremd, undefined); assert.equal(s.queueTask, "trig_meinEigener1");
  await b.importAll({ app: "wandtafel-lernstudio", version: 1, lessons: [], settings: [1, 2] });
  assert.equal((await b.getSettings()).mode, "normal");
});

test("die Merkliste ist Teil der Sicherung und wird beim Einlesen mit der bestehenden vereint", async () => {
  const a = createStore(fakeDb());
  await a.saveLater(["FSLogix", "Cloud Cache"]);
  const dump = await a.exportAll();
  assert.deepEqual(dump.later, ["FSLogix", "Cloud Cache"]);
  const b = createStore(fakeDb());
  await b.saveLater(["Drain Mode", "FSLogix"]);
  await b.importAll(JSON.parse(JSON.stringify(dump)));
  assert.deepEqual(await b.getLater(), ["Drain Mode", "FSLogix", "Cloud Cache"]);
});

test("listProgress liefert den Fortschritt aller Lektionen auf einmal", async () => {
  const s = createStore(fakeDb());
  await s.markSeen("a", 0); await s.markSeen("a", 2); await s.markSeen("b", 1);
  const p = await s.listProgress();
  assert.deepEqual(p.a.seen, [0, 2]);
  assert.deepEqual(p.b.seen, [1]);
  assert.ok(p.a.lastVisit);
});

test("markSeen: ein erneuter Besuch eines schon gesehenen Schritts aktualisiert «zuletzt gelernt»", async () => {
  let t = new Date("2026-10-01T10:00:00Z");
  const db = fakeDb();
  const s = createStore(db, { now: () => t });
  await s.markSeen("a", 0);
  t = new Date("2026-11-28T10:00:00Z");
  await s.markSeen("a", 0);
  const p = await s.getProgress("a");
  assert.deepEqual(p.seen, [0]);
  assert.equal(p.lastVisit, "2026-11-28T10:00:00.000Z");
  const writes = db.writes;
  await s.markSeen("a", 0); // gleich nochmals: kein weiterer Schreibvorgang
  assert.equal(db.writes, writes);
});

test("Karten-Zustand: rateCard speichert Fach und Fälligkeit; gesehene Schritte und Karten überschreiben sich nicht gegenseitig", async () => {
  const s = createStore(fakeDb(), { now: () => new Date("2026-11-28T11:00:00Z") });
  await s.markSeen("a", 0);
  await s.rateCard("a", "c_0000000b", true);
  await s.markSeen("a", 2);
  await s.setSeen("a", [0, 2, 3]);
  const p = (await s.listProgress()).a;
  assert.deepEqual(p.seen, [0, 2, 3]);
  assert.equal(p.cards.c_0000000b.box, 1);
  assert.equal(p.cards.c_0000000b.due, "2026-11-29T11:00:00.000Z");
  await s.rateCard("a", "c_0000000b", false);
  assert.equal((await s.listProgress()).a.cards.c_0000000b.box, 0);
});
test("Sicherung nimmt den Karten-Zustand mit, unbrauchbare Einträge fallen weg", async () => {
  const a = createStore(fakeDb());
  await a.saveLesson({ ...sampleLesson(), id: "l1" });
  await a.rateCard("l1", "c_0000000a", true);
  const dump = JSON.parse(JSON.stringify(await a.exportAll()));
  dump.progress[0].cards["x"] = { box: 1, due: "2026-12-01T00:00:00Z" };
  dump.progress[0].cards["c_0000000c"] = { box: 99, due: "kaputt" };
  dump.progress[0].cards["3"] = { box: 1, due: "2026-12-01T00:00:00Z" }; // alter Stand nach Position: fällt weg
  const b = createStore(fakeDb());
  await b.importAll(dump);
  const p = (await b.listProgress()).l1;
  assert.equal(p.cards.c_0000000a.box, 1);
  assert.deepEqual(Object.keys(p.cards), ["c_0000000a"]);
});

test("Fortschritt: gleichzeitige Schreibvorgänge derselben Lektion gehen nicht verloren", async () => {
  const s = createStore(fakeDb(), { now: () => new Date("2026-11-28T11:00:00Z") });
  await Promise.all([s.rateCard("a", "c_00000000", true), s.rateCard("a", "c_00000001", true), s.markSeen("a", 3), s.rateCard("a", "c_00000002", false), s.markSeen("a", 1)]);
  const p = (await s.listProgress()).a;
  assert.deepEqual(Object.keys(p.cards).sort(), ["c_00000000", "c_00000001", "c_00000002"]);
  assert.deepEqual(p.seen, [1, 3]);
});
test("saveGuide schreibt nur die Anleitung in die aktuelle Fassung; ohne Lektion ein Fehler", async () => {
  const db = fakeDb(); const s = createStore(db);
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", practice: { requirements: ["R"], pitfalls: [] } });
  await s.saveGuide("l1", [{ title: "T", action: "A", check: "", commands: [] }], "cli");
  const doc = db.data.get("lessons/l1");
  assert.equal(doc.status, "researched");
  assert.deepEqual(doc.practice.requirements, ["R"]);
  assert.equal(doc.practice.guideVia, "cli");
  await assert.rejects(() => s.saveGuide("weg", [], "cli"), (e) => e.code === "not_found");
});

test("resetProgress setzt die gesehenen Schritte zurück, der Kartenstand bleibt; ohne Kartenstand verschwindet das Dokument", async () => {
  const db = fakeDb(); const s = createStore(db);
  await s.markSeen("a", 1); await s.rateCard("a", "c_0000000a", true);
  await s.resetProgress("a");
  const p = (await s.listProgress()).a;
  assert.deepEqual(p.seen, []);
  assert.equal(p.cards.c_0000000a.box, 1);
  await s.markSeen("b", 0); await s.resetProgress("b");
  assert.equal(db.data.has("progress/b"), false);
});

test("Listen für die Wandtafel werden kurz gemerkt: zwei Abfragen hintereinander lesen einmal; ein eigener Schreibvorgang oder 2 Sekunden machen sie frisch", async () => {
  let t = new Date("2026-11-28T11:00:00Z");
  const db = fakeDb(); let reads = 0;
  const col = db.collection.bind(db);
  db.collection = (n) => { const c = col(n); const g = c.get.bind(c); c.get = async () => { if (["edges", "map", "progress"].includes(n)) reads++; return g(); }; return c; };
  const s = createStore(db, { now: () => t });
  await s.markSeen("a", 0);
  reads = 0;
  await Promise.all([s.listEdges(), s.listPositions(), s.listProgress()]);
  await Promise.all([s.listEdges(), s.listPositions(), s.listProgress()]);
  assert.equal(reads, 3);
  await s.markSeen("a", 1);                       // eigener Schreibvorgang: Fortschritt ist sofort frisch
  assert.deepEqual((await s.listProgress()).a.seen, [0, 1]);
  assert.equal(reads, 4);
  db.data.set("progress/b", { lessonId: "b", seen: [2], lastVisit: "" }); // fremder Schreibvorgang (anderes Fenster, Task)
  assert.equal("b" in (await s.listProgress()), false);
  t = new Date(t.getTime() + 2100);
  assert.deepEqual((await s.listProgress()).b.seen, [2]);
});

test("eine Liste, die während eines eigenen Schreibvorgangs gelesen wird, bleibt danach nicht veraltet stehen", async () => {
  const db = fakeDb(); const real = db.doc.bind(db);
  db.doc = (p) => { const d = real(p); return { ...d, set: async (v) => { await new Promise((r) => setTimeout(r, 30)); return d.set(v); } }; };
  db.data.set("map/a", { x: 1, y: 1 });
  const s = createStore(db);
  const w = s.savePosition("a", { x: 99, y: 5 });
  const during = await s.listPositions();
  assert.equal(during.a.x, 1);
  await w;
  assert.equal((await s.listPositions()).a.x, 99);
});
test("moveCardState: der Stand einer Karte zieht auf den neuen Schlüssel um und ersetzt einen verwaisten Stand am Ziel", async () => {
  let clock = new Date("2026-11-29T10:00:00Z");
  const db = fakeDb(), s = createStore(db, { now: () => clock });
  await s.rateCard("l1", "c_aaaaaaaa", true);
  await s.rateCard("l1", "c_cccccccc", true); clock = new Date("2026-12-01T10:00:00Z"); await s.rateCard("l1", "c_cccccccc", true); // erst wieder fällig zählt «Gewusst» (Prüfung 14)
  assert.equal(await s.moveCardState("l1", "c_aaaaaaaa", "c_bbbbbbbb"), true);
  let cards = db.data.get("progress/l1").cards;
  assert.equal(cards.c_bbbbbbbb.box, 1); assert.equal(cards.c_aaaaaaaa, undefined);
  // Am Ziel kann nur ein Stand einer früher gelöschten Karte liegen (gleiche Vorderseiten werden beim Bearbeiten abgelehnt): die bearbeitete Karte bringt ihren mit.
  assert.equal(await s.moveCardState("l1", "c_cccccccc", "c_bbbbbbbb"), true);
  cards = db.data.get("progress/l1").cards;
  assert.equal(cards.c_bbbbbbbb.box, 2); assert.equal(cards.c_cccccccc, undefined);
  assert.equal(await s.moveCardState("l1", "c_dddddddd", "c_eeeeeeee"), false, "nichts zu verschieben");
  assert.equal(await s.moveCardState("l1", "../x", "c_eeeeeeee"), false);
});
test("Bild-Zuordnung aus früherem Einlesen wird gemerkt und bereinigt gelesen", async () => {
  const db = fakeDb(), s = createStore(db);
  assert.deepEqual(await s.getImageMap(), {});
  await s.saveImageMap({ alt1: "neu1", "böse/../x": "y", alt2: 5 });
  assert.deepEqual(await s.getImageMap(), { alt1: "neu1" });
  await s.saveImageMap({ alt3: "neu3" });
  assert.deepEqual(await s.getImageMap(), { alt1: "neu1", alt3: "neu3" });
});
test("importAll begrenzt Positionen auf der Karte: ein riesiger Wert macht die Karte nicht unbrauchbar gross", async () => {
  const a = createStore(fakeDb());
  await a.saveLesson({ ...sampleLesson(), id: "l1" }); await a.savePosition("l1", { x: 10, y: 20 });
  const dump = JSON.parse(JSON.stringify(await a.exportAll()));
  dump.map = [{ id: "l1", x: 9e9, y: -9e9 }];
  const b = createStore(fakeDb()); await b.importAll(dump);
  assert.deepEqual((await b.listPositions()).l1, { x: 20000, y: -20000 });
});
test("Sicherung: «Inhalt zugeklappt» (tocShown) wandert mit", async () => {
  const a = createStore(fakeDb());
  await a.saveLesson({ ...sampleLesson(), id: "l1" });
  await a.saveSettings({ tocShown: true });
  const b = createStore(fakeDb());
  await b.importAll(JSON.parse(JSON.stringify(await a.exportAll())));
  assert.equal((await b.getSettings()).tocShown, true);
});
test("importAll: claudeVoice aus einer Sicherung nur mit erlaubtem Wert (2.12.2026)", async () => {
  const b = createStore(fakeDb());
  await b.importAll({ app: "wandtafel-lernstudio", version: 1, lessons: [], settings: { claudeVoice: "glassy" } });
  assert.equal((await b.getSettings()).claudeVoice, "glassy");
  await b.importAll({ app: "wandtafel-lernstudio", version: 1, lessons: [], settings: { claudeVoice: "evil" } });
  assert.equal((await b.getSettings()).claudeVoice, "glassy");
  await b.importAll({ app: "wandtafel-lernstudio", version: 1, lessons: [], settings: { claudeVoice: 42 } });
  assert.equal((await b.getSettings()).claudeVoice, "glassy");
});
