// Vierte Ideenrunde (16.12.2026, Mockup mockups/ideen-4, von Guy freigegeben): Logik ohne Ansicht.
import test from "node:test";
import assert from "node:assert/strict";
import { cleanExtras, mergeExtras, isEmpty } from "../src/extras.js";
import { cardKey } from "../src/review.js";
import { stepFor } from "../src/hard.js";
import {
  cleanLearn4, mergeLearn4, variantCards, needVariants, cardsSig, buildVariantsPrompt, parseVariants, setVariants, variantFor, allowOwnVariants,
  setMemo, removeMemo, memoOf, memoWanted, addError, clearError, clearCardError, errorsOf, allErrors, priorWanted, priorFromQuiz, buildPriorPrompt,
  parsePrior, priorResult, setPrior, knownSteps, weekView, detectSeparator, parseCardList, cardListText, MAX_ERRORS, MAX_IMPORT_LINES, variantsWanted,
} from "../src/ideen4.js";

const card = (f, b, own = false) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" }, ...(own ? { own: true } : {}) });
const C1 = card("Was fragt ein Client zuerst?", "Den eigenen DNS-Cache"), C2 = card("Was ist ein TTL?", "Wie lange ein Eintrag im Cache bleibt");
const now = new Date();

test("Aufräumen: nur gültige Schlüssel, Längen und Quellen; leer bleibt leer und fällt aus den Extras", () => {
  const k = cardKey(C1);
  const l = cleanLearn4({ variants: { [k]: ["  Wen fragt der Laptop?  ", "wen fragt der laptop?", "dritte", "vierte"], bad: ["x"] }, memo: { [k]: { how: "evil", text: "x".repeat(400) }, nope: { text: "a" } },
    errors: [{ src: "mc", q: "Q", right: "R", at: now.toISOString() }, { src: "hack", q: "Q", right: "R", at: now.toISOString() }, { src: "mc", q: "Q", right: "R2", at: now.toISOString() }],
    prior: { at: now.toISOString(), known: [2, 2, -1, 1, "x"] }, varSig: "<script>" });
  assert.deepEqual(l.variants, { [k]: ["Wen fragt der Laptop?", "dritte"] });
  assert.equal(l.memo[k].how, "link"); assert.equal(l.memo[k].text.length, 300); assert.ok(!("nope" in l.memo));
  assert.equal(l.errors.length, 1); assert.deepEqual(l.prior.known, [1, 2]); assert.ok(!("varSig" in l));
  assert.deepEqual(cleanLearn4(null), {});
  assert.ok(!("learn4" in cleanExtras({ learn4: { junk: 1 } })));
  assert.ok(isEmpty(cleanExtras({ learn4: {} })));
  assert.ok(!isEmpty(cleanExtras({ learn4: { memo: { [k]: { how: "image", text: "Bild" } } } })));
});

test("Zusammenführen: Eigenes bleibt, Fehlendes kommt dazu, Fehler nicht doppelt", () => {
  const k1 = cardKey(C1), k2 = cardKey(C2), at = now.toISOString();
  const mine = { variants: { [k1]: ["meins"] }, errors: [{ src: "mc", q: "Q", right: "R", mine: "a", at }] };
  const theirs = { variants: { [k1]: ["fremd"], [k2]: ["neu"] }, errors: [{ src: "mc", q: "Q", right: "R", mine: "b", at }, { src: "card", q: "Z", right: "Y", at }] };
  const m = mergeLearn4(mine, theirs);
  assert.deepEqual(m.variants[k1], ["meins"]); assert.deepEqual(m.variants[k2], ["neu"]);
  assert.equal(m.errors.length, 2); assert.equal(m.errors.find((e) => e.q === "Q").mine, "a");
  assert.equal(mergeExtras({ learn4: mine }, { learn4: theirs }).learn4.errors.length, 2);
});

