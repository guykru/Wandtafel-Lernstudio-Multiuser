// Prüfung vom 5.12.2026, Befunde 1 bis 8: je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp as rawApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { validateLesson, blockedSource, isProof } from "../src/schema.js";
import { createDrain } from "../src/queue-drain.js";
import { generateQuick, generateFromImages } from "../src/generate.js";
import { createVoice } from "../src/voice.js";
import { createUndoDelete } from "../src/undo-delete.js";
import { EN } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, fakeSynth, FakeUtterance, noWait, fakeTimer } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-05T10:00:00Z");
async function boot({ lessons = { l1: { ...sampleLesson(), id: "l1" } }, settings = {}, db = fakeDb(), caps = {}, hash = "", undoMs = 25 } = {}) {
  for (const [id, l] of Object.entries(lessons)) db.data.set(`lessons/${id}`, l);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs });
  const doc = win.document, $ = (s) => doc.querySelector(s);
  return { win, doc, db, $ };
}
const branchLesson = () => { const l = { ...sampleLesson(), id: "l1" }; l.steps = [...l.steps, { ...l.steps[0], title: "Warum?", branch: { question: "Warum?", id: "b1" } }]; return l; };

// ---------- Befund 1: «Nochmals versuchen» gibt einen Auftrag frei, der eine Lektion mit Abzweigung ersetzen würde ----------
test("Befund 1: retryQueue gibt einen gescheiterten Recherche-Auftrag nicht frei, wenn die Lektion inzwischen eine Abzweigung hat", async () => {
  const db = fakeDb(), s = createStore(db);
  db.data.set("lessons/l1", branchLesson());
  db.data.set("queue/q1", { id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", status: "error", error: "x", createdAt: "2026-12-05T09:00:00Z" });
  await assert.rejects(() => s.retryQueue("q1"), (e) => e.code === "own_parts" && /Abzweigung/.test(e.message));
  assert.equal(db.data.get("queue/q1").status, "error", "der Auftrag bleibt gescheitert");
});
test("Befund 1: retryQueue gibt einen Recherche-Auftrag auch bei eigenen Bildern nicht frei; Prüfaufträge und Lektionen ohne beides schon", async () => {
  const db = fakeDb(), s = createStore(db);
  const img = { ...sampleLesson(), id: "l2" }; img.steps = [...img.steps, { title: "Bild", image: { assetId: "a1" }, lines: [{ text: "Bild." }] }];
  db.data.set("lessons/l2", img);
  db.data.set("queue/q2", { id: "q2", type: "research", lessonId: "l2", topic: "AVD", status: "error", error: "x", createdAt: "2026-12-05T09:00:00Z" });
  await assert.rejects(() => s.retryQueue("q2"), (e) => e.code === "own_parts");
  db.data.set("lessons/l1", branchLesson());
  db.data.set("queue/q3", { id: "q3", type: "check", lessonId: "l1", topic: "AVD", status: "error", error: "x", createdAt: "2026-12-05T09:00:00Z" });
  await s.retryQueue("q3"); assert.equal(db.data.get("queue/q3").status, "open", "check ersetzt nichts");
  db.data.set("lessons/l3", { ...sampleLesson(), id: "l3" });
  db.data.set("queue/q4", { id: "q4", type: "refresh", lessonId: "l3", topic: "AVD", status: "error", error: "x", createdAt: "2026-12-05T09:00:00Z" });
  await s.retryQueue("q4"); assert.equal(db.data.get("queue/q4").status, "open");
});
test("Befund 1: «Nochmals versuchen» auf der Wandtafel meldet den Grund und lässt den Auftrag liegen", async () => {
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", status: "error", error: "Netz", createdAt: "2026-12-05T09:00:00Z" });
  const { $ } = await boot({ db, lessons: { l1: branchLesson() } });
  await waitFor(() => $('[data-act="queue-retry"]'));
  $('[data-act="queue-retry"]').click();
  await waitFor(() => /Abzweigung/.test($("#queue-msg").textContent));
  assert.equal(db.data.get("queue/q1").status, "error");
});
test("Befund 1: der Task-Text schützt auch Abzweigungen vor dem Ersetzen", () => {
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  // Seit 9.12.2026 («Ganze Lektion gründlich recherchieren»): geschützt bleiben Abzweigungen ohne "keepBranches"; mit ihm bleiben sie erhalten
  assert.match(text, /Enthält ein Schritt ein Feld "branch", hat die Person eigene Abschnitte \(Abzweigungen\) angehängt: ohne "keepBranches": true im Eintrag setze status "error"/);
  assert.match(text, /Hat sie dann einen Schritt mit "image" oder "branch", gilt der error wie bei "research"; mit "keepBranches": true/);
  assert.match(text, /Lektion enthält eigene Abzweigungen und wird nicht ersetzt\./);
  assert.match(text, /\(gelöscht\? eigene Bilder oder Abzweigungen\?/);
  assert.ok(EN.has("Lektion enthält eigene Abzweigungen und wird nicht ersetzt."));
});

// ---------- Befund 2: Datum neuer Prüf-Quellen ----------
test("Befund 2: das Datum einer Prüf-Quelle bleibt, auch wenn es nach dem Stand der Lektion liegt (check, unverändert, verify)", () => {
  for (const field of ["checkedAt", "confirmedAt", "verifiedAt"]) {
    const { lesson } = validateLesson({ ...sampleLesson(), asOf: "2025-01-10", [field]: "2026-12-01", sources: [{ title: "Neu", url: "https://learn.microsoft.com/a", date: "2026-11-20", kind: "vendor", check: true }] });
    assert.equal(lesson.sources[0].date, "2026-11-20", field);
  }
});
test("Befund 2: ohne Prüfung gilt weiter der Stand der Lektion als Grenze", () => {
  const { lesson } = validateLesson({ ...sampleLesson(), asOf: "2025-01-10", sources: [{ title: "Neu", url: "https://learn.microsoft.com/a", date: "2026-11-20", kind: "vendor" }] });
  assert.equal(lesson.sources[0].date, "");
});
test("Befund 2: nach applyChecks und erneutem Laden steht das Datum der neuen Quelle noch da", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", asOf: "2025-01-10", status: "researched", sourceType: "research", cloud: true, sources: [{ title: "Alt", url: "https://learn.microsoft.com/alt", date: "2024-12-01", kind: "vendor" }] });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", createdAt: "2026-12-05T09:00:00Z",
    result: { checkedAt: "2026-12-05", issues: [], requirements: [], pitfalls: [], sources: [{ title: "Neu", url: "https://learn.microsoft.com/neu", date: "2026-11-20", kind: "vendor" }] } });
  await s.applyChecks();
  const { lesson } = validateLesson(db.data.get("lessons/l1"));
  assert.equal(lesson.sources.find((x) => x.url.endsWith("/neu")).date, "2026-11-20");
});

