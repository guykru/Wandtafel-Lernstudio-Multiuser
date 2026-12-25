// Pico fragt nur, was das Kind gesehen hat, und rät nur Naheliegendes (Guy, 24.12.2026). Vorlage: die erste echte Runde.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { picoRound, askedToday } from "../src/pico.js";
import { cardStep, shownFilter, shownWhere, likelyGuess, waitingLesson } from "../src/pico-seen.js";
import { cardKey } from "../src/review.js";
import { createTranslator } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = () => new Date("2026-12-24T21:00:00Z");
const C = (front, back, language = "en") => ({ front: { text: front, language: "de" }, back: { text: back, language } });
const CARDS = [C("Wie sagt man auf Englisch «Hallo»?", "Hello"), C("Wie sagt man auf Englisch «Guten Morgen»?", "Good morning"),
  C("Welches Wort passt: a oder an? Wort: apple", "an apple"), C("Welches Wort passt: a oder an? Wort: dog", "a dog"),
  C("Wie bildet man bei cat die Mehrzahl?", "cats"), C("Wie heisst I am auf Deutsch?", "Ich bin.", "de"),
  C("Wie sagt man auf Englisch «Ich bin zehn Jahre alt»?", "I am ten years old.")];
const [HELLO, MORNING, APPLE, DOG, CATS, ICH, TEN] = CARDS;
const TEXTS = [["Das Gesamtbild", "Der erste Teil sind Wörter, zum Beispiel «dog» für Hund."],
  ["Begrüssen auf Englisch", "Das englische Wort «Hello» bedeutet Hallo. «Good morning» bedeutet Guten Morgen."],
  ["Die Wörter a und an", "Das Wort «an» steht vor «an apple». Das Wort «a» steht vor «a dog»."],
  ["Die Mehrzahl mit s", "Für die Mehrzahl hängt man ein «s» an: Aus «cat» wird «cats»."],
  ["Das Verb to be", "Mit «I» heisst es «I am», das bedeutet ich bin."],
  ["Zusammenfassung", "Zum Begrüssen sagst du «Hello», in der Mehrzahl «cats»."]];
const base = sampleLesson();
const EN_LESSON = { ...base, id: "en", title: "Erste Schritte in Englisch", topic: "Englisch lernen", audience: "kids", next: [], cards: CARDS,
  steps: TEXTS.map(([title, text], i) => ({ ...base.steps[0], title, lines: [{ ...base.steps[0].lines[0], text }, base.steps[0].lines[1]], id: i })) };
const at = (seen, more = {}) => ({ en: { seen, lastVisit: "2026-12-24T20:00:00.000Z", cards: {}, ...more } });
const asked = (p) => picoRound([EN_LESSON], p, NOW(), "12-18").map((x) => x.card);

test("Schritt einer Karte: Wortlaut der Antwort, nicht das Gesamtbild und nicht die Zusammenfassung; sonst -1", () => {
  assert.deepEqual(CARDS.map((c) => cardStep(EN_LESSON, c)), [1, 1, 2, 2, 3, 4, -1]);
  assert.equal(cardStep({ steps: [{ title: "A", lines: ["Der Mond kreist um die Erde"] }] }, C("Was kreist?", "Der Mond", "de")), 0, "nur im Gesamtbild: dort");
  const long = { steps: [{ title: "A" }, { title: "B", lines: [{ text: "Die Raupe verwandelt sich in einer Puppe zum Schmetterling." }] }] };
  assert.equal(cardStep(long, C("Was macht sie?", "Sie verwandelt sich in der Puppe zu einem Schmetterling.", "de")), 1, "ganze Sätze nach ihren Wörtern");
  assert.equal(cardStep(long, C("Was macht sie?", "Sie verwandelt Blätter in Honig und Wachs.", "de")), -1);
  for (const l of [null, {}, { steps: "x" }, { steps: [null, 3, {}] }]) assert.equal(cardStep(l, HELLO), -1);
});

