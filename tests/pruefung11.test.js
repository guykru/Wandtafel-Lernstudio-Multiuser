// Prüfung 11 (2.12.2026): Befunde der unabhängigen Prüfer, je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as raw } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { createScheduler, scheduleText, scheduleLine } from "../src/task-schedule.js";

const startApp = (o) => startStepwise(raw, o);
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-28T11:00:00Z");
const ID = "trig_01SsHqvTyHF6WwJgvdBoimss";
async function boot({ caps = {}, hash = "" } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  return { win, $: (s) => win.document.querySelector(s) };
}
async function taskSettings(callTool, settings = {}, withMcp = true) {
  const db = fakeDb(); const calls = [];
  db.data.set("settings/main", { queueTask: ID, ...settings });
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "open", createdAt: "2026-11-28T10:00:00.000Z" });
  const mcp = { callTool: async (...a) => { calls.push(a); return callTool(...a); } };
  const ctx = await boot({ caps: { db, sample: fakeSample([]), ...(withMcp ? { mcp } : {}) }, hash: "#profil" });
  return { ...ctx, db, calls };
}

test("P11-1: «Nur von Hand», Sofortstart scheitert: der Knopf in der Lektion startet nochmals und sagt, worauf der Auftrag wartet", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", autoPlay: false, queueTask: ID });
  let n = 0; const mcp = { callTool: async () => { n++; throw { code: "approval_required" }; } };
  const { win, $ } = await boot({ caps: { db, sample: fakeSample([]), mcp } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="research"]'));
  $('[data-act="research"]').click(); await waitFor(() => n === 1); await tick(40);
  const b = $('[data-act="research"]');
  assert.equal(b.textContent, "Jetzt starten");
  assert.equal(b.getAttribute("aria-disabled"), "false");
  assert.match(win.document.body.textContent, /wartet, bis du «Jetzt starten» drückst/);
  b.click(); await tick(60);
  assert.equal(n, 2, "zweiter Klick startet nochmals");
});

test("P11-2: die Wahl «Automatisch» aus einem anderen Fenster gilt beim Öffnen der Einstellungen", async () => {
  const { $, db, win } = await taskSettings(async () => ({ payload: {} }));
  assert.equal($("#set-task-manual").checked, true);
  db.data.set("settings/main", { ...db.data.get("settings/main"), taskAuto: true }); // Fenster B (ohne Benachrichtigung)
  win.location.hash = "#karte"; await tick(40); win.location.hash = "#profil"; await tick(60);
  assert.equal($("#set-task-auto").checked, true);
});

test("P11-2b: lässt sich die Wahl nicht speichern, sagt die Meldung das", async () => {
  const { $, db, win } = await taskSettings(async () => ({ payload: {} }));
  const orig = db.doc.bind(db);
  db.doc = (p) => { const d = orig(p); if (p === "settings/main") { d.set = async () => { throw { code: "unavailable" }; }; d.update = d.set; } return d; };
  $("#set-task-auto").checked = true; $("#set-task-auto").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(60);
  assert.match($("#task-msg").textContent, /nicht speichern/);
});

test("P11-3: «Jetzt abarbeiten» in den Einstellungen meldet einen gescheiterten Start als gescheitert", async () => {
  const a = await taskSettings(async () => { throw { code: "approval_required" }; });
  a.$('[data-act="task-run"]').click(); await tick(60);
  assert.doesNotMatch(a.$("#task-msg").textContent, /Abarbeiten läuft/);
  assert.match(a.$("#task-msg").textContent, /Freigabe/);
  const b = await taskSettings(async () => ({ payload: {} }), {}, false);
  b.$('[data-act="task-run"]').click(); await tick(60);
  assert.match(b.$("#task-msg").textContent, /nicht möglich/);
});

test("P11-4: fehlt der App die Berechtigung zum Umstellen, sagt die Meldung das statt «Freigabe»", async () => {
  const s = createScheduler({ mcp: { callTool: async () => { throw { code: "not_in_manifest" }; } }, taskId: () => ID });
  const r = await s.set(true);
  assert.equal(r.state, "no_permission");
  assert.match(scheduleText("no_permission"), /Berechtigung/);
  assert.match(scheduleText("no_permission"), /EINRICHTUNG/);
  const doc = (await import("node:fs")).readFileSync(new URL("../EINRICHTUNG.md", import.meta.url), "utf8");
  assert.match(doc, /"update_trigger"/);
});