// ---------- Befund 3: «Jetzt abarbeiten» und Aufträge, die erst nach dem Start dazukommen ----------
test("Befund 3: nimmt der Lauf einen später dazugekommenen Auftrag, startet das Abarbeiten den nächsten Lauf statt abzubrechen", async () => {
  let t = 0; const timers = []; const fires = []; const states = [];
  const items = [{ id: "q0", st: "open" }, { id: "q1", st: "open" }];
  const ids = (st) => items.filter((x) => x.st === st).map((x) => x.id);
  const counts = () => ({ open: ids("open").length, working: ids("working").length, error: ids("error").length, openIds: ids("open"), workingIds: ids("working") });
  const d = createDrain({ fire: async () => { fires.push(t); return "started"; }, counts, now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), onState: (s) => states.push(s) });
  const advance = async (ms) => { const end = t + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const x = timers[0]; if (!x || x.at > end) break; timers.shift(); t = x.at; await x.fn(); } t = end; };
  await d.start();
  items.push({ id: "q9", st: "working" }); await d.update(); // ein Auftrag mit Vorrang kommt dazu, der Lauf nimmt ihn gleich
  await advance(30000);
  items[2].st = "done"; await d.update();
  await advance(100000); await d.update();
  assert.notEqual(states.at(-1).kind, "stalled", "kein «Ein Lauf hat nichts abgearbeitet»");
  assert.equal(fires.length, 2, "der nächste Lauf startet");
});
test("Befund 3: die App zählt auch die Einträge in Arbeit mit Kennung", () => {
  const src = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(src, /workingIds/);
});

