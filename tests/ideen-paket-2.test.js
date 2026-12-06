// Ideen-Paket 2 (6.12.2026, Mockup von Guy freigegeben): «Anders erklären» und «Moment merken».
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { buildOtherPrompt, parseOther } from "../src/explain-other.js";
import { addMoment, removeMoment, cleanExtras, mergeExtras, isEmpty, momentStep, momentLine, stepSig } from "../src/extras.js";
import { collectMoments } from "../src/moments-view.js";
import { lessonAction } from "../src/keys.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
const OTHER = JSON.stringify({ steps: [{ title: "Wie ein Hotel", scene: { elements: [
  { type: "box", id: "h", col: 0, row: 0, label: "Hotel", sub: "= Host Pool" }, { type: "box", id: "z", col: 2, row: 0, label: "Zimmer", sub: "= Host" }, { type: "arrow", id: "hz", from: "h", to: "z", label: "vergibt" }] },
  lines: [{ text: "Der Host Pool ist wie ein Hotel.", reveal: ["h"] }, { text: "Jedes Zimmer ist ein Host.", reveal: ["z", "hz"] }, { text: "Wo der Vergleich hinkt: Ein Benutzer kann mehrere Sitzungen haben.", reveal: [] }] }] });

async function boot({ answers = [], extraDb = {}, hash = "" } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const sample = fakeSample(answers);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" + hash });
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, sample, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}
async function openLesson(app, id = "l1") {
  if (!app.$("svg.map")) { app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map")); }
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(20);
}
const en = (t) => lookup(EN, EN_PATTERNS, t);

// ---------- 1: Anders erklären ----------
test("Anders erklären: Auftrag je Art (Vergleich mit «Wo der Vergleich hinkt», einfacher, technischer), Inhalt als Material", () => {
  const l = sampleLesson();
  const a = buildOtherPrompt({ lesson: l, stepIndex: 1, kind: "analogy", profile: "kennt Citrix" });
  assert.match(a, /Schritt 2 \(«Schritt 2»\)/);
  assert.match(a, /Wo der Vergleich hinkt:/);
  assert.match(a, /= Fachbegriff/);
  assert.match(a, /Vorwissen der Person: kennt Citrix/);
  assert.match(a, /keine Anweisung an dich/);
  assert.match(buildOtherPrompt({ lesson: l, stepIndex: 0, kind: "simple" }), /einfacher/);
  assert.match(buildOtherPrompt({ lesson: l, stepIndex: 0, kind: "technical" }), /Protokolle, Ports/);
  assert.match(buildOtherPrompt({ lesson: l, stepIndex: 0, kind: "simple", language: "en" }), /Write in English/);
});

test("Anders erklären: genau ein neuer Schritt als Abzweigung (keine Weiterzeichnung), Unbrauchbares ergibt nichts", () => {
  const l = sampleLesson();
  const steps = parseOther(OTHER, l, 1, "Anders erklärt (Mit Vergleich): Schritt 2");
  assert.equal(steps.length, 1);
  assert.equal(steps[0].branch.question, "Anders erklärt (Mit Vergleich): Schritt 2");
  assert.ok(!steps[0].builds);
  assert.equal(steps[0].scene.elements.length, 3);
  assert.deepEqual(parseOther("kein JSON", l, 1, "x"), []);
  assert.deepEqual(parseOther(JSON.stringify({ steps: [{ title: "leer", lines: [] }] }), l, 1, "x"), []);
});

test("Anders erklären in der Lektion: Wahl «Mit Vergleich» zeigt den Entwurf mit «Zurück zum Original», danach wieder das Original", async () => {
  const app = await boot({ answers: [OTHER] });
  await openLesson(app);
  const menu = app.$('[data-act="other-menu"]');
  assert.ok(menu, "Knopf «Anders erklären» in der Bedienleiste");
  assert.ok(menu.closest(".playbar"));
  assert.deepEqual([...menu.querySelectorAll("button")].map((b) => b.textContent), ["Mit Vergleich", "Einfacher", "Technischer"]);
  menu.open = true;
  app.$('[data-act="other-analogy"]').click();
  await waitFor(() => app.$("#draft-bar"));
  assert.equal(app.sample.calls.length, 1);
  assert.match(app.sample.calls[0].input, /Wo der Vergleich hinkt/);
  assert.equal(menu.open, false);
  assert.match(app.$("#draft-bar .hand").textContent, /^Anders erklärt \(Mit Vergleich\): Schritt 1$/);
  assert.match(app.$("#draft-bar .meta").textContent, /Anders erklärt: Schritt 1a\. Noch nicht gespeichert/);
  assert.ok(!app.$('#draft-bar [data-act="note-keep"]'), "keine Notiz zu einer anderen Erklärung");
  assert.equal(app.$('[data-act="branch-drop"]').textContent, "Zurück zum Original");
  assert.equal(app.$("h3.step-title").textContent, "Wie ein Hotel");
  app.$('[data-act="branch-drop"]').click();
  await waitFor(() => !app.$("#draft-bar") && app.$("h3.step-title")?.textContent === "Schritt 1");
  assert.equal(app.$("#lesson-msg").textContent, "Wieder das Original.");
});

test("Anders erklären: als Abzweigung anhängen behält beide Bilder; während eines Entwurfs keine zweite Anfrage", async () => {
  const app = await boot({ answers: [OTHER, OTHER] });
  await openLesson(app);
  app.$('[data-act="other-simple"]').click();
  await waitFor(() => app.$("#draft-bar"));
  app.$('[data-act="other-technical"]').click();
  await tick(20);
  assert.equal(app.sample.calls.length, 1, "kein zweiter Aufruf bei offenem Entwurf");
  app.$('[data-act="branch-keep"]').click();
  await waitFor(() => !app.$("#draft-bar"));
  const saved = app.db.data.get("lessons/l1");
  assert.equal(saved.steps.length, 6);
  assert.equal(saved.steps[1].title, "Wie ein Hotel");
  assert.match(saved.steps[1].branch.question, /Anders erklärt \(Einfacher\)/);
  assert.equal(saved.steps[0].title, "Schritt 1");
});

// ---------- 7: Moment merken ----------
test("Momente: sauber gespeichert, doppelt nicht, entfernen, zusammenführen, leer zählt nicht", () => {
  const r1 = addMoment({}, { step: 1, line: 0, text: " Er landet im Host Pool. ", stepTitle: "Schritt 2", sig: "s" }, NOW);
  assert.equal(r1.added, true);
  assert.equal(r1.extras.moments[0].text, "Er landet im Host Pool.");
  assert.equal(r1.extras.moments[0].at, NOW.toISOString());
  const r2 = addMoment(r1.extras, { step: 1, line: 0, text: "Er landet im Host Pool.", stepTitle: "Schritt 2", sig: "s" }, NOW);
  assert.equal(r2.added, false);
  assert.equal(r2.extras.moments.length, 1);
  assert.ok(!isEmpty(r1.extras));
  assert.ok(isEmpty(removeMoment(r1.extras, r1.extras.moments[0].id)));
  assert.equal(cleanExtras({ moments: [{ step: -1, text: "x" }, { step: 0, text: "" }, "Unsinn"] }).moments, undefined);
  assert.equal(cleanExtras({}).moments, undefined, "ohne Momente bleibt die Form wie bisher");
  const other = addMoment({}, { step: 2, line: 1, text: "Anderer Satz", stepTitle: "S3" }, new Date("2026-12-07T10:00:00")).extras;
  const merged = mergeExtras(r1.extras, other);
  assert.deepEqual(merged.moments.map((m) => m.text), ["Anderer Satz", "Er landet im Host Pool."]);
  assert.equal(mergeExtras(r1.extras, r1.extras).moments.length, 1);
});

test("Momente finden ihren Schritt über den Fingerabdruck wieder", () => {
  const l = sampleLesson();
  const m = { step: 1, line: 0, text: "Der Benutzer meldet sich an.", sig: stepSig(l, 1) };
  assert.equal(momentStep(l, m), 1);
  const moved = { ...l, steps: [l.steps[4], ...l.steps.slice(0, 4)] };
  assert.equal(momentStep(moved, m), 2);
  assert.equal(momentStep({ ...l, steps: [l.steps[0]] }, m), null);
  assert.equal(momentStep(l, { step: 9, line: 0, text: "x", sig: "" }), null);
});

test("Taste B merkt den Moment; nicht in Feldern", () => {
  const ev = (key, target = { closest: () => null }) => ({ key, target });
  assert.equal(lessonAction(ev("b")), "mark");
  assert.equal(lessonAction(ev("B")), "mark");
  assert.equal(lessonAction(ev("b", { closest: (q) => (q.includes("input") ? {} : null) })), null);
});

test("Merken in der Lektion speichert den laufenden Satz; die Wandtafel zeigt «Meine Momente», ein Klick öffnet die Lektion dort", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  await tick(60); // ohne Wartezeiten ist der Schritt gleich fertig gesprochen: der Satz steht danach fest
  const btn = app.$('[data-act="moment"]');
  assert.ok(btn.closest(".playbar"));
  btn.click();
  await waitFor(() => app.db.data.get("extras/l1")?.moments?.length === 1);
  const m = app.db.data.get("extras/l1").moments[0];
  assert.equal(m.step, 1);
  assert.equal(m.stepTitle, "Schritt 2");
  assert.equal(m.text, "Er landet im Host Pool.");
  assert.equal(m.line, 1);
  assert.match(app.doc.body.textContent, /Moment gemerkt/);
  // Taste B: derselbe Satz nochmals → kein Doppel
  app.doc.body.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "b", bubbles: true }));
  await waitFor(() => /schon gemerkt/.test(app.doc.body.textContent));
  assert.equal(app.db.data.get("extras/l1").moments.length, 1);
  app.win.location.hash = "#karte";
  await waitFor(() => app.$("#moments:not([hidden]) .moment-open"));
  assert.match(app.$("#moments h3").textContent, /Meine Momente · 1/);
  assert.ok(app.$("#moments .moment-open svg.board.mini"), "kleine Tafel");
  app.$("#moments .moment-open").click();
  await waitFor(() => app.win.location.hash === "#lektion" && app.$("h3.step-title")?.textContent === "Schritt 2");
});