test("P11-5: die Zeit des nächsten automatischen Laufs kommt vom Task, wenn er sie gemeldet hat", () => {
  assert.equal(scheduleLine(true, NOW, "2026-11-28T12:08:27Z"), "Nächster automatischer Lauf: heute um 13:08");
  assert.equal(scheduleLine(true, NOW, "2026-11-28T10:08:27Z"), "Nächster automatischer Lauf: heute kurz nach 13:00"); // vorbei: wieder gerechnet
  assert.equal(scheduleLine(true, NOW, "unsinn"), "Nächster automatischer Lauf: heute kurz nach 13:00");
});

test("P11-B3: die Kreide dreht auf dem kürzesten Weg (kein Kreiseln um 265° oder 310°)", async () => {
  const { nearestAngle } = await import("../src/narrate-motion.js");
  assert.equal(nearestAngle(40, 305), -55);
  assert.equal(nearestAngle(40, 350), -10);
  assert.equal(nearestAngle(-55, 40), 40);
  assert.equal(nearestAngle(145, 40), 40);
  assert.equal(nearestAngle(350, 40), 400);
  assert.equal(nearestAngle(null, 145), 145);
});

// ---------- Stimme (Prüfer «Stimme, Wiedergabe und Tafel») ----------
import { createVoice } from "../src/voice.js";
import { fakeTimer } from "./fakes.js";
function ctts(lineDelay = 0) {
  let onLine = () => {}, onPos = () => {};
  const later = (fn) => (lineDelay ? setTimeout(fn, lineDelay) : queueMicrotask(fn));
  const t = { calls: [], cur: null,
    onLine(cb) { onLine = cb; }, onPosition(cb) { onPos = cb; }, onState() {},
    speak(lines, opts) { t.calls.push({ text: lines.map((l) => l.text).join("|"), opts }); return new Promise((res, rej) => { t.cur = { res, rej }; later(() => onLine({ line: 0, id: lines[0].id })); }); },
    pos(ms) { onPos({ ms, line: 0 }); }, end() { t.cur.res(); }, fail(e) { t.cur.rej(e); },
    stop() { t.cur?.rej({ code: "stopped", reason: "viewer_stopped" }); }, pause() {}, resume() {}, setRate() {} };
  return t;
}
const t0 = () => new Promise((r) => setTimeout(r, 0));
const L = (p) => Array.from({ length: 4 }, (_, i) => ({ text: `${p} ${i} ist ein deutscher Satz und hat ungefähr vierzig Zeichen.` }));

test("P11-B2: eine verspätete Position der alten Lesung schiebt die Sätze der neuen nicht vor", async () => {
  const tts = ctts(20); const v = createVoice({ tts, mode: "claude", timer: fakeTimer() });
  const A = []; v.speak(L("Alt"), { onLine: (i) => A.push(i) }); await waitFor(() => A.length > 0); tts.pos(4000);
  const B = [];
  v.speak(L("Neu"), { onLine: (i) => B.push(i) });
  await t0(); // die neue Lesung ist abgeschickt, aber noch nicht zu hören
  tts.pos(8000); // verspätete Position der alten Lesung
  await waitFor(() => B.length > 0); await t0();
  assert.deepEqual(B, [0]);
});

test("P11-B4: die Ersatzstimme übernimmt ein während der Claude-Lesung geändertes Tempo", async () => {
  const tts = ctts(); const utt = [];
  const synth = { getVoices: () => [], speak(u) { utt.push(u); queueMicrotask(() => u.onend()); }, cancel() {}, pause() {}, resume() {} };
  function U(t) { this.text = t; }
  const v = createVoice({ tts, synth, Utterance: U, mode: "claude", fallback: () => true, timer: fakeTimer() });
  const p = v.speak(L("S"), { rate: 1 }); await t0();
  v.setRate(1.4);
  tts.fail({ code: "rate_limited" }); await p;
  assert.ok(utt.length > 0);
  assert.ok(utt.every((u) => u.rate === 1.4), JSON.stringify(utt.map((u) => u.rate)));
});

