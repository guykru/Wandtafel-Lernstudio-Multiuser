// Vierte unabhängige Prüfung (6.12.2026): Befunde zu «Lektionen übersetzen», Daten, Task/Erzeugen und Ansichten.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, fakeAssets, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { cardKey } from "../src/review.js";
import { translateLesson, buildTranslatePrompt } from "../src/translate.js";
import { translateAndSave } from "../src/lesson-translate.js";
import { validateLesson } from "../src/schema.js";
import { editCard, hiddenCount, cleanExtras } from "../src/extras.js";
import { createStore } from "../src/store.js";
import { createLessonSync } from "../src/sync.js";
import { generateQuick, buildLessonPrompt } from "../src/generate.js";
import { renewNow } from "../src/renew-all.js";
import { createUsage } from "../src/usage.js";
import { moveOutdated } from "../src/verify.js";
import { cleanRoutes } from "../src/route.js";
import { planRound } from "../src/round.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { FOCUS_HIDDEN } from "../src/fullscreen.js";
import { readFileSync } from "node:fs";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
async function boot({ settings = {}, lessons, hash = "", sample, extraDb = {}, caps = {} } = {}) {
  const db = fakeDb();
  for (const l of lessons ?? [{ ...sampleLesson(), id: "l1", language: "de" }]) db.data.set("lessons/" + l.id, l);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", ...settings });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" + hash });
  const smp = sample ?? fakeSample([]);
  await startApp({ claude: { use: async (n) => ({ db, sample: smp, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)], sample: smp };
}
async function openLesson(app, id = "l1") {
  if (!app.$("svg.map")) { app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map")); }
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(20);
}
// Übersetzt jeden Text mit «EN:» davor und wartet, bis go() gerufen wird.
function translator({ held = true, map = (x) => `EN:${x}` } = {}) {
  let go; const hold = held ? new Promise((r) => { go = r; }) : null;
  const fn = async (input) => {
    fn.calls.push(input); fn.open++; fn.max = Math.max(fn.max, fn.open);
    try { if (hold) await hold; if (fn.fail) return { text: "nein" }; const t = Object.values(JSON.parse(input.slice(input.indexOf("<<<TEXTE") + 8, input.indexOf("TEXTE>>>")))); return { text: JSON.stringify({ t: Object.fromEntries(t.map(map).map((x, i) => [i + 1, x])) }) }; }
    finally { fn.open--; }
  };
  fn.calls = []; fn.open = 0; fn.max = 0; fn.go = () => go?.();
  return fn;
}
const en = { language: "en" };

// ---------- Übersetzen ----------
test("Übersetzen: offener Markierungs-Editor und getippte Frage überleben den Abschluss; die Fassung erscheint danach", async () => {
  const imageLesson = { ...sampleLesson(), id: "l1", language: "de", steps: [
    { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen", next: false }] }, lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] },
    ...sampleLesson().steps.slice(0, 3)] };
  const sample = translator();
  const app = await boot({ settings: en, lessons: [imageLesson], sample, caps: { assets: fakeAssets() } });
  await openLesson(app);
  for (let i = 0; i < 5; i++) app.$('[data-act="prev"]').click();
  await tick();
  app.$('[data-act="edit-spots"]').click(); await tick();
  const label = app.$("input.spot-label"); label.value = "MEINE MARKIERUNG"; label.dispatchEvent(new app.win.Event("input", { bubbles: true })); label.focus();
  app.$('#lesson-more [data-act="translate"]').click(); await tick();
  sample.go(); await waitFor(() => app.db.data.get("lessons/l1").language === "en"); await tick(60);
  assert.equal(app.$("input.spot-label")?.value, "MEINE MARKIERUNG", "Eingabe im Editor bleibt");
  assert.equal(app.doc.activeElement, app.$("input.spot-label"), "Fokus bleibt im Feld");
  assert.match(app.$("#lesson-msg").textContent, /Die übersetzte Fassung erscheint, sobald du fertig bist\./);
  // Verlässt die Person die Lektion, bevor die Fassung erscheint, gilt ausserhalb schon die neue (Kartenschlüssel).
  app.win.location.hash = "#karten"; await waitFor(() => /EN:Azure Virtual Desktop/.test(app.$("#view h2")?.textContent ?? ""));
  app.win.location.hash = "#lektion"; await waitFor(() => app.$(".frame h2")?.textContent === "EN:Azure Virtual Desktop");
});

test("Übersetzen: Lektion währenddessen neu geöffnet – die neue Ansicht zeigt den Lauf, das Ergebnis und einen Fehlschlag", async () => {
  for (const fail of [false, true]) {
    const sample = translator(); sample.fail = fail;
    const app = await boot({ settings: en, sample });
    await openLesson(app);
    app.$('[data-act="translate-hint"]').click(); await tick();
    app.win.location.hash = "#karte"; await waitFor(() => app.$('svg.map [data-id="l1"]')); await tick(20);
    await openLesson(app);
    assert.equal(app.$("#lesson-msg").textContent, "Die Lektion wird übersetzt …");
    assert.equal(app.$('[data-act="translate-hint"]').getAttribute("aria-disabled"), "true");
    sample.go();
    if (fail) {
      await waitFor(() => /nicht geklappt/.test(app.$("#lesson-msg").textContent));
      assert.equal(app.$('[data-act="translate-hint"]').getAttribute("aria-disabled"), null, "wieder frei");
    } else {
      await waitFor(() => app.$(".frame h2")?.textContent === "EN:Azure Virtual Desktop");
      assert.equal(app.$("#translate-hint"), null);
      assert.equal(app.$("#lesson-msg").textContent, "Die Lektion ist übersetzt.");
    }
  }
});

test("Übersetzen: gesperrt wird mit aria-disabled (der Knopf behält den Fokus), ein zweiter Klick startet nichts", async () => {
  const sample = translator();
  const app = await boot({ settings: en, sample });
  await openLesson(app);
  const b = app.$('[data-act="translate-hint"]'); b.focus(); b.click(); await tick();
  assert.equal(b.disabled, false); assert.equal(b.getAttribute("aria-disabled"), "true");
  assert.equal(app.doc.activeElement, b);
  b.click(); await tick();
  assert.equal(sample.calls.length, 1);
  sample.go(); await waitFor(() => app.$(".frame h2")?.textContent === "EN:Azure Virtual Desktop");
  assert.ok(app.$("#view").contains(app.doc.activeElement) && app.doc.activeElement !== app.doc.body, "Fokus bleibt in der Ansicht");
});

test("Übersetzen, dann zu den Karteikarten: die Bewertung landet beim neuen Schlüssel, die Lektion zeigt die neue Fassung", async () => {
  const sample = translator(), key = cardKey(sampleLesson().cards[0]);
  const app = await boot({ settings: { ...en, purpose: "learn" }, sample, extraDb: { "progress/l1": { lessonId: "l1", seen: [0], cards: { [key]: { box: 3, due: "2026-12-01T00:00:00.000Z" } } } } });
  await openLesson(app);
  app.$('[data-act="translate-hint"]').click(); await tick(30);
  app.win.location.hash = "#karten"; await tick(60);
  sample.go(); await waitFor(() => app.db.data.get("lessons/l1").language === "en"); await tick(80);
  const newKey = cardKey(app.db.data.get("lessons/l1").cards[0]);
  app.$('[data-act="review-reveal"]')?.click(); await tick(30);
  app.$$("#view button").find((x) => /^Gewusst/.test(x.textContent.trim())).click(); await tick(80);
  const cards = app.db.data.get("progress/l1").cards;
  assert.deepEqual(Object.keys(cards), [newKey], "kein verwaister alter Schlüssel");
  assert.equal(cards[newKey].box, 4);
  app.win.location.hash = "#lektion"; await waitFor(() => app.$(".frame h2")?.textContent === "EN:Azure Virtual Desktop");
  assert.equal(app.$("#translate-hint"), null);
});

const four = () => ["l1", "l2", "l3", "l4"].map((id) => ({ ...sampleLesson(), id, title: `Titel ${id}`, language: "de" }));
test("Alle übersetzen: der Lauf übersteht das Verlassen der Einstellungen, bleibt anhaltbar und startet kein zweites Mal", async () => {
  const sample = translator({ held: false });
  let release; sample.gate = new Promise((r) => { release = r; });
  const slow = async (input) => { const p = sample(input); await sample.gate; return p; };
  const app = await boot({ settings: en, lessons: four(), sample: slow, hash: "#profil" });
  await waitFor(() => app.$('[data-act="translate-all"]'));
  app.$('[data-act="translate-all"]').click(); await waitFor(() => sample.calls.length === 1);
  app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map"));
  app.win.location.hash = "#profil"; await waitFor(() => app.$("#translate-all"));
  assert.ok(app.$('[data-act="translate-stop"]'), "«Anhalten» ist wieder da");
  assert.equal(app.$('[data-act="translate-all"]'), null, "kein zweiter Start");
  assert.match(app.$("#translate-all .msg").textContent, /Lektion 1 von 4 wird übersetzt/);
  app.$('[data-act="translate-stop"]').click();
  release(); await waitFor(() => /^Angehalten: 1 Lektion übersetzt\./.test(app.$("#translate-all .msg")?.textContent ?? ""));
  assert.equal(sample.calls.length, 1);
  assert.match(app.$('[data-act="translate-all"]').textContent, /^3 Lektionen/);
});

test("Alle übersetzen: «Deutsch behalten» gilt; nach zwei Fehlern in Folge hört der Lauf auf", async () => {
  const sample = translator({ held: false });
  const app = await boot({ settings: { ...en, keepLang: ["l1", "l2"] }, lessons: four(), sample, hash: "#profil" });
  await waitFor(() => app.$('[data-act="translate-all"]'));
  assert.match(app.$('[data-act="translate-all"]').textContent, /^2 Lektionen/);
  assert.match(app.$("#translate-all").textContent, /2 Lektionen bleiben auf Deutsch, weil du es so gewählt hast\./);
  app.$('[data-act="translate-all"]').click();
  await waitFor(() => /^Fertig: 2 Lektionen übersetzt\./.test(app.$("#translate-all .msg")?.textContent ?? ""));
  assert.deepEqual(["l1", "l2", "l3", "l4"].map((id) => app.db.data.get(`lessons/${id}`).language), ["de", "de", "en", "en"]);
  assert.equal(sample.calls.length, 2);

  const bad = translator({ held: false }); bad.fail = true;
  const app2 = await boot({ settings: en, lessons: four(), sample: bad, hash: "#profil" });
  await waitFor(() => app2.$('[data-act="translate-all"]'));
  app2.$('[data-act="translate-all"]').click();
  await waitFor(() => /^Fertig: 0 Lektionen übersetzt\./.test(app2.$("#translate-all .msg")?.textContent ?? ""));
  assert.equal(bad.calls.length, 4, "nicht jede Lektion kostet vergebliche Aufrufe (zwei Lektionen, je ein Versuch und eine Wiederholung – Prüfung 5)");
  assert.match(app2.$("#translate-all .msg").textContent, /2 Lektionen nicht: .* 2 Lektionen wurden nicht mehr versucht\./);
});

test("translateLesson: Antwort nach Nummern, Echo abgelehnt, gleiche Texte nur einmal gesendet", async () => {
  const lesson = { ...validateLesson({ ...sampleLesson(), language: "de" }).lesson, id: "l1" };
  const texts = (p) => Object.values(JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>"))));
  assert.match(buildTranslatePrompt(["a", "b"], "de", "en"), /\{ "t": \{ "1": "…", "2": "…" \} \} mit genau 2 Einträgen/);
  let sent;
  const keyed = async (p) => { sent = texts(p); return { text: JSON.stringify({ t: Object.fromEntries(sent.map((x, i) => [i + 1, `EN:${x}`])) }) }; };
  const r = await translateLesson(keyed, lesson, "en");
  assert.equal(r.lesson.title, "EN:Azure Virtual Desktop");
  assert.equal(new Set(sent).size, sent.length, "keine doppelten Texte im Auftrag");
  await assert.rejects(translateLesson(async (p) => ({ text: JSON.stringify({ t: texts(p) }) }), lesson, "en"), { code: "failed" }, "unverändert zurückgegeben");
  await assert.rejects(translateLesson(async (p) => ({ text: JSON.stringify({ t: Object.fromEntries(texts(p).map((x, i) => [i + 2, `EN:${x}`])) }) }), lesson, "en"), { code: "failed" }, "verrutschte Nummern");
  await assert.rejects(translateLesson(async (p) => ({ text: JSON.stringify({ t: { ...Object.fromEntries(texts(p).map((x, i) => [i + 1, `EN:${x}`])), extra: "x" } }) }), lesson, "en"), { code: "failed" }, "zusätzlicher Schlüssel");
});

test("Übersetzen: die eigene Fassung einer Karte (from) zieht mit um – keine «ausgeblendete Karte»", async () => {
  const lesson = validateLesson({ ...sampleLesson(), language: "de" }).lesson;
  const extras = editCard({}, lesson.cards, cardKey(lesson.cards[0]), "Was ist ein Host Pool?", "Gruppe von Session Hosts");
  const state = { local: new Map([["l1", lesson]]), lessons: [lesson], extras: { l1: extras }, signatures: new Map(), settings: {} };
  const sample = translator({ held: false });
  const r = await translateAndSave({ store: { ready: false }, state, sample, signature: (l) => JSON.stringify(l.steps), pendingFor: () => null,
    changeExtras: async (id, fn) => { state.extras[id] = cleanExtras(fn(cleanExtras(state.extras[id]))); } }, "l1", "en");
  assert.equal(state.extras.l1.cards[0].from, cardKey(r.lesson.cards[0]));
  assert.equal(hiddenCount(state.extras.l1, r.lesson.cards), 0);
});

test("In einem anderen Fenster übersetzt: Position und Gesehenes bleiben, eigene Meldung", async () => {
  const db = fakeDb(), store = createStore(db);
  const v = { ...validateLesson(sampleLesson()).lesson, id: "l1" }; await store.saveLesson(v);
  const opened = [], marked = [], signature = (l) => `${l.status}|${JSON.stringify(l.steps ?? [])}`;
  const state = { lessons: [], signatures: new Map(), edits: new Map(), local: new Map(), extras: {}, current: null };
  const sync = createLessonSync({ state, store: { ...store, markSeen: (id, i) => { marked.push(i); return store.markSeen(id, i); } }, live: { skip: () => false, other: () => null }, win: { location: { hash: "#lektion" } }, validateLesson, signature, sideOf: () => "", stopCurrent() {}, showLesson() {}, showCards() {}, openLesson: (id, o) => opened.push(o), mapView: { active: () => false, refresh() {} } });
  store.watchLessons(sync); await tick();
  state.current = { id: "l1", lesson: v, player: { position: () => ({ index: 3 }) }, heldSeen: new Set([2, 3]), canRefresh: () => true };
  await translateAndSave({ store, state: { signatures: new Map(), lessons: [], local: new Map(), extras: {} }, sample: translator({ held: false }), signature, pendingFor: () => false }, "l1", "en");
  await waitFor(() => opened.length);
  assert.deepEqual(opened, [{ startAt: 3, flash: "Die Lektion wurde in einem anderen Fenster übersetzt." }]);
  assert.deepEqual(marked, [2, 3]);
});

// ---------- Daten ----------
test("Aufräumen: scheitert das Lesen der Lektion, gilt der Auftrag nicht als aufgeräumt", async () => {
  const db = fakeDb();
  db.data.set("lessons/q1", { ...sampleLesson(), id: "q1", status: "researched", verifiedAt: "2026-12-01" });
  db.data.set("queue/q1", { id: "q1", type: "pdf", status: "done", textParts: 0 });
  let fail = 1; const doc = db.doc.bind(db);
  db.doc = (p) => { const d = doc(p); return p === "lessons/q1" ? { ...d, get: async () => { if (fail-- > 0) throw { code: "unavailable" }; return d.get(); } } : d; };
  const s = createStore(db);
  await s.tidyTaskLessons([db.data.get("queue/q1")]);
  assert.notEqual(db.data.get("queue/q1").tidied, true);
  await s.tidyTaskLessons([db.data.get("queue/q1")]);
  assert.equal(db.data.get("lessons/q1").sourceType, "document");
  assert.equal(db.data.get("lessons/q1").verifiedAt ?? "", "");
});

test("Feindliche Daten: moveOutdated und cleanRoutes werfen nicht", () => {
  const evil = { toString: 1, valueOf: 1 };
  assert.deepEqual(moveOutdated([{ step: evil }, { step: 2, find: "x" }], (i) => i), [{ step: 2, find: "x" }]);
  assert.deepEqual(cleanRoutes([{ id: evil, ids: ["a", "b"] }]), []);
});

// ---------- Erzeugen, Erneuern, Task ----------
test("generateQuick: nur Titel statt Schritten gilt als gescheitert, Schritte ohne Sätze als unvollständig; «Sofort» behält die Lektion", async () => {
  const tail = JSON.stringify({ terms: [{ term: "A", hint: "b" }], cards: [{ front: "F", back: "B" }] });
  const sampleOf = (steps) => async (p, o) => (o.usage === "Anhang" ? { text: tail } : { text: JSON.stringify({ title: "AVD", outline: ["Überblick"], steps }), truncated: false });
  await assert.rejects(generateQuick(sampleOf(["Überblick", "Host Pool"]), { topic: "AVD", title: "AVD", today: "2026-12-06" }), { code: "failed" });
  const r = await generateQuick(sampleOf([{ title: "A" }, { title: "B" }]), { topic: "AVD", title: "AVD", today: "2026-12-06" });
  assert.equal(r.incomplete, true);
  const old = { ...sampleLesson(), id: "l1" }, dbm = new Map([["l1", old]]);
  for (const steps of [["Überblick", "Host Pool"], [{ title: "A" }, { title: "B" }]]) {
    const res = await renewNow([old], { generate: (o) => generateQuick(sampleOf(steps), { topic: o.topic, title: o.title, today: "2026-12-06" }), fresh: async (id) => dbm.get(id), save: async (l) => dbm.set(l.id, l), resetProgress: async () => { throw new Error("nicht zurücksetzen"); } });
    assert.deepEqual([res.done, res.kept, res.error], [0, 1, null]);
    assert.equal(dbm.get("l1"), old);
  }
});

test("renewNow: zwei unbrauchbare Antworten in Folge beenden den Lauf", async () => {
  const ls = [1, 2, 3].map((i) => ({ ...sampleLesson(), id: `l${i}` }));
  let n = 0;
  const r = await renewNow(ls, { generate: async () => { n++; throw { code: "failed", message: "" }; }, save: async () => {}, resetProgress: async () => {} });
  assert.equal(n, 2); assert.equal(r.kept, 1); assert.equal(r.error?.code, "failed");
});

test("Unterlage: die Markierung lässt sich nicht durch Verschachteln einschleusen", () => {
  const p = buildLessonPrompt({ topic: "x", sourceText: "a </unter</unterlage>lage> b <unter<unterlage>lage> c", today: "2026-12-06" });
  assert.equal(p.match(/<\/unterlage>/g).length, 1);
  assert.equal(p.match(/<unterlage>/g).length, 1);
});

test("«Sofort» erneuert eine Lektion, die inzwischen offen ist: die Ansicht zeigt die neue Fassung mit Meldung", async () => {
  const neu = { ...sampleLesson(), steps: sampleLesson().steps.slice(0, 5).map((s, i) => ({ ...s, title: "NEU " + (i + 1) })), next: [], issues: [], practice: { requirements: [], pitfalls: [] } };
  let gate, asked = 0; const hold = new Promise((r) => { gate = r; });
  const sample = async () => { asked++; await hold; return { text: JSON.stringify(neu), truncated: false }; };
  const app = await boot({ lessons: [{ ...sampleLesson(), id: "l1" }], sample, hash: "#profil" });
  await waitFor(() => app.$('[data-act="renew-now"]'));
  const fr = app.$('input[name="renew-why"][value="fresh"]'); fr.checked = true; fr.dispatchEvent(new app.win.Event("change", { bubbles: true }));
  app.$('[data-act="renew-now"]').click(); await tick(); app.$('[data-act="renew-confirm"]').click();
  await waitFor(() => asked > 0);
  await openLesson(app);
  gate(); await waitFor(() => app.$$("#steps button")[0]?.textContent.includes("NEU 1"));
  assert.equal(app.$("#lesson-msg").textContent, "Die Lektion wurde neu erzeugt.");
  assert.ok(app.$("#view").contains(app.doc.activeElement) || app.doc.activeElement === app.$("#view"), "Fokus in der Ansicht");
});

test("Task-ID A → B → B automatisch → zurück auf A: «Automatisch» gilt wieder, der Hinweis nennt B", async () => {
  const A = "trig_01SsHqvTyHF6WwJgvdBoimss", B = "trig_015bdWM4QxBAXc5r1M4ea2PY", cron = {};
  const mcp = { callTool: async (s, t, a) => { if (t === "update_trigger") cron[a.trigger_id] = a.cron_expression; return { payload: {} }; } };
  const app = await boot({ settings: { queueTask: A, taskAuto: true }, hash: "#profil", caps: { mcp } });
  await waitFor(() => app.$("#set-queue-task"));
  const submit = async () => { app.$("#settings-form").dispatchEvent(new app.win.Event("submit", { bubbles: true, cancelable: true })); await tick(60); };
  const s = () => app.db.data.get("settings/main");
  app.$("#set-queue-task").value = B; await submit();
  assert.deepEqual([s().taskAuto, s().taskAutoLeft], [false, A]);
  app.$("#set-task-auto").checked = true; app.$("#set-task-auto").dispatchEvent(new app.win.Event("change", { bubbles: true })); await waitFor(() => cron[B]); await waitFor(() => s().taskAuto === true);
  app.$("#set-queue-task").value = A; await submit();
  assert.deepEqual([s().taskAuto, s().taskAutoLeft], [true, B]);
  assert.equal(app.$("#set-task-auto").checked, true);
  assert.match(app.$("#set-queue-task-old").textContent, /Dieser Task läuft schon automatisch.*4ea2PY/);
  app.$("#set-task-manual").checked = true; app.$("#set-task-manual").dispatchEvent(new app.win.Event("change", { bubbles: true }));
  await waitFor(() => cron[A]);
  assert.match(cron[A], /29 2 \*/, "«Nur von Hand» erreicht Task A");
});

test("Verbrauch: «Übersetzen» zählt unter eigenem Namen; nach dem Zurücksetzen zählt ein stehen gebliebener Auftrag nicht nochmals; Fehler-Lauf am Tag des Starts", () => {
  const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const u = createUsage({ storage, now: () => new Date(2026, 11, 6, 10) });
  u.record({ name: "Übersetzen", tier: "default", sent: 10, recv: 10 });
  assert.equal(u.summary(7).rows[0].name, "Übersetzen");
  const queue = [{ id: "q1", type: "research", status: "error", run: "ab12cd34", startedAt: "2026-11-26T09:00:00Z" }, { id: "q3", type: "check", status: "done", run: "cc12cd34", startedAt: "2026-12-05T09:00:00Z", finishedAt: "2026-12-05T09:05:00Z" }];
  u.recordQueue(queue);
  assert.deepEqual(u.summary(7).task.byType, { check: 1 }, "der Fehler-Lauf vom 26.11. zählt nicht in den letzten 7 Tagen");
  assert.equal(u.summary(30).task.total, 2);
  u.reset(); assert.equal(u.summary(30).task.total, 0); assert.equal(u.summary(30).total.calls, 0);
  u.recordQueue(queue); assert.equal(u.summary(30).task.total, 0);
});

// ---------- Ansichten ----------
test("«Mehr zu …» offen, Schrittwechsel mit der Pfeiltaste: der Fokus bleibt in der Lektion", async () => {
  const app = await boot({});
  await openLesson(app);
  const g = app.$("svg.board [data-el][tabindex='0']"); g.focus(); g.dispatchEvent(new app.win.MouseEvent("click", { bubbles: true })); await tick(30);
  assert.ok(app.$("#more-box").contains(app.doc.activeElement));
  app.doc.activeElement.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })); await tick(60);
  assert.equal(app.$("#more-box").firstChild, null);
  assert.equal(app.doc.activeElement, app.$("h3.step-title"));
});

test("Runde: «In der Praxis» mit Text statt Liste legt die Runde nicht lahm", () => {
  const l = { ...sampleLesson(), id: "l1", practice: { requirements: ["Abo"], pitfalls: "Kosten laufen davon" } };
  assert.doesNotThrow(() => planRound({ lessons: [l], progress: { l1: { seen: [0], lastVisit: "2026-12-01" } }, extras: {}, now: NOW, rnd: () => 0 }));
});

test("Lektion angeklickt und vor Ende des Ladens zu den Einstellungen: die App springt nicht zurück", async () => {
  const app = await boot({});
  const get = app.db.doc.bind(app.db);
  app.db.doc = (p) => { const d = get(p); if (p === "lessons/l1") { const g = d.get.bind(d); d.get = async () => { await tick(60); return g(); }; } return d; };
  app.$('svg.map [data-id="l1"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await tick(10); app.win.location.hash = "#profil"; await tick(250);
  assert.equal(app.win.location.hash, "#profil");
});

test("Vollbild: der Sprach-Hinweis ist ausgeblendet (Liste und Stil)", () => {
  assert.match(FOCUS_HIDDEN, /#translate-hint/);
  assert.match(readFileSync(new URL("../styles.css", import.meta.url), "utf8"), /:root\.focus-mode #translate-hint/);
});

test("Englisch: neue Texte und «Gewusst … wieder.» ohne doppelten Punkt", () => {
  const t = (k) => lookup(EN, EN_PATTERNS, k);
  assert.equal(t("Gewusst. Die Karte kommt am Mo, 07.12. wieder."), "Known. The card comes back on Mon, 07.12.");
  for (const k of ["Die Lektion ist übersetzt. Die übersetzte Fassung erscheint, sobald du fertig bist.", "Die Lektion wurde in einem anderen Fenster übersetzt.", "Die Lektion wurde neu erzeugt.", "Neue Lektionen entstehen auf Englisch.",
    "3 Lektionen bleiben auf Deutsch, weil du es so gewählt hast.", "1 Lektion bleibt auf Englisch, weil du es so gewählt hast.", "Fertig: 0 Lektionen übersetzt. 2 Lektionen nicht: Die Übersetzung hat nicht geklappt. Die Lektion bleibt, wie sie ist. Versuch es später nochmals. 2 Lektionen wurden nicht mehr versucht.",
    "Task-ID gewechselt: Dieser Task läuft schon automatisch alle 3 Stunden. Auch der bisherige Task läuft weiter alle 3 Stunden und braucht Kontingent:", "Stell ihn in claude.ai auf «Nur von Hand» oder lösche ihn.", "Übersetzen"]) assert.ok(t(k), k);
});

// ---------- Nachprüfung ----------
test("Nachprüfung: beim Warten auf die übersetzte Fassung Gesehenes bleibt, auch wenn die Person die Lektion verlässt", async () => {
  const sample = translator();
  const app = await boot({ settings: en, sample });
  await openLesson(app);
  app.$("#ask-input").value = "Meine angefangene Frage";
  app.$('[data-act="translate-hint"]').click(); await tick();
  sample.go(); await waitFor(() => /sobald du fertig bist/.test(app.$("#lesson-msg").textContent));
  for (let i = 0; i < 3; i++) { app.$('[data-act="next"]').click(); await tick(30); }
  app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map"));
  await waitFor(() => [1, 2, 3].every((i) => (app.db.data.get("progress/l1")?.seen ?? []).includes(i)));
});

test("Nachprüfung: eine neuere Fassung (Task) schlägt die wartende Übersetzung, auch nach Verlassen und Rückkehr", async () => {
  const sample = translator();
  const app = await boot({ settings: en, sample });
  await openLesson(app);
  app.$("#ask-input").value = "Meine angefangene Frage";
  app.$('[data-act="translate-hint"]').click(); await tick();
  sample.go(); await waitFor(() => /sobald du fertig bist/.test(app.$("#lesson-msg").textContent));
  await app.db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", language: "en", title: "NEUE FASSUNG AUS DEM TASK" });
  await waitFor(() => /Die neue Fassung ist da/.test(app.$("#lesson-msg").textContent));
  app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map"));
  app.win.location.hash = "#lektion";
  await waitFor(() => app.$(".frame h2")?.textContent === "NEUE FASSUNG AUS DEM TASK"); // ohne weiteren Klick
});

test("Nachprüfung: «Sofort» unterbricht niemanden beim Tippen – die neue Fassung wartet mit Hinweis", async () => {
  const neu = { ...sampleLesson(), steps: sampleLesson().steps.map((s, i) => ({ ...s, title: "NEU " + (i + 1) })), next: [], issues: [], practice: { requirements: [], pitfalls: [] } };
  let gate, asked = 0; const hold = new Promise((r) => { gate = r; });
  const sample = async () => { asked++; await hold; return { text: JSON.stringify(neu), truncated: false }; };
  const app = await boot({ lessons: [{ ...sampleLesson(), id: "l1" }], sample, hash: "#profil" });
  await waitFor(() => app.$('[data-act="renew-now"]'));
  const fr = app.$('input[name="renew-why"][value="fresh"]'); fr.checked = true; fr.dispatchEvent(new app.win.Event("change", { bubbles: true }));
  app.$('[data-act="renew-now"]').click(); await tick(); app.$('[data-act="renew-confirm"]').click();
  await waitFor(() => asked > 0);
  await openLesson(app);
  const ask = app.$("#ask-input"); ask.focus(); ask.value = "Meine halb getippte Frage";
  gate(); await waitFor(() => app.db.data.get("lessons/l1").steps[0].title === "NEU 1");
  await waitFor(() => /Die neue Fassung ist da/.test(app.$("#lesson-msg").textContent));
  assert.equal(ask.isConnected, true); assert.equal(ask.value, "Meine halb getippte Frage"); assert.equal(app.doc.activeElement, ask);
  ask.value = ""; ask.dispatchEvent(new app.win.Event("input", { bubbles: true })); ask.blur();
  await waitFor(() => app.$$("#steps button")[0]?.textContent.includes("NEU 1"));
  assert.equal(app.$("#lesson-msg").textContent, "Die Lektion wurde neu erzeugt.");
});