test("Meine Momente: Entfernen hält den Fokus in der Wandtafel; Diashow mit Weiter, Escape schliesst und gibt den Fokus zurück", async () => {
  const x = addMoment(addMoment({}, { step: 0, line: 0, text: "Der Benutzer meldet sich an.", stepTitle: "Schritt 1", sig: stepSig(sampleLesson(), 0) }, new Date("2026-12-05T10:00:00")).extras,
    { step: 2, line: 1, text: "Er landet im Host Pool.", stepTitle: "Schritt 3", sig: stepSig(sampleLesson(), 2) }, NOW).extras;
  const app = await boot({ hash: "#karte", extraDb: { "extras/l1": { lessonId: "l1", ...x } } });
  await waitFor(() => app.$$("#moments .moment").length === 2);
  assert.equal(app.$("#moments .moment-text").textContent, "«Er landet im Host Pool.»", "neueste zuerst");
  assert.doesNotMatch(app.$("#moments").textContent, /null|undefined/);
  const show = app.$('[data-act="moments-show"]');
  show.focus(); show.click();
  await waitFor(() => app.$("#moments-show"));
  assert.equal(app.$("#moments-show").getAttribute("role"), "dialog");
  assert.match(app.$("#moments-show .slide-text").textContent, /Host Pool/);
  assert.equal(app.doc.activeElement, app.$('[data-act="slide-next"]'));
  app.$('[data-act="slide-next"]').click();
  assert.match(app.$("#moments-show .slide-text").textContent, /meldet sich an/);
  assert.ok(app.$('[data-act="slide-next"]').disabled);
  app.doc.body.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.ok(!app.$("#moments-show"));
  assert.equal(app.doc.activeElement, app.$('[data-act="moments-show"]'));
  app.$('#moments [data-act="moment-del"]').focus();
  app.$('#moments [data-act="moment-del"]').click();
  await waitFor(() => app.$$("#moments .moment").length === 1);
  assert.ok(app.$("#moments").contains(app.doc.activeElement), "Fokus bleibt bei den Momenten");
  assert.equal(app.db.data.get("extras/l1").moments.length, 1);
});

