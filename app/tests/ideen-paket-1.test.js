// Ideen-Paket 1 (6.12.2026, Mockup von Guy freigegeben): Lektion als Geschichte, Denkfehler, Rückblick beim Wiederöffnen, Cmd+K mit Aktionen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { buildLessonPrompt, stepRule, cleanLength, LESSON_RULES } from "../src/generate.js";
import { validateLesson } from "../src/schema.js";
import { renderScene } from "../src/scene.js";
import { recapOf } from "../src/recap.js";
import { findActions, loadEnglishNames } from "../src/quick-open.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
async function boot({ settings = {}, lessons, hash = "", extraDb = {} } = {}) {
  const db = fakeDb();
  for (const l of lessons ?? [{ ...sampleLesson(), id: "l1", language: "de" }]) db.data.set("lessons/" + l.id, l);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", ...settings });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" + hash });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}
async function openLesson(app, id = "l1") {
  if (!app.$("svg.map")) { app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map")); }
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(20);
}
const en = (t) => lookup(EN, EN_PATTERNS, t);

// ---------- 5: Lektion als Geschichte ----------
test("Geschichte: eigene Länge mit Regel im Auftrag, im Task-Text und in beiden Auswahlfeldern", async () => {
  assert.equal(cleanLength("story"), "story");
  assert.match(stepRule("story"), /Geschichte/);
  assert.match(stepRule("story"), /5 bis 8 Schritte/);
  const p = buildLessonPrompt({ topic: "AVD", today: "2026-12-06", length: "story" });
  assert.match(p, /erzählt als Geschichte/);
  assert.doesNotMatch(buildLessonPrompt({ topic: "AVD", today: "2026-12-06", length: "normal" }), /erzählt als Geschichte/);
  const task = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(task, /"story": 5 bis 8 Schritte, erzählt als Geschichte/);
  const app = await boot({ hash: "#karte" });
  await waitFor(() => app.$("#new-length"));
  assert.ok([...app.$("#new-length").options].some((o) => o.value === "story" && /Geschichte/.test(o.textContent)));
  app.win.location.hash = "#profil";
  await waitFor(() => app.$("#set-length"));
  assert.ok([...app.$("#set-length").options].some((o) => o.value === "story"));
  assert.equal(en("Als Geschichte (5–8 Schritte)"), "As a story (5–8 steps)");
});

// ---------- 6: Denkfehler ----------
test("Denkfehler: Regel im Auftrag; myth und wrong bleiben beim Prüfen, Unsinn fällt weg", () => {
  assert.match(LESSON_RULES, /"myth": true/);
  assert.match(LESSON_RULES, /«Viele denken:»/);
  const l = sampleLesson();
  l.steps[1] = { ...l.steps[1], myth: true, scene: { elements: [
    { type: "box", id: "w", col: 0, row: 0, label: "Host-Disk", wrong: true },
    { type: "box", id: "r", col: 2, row: 0, label: "Share" },
    { type: "box", id: "p", col: 4, row: 0, label: "Profil", wrong: "ja" },
    { type: "arrow", id: "wr", from: "w", to: "r", wrong: true },
  ] }, lines: [{ text: "Viele denken: Host-Disk.", reveal: ["w", "wr"] }, { text: "Richtig ist der Share. Profil.", reveal: ["r", "p"], anim: { type: "swap", hide: ["w", "wr"], show: ["r", "p"] } }] }; // seit Prüfung 6 gilt ein Denkfehler nur mit swap, der das falsche Bild ausblendet
  l.steps[2] = { ...l.steps[2], myth: true }; // ohne falsches Element: kein Denkfehler
  const { lesson } = validateLesson(l);
  assert.equal(lesson.steps[1].myth, true);
  const els = Object.fromEntries(lesson.steps[1].scene.elements.map((e) => [e.id, e]));
  assert.equal(els.w.wrong, true); assert.equal(els.wr.wrong, true); assert.equal(els.p.wrong, undefined);
  assert.equal(lesson.steps[2].myth, undefined);
});

test("Denkfehler: falsche Elemente tragen die Klasse wrong; im Inhalt steht das Abzeichen «Denkfehler»", async () => {
  const win = makeDom('<!DOCTYPE html><body><svg class="board"></svg></body>');
  const svg = win.document.querySelector("svg");
  renderScene(svg, { elements: [{ type: "box", id: "w", col: 0, row: 0, label: "Falsch", wrong: true }, { type: "box", id: "r", col: 2, row: 0, label: "Richtig" }, { type: "arrow", id: "a", from: "w", to: "r", wrong: true }] });
  assert.ok(svg.querySelector('[data-el="w"]').classList.contains("wrong"));
  assert.ok(svg.querySelector('[data-el="a"]').classList.contains("wrong"));
  assert.ok(!svg.querySelector('[data-el="r"]').classList.contains("wrong"));
  const l = { ...sampleLesson(), id: "l1", language: "de" };
  l.steps[1] = { ...l.steps[1], myth: true, scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "Benutzer", wrong: true }, { type: "box", id: "b", col: 2, row: 0, label: "Host Pool" }] }, lines: [{ text: "Viele denken: der Benutzer.", reveal: ["a"] }, { text: "Richtig ist der Host Pool.", reveal: ["b"], anim: { type: "swap", hide: ["a"], show: ["b"] } }] };
  const app = await boot({ lessons: [l] });
  await openLesson(app);
  const tags = app.$$("#steps .myth-tag");
  assert.equal(tags.length, 1);
  assert.equal(tags[0].textContent, "Denkfehler");
  assert.equal(en("Denkfehler"), "Misconception");
});