// ---------- Befund 4: die Modell-Antwort setzt keine Prüf-Felder ----------
const forged = (extra) => JSON.stringify({ title: "Handbuch", cloud: false, steps: sampleLesson().steps, terms: [], cards: [], ...extra });
const FORGE = { checkedAt: "2026-12-01", confirmedAt: "2026-12-01", verifiedAt: "2026-12-01", verifyTerms: ["x"], unverified: true,
  outdated: [{ step: 1, find: "Benutzer", now: "Kunde", note: "neu", url: "https://evil.example/x" }], changedReason: { at: "2026-12-01", asOf: "2026-12-05", changed: [{ url: "https://evil.example/y", claim: "a", finding: "b" }] } };
test("Befund 4: Erzeugen übernimmt aus der Antwort weder «geprüft am …» noch veraltete Stellen oder Gründe", async () => {
  const { lesson } = await generateQuick(fakeSample([forged(FORGE)]), { topic: "Handbuch", sourceText: "Inhalt", today: "2026-12-05" });
  assert.equal(lesson.checkedAt, ""); assert.equal(lesson.confirmedAt, ""); assert.equal(lesson.verifiedAt, "");
  assert.deepEqual(lesson.outdated, []); assert.deepEqual(lesson.verifyTerms ?? [], []);
  assert.equal(lesson.changedReason, undefined); assert.equal(lesson.unverified, undefined);
  assert.equal(lesson.steps.length, 5, "die Schritte bleiben");
});
test("Befund 4: auch eine Lektion aus Bildern übernimmt keine Prüf-Felder aus der Antwort", async () => {
  const sample = fakeSample([forged(FORGE)]);
  const { lesson } = await generateFromImages(sample, { topic: "Bild", images: [{ assetId: "a1", send: true, blob: new Blob(["x"]) }], today: "2026-12-05" });
  assert.equal(lesson.checkedAt, ""); assert.equal(lesson.verifiedAt, ""); assert.deepEqual(lesson.outdated, []); assert.equal(lesson.changedReason, undefined);
});

// ---------- Befund 5: eingebaute Stimme ----------
const lines = [{ text: "Erste Zeile.", language: "de" }, { text: "Zweite Zeile.", language: "de" }, { text: "Dritte Zeile.", language: "de" }];
test("Befund 5: meldet die eingebaute Stimme Fehler, läuft jede Zeile mindestens so lange wie ohne Ton", async () => {
  const synth = fakeSynth(); synth.speak = (u) => { synth.spoken.push(u); queueMicrotask(() => u.onerror?.({ error: "synthesis-failed" })); };
  const waited = [];
  const v = createVoice({ Utterance: FakeUtterance, synth, mode: "system", wait: (ms) => { waited.push(ms); return Promise.resolve(); } });
  const r = await v.speak(lines, { onLine() {} });
  assert.equal(r, "done");
  assert.ok(waited.filter((ms) => ms >= 1500).length >= 3, `jede Zeile wartet ihre Dauer (${waited})`);
});
test("Befund 5: bleibt das Satzende aus, geht die Wiedergabe nach einer Frist weiter", async () => {
  const synth = fakeSynth(); synth.auto = false; const timer = fakeTimer();
  const v = createVoice({ Utterance: FakeUtterance, synth, mode: "system", wait: noWait, timer });
  const p = v.speak(lines, { onLine() {} });
  await waitFor(() => synth.spoken.length === 1);
  timer.advance(60000);
  await waitFor(() => synth.spoken.length === 2);
  timer.advance(60000); await waitFor(() => synth.spoken.length === 3);
  timer.advance(60000);
  assert.equal(await p, "done");
});
test("Befund 5: in der Pause beginnt die eingebaute Stimme keinen neuen Satz", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = createVoice({ Utterance: FakeUtterance, synth, mode: "system", wait: noWait });
  const p = v.speak(lines, { onLine() {} });
  await waitFor(() => synth.spoken.length === 1);
  v.pause();
  synth.spoken[0].onend(); // das Satzende kommt mitten in der Pause
  await new Promise((r) => setImmediate(r));
  assert.equal(synth.spoken.length, 1, "kein neuer Satz in der Pause");
  synth.auto = true; v.resume();
  assert.equal(await p, "done");
  assert.equal(synth.spoken.length, 3);
});

