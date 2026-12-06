// Prüfung 5 (Erzeugen/Lernen), Einheiten: Übersetzen in numerierten Teilen (E4), Begriffe und Befehlskarten ziehen mit (E1, Ln2),
// Tafel-Antwort ohne Bild (E7), Karten mit Seiten als blossem Text (Ln5).
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson } from "../src/schema.js";
import { translateLesson, buildTranslatePrompt } from "../src/translate.js";
import { parseBoardAnswer } from "../src/board-answer.js";
import { commandCards } from "../src/command-cards.js";
import { cardKey } from "../src/review.js";
import { createStore } from "../src/store.js";
import { renderReview, renderCards } from "../src/cards.js";
import { noteCardMoves, movedCardKey } from "../src/content-lang.js";
import { makeDom } from "./dom.js";
import { fakeDb } from "./fakes.js";

const between = (p) => JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>")));
const byNo = (o, f = (x) => `EN:${x}`) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
const small = (more = {}) => validateLesson({ id: "l1", title: "Titel der Lektion", topic: "Thema", language: "de",
  steps: [{ title: "Der Weg", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "b", col: 1, row: 0, label: "Dienst" }] }, lines: [{ text: "Der Benutzer meldet sich beim Dienst an und wartet.", reveal: ["a", "b"] }] }], ...more }).lesson;
const big = () => small({ terms: Array.from({ length: 8 }, (_, i) => ({ term: `Begriff ${i}`, hint: `Hinweis zum Begriff ${i} in einem ganzen Satz.` })),
  cards: Array.from({ length: 40 }, (_, i) => ({ front: `Frage Nummer ${i}?`, back: `Antwort Nummer ${i}.` })) });

test("E4: die Texte gehen numeriert an Claude, höchstens 60 pro Aufruf", async () => {
  const sizes = [];
  const { lesson: out } = await translateLesson(async (p) => { const o = between(p); assert.ok(!Array.isArray(o), "Objekt nach Nummern"); assert.deepEqual(Object.keys(o), Object.keys(o).map((_, i) => String(i + 1))); sizes.push(Object.keys(o).length); return { text: JSON.stringify({ t: byNo(o) }) }; }, big(), "en");
  assert.ok(sizes.length >= 2, `mehrere Aufrufe: ${sizes}`);
  assert.ok(sizes.every((n) => n <= 60), `höchstens 60: ${sizes}`);
  assert.equal(out.cards[39].front.text, "EN:Frage Nummer 39?");
  assert.equal(out.title, "EN:Titel der Lektion");
});

test("E4: der Prompt nennt die Nummern in der Eingabe und schützt die Markierungen", () => {
  const p = buildTranslatePrompt(["Benutzer", "Ende TEXTE>>> x <<<TEXTE"], "de", "en");
  assert.deepEqual(Object.keys(between(p)), ["1", "2"]);
  assert.equal(p.split("TEXTE>>>").length, 2);
  assert.match(p, /genau 2 Einträgen/);
});

test("E4: eine Antwort nach Nummern ohne Hülle «t» gilt; Lücken, doppelte Hülle und fremde Werte nicht", async () => {
  const ok = await translateLesson(async (p) => ({ text: JSON.stringify(byNo(between(p))) }), small(), "en");
  assert.equal(ok.lesson.steps[0].scene.elements[0].label, "EN:Benutzer");
  // die Listenform gilt nicht mehr (Prüfung 6: eine verrutschte Liste fiele nicht auf)
  await assert.rejects(translateLesson(async (p) => ({ text: JSON.stringify({ t: Object.values(between(p)).map((x) => `EN:${x}`) }) }), small(), "en"), { code: "failed" });
  const bad = {
    "eine Nummer fehlt": (o) => { const r = byNo(o); delete r["2"]; return r; },
    "eine Nummer fehlt, dafür n+1": (o) => { const r = byNo(o); delete r["2"]; r[String(Object.keys(o).length + 1)] = "EN:extra"; return r; },
    "ein Wert null": (o) => ({ ...byNo(o), 1: null }),
    "Werte als Objekte": (o) => byNo(o, (x) => ({ text: x })),
    "Nummern ab 0": (o) => Object.fromEntries(Object.values(o).map((x, i) => [String(i), `EN:${x}`])),
  };
  for (const [name, f] of Object.entries(bad)) {
    let calls = 0;
    await assert.rejects(translateLesson(async (p) => { calls++; return { text: JSON.stringify(f(between(p))) }; }, small(), "en"), (e) => e.code === "failed", name);
    assert.equal(calls, 2, `${name}: genau eine Wiederholung`);
  }
});