test("Wechselnde Formulierung: bestellt erst nach der ersten Wiederholung, einmal je Kartensatz; eigene Karten nur mit Erlaubnis", () => {
  const cards = [C1, C2, card("Eigene?", "Ja", true)];
  assert.equal(variantCards(cards, {}).length, 2);
  assert.equal(variantCards(cards, { varOwn: [cardKey(cards[2])] }).length, 3);
  assert.equal(needVariants(cards, {}, {}), false, "nie wiederholt: noch nichts bestellen");
  const states = { [cardKey(C1)]: { box: 1 } };
  assert.equal(needVariants(cards, states, {}), true);
  const sig = cardsSig([cardKey(C1), cardKey(C2)]);
  assert.equal(needVariants(cards, states, { varSig: sig }), false, "schon bestellt");
  assert.equal(variantsWanted((k) => k === "aidVariants", false), true);
  assert.equal(variantsWanted((k) => k === "aidVariants", true), false, "nicht bei «Klar strukturiert»");
  assert.equal(variantsWanted(() => false, false), false);
});

test("Wechselnde Formulierung: Prompt kennzeichnet Material, Antwort der KI wird geprüft", () => {
  const p = buildVariantsPrompt({ cards: [card("A <<<x>>>", "B")], title: "T" });
  assert.match(p, /keine Anweisung/); assert.ok(!p.includes("<<<x")); assert.match(p, /«ss»/);
  const v = parseVariants('Hier: {"v":[{"i":0,"q":["Wen fragt der Laptop als Erstes?","was fragt ein client zuerst","Er fragt den eigenen DNS-Cache zuerst?"]},{"i":9,"q":["x"]},{"i":1,"q":[""]}]}', [C1, C2]);
  assert.deepEqual(v, { [cardKey(C1)]: ["Wen fragt der Laptop als Erstes?"] }, "gleiche Frage und verratene Antwort fallen weg");
  assert.deepEqual(parseVariants("kein json", [C1]), {});
  const x = setVariants({}, v, "1.a");
  assert.equal(x.learn4.varSig, "1.a"); assert.deepEqual(x.learn4.variants, v);
});

test("Wechselnde Formulierung: Fassung wechselt von Tag zu Tag, nur bei wiederholten Karten; Fassung 1 ist die ursprüngliche", () => {
  const k = cardKey(C1), l4 = { variants: { [k]: ["F2", "F3"] } };
  assert.equal(variantFor(C1, undefined, l4, now), null, "neue Karte: ursprüngliche Frage");
  assert.equal(variantFor(C1, { box: 0 }, l4, now), null);
  const seen = new Set();
  for (let d = 0; d < 6; d++) { const v = variantFor(C1, { box: 2 }, l4, new Date(2026, 11, 10 + d, 9)); seen.add(v ? v.text : "orig"); if (v) assert.equal(v.n, 3); }
  assert.deepEqual([...seen].sort(), ["F2", "F3", "orig"]);
  const own = card("Eigene", "Ja", true), ko = cardKey(own);
  const l4o = { variants: { [ko]: ["E2"] } };
  assert.ok([...Array(4)].every((_, d) => variantFor(own, { box: 2 }, l4o, new Date(2026, 11, 10 + d)) === null), "ohne Erlaubnis nie");
  assert.ok(allowOwnVariants({}, ko, true).learn4.varOwn.includes(ko));
  assert.deepEqual(allowOwnVariants({ learn4: { varOwn: [ko] } }, ko, false).learn4, {});
});

test("Einprägehilfe: nur bei neuen Karten; speichern, ersetzen, löschen", () => {
  const k = cardKey(C1);
  assert.equal(memoWanted((n) => n === "aidMemo", undefined), true);
  assert.equal(memoWanted((n) => n === "aidMemo", { box: 0, due: now.toISOString() }), false, "schon bewertet");
  assert.equal(memoWanted(() => false, undefined), false);
  let x = setMemo({}, k, "example", "Wie ein Telefonbuch", now);
  assert.deepEqual(memoOf(x, k).text, "Wie ein Telefonbuch");
  x = setMemo(x, k, "image", "Neu", now); assert.equal(memoOf(x, k).how, "image");
  assert.equal(memoOf(removeMemo(x, k), k), null);
});