test("P11-B8: nach einem Abbruch kurz nach einem geschätzten Satzanfang beginnt die Wiederholung beim Satz davor", async () => {
  const tts = ctts(); const v = createVoice({ tts, mode: "claude", timer: fakeTimer(), clock: (() => { let t = 0; return () => (t += 100000); })() }); // Uhr läuft mit (Plausibilität der Position)
  const on = []; v.speak(L("S"), { onLine: (i) => on.push(i) }); await t0(); await t0();
  tts.pos(3500); // Satz 1 gilt (geschätzt) als eben begonnen
  assert.deepEqual(on, [0, 1]);
  tts.fail({ code: "stopped", reason: "time_limit" }); await t0(); await t0();
  assert.match(tts.calls.at(-1).text, /^S 0 /, tts.calls.at(-1).text.slice(0, 20));
});

// ---------- Abzweigung: der Schritt danach behält die geerbte Tafel ----------
import { validateLesson, sceneOf } from "../src/schema.js";
import { insertBranch } from "../src/branch-view.js";
import { createPlayer } from "../src/player.js";
import { makeSvg } from "./dom.js";
test("P11-B1: nach einer Abzweigung zeigt der folgende Schritt die geerbte Tafel sofort (auch gespeichert)", () => {
  const L = validateLesson({ id: "l1", title: "AVD", topic: "AVD", steps: [
    { title: "Weg", scene: { elements: [{ type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "p", col: 3, row: 0, label: "Profil" }] },
      lines: [{ text: "Der Benutzer hat ein Profil.", reveal: ["u", "p"] }] },
    { title: "Weiter", builds: true, scene: { elements: [{ type: "box", id: "x", col: 4, row: 0, label: "Speicher" }] }, lines: [{ text: "Das liegt im Speicher.", reveal: ["x"] }, { text: "Zweiter Satz.", reveal: [] }] },
  ] }).lesson;
  const ans = [{ title: "Antwort", builds: true, branch: { question: "Q" }, scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "Neu" }] }, lines: [{ text: "Neu.", reveal: ["n1"] }] }];
  const withBranch = insertBranch(L, 1, ans);
  const saved = validateLesson(withBranch).lesson; // so wird «Als Abzweigung anhängen» gespeichert
  for (const lesson of [withBranch, saved]) {
    const sc = sceneOf(lesson, 2);
    assert.deepEqual(sc.inherited, ["u", "p"]);
    assert.ok(!sc.elements.some((e) => e.id === "n1"), "die Antwort steht nicht auf der Tafel des nächsten Schritts");
    const win = makeDom('<!DOCTYPE html><body></body>'); const svg = makeSvg(win); const mk = () => win.document.createElement("div");
    const voice = { mode: () => "off", wanted: () => "off", speak: () => new Promise(() => {}), stop() {}, pause() {}, resume() {}, setRate: () => false };
    const p = createPlayer({ lesson, svg, textEl: mk(), demoEl: mk(), voice, wait: () => Promise.resolve(), narration: () => "classic" });
    p.go(2);
    const vis = (id) => !svg.querySelector(`[data-el="${id}"]`)?.classList.contains("hidden");
    assert.ok(vis("u") && vis("p"), "geerbte Kästen sind sofort sichtbar");
    assert.ok(!vis("x"), "der eigene Kasten erscheint mit seinem Satz");
    p.stop?.();
  }
});

// ---------- Fokus-Lauscher am Dokument räumen sich auch ohne Fokus weg ----------
import { createNarrator } from "../src/narrate.js";
test("P11-B7: eine neue Tafel räumt die Dokument-Lauscher einer alten weg, auch wenn dort nie etwas den Fokus hatte", () => {
  const win = makeDom('<!DOCTYPE html><body></body>'); const doc = win.document;
  let live = 0; const add = doc.addEventListener.bind(doc), rem = doc.removeEventListener.bind(doc);
  doc.addEventListener = (t, fn, o) => { if (t.startsWith("focus")) live++; return add(t, fn, o); };
  doc.removeEventListener = (t, fn, o) => { if (t.startsWith("focus")) live--; return rem(t, fn, o); };
  const make = () => { const svg = makeSvg(win); doc.body.appendChild(svg); const text = doc.createElement("div"); doc.body.appendChild(text); createNarrator({ svg, textEl: text }); return { svg, text }; };
  const a = make();
  assert.equal(live, 2);
  a.svg.remove(); a.text.remove(); // neue Ansicht: die alte Tafel ist weg
  make();
  assert.equal(live, 2, "nur noch die Lauscher der neuen Tafel");
});