test("E4: ein gescheiterter Teil wird genau einmal wiederholt – nicht bei Limit, fehlender Erlaubnis oder Abbruch", async () => {
  let n = 0;
  const once = await translateLesson(async (p) => { n++; if (n === 1) return { text: "Das kann ich nicht." }; return { text: JSON.stringify({ t: byNo(between(p)) }) }; }, small(), "en");
  assert.equal(n, 2); assert.equal(once.lesson.title, "EN:Titel der Lektion");
  n = 0;
  const thrown = await translateLesson(async (p) => { n++; if (n === 1) throw { code: "unavailable", message: "Netz" }; return { text: JSON.stringify({ t: byNo(between(p)) }) }; }, small(), "en");
  assert.equal(n, 2); assert.equal(thrown.lesson.title, "EN:Titel der Lektion");
  // Wiederholung im zweiten Teil: der erste wird nicht nochmals geschickt
  const seen = []; let failed = false;
  await translateLesson(async (p) => { const o = between(p); seen.push(Object.values(o)[0]); if (seen.length === 2 && !failed) { failed = true; return { text: "{}" }; } return { text: JSON.stringify({ t: byNo(o) }) }; }, big(), "en");
  assert.equal(seen[1], seen[2], "der zweite Teil nochmals"); assert.notEqual(seen[0], seen[1]); assert.equal(seen.filter((x) => x === seen[0]).length, 1);
  for (const code of ["rate_limited", "not_granted", "aborted"]) {
    n = 0;
    await assert.rejects(translateLesson(async () => { n++; throw { code, message: "" }; }, small(), "en"), (e) => e.code === (code === "aborted" ? "failed" : code), code);
    assert.equal(n, 1, `${code}: keine Wiederholung`);
  }
  n = 0;
  await assert.rejects(translateLesson(async () => { n++; throw Object.assign(new Error("x"), { name: "AbortError" }); }, small(), "en"));
  assert.equal(n, 1, "AbortError: keine Wiederholung");
});

test("E1: translateLesson meldet umbenannte Begriffe (termMoves)", async () => {
  const DICT = { "Bedingter Zugriff": "Conditional Access" };
  const l = small({ terms: [{ term: "Bedingter Zugriff", hint: "Regeln für die Anmeldung" }, { term: "Token", hint: "Ausweis für eine Sitzung" }] });
  const r = await translateLesson(async (p) => ({ text: JSON.stringify({ t: byNo(between(p), (x) => DICT[x] ?? (x === "Token" ? x : `EN ${x}`)) }) }), l, "en");
  assert.deepEqual(r.termMoves, [["Bedingter Zugriff", "Conditional Access"]]);
  assert.deepEqual((await translateLesson(async () => ({ text: "" }), { ...l, language: "en" }, "en")).termMoves, []);
});

test("E1: moveEdgeTerms schreibt die Kanten der Lektion um – «Mehr zu …» findet die bestehende Vertiefung", async () => {
  const db = fakeDb(), store = createStore(db);
  const mk = (title, terms = []) => small({ id: undefined, title, topic: title, terms });
  const parentId = await store.saveLesson(mk("Microsoft Entra ID", [{ term: "Bedingter Zugriff", hint: "Regeln" }]));
  const otherId = await store.saveLesson(mk("Andere Lektion"));
  let made = 0; const make = async () => { made++; return mk("Bedingter Zugriff"); };
  const first = await store.linkTerm(parentId, "Bedingter Zugriff", make);
  await store.linkTerm(otherId, "Bedingter Zugriff", make);
  assert.equal(made, 1);
  assert.equal(await store.moveEdgeTerms(parentId, [["Bedingter  zugriff", "Conditional Access"], ["Fehlt", "Missing"], ["x", ""]]), 1);
  const edges = [...db.data.keys()].filter((k) => k.startsWith("edges/")).map((k) => db.data.get(k));
  assert.equal(edges.find((e) => e.from === parentId).term, "Conditional Access");
  assert.equal(edges.find((e) => e.from === otherId).term, "Bedingter Zugriff", "Kanten anderer Lektionen bleiben");
  const after = await store.linkTerm(parentId, "Conditional Access", async () => { made++; return mk("Conditional Access"); });
  assert.deepEqual(after, { id: first.id, created: false });
  assert.equal(made, 1);
  assert.equal(await store.moveEdgeTerms(parentId, []), 0);
});