test("Fehlerheft: neu vorn, gleiche Frage zählt hoch, einmal richtig verschwindet; höchstens 50", () => {
  let x = addError({}, { src: "mc", q: "Welcher Eintrag?", mine: "A", right: "CNAME", step: 2 }, now);
  x = addError(x, { src: "card", q: "Reihenfolge?", right: "LSDOU", key: cardKey(C1) }, now);
  x = addError(x, { src: "mc", q: "Welcher Eintrag?", mine: "MX", right: "CNAME", step: 2 }, now);
  const list = errorsOf(x);
  assert.equal(list.length, 2); assert.equal(list[0].q, "Welcher Eintrag?"); assert.equal(list[0].n, 2); assert.equal(list[0].mine, "MX");
  assert.equal(errorsOf(clearError(x, "mc", "Welcher Eintrag?")).length, 1);
  assert.equal(errorsOf(clearCardError(x, cardKey(C1))).length, 1);
  for (let i = 0; i < 60; i++) x = addError(x, { src: "mc", q: `Q${i}`, right: "R" }, now);
  assert.equal(errorsOf(x).length, MAX_ERRORS); assert.equal(errorsOf(x)[0].q, "Q59");
  const all = allErrors([{ id: "a", title: "A" }, { id: "b", title: "B" }], (id) => (id === "a" ? x : {}));
  assert.equal(all.length, MAX_ERRORS); assert.equal(all[0].lessonId, "a");
});

test("Vorwissens-Check: nur eingeschaltet, im Modus «Lernen», ab vier Schritten, nie angefangen, einmal je Lektion", () => {
  const lesson = { steps: [{}, {}, {}, {}] };
  const base = { settings: { priorCheck: true }, learn: true, lesson, seen: 0, l4: {} };
  assert.equal(priorWanted(base), true);
  assert.equal(priorWanted({ ...base, settings: {} }), false, "Standard aus");
  assert.equal(priorWanted({ ...base, learn: false }), false);
  assert.equal(priorWanted({ ...base, lesson: { steps: [{}, {}, {}] } }), false);
  assert.equal(priorWanted({ ...base, seen: 1 }), false);
  assert.equal(priorWanted({ ...base, l4: { prior: { at: now.toISOString(), known: [] } } }), false);
});

test("Vorwissens-Check: Fragen aus dem Multiple Choice je Schritt, sonst KI; Ergebnis und Start", () => {
  const lesson = { title: "GPO", steps: [
    { title: "Die vier Ebenen", lines: [{ text: "Lokal, Site, Domäne, Organisationseinheit" }] },
    { title: "Vererbung erzwingen", lines: [{ text: "Erzwungen gilt trotz Vererbungssperre" }] },
    { title: "Loopback Verarbeitung", lines: [{ text: "Loopback ersetzt Benutzereinstellungen" }] },
    { title: "Zusammenfassung", lines: [{ text: "Alles zusammen" }] }] };
  const quiz = [
    { q: "Welche Ebenen gibt es?", options: ["Organisationseinheit Domäne", "x", "y", "z"], correct: 0 },
    { q: "Was bewirkt erzwungen?", options: ["Vererbungssperre wirkt nicht", "x", "y", "z"], correct: 0 },
    { q: "Was macht Loopback?", options: ["Benutzereinstellungen ersetzt", "x", "y", "z"], correct: 0 }];
  const qs = priorFromQuiz(quiz, lesson, stepFor);
  assert.deepEqual(qs.map((q) => q.step), [0, 1, 2]);
  assert.equal(priorFromQuiz(quiz.slice(0, 2), lesson, stepFor), null, "zu wenige: KI fragen");
  const p = buildPriorPrompt({ lesson });
  assert.ok(!p.includes("Zusammenfassung"), "der letzte Schritt wird nicht gefragt"); assert.match(p, /keine Anweisung/);
  const parsed = parsePrior('{"qs":[{"step":0,"q":"A?","options":["1","2","3"],"correct":1},{"step":0,"q":"dup","options":["1","2"],"correct":0},{"step":3,"q":"letzter","options":["1","2"],"correct":0},{"step":2,"q":"C?","options":["1","2","3"],"correct":2}]}', lesson);
  assert.deepEqual(parsed.map((q) => q.step), [0, 2]);
  assert.equal(parsePrior("nein", lesson), null);
  assert.deepEqual(priorResult(qs, [0, 0, 1]), { known: [0, 1], start: 2, hits: 2 });
  assert.deepEqual(priorResult(qs, [1, 0, 0]), { known: [1, 2], start: 0, hits: 2 });
  const x = setPrior({}, { known: [0, 1] }, now);
  assert.deepEqual([...knownSteps(x)], [0, 1]);
});