// ---------- Befund 6: Sperrliste hinter Umleitungen und Lesediensten ----------
test("Befund 6: Wikipedia, Reddit und Co. hinter einer Umleitung oder einem Lesedienst zählen nie als Beleg", () => {
  const bad = [
    "https://www.google.com/url?q=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FFSLogix&sa=D",
    "https://www.google.ch/url?url=https://www.reddit.com/r/sysadmin/x",
    "https://r.jina.ai/https://en.wikipedia.org/wiki/Citrix",
    "https://12ft.io/https://stackoverflow.com/questions/1",
    "https://duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.quora.com%2Fx",
    "https://l.facebook.com/l.php?u=https%3A%2F%2Fde.wikipedia.org%2Fwiki%2FX",
    "https://www.bing.com/ck/a?!&&p=abc&u=a1aHR0cHM6Ly9lbi53aWtpcGVkaWEub3JnL3dpa2kvWA&ntb=1",
    "https://out.reddit.com/t3_x?url=https%3A%2F%2Fexample.com",
    "https://www.google.com/url?q=https%253A%252F%252Fen.wikipedia.org%252Fwiki%252FX",
  ];
  for (const u of bad) { assert.equal(blockedSource(u), true, u); assert.equal(isProof({ url: u }), false, u); }
});
test("Befund 6: gewöhnliche Hersteller-Adressen bleiben Belege", () => {
  for (const u of ["https://learn.microsoft.com/en-us/fslogix/overview", "https://docs.citrix.com/en-us/citrix-daas/install-configure.html?lang=de",
    "https://www.google.com/url?q=https%3A%2F%2Flearn.microsoft.com%2Fx", "https://support.citrix.com/article/CTX1?from=https%3A%2F%2Fdocs.citrix.com"]) {
    assert.equal(blockedSource(u), false, u);
  }
});