// ---------- Pause hält auch die Fahrt zum angetippten Element an ----------
import { setupNarr, tick as ntick } from "./narr-helpers.js";
test("P11-B5: Pause mitten in der Fahrt zu einem Kasten: die Kreide steht, fliegende Wörter landen; danach fährt sie wieder", async () => {
  const third = (raw) => { raw.steps[0].lines.push({ text: "Der Benutzer sieht nichts davon.", language: "de", reveal: [] }); };
  const { svg, player, timer, next } = setupNarr({ mutate: third });
  player.go(0); await ntick(); timer.advance(1700); await next(); timer.advance(1500); await next(); timer.advance(400);
  const ptr = svg.querySelector("g.pointer");
  assert.ok(ptr.classList.contains("tap"), "unterwegs zum Benutzer");
  player.pause();
  assert.equal(ptr.style.transition, "none", "die Fahrt steht in der Pause");
  assert.equal(svg.ownerDocument.querySelectorAll(".narr-fly").length, 0, "kein Wort fliegt in der Pause weiter");
  player.play(); await ntick();
  assert.notEqual(ptr.style.transition, "none", "nach der Pause darf sie wieder fahren");
});

// ---------- Englisch: neue und geänderte Texte (Prüfer «Oberfläche») ----------
import { runText } from "../src/queue-run.js";
test("P11-UI: neue Texte, Zähler mit «wartet» und Meldungen beim gescheiterten Start sind übersetzt; Verweise stimmen", async () => {
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const { lookup } = await import("../src/i18n.js");
  const tr = (t) => lookup(EN, EN_PATTERNS, t);
  const texts = ["1 wartet · 0 in Arbeit · 0 mit Fehler", "2 warten · 1 in Arbeit · 0 mit Fehler", "Jetzt starten", "Klick: den Task nochmals starten (braucht Claude-Kontingent)",
    "Jeder Lauf braucht viel Claude-Kontingent.", "Nächster automatischer Lauf: heute um 13:08", "Nächster automatischer Lauf: morgen um 07:08",
    scheduleText("no_permission"), scheduleText("unclear"),
    "Umgestellt: Der Task läuft automatisch alle 3 Stunden. Die Wahl liess sich aber nicht speichern; beim nächsten Öffnen der Einstellungen zeigt die App vielleicht wieder die alte. Stell sie dann nochmals um.",
    "Er läuft nur, wenn du ihn in der App anstösst: «Gründlich recherchieren», «Nur Probleme und Praxis prüfen», eine Website einlesen, «Alle Lektionen erneuern» oder «Jetzt abarbeiten». Nie nach Zeitplan.",
    "Wartende Aufträge stammen z. B. aus «Alle Lektionen erneuern → Über die Warteschlange». Scheitert der Sofortstart (z. B. fehlende Freigabe), bleiben sie ohne automatischen Lauf liegen, bis du «Jetzt abarbeiten» drückst (hier oder auf der Wandtafel)."];
  for (const t of texts) assert.ok(tr(t), t);
  const hint = " Der Auftrag wartet, bis du «Jetzt starten» drückst.";
  for (const wait of ["Der Auftrag steht in der Warteschlange.", "Der Auftrag hat jetzt Vorrang."])
    for (const st of ["no_mcp", "not_connected", "needs_approval", "unclear", "failed", "no_task", "task_changed"]) { const t = `${wait} ${runText(st, "")}${hint}`; assert.ok(tr(t), t); }
  assert.match(EN.get(scheduleText("no_task")), /Research task/);
  assert.match(EN.get(scheduleText("task_changed")), /Research task/);
  for (const k of ["Die Wiedergabe hält nach jedem Schritt an. «Wiedergabe» spielt den nächsten."]) assert.doesNotMatch(EN.get(k), /[«»]/, k);
});