test("Runde: nur Gesehenes; schon Gefragtes bleibt; ohne Treffer erst nach der ganzen Lektion", () => {
  assert.deepEqual(asked(at([0])), [], "die Lage der ersten echten Runde: nur Schritt 1 gesehen");
  assert.deepEqual(new Set(asked(at([0, 1]))), new Set([HELLO, MORNING]));
  assert.deepEqual(new Set(asked(at([0, 1, 2, 3, 4]))), new Set([HELLO, MORNING, APPLE, DOG, CATS, ICH]), "«ten years old» steht in keinem Schritt");
  assert.equal(asked(at([0, 1, 2, 3, 4, 5])).length, 7);
  assert.ok(asked(at([0, 1, 2, 3, 4, 5])).includes(TEN));
  assert.deepEqual(asked(at([0], { cards: { [cardKey(CATS)]: { box: 1, due: "2026-12-24T08:00:00.000Z" } } })), [CATS]);
  assert.equal(waitingLesson([EN_LESSON], at([0]), NOW())?.id, "en");
  assert.equal(waitingLesson([EN_LESSON], at([0, 1, 2, 3, 4, 5]), NOW()), null);
  assert.equal(waitingLesson([EN_LESSON], {}, NOW()), null, "nicht angefangen");
});

test("«Das kam in Schritt …»: nur gesehene Schritte, und nie, wenn der Titel die Antwort verrät", () => {
  assert.deepEqual(shownWhere(EN_LESSON, HELLO, [0, 1]), { no: 2, title: "Begrüssen auf Englisch" });
  assert.equal(shownWhere(EN_LESSON, HELLO, [0]), null);
  assert.equal(shownWhere(EN_LESSON, TEN, [0, 1, 2, 3, 4, 5]), null);
  const tell = { ...EN_LESSON, steps: EN_LESSON.steps.map((s, i) => (i === 1 ? { ...s, title: "Hello und Goodbye" } : s)) };
  assert.equal(shownWhere(tell, HELLO, [0, 1]), null);
});

test("Tipp: gleiche Frageform, Sprache und Länge; sonst rät Pico nicht", () => {
  const tip = (card, may, rnd = () => 0) => likelyGuess({ card }, EN_LESSON, may, rnd)?.text ?? null;
  assert.equal(tip(MORNING), "Hello");
  assert.equal(tip(HELLO), "Good morning");
  assert.equal(tip(HELLO, undefined, () => 0.999999), "Good morning", "«I am ten years old.» ist zu lang");
  assert.equal(tip(MORNING, (c) => c !== HELLO), null, "nur, was das Kind gesehen hat");
  for (const c of [APPLE, DOG, CATS, ICH]) assert.equal(tip(c), null, c.front.text);
  assert.equal(likelyGuess({ card: HELLO }, null), null);
});

async function boot(seen, { settings = {}, lesson = EN_LESSON } = {}) {
  const db = fakeDb();
  db.data.set("lessons/en", lesson);
  db.data.set("progress/en", { lessonId: "en", seen, lastVisit: "2026-12-24T20:00:00.000Z" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", kidsOn: true, purpose: "kids", kidsAge: "9-12", kidsMoved: true, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#pico-say")?.textContent);
  return { win, db, $, $$: (s) => [...win.document.querySelectorAll(s)] };
}
const kidCards = (db) => db.data.get("progress/en").kidsCards ?? {};

test("App: nur Schritt 1 gesehen – keine Frage, sondern «Lektion weiter ansehen», nur einmal angeboten", async () => {
  const { win, db, $ } = await boot([0]);
  await waitFor(() => $('[data-act="pico-watch"]'));
  assert.match($("#pico-say").textContent, /noch nicht alles gezeigt/);
  assert.equal($("#pico-unseen").textContent, "Gesehen: 1 von 6 Schritten · Erste Schritte in Englisch");
  assert.equal($('[data-act="pico-continue"]'), null, "nicht nochmals in den Vorschlägen");
  assert.equal($(".pico-done"), null);
  assert.deepEqual(askedToday(db.data.get("settings/main"), NOW()), [], "zählt nicht zur Grenze des Tages");
  $('[data-act="pico-watch"]').click();
  await waitFor(() => win.location.hash === "#lektion");
  for (const [age, literal, re] of [["9-12", true, /Danach kommen Fragen/], ["12-18", false, /fragt dich der Spiegel/]]) {
    const o = await boot([0], { settings: { kidsAge: age, kidsLiteral: literal } });
    await waitFor(() => o.$('[data-act="pico-watch"]'));
    assert.match(o.$("#pico-say").textContent, re);
  }
});