// ---------- Befund 7: neue Task-ID bei «Automatisch» ----------
async function taskBoot(settings) {
  const db = fakeDb();
  const mcp = { callTool: async () => ({ payload: {} }) };
  const ctx = await boot({ db, settings: { queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss", ...settings }, caps: { mcp }, hash: "#profil" });
  await waitFor(() => ctx.$("#set-queue-task"));
  return { ...ctx, db };
}
test("Befund 7: eine neue Task-ID bei «Automatisch» stellt auf «Nur von Hand» und nennt den alten Task", async () => {
  const { $, db, win } = await taskBoot({ taskAuto: true });
  assert.equal($("#set-task-auto").checked, true);
  const f = $("#set-queue-task"); f.value = "trig_neuertask99";
  $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => db.data.get("settings/main").queueTask === "trig_neuertask99");
  assert.equal(db.data.get("settings/main").taskAuto, false);
  await waitFor(() => $("#set-task-manual").checked);
  const note = $("#set-queue-task-old");
  assert.ok(note && !note.hidden, "Hinweis sichtbar");
  assert.match(note.textContent, /trig_01SsHqvTyHF6WwJgvdBoimss/);
  assert.match(note.textContent, /Nur von Hand/);
});
test("Befund 7: bei «Nur von Hand» bleibt alles, wie es ist, ohne Hinweis", async () => {
  const { $, db, win } = await taskBoot({ taskAuto: false });
  $("#set-queue-task").value = "trig_neuertask99";
  $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => db.data.get("settings/main").queueTask === "trig_neuertask99");
  assert.notEqual(db.data.get("settings/main").taskAuto, true);
  assert.ok(!$("#set-queue-task-old") || $("#set-queue-task-old").hidden);
});
test("Befund 7: der Hinweis ist übersetzt", () => {
  assert.ok(EN.has("Neue Task-ID: Der Zeitplan steht jetzt auf «Nur von Hand», denn der neue Task hat ihn noch nicht. Der bisherige Task läuft weiter alle 3 Stunden und braucht Kontingent:"));
  assert.ok(EN.has("Stell ihn in claude.ai auf «Nur von Hand» oder lösche ihn. Danach kannst du hier wieder «Automatisch» wählen."));
});

// ---------- Befund 8: Fokus bei «Rückgängig» und «Jetzt abarbeiten» ----------
test("Befund 8: solange der Fokus auf «Rückgängig» steht, läuft die Frist nicht ab; danach wieder die ganze Frist", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="bands"></div><button id="x">X</button></body>');
  const doc = win.document, timer = fakeTimer(), removed = [];
  const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } e.append(...kids); return e; };
  const u = createUndoDelete({ h, bands: doc.getElementById("bands"), removeLesson: async (id) => { removed.push(id); }, ms: 10000, timers: timer });
  u.start("l1", "Host Pool");
  const btn = doc.querySelector('[data-act="undo-delete"]');
  btn.focus(); await Promise.resolve();
  timer.advance(30000); await Promise.resolve();
  assert.deepEqual(removed, [], "nicht gelöscht, solange der Fokus auf «Rückgängig» steht");
  doc.getElementById("x").focus(); await Promise.resolve();
  timer.advance(9000); await Promise.resolve();
  assert.deepEqual(removed, []);
  timer.advance(1000); await waitFor(() => removed.length === 1);
});
test("Befund 8: verschwindet «Rückgängig» mit dem Fokus darauf, geht der Fokus nicht verloren", async () => {
  const win = makeDom('<!DOCTYPE html><body><main id="v" tabindex="-1"></main><div id="bands"></div></body>');
  const doc = win.document, timer = fakeTimer();
  const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } e.append(...kids); return e; };
  const u = createUndoDelete({ h, bands: doc.getElementById("bands"), removeLesson: async () => {}, ms: 10000, timers: timer, refocus: () => doc.getElementById("v").focus() });
  u.start("l1", "A"); u.start("l2", "B");
  const [b1, b2] = doc.querySelectorAll('[data-act="undo-delete"]');
  b1.focus(); b1.click();
  await waitFor(() => doc.activeElement === doc.getElementById("v"));
  b2.focus(); timer.advance(20000); assert.equal(u.has("l2"), true, "Frist steht, solange der Fokus dort ist");
});
test("Befund 8: Rückgängig in der App: der Fokus steht danach auf der Lektion oder in der Ansicht, nie im Nichts", async () => {
  const { $, win, doc } = await boot({ undoMs: 5000, lessons: { l1: { ...sampleLesson(), id: "l1" }, l2: { ...sampleLesson(), id: "l2", title: "Zwei" } } });
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
  await waitFor(() => $('[data-act="undo-delete"]'));
  win.location.hash = "#profil"; await waitFor(() => $("#set-queue-task") || $("#settings-form"));
  const b = $('[data-act="undo-delete"]'); b.focus(); b.click();
  await waitFor(() => doc.activeElement && doc.activeElement !== doc.body && doc.activeElement.isConnected);
});
test("Befund 8: «Jetzt abarbeiten» auf der Wandtafel wird beim Start nicht gesperrt (disabled nimmt den Fokus), und am Ende geht der Fokus zur Meldung", async () => {
  const db = fakeDb(); let release;
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "open", createdAt: "2026-12-05T09:00:00.000Z" });
  const mcp = { callTool: async () => { await new Promise((r) => { release = r; }); return { payload: {} }; } };
  const { $, doc } = await boot({ db, settings: { queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss" }, caps: { mcp } });
  await waitFor(() => $('[data-act="run-queue"]') && !$('[data-act="run-queue"]').hidden);
  const btn = $('[data-act="run-queue"]'); btn.focus(); btn.click();
  await waitFor(() => release);
  assert.equal(btn.disabled, false, "nicht disabled");
  assert.equal(btn.getAttribute("aria-disabled"), "true");
  release();
  await waitFor(() => /Arbeitet ab: Auftrag 1/.test($("#queue-msg").textContent) && btn.getAttribute("aria-disabled") === "false");
  await db.doc("queue/q1").set({ ...db.data.get("queue/q1"), status: "done" });
  await waitFor(() => $('[data-act="run-queue"]').hidden);
  assert.equal($('[data-act="run-queue"]'), btn, "derselbe Knopf");
  assert.equal(doc.activeElement, $("#queue-msg"), "der Fokus steht auf der Meldung, nicht im Nichts");
});

// ---------- Nachprüfung (unabhängiger Prüfer) ----------
test("Nachprüfung A: ein kaputtes %-Zeichen oder eine Adresse ohne https:// im Pfad umgeht die Sperrliste nicht", () => {
  for (const u of ["https://www.google.com/url?q=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FX&sa=%E0%A4%A", "https://www.google.com/url?q=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FX&x=%",
    "https://r.jina.ai/en.wikipedia.org/wiki/X", "https://12ft.io/www.reddit.com/r/x"]) assert.equal(blockedSource(u), true, u);
  for (const u of ["https://learn.microsoft.com/en-us/azure/virtual-desktop/overview?source=recommendations", "https://docs.citrix.com/en-us/citrix-daas/2203/install.html", "https://www.vmware.com/products/horizon.html"]) assert.equal(blockedSource(u), false, u);
});
test("Nachprüfung B: scheitert das Speichern der neuen Task-ID, bleibt «Automatisch» erhalten und die nächste Änderung stellt richtig um", async () => {
  const { $, db, win } = await taskBoot({ taskAuto: true });
  const orig = db.doc.bind(db); let fail = true, tries = 0;
  db.doc = (p) => {
    const d = orig(p); if (p !== "settings/main") return d;
    const set = d.set, update = d.update;
    d.set = async (v) => { if (fail) { tries++; throw { code: "unavailable" }; } return set(v); };
    d.update = async (v) => { if (fail) { tries++; throw { code: "unavailable" }; } return update(v); };
    return d;
  };
  $("#set-queue-task").value = "trig_neuertask99";
  $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => tries > 0);
  await waitFor(() => $("#set-task-auto").checked);
  assert.equal(db.data.get("settings/main").queueTask, "trig_01SsHqvTyHF6WwJgvdBoimss", "nicht gespeichert");
  fail = false;
  $("#set-interests").value = "Citrix"; // eine weitere Änderung nimmt die Task-ID wieder mit
  $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => db.data.get("settings/main").queueTask === "trig_neuertask99");
  assert.equal(db.data.get("settings/main").taskAuto, false);
  await waitFor(() => !$("#set-queue-task-old").hidden);
});
test("Nachprüfung C: auch ein Website- oder PDF-Auftrag wird bei eigenen Abzweigungen nicht wieder freigegeben; der Task-Text schützt sie dort ebenso", async () => {
  const db = fakeDb(), s = createStore(db);
  db.data.set("lessons/q5", { ...branchLesson(), id: "q5" });
  db.data.set("queue/q5", { id: "q5", type: "url", url: "https://learn.microsoft.com/x", topic: "AVD", status: "error", error: "x", createdAt: "2026-12-05T09:00:00Z" });
  await assert.rejects(() => s.retryQueue("q5"), (e) => e.code === "own_parts");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(text, /Gibt es bei type "url", "pdf" oder "research" ohne lessonId das Dokument lessons\/\{id\} schon \(vor dem Speichern lesen\) und enthält einer seiner Schritte ein Feld "image" oder "branch"/);
});