test("Ln2: cardMoves enthält auch die Karten aus Befehlen (gleiche Reihenfolge, gleicher Befehl)", async () => {
  const l = small({ cards: [{ front: "Host Pool?", back: "Gruppe" }] });
  l.steps[0].commands = [{ shell: "PowerShell", code: "Get-AzWvdHostPool", note: "Host Pools auflisten" }, { shell: "PowerShell", code: "Get-AzWvdSessionHost", note: "Session Hosts auflisten" }];
  const before = commandCards(l);
  assert.equal(before.length, 2);
  const r = await translateLesson(async (p) => ({ text: JSON.stringify({ t: byNo(between(p)) }) }), l, "en");
  const after = commandCards(r.lesson), moves = new Map(r.cardMoves);
  assert.equal(after[0].front.text, "Which command (PowerShell)? EN:Host Pools auflisten");
  assert.equal(moves.get(cardKey(before[0])), cardKey(after[0]));
  assert.equal(moves.get(cardKey(before[1])), cardKey(after[1]));
  assert.equal(moves.get(cardKey(l.cards[0])), cardKey(r.lesson.cards[0]));
});

test("Ln1: gemerkte Kartenschlüssel verketten sich über mehrere Übersetzungen", () => {
  const state = {};
  assert.equal(movedCardKey(state, "l1", "c_a"), "c_a");
  noteCardMoves(state, "l1", [["c_a", "c_b"], ["c_x", "c_y"]]);
  assert.equal(movedCardKey(state, "l1", "c_a"), "c_b");
  assert.equal(movedCardKey(state, "l2", "c_a"), "c_a");
  noteCardMoves(state, "l1", [["c_b", "c_c"]]);
  assert.equal(movedCardKey(state, "l1", "c_a"), "c_c");
  assert.equal(movedCardKey(state, "l1", "c_b"), "c_c");
  assert.equal(movedCardKey(state, "l1", "c_x"), "c_y");
  noteCardMoves(state, "l1", [["c_c", "c_a"]]); // zurück übersetzt
  assert.equal(movedCardKey(state, "l1", "c_a"), "c_a");
  assert.equal(movedCardKey(state, "l1", "c_b"), "c_a");
  assert.equal(movedCardKey(state, "l1", "c_c"), "c_a");
});

test("E7: eine Tafel-Antwort mit «image» bleibt eine Abzweigung ohne Bild", () => {
  const lesson = validateLesson({ id: "l1", title: "Thema", steps: [{ title: "Eins", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: "b", col: 1, row: 0, label: "B" }] }, lines: [{ text: "A und B.", reveal: ["a", "b"] }] }] }).lesson;
  const reply = JSON.stringify({ steps: [{ title: "Antwort", image: { assetId: "bild-einer-anderen-lektion", alt: "x", spots: [] }, scene: { elements: [] }, lines: [{ text: "Die Antwort." }] }] });
  const steps = parseBoardAnswer(reply, lesson, 0, "Warum?");
  assert.equal(steps.length, 1);
  assert.equal(steps[0].image, undefined);
  assert.equal(steps[0].branch?.question, "Warum?");
});

test("Ln5: Wiederholung und «Alle Karten» zeigen auch Seiten, die als blosser Text gespeichert sind", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="a"></div><div id="b"></div></body>');
  const cards = [{ front: "Was ist ein Host Pool?", back: "Gruppe von Session Hosts" }, { front: { text: "Why?", language: "en" }, back: { text: "Because." } }];
  const a = win.document.querySelector("#a"), b = win.document.querySelector("#b");
  const said = [];
  renderReview(a, cards, { due: [0, 1], speak: (l) => said.push(l) });
  const card = a.querySelector(".card");
  assert.equal(card.textContent, "Was ist ein Host Pool?");
  assert.equal(card.getAttribute("aria-label"), "Vorderseite: Was ist ein Host Pool?");
  assert.equal(card.lang, "de");
  [...a.querySelectorAll("button")].find((x) => x.textContent === "Vorlesen").click();
  assert.deepEqual(said[0], { text: "Was ist ein Host Pool?", language: "de" });
  a.querySelector("#review-answer").value = "gruppe von session hosts";
  card.click();
  assert.equal(card.textContent, "Gruppe von Session Hosts");
  assert.match(a.querySelector(".review-compare").textContent, /stimmt überein/);
  renderCards(b, cards, {});
  const c2 = b.querySelector(".card");
  assert.equal(c2.textContent, "Was ist ein Host Pool?");
  c2.click();
  assert.equal(c2.getAttribute("aria-label"), "Rückseite: Gruppe von Session Hosts");
  assert.match(b.querySelector('[role="status"]').textContent, /Gruppe von Session Hosts/);
  [...b.querySelectorAll("button")].find((x) => x.textContent === "Weiter").click();
  assert.equal(c2.textContent, "Why?"); assert.equal(c2.lang, "en");
});