test("N-1: eine Lektion mit Abzweigung übersteht das Neueinlesen ohne Verlust im Schritt danach (Pfeil auf geerbtes Element, gleiche id)", () => {
  const box = (id, col, row) => ({ type: "box", id, col, row, label: id });
  const base = validateLesson({ title: "T", topic: "T", steps: [
    { title: "S1", scene: { elements: [box("a", 0, 0), box("b", 1, 0)] }, lines: [{ text: "eins", reveal: ["a", "b"] }] },
    { title: "S2", builds: true, scene: { elements: [box("c", 2, 0), { type: "arrow", id: "p", from: "a", to: "c", label: "zu" }] }, lines: [{ text: "zwei", reveal: ["c", "p"] }] },
    { title: "S3", scene: { elements: [box("x", 0, 0), box("y", 1, 1)] }, lines: [{ text: "drei", reveal: ["x", "y"] }] },
  ] }).lesson;
  for (const build of [false, true]) {
    const ans = { title: "A", ...(build ? { builds: true } : {}), branch: { question: "q?" }, scene: { elements: [box(build ? "c" : "n1", 3, 3), box("n2", 4, 3)] }, lines: [{ text: "ant", reveal: [build ? "c" : "n1", "n2"] }] };
    const v = validateLesson(insertBranch(base, 1, [ans]));
    assert.deepEqual(v.problems.filter((p) => /entfernt/.test(p)), [], `builds=${build}: ${v.problems.join("; ")}`);
    assert.deepEqual(v.lesson.steps[2].scene.elements.map((e) => e.id), ["c", "p"], `builds=${build}`);
    assert.deepEqual(sceneOf(v.lesson, 2).inherited, ["a", "b"]);
  }
});

test("N-2: nach «Jetzt abarbeiten» bleibt eine spätere Meldung beim Umstellen lesbar", async () => {
  const { $, win } = await taskSettings(async (s, tool) => { if (tool === "update_trigger") throw { code: "not_in_manifest" }; return { payload: {} }; });
  $('[data-act="task-run"]').click(); await tick(60);
  $("#set-task-auto").checked = true; $("#set-task-auto").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(60);
  assert.match($("#task-msg").textContent, /Berechtigung/);
});

test("N-3/N-4: «Jetzt starten» nur nach einem hier gescheiterten Start; der Hinweis nur, wo ein neuer Start hilft", async () => {
  // ein anderes Fenster hat eben gestartet: hier kein «Jetzt starten»
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", autoPlay: false, queueTask: ID });
  db.data.set("queue/q1", { id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", status: "open", first: true, createdAt: NOW.toISOString() });
  const { win, $ } = await boot({ caps: { db, sample: fakeSample([]), mcp: { callTool: async () => ({ payload: {} }) } } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="research"]'));
  assert.notEqual($('[data-act="research"]').textContent, "Jetzt starten");
  // kein Task eingetragen: ein neuer Start hilft nicht, also kein Hinweis darauf
  const db2 = fakeDb(); db2.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db2.data.set("settings/main", { voice: "off", autoPlay: false });
  const b = await boot({ caps: { db: db2, sample: fakeSample([]), mcp: { callTool: async () => ({ payload: {} }) } } });
  b.$('svg.map [data-id="l1"]').dispatchEvent(new b.win.MouseEvent("click", { bubbles: true })); await waitFor(() => b.$('[data-act="research"]'));
  b.$('[data-act="research"]').click(); await tick(80);
  assert.doesNotMatch(b.win.document.body.textContent, /wartet, bis du «Jetzt starten»/);
});

test("N-6: ein mit aria-disabled gesperrter Knopf sieht gesperrt aus", async () => {
  const css = (await import("node:fs")).readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /button\[aria-disabled="true"\]\s*\{[^}]*opacity/);
});

// Prüfung 13: Nach der Pause fährt die Kreide den Rest des Wegs (statt ans Ziel zu springen); das Antippen ist eine Animation,
// hält mit narr-paused an und kommt darum beim Ankommen.
test("N-7: nach der Pause fährt die Kreide den Rest des Wegs ans Ziel", async () => {
  const third = (raw) => { raw.steps[0].lines.push({ text: "Der Benutzer sieht nichts davon.", language: "de", reveal: [] }); };
  const { svg, player, timer, next } = setupNarr({ mutate: third });
  player.go(0); await ntick(); timer.advance(1700); await next(); timer.advance(1500); await next(); timer.advance(400);
  const ptr = svg.querySelector("g.pointer");
  const target = ptr.style.transform;
  player.pause(); assert.notEqual(ptr.style.transform, target);
  player.play();
  assert.equal(ptr.style.transform, target, "unterwegs zum Ziel");
  assert.match(ptr.style.transition, /^transform \d+ms cubic-bezier/, "mit Übergang, kein Sprung");
  await waitFor(() => ptr.style.transition === ""); // angekommen: die nächste Fahrt gleitet wieder nach --hop
});