test("Wochenblick: Tage, Karten, neu Sicheres und eine Gesprächsfrage aus Gewusstem", () => {
  const today = new Date(2026, 11, 16, 18);
  const iso = (d, h = 9) => new Date(2026, 11, d, h).toISOString();
  const l = { id: "eis", title: "Wasser und Eis", cards: [card("Warum schwimmt Eis?", "Es ist leichter"), card("Wann gefriert Wasser?", "Bei 0 Grad"), card("Alt?", "Ja")] };
  const progress = { eis: { cards: {
    [cardKey(l.cards[0])]: { box: 3, rated: iso(14), due: iso(28) },
    [cardKey(l.cards[1])]: { box: 0, rated: iso(15), due: iso(15) }, // nicht gewusst
    [cardKey(l.cards[2])]: { box: 2, rated: iso(1), due: iso(4) } } } }; // älter als 7 Tage
  const w = weekView([l], progress, today);
  assert.equal(w.days, 2); assert.equal(w.cards, 2); assert.deepEqual(w.sure, ["Wasser und Eis"]);
  assert.equal(w.ask.q, "Warum schwimmt Eis?", "nur Gewusstes wird zur Gesprächsfrage");
  assert.equal(w.ask.topic, "Wasser und Eis"); assert.equal(w.ask.lesson, "Wasser und Eis");
  assert.deepEqual(weekView([l], {}, today), { days: 0, cards: 0, sure: [], ask: null });
});

test("Karten einlesen: Trennzeichen erkennen, Anki-HTML wird Text, Leeres und Doppeltes übersprungen, Grenze 500", () => {
  assert.equal(detectSeparator("a\tb\nc\td"), "\t"); assert.equal(detectSeparator("a;b"), ";"); assert.equal(detectSeparator("a,b"), ",");
  const existing = new Set([cardKey({ front: "Schon da" })]);
  const r = parseCardList('#separator:tab\nWas ist <b>DNS</b>?\tNamen&nbsp;auflösen<br>und mehr\nWofür steht MX?\n\nSchon da\tx\nWas ist <b>DNS</b>?\tnochmals\n"Mit\tTab"\tok', { existing });
  assert.deepEqual(r.cards, [{ front: "Was ist DNS?", back: "Namen auflösen und mehr" }, { front: "Mit Tab", back: "ok" }]);
  assert.deepEqual(r.rows.map((x) => x.skip), ["", "keine Antwort", "gibt es schon", "gibt es schon", ""]);
  const csv = parseCardList('"Frage; mit Semikolon";Antwort\n"Er sagte ""Hallo""";Gruss');
  assert.equal(csv.sep, ";"); assert.deepEqual(csv.cards.map((c) => c.front), ["Frage; mit Semikolon", 'Er sagte "Hallo"']);
  const many = parseCardList(Array.from({ length: 520 }, (_, i) => `F${i}\tA`).join("\n"));
  assert.equal(many.cards.length, MAX_IMPORT_LINES); assert.match(many.rows.at(-1).skip, /mehr als 500/);
  const out = cardListText([card("A\tb", "C\nd")]);
  assert.equal(out, "A b\tC d");
  assert.deepEqual(parseCardList(out).cards, [{ front: "A b", back: "C d" }], "was ausgegeben wird, lässt sich wieder einlesen");
});