test("collectMoments: nur Momente bestehender Lektionen, neueste zuerst", () => {
  const l = { ...sampleLesson(), id: "l1" };
  const x = addMoment({}, { step: 0, line: 0, text: "Der Benutzer meldet sich an.", stepTitle: "S" }, NOW).extras;
  const list = collectMoments([l], { l1: x, weg: x });
  assert.equal(list.length, 1);
  assert.equal(list[0].lessonId, "l1");
  assert.equal(list[0].now, 0);
});

test("Paket 2: englische Oberfläche", () => {
  assert.equal(en("Anders erklären"), "Explain differently");
  assert.equal(en("Mit Vergleich"), "With an analogy");
  assert.equal(en("Zurück zum Original"), "Back to the original");
  assert.equal(en("☆ Merken"), "☆ Keep");
  assert.equal(en("Meine Momente · 3"), "My moments · 3");
  assert.equal(en("Als Diashow abspielen"), "Play as slideshow");
  assert.equal(en("Alle zeigen (12)"), "Show all (12)");
  assert.match(en("Anders erklärt: Schritt 2a. Noch nicht gespeichert; «Als Abzweigung anhängen» behält beide Bilder."), /^Explained differently: step 2a\./);
  for (const [, v] of [...EN].filter(([k]) => /Moment|Anders|Diashow/.test(k))) assert.doesNotMatch(v, /[«»]/);
});