// Zwei Karten derselben Form: die zweite Frage ist sicher eine, bei der Pico rät
const guessed = async () => {
  const o = await boot([0, 1], { lesson: { ...EN_LESSON, cards: [HELLO, MORNING] } }), { $ } = o;
  await waitFor(() => $('[data-act="pico-explain"]'));
  assert.equal($("#pico-where").textContent, "Das kam in Schritt 2: Begrüssen auf Englisch");
  $('[data-act="pico-explain"]').click(); $('[data-act="pico-yes"]').click(); $('[data-act="pico-next"]').click();
  assert.ok($('[data-act="pico-disagree"]'), "Pico rät");
  assert.equal($("#pico-where"), null);
  const card = [HELLO, MORNING].find((c) => c.front.text === $("#pico-say .pico-question").textContent);
  return { ...o, card };
};

test("App: «Stimmt nicht» – das Kind erinnert sich selbst, vergleicht, und erst dann zählt die Antwort", async () => {
  for (const [act, box] of [["pico-yes", 1], ["pico-notyet", 0]]) {
    const { win, db, $, card } = await guessed();
    $('[data-act="pico-disagree"]').click();
    assert.match($("#pico-say").textContent, /Gut aufgepasst/);
    assert.equal($("#pico-say .pico-question").textContent, card.front.text, "die Frage bleibt stehen");
    assert.equal($(".pico-solution"), null, "die Lösung steht noch nicht da");
    assert.ok($("#pico-explain"));
    assert.equal(win.document.activeElement, $('[data-act="pico-explain"]'));
    assert.equal(Object.keys(kidCards(db)).length <= 1, true, "noch nicht bewertet");
    $('[data-act="pico-explain"]').click();
    assert.equal($(".pico-solution").textContent, `Richtig ist: ${card.back.text}`);
    assert.match($("#pico-say").textContent, /verbessert/);
    assert.equal(win.document.activeElement, $('[data-act="pico-yes"]'));
    $(`[data-act="${act}"]`).click();
    await waitFor(() => kidCards(db)[cardKey(card)]?.box === box);
    await waitFor(() => askedToday(db.data.get("settings/main"), NOW()).length === 2);
    assert.equal(win.document.activeElement, $('[data-act="pico-next"]'));
  }
});

test("App: «Stimmt» heisst nicht gewusst", async () => {
  const { db, $, card } = await guessed();
  $('[data-act="pico-agree"]').click();
  assert.equal($(".pico-solution").textContent, `Richtig ist: ${card.back.text}`);
  await waitFor(() => kidCards(db)[cardKey(card)]?.box === 0);
});

test("App: ohne naheliegenden Tipp ist die zweite Frage eine gewöhnliche", async () => {
  const { $ } = await boot([0, 1, 2, 3, 4], { lesson: { ...EN_LESSON, cards: [CATS, ICH] } });
  await waitFor(() => $('[data-act="pico-explain"]'));
  $('[data-act="pico-explain"]').click(); $('[data-act="pico-yes"]').click(); $('[data-act="pico-next"]').click();
  assert.equal($('[data-act="pico-disagree"]'), null);
  assert.ok($('[data-act="pico-explain"]'));
});

test("shownFilter: fehlende Lektion und kaputter Fortschritt werfen nicht", () => {
  const f = shownFilter([EN_LESSON], { en: { seen: "x" } });
  assert.equal(f({ lessonId: "en", key: "c_00000000", card: HELLO }), false);
  assert.equal(f({ lessonId: "weg", key: "c_00000000", card: HELLO }), true, "ohne Schritte nichts anzusehen");
});

test("Englisch: alle neuen Texte übersetzt", () => {
  const list = [". Stimmt das?", "Hattest du es richtig?", "Lektion weiter ansehen", "Das kam in Schritt 3:", "Gesehen: 1 von 8 Schritten ·", "Deine Antwort für Pico (freiwillig)",
    "Gut aufgepasst, das war falsch. Weisst du, wie es richtig heisst?", "Du hast mir noch nicht alles gezeigt. Schau mit mir weiter, dann frage ich dich danach.",
    "Du hast diese Lektion noch nicht ganz gesehen. Sieh dir die nächsten Schritte an. Danach kommen Fragen dazu.",
    "Du hast diese Lektion noch nicht ganz gesehen. Schau weiter, danach fragt dich der Spiegel ab."];
  const doc = makeDom("<!DOCTYPE html><body><div></div></body>").document, r = doc.querySelector("div");
  r.append(...list.map((t) => Object.assign(doc.createElement("p"), { textContent: t })));
  createTranslator(r, EN, EN_PATTERNS).enable();
  assert.deepEqual([...r.children].map((p) => p.textContent).filter((t) => list.includes(t)), []);
});