// ---------- 8: Rückblick ----------
test("Rückblick: erst ab drei Tagen, nur angefangen und nicht fertig; zuletzt gesehener und nächster Schritt", () => {
  const steps = [1, 2, 3, 4, 5];
  const seen = new Set([0, 1, 2]);
  assert.equal(recapOf({ lastVisit: "2026-12-04T10:00:00", seen, steps, now: NOW }), null); // 2 Tage
  assert.deepEqual(recapOf({ lastVisit: "2026-12-01T10:00:00", seen, steps, now: NOW }), { days: 5, last: 2, next: 3 });
  assert.equal(recapOf({ lastVisit: "2026-12-01T10:00:00", seen: new Set([0, 1, 2, 3, 4]), steps, now: NOW }), null); // fertig
  assert.equal(recapOf({ lastVisit: "2026-12-01T10:00:00", seen: new Set(), steps, now: NOW }), null); // nie angefangen
  assert.equal(recapOf({ lastVisit: "", seen, steps, now: NOW }), null);
  assert.deepEqual(recapOf({ lastVisit: "2026-11-01T10:00:00", seen: new Set([1, 3]), steps, now: NOW }), { days: 35, last: 3, next: 0 }); // Lücke vorne: zuletzt der höchste gesehene
});

test("Rückblick: Karte über der Tafel nach einer Pause; «Weiter» spielt den nächsten Schritt, Escape schliesst mit Fokus auf der Wiedergabe", async () => {
  const app = await boot({ extraDb: { "progress/l1": { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-01T09:00:00.000Z" } } });
  await openLesson(app);
  await waitFor(() => app.$(".boardwrap > #recap"));
  const card = app.$("#recap");
  assert.match(card.querySelector("h3").textContent, /Letztes Mal \(vor 5 Tagen\)/);
  assert.match(card.textContent, /Du warst bei Schritt 2:/);
  assert.equal(app.doc.activeElement?.getAttribute("data-act"), "recap-next");
  assert.match(app.$(".step-title")?.textContent ?? "", /Schritt 2/); // die Tafel zeigt den zuletzt gesehenen Schritt
  card.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await waitFor(() => !app.$("#recap"));
  assert.equal(app.doc.activeElement?.getAttribute("data-act"), "play");
  // Neuaufbau derselben geöffneten Lektion: kein zweiter Rückblick
  app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map"));
  app.win.location.hash = "#lektion"; await waitFor(() => app.$('[data-act="play"]')); await tick(20);
  assert.equal(app.$("#recap"), null);
});

test("Rückblick: «Weiter bei Schritt 3» geht zum nächsten Schritt; abschaltbar in den Einstellungen; kurz nach dem Besuch keiner", async () => {
  const app = await boot({ extraDb: { "progress/l1": { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-01T09:00:00.000Z" } } });
  await openLesson(app);
  await waitFor(() => app.$("#recap"));
  const go = app.$('[data-act="recap-next"]');
  assert.equal(go.textContent, "Weiter bei Schritt 3");
  go.click();
  await waitFor(() => !app.$("#recap"));
  await waitFor(() => /Schritt 3/.test(app.$(".step-title")?.textContent ?? ""));
  const off = await boot({ settings: { recap: false }, extraDb: { "progress/l1": { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-01T09:00:00.000Z" } } });
  await openLesson(off);
  assert.equal(off.$("#recap"), null);
  const fresh = await boot({ extraDb: { "progress/l1": { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-05T09:00:00.000Z" } } });
  await openLesson(fresh);
  assert.equal(fresh.$("#recap"), null);
  assert.equal(en("Letztes Mal (vor 5 Tagen)"), "Last time (5 days ago)");
  assert.equal(en("Weiter bei Schritt 3"), "Continue at step 3");
  assert.equal(en("Schritt 2 nochmals"), "Step 2 again");
  assert.equal(en("Du warst bei Schritt 2:"), "You were at step 2:");
});

// ---------- 9: Cmd+K mit Aktionen ----------
test("Cmd+K: Aktionen nur, wo ihr Knopf in der Ansicht da ist; deutsch und englisch auffindbar", async () => {
  const app = await boot();
  await openLesson(app);
  const labels = (q) => findActions(app.doc, q).map((a) => a.title);
  assert.deepEqual(labels("verg"), ["Vergleichen mit …"]);
  await loadEnglishNames(); // englische Namen lädt die Schnellsuche erst beim Öffnen (Vorschlag 10)
  assert.deepEqual(labels("compare"), ["Vergleichen mit …"]);
  assert.ok(labels("ges").includes("Gesamtbild zeigen"));
  assert.deepEqual(labels("ablauf"), []); // Ablauf-Knopf ist verborgen (kein Ablauf in dieser Lektion)
  assert.deepEqual(labels(""), []);
  assert.ok(labels("einst").includes("Einstellungen"));
});

test("Cmd+K: Aktion «Gesamtbild zeigen» drückt den Knopf; «Neue Lektion zu …» trägt das Thema in die Eingabe ein, ohne zu erzeugen", async () => {
  const app = await boot();
  await openLesson(app);
  const key = () => app.doc.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true }));
  key();
  await waitFor(() => app.$("#quick-open") && !app.$("#quick-open").hidden);
  const input = app.$("#quick-input");
  input.value = "gesamt"; input.dispatchEvent(new app.win.Event("input", { bubbles: true }));
  const first = app.$("#quick-list li");
  assert.ok(first.classList.contains("quick-action"));
  assert.match(first.textContent, /Aktionen/);
  input.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await waitFor(() => app.$('[data-act="overview"]')?.getAttribute("aria-pressed") === "true");
  key();
  await waitFor(() => !app.$("#quick-open").hidden);
  input.value = "Nerdio Manager"; input.dispatchEvent(new app.win.Event("input", { bubbles: true }));
  const items = app.$$("#quick-list li");
  const last = items[items.length - 1];
  assert.ok(last.classList.contains("quick-new"));
  assert.match(last.textContent, /Neue Lektion zu «Nerdio Manager»/);
  last.click();
  await waitFor(() => app.win.location.hash === "#karte" && app.$("#new-topic")?.value === "Nerdio Manager");
  await waitFor(() => !app.$("#new-form").hidden);
  assert.equal(app.$$("[data-id]").length >= 1, true);
  assert.equal(en("Aktionen"), "Actions");
});

// ---------- Befunde der unabhängigen Prüfung (6.12.2026) ----------
test("Prüfer 1: Rückblick bei einem Bildschritt steht über dem Bild, nicht in der (dann ausgeblendeten) Tafel", async () => {
  const l = { ...sampleLesson(), id: "l1", language: "de" };
  l.steps[1] = { title: "Bild", image: { assetId: "00000000-0000-4000-8000-000000000001", alt: "Portal", width: 10, height: 10, spots: [] }, lines: [{ text: "Ein Bild.", reveal: [] }] };
  const app = await boot({ lessons: [l], extraDb: { "progress/l1": { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-01T09:00:00.000Z" } } });
  await openLesson(app);
  await waitFor(() => app.$("#recap"));
  assert.ok(app.$("#recap").classList.contains("outside"));
  assert.equal(app.$(".boardwrap #recap"), null);
  assert.doesNotMatch(app.$("#recap").textContent, /Tafelbild dieses Schritts/);
});

test("Prüfer 2: Rückblick verschwindet, sobald es anders weitergeht (Wiedergabe in der Leiste); der Fokus bleibt nicht im Leeren", async () => {
  const app = await boot({ extraDb: { "progress/l1": { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-01T09:00:00.000Z" } } });
  await openLesson(app);
  await waitFor(() => app.$("#recap"));
  app.$('[data-act="play"]').click();
  await waitFor(() => !app.$("#recap"));
  assert.ok(app.doc.activeElement && app.doc.activeElement !== app.doc.body);
  app.$('[data-act="next"]').click(); // kein Fehler ohne Karte
  await tick();
});

test("Prüfer 3: «Tafel aus dem Kopf aufbauen» zeigt keine Denkfehler-Farbe; Hervorhebung beim Vorlesen schlägt die Warnfarbe", () => {
  const src = readFileSync(new URL("../src/rebuild.js", import.meta.url), "utf8");
  assert.match(src, /accent: undefined, wrong: undefined, label/);
  assert.match(src, /\{ \.\.\.e, accent: undefined, wrong: undefined \}/);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /svg\.board \.el\.wrong:not\(\.lit\) \.stroke \{ stroke: var\(--warn\)/);
});

test("Prüfer 4 bis 6: Schnellsuche lässt den Fokus auf dem Rückblick; eindeutige englische Aktionen; Anführungszeichen englisch", async () => {
  const app = await boot({ extraDb: { "progress/l1": { lessonId: "l1", seen: [0, 1], lastVisit: "2026-12-01T09:00:00.000Z" } } });
  app.win.location.hash = "#karten"; await tick(30); // auf der Wandtafel springt Cmd+K ins Suchfeld der Karte
  app.doc.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true }));
  await waitFor(() => !app.$("#quick-open").hidden);
  const input = app.$("#quick-input");
  input.value = "azure"; input.dispatchEvent(new app.win.Event("input", { bubbles: true }));
  input.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await waitFor(() => app.$("#recap"));
  await tick(20);
  assert.equal(app.doc.activeElement?.getAttribute("data-act"), "recap-next");
  const { ACTIONS } = await import("../src/quick-open.js");
  const names = ACTIONS.map(([l]) => en(l));
  assert.equal(new Set(names).size, names.length, names.join(", "));
  assert.equal(en("Neue Lektion zu «Nerdio»"), "New lesson on “Nerdio”");
});