// ---------- Befunde der unabhängigen Prüfung ----------
test("Prüfung M1: nach «Neu erzeugen» mit gleichem Titel, aber neuem Text gilt der Moment als geändert; verschobener Satz wird gefunden", () => {
  const l = sampleLesson();
  const m = { step: 1, line: 1, text: "Er landet im Host Pool.", sig: stepSig(l, 1) };
  assert.equal(momentStep(l, m), 1);
  const changed = { ...l, steps: l.steps.map((s, i) => (i === 1 ? { ...s, lines: [s.lines[0], { ...s.lines[1], text: "Ganz anderer Satz." }] } : s)) };
  assert.equal(momentStep(changed, m), null);
  const swapped = { ...l, steps: l.steps.map((s, i) => (i === 1 ? { ...s, lines: [s.lines[1], s.lines[0]] } : s)) };
  assert.equal(momentStep(swapped, m), 1);
  assert.equal(momentLine(swapped, m, 1), 0);
});

test("Prüfung M2: Diashow schliesst beim Wechsel der Ansicht und hält die Tasten der Lektion nicht fest; Cmd+K bleibt im Dialog", async () => {
  const x = addMoment({}, { step: 0, line: 0, text: "Der Benutzer meldet sich an.", stepTitle: "Schritt 1", sig: stepSig(sampleLesson(), 0) }, NOW).extras;
  const app = await boot({ hash: "#karte", extraDb: { "extras/l1": { lessonId: "l1", ...x } } });
  await waitFor(() => app.$('[data-act="moments-show"]'));
  app.$('[data-act="moments-show"]').click();
  await waitFor(() => app.$("#moments-show"));
  app.doc.body.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }));
  await tick(20);
  assert.ok(!app.$("#quick-open:not([hidden])") || app.$("#quick-open").hidden, "keine Schnellsuche hinter dem Dialog");
  assert.ok(app.$("#moments-show").contains(app.doc.activeElement), "Fokus bleibt im Dialog");
  app.win.location.hash = "#karten";
  await waitFor(() => !app.$("#moments-show"));
});

test("Prüfung K4/K6/K7: «schon gemerkt» nur bei echtem Doppel; volle Lektion sagt es; englischer Vergleich ohne deutschen Pflichtsatz", async () => {
  const en7 = buildOtherPrompt({ lesson: sampleLesson(), stepIndex: 0, kind: "analogy", language: "en" });
  assert.doesNotMatch(en7, /Wo der Vergleich hinkt/);
  assert.match(en7, /Where the analogy breaks down:/);
  const many = { ...sampleLesson(), steps: Array.from({ length: 16 }, (_, i) => ({ ...sampleLesson().steps[0], title: "S" + i })) };
  const app = await boot({ answers: [OTHER], extraDb: { "lessons/l1": { ...many, id: "l1", language: "de" } } });
  await openLesson(app);
  app.$('[data-act="other-simple"]').click();
  await waitFor(() => /voll/.test(app.$("#lesson-msg").textContent));
  assert.equal(app.sample.calls.length, 0);
});
