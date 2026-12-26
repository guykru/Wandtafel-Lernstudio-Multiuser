// Freies Üben im Kindermodus (25.12.2026): Quiz und Karten aus dem, was das Kind gesehen hat. Regeln ohne Oberfläche.
// Nichts davon zählt zu Picos Fragen des Tages, nichts wird gespeichert.
import { roundSize, cleanAge } from "./pico.js";
import { shownFilter } from "./pico-seen.js";
import { stepCount, seenSteps } from "./step-count.js";
import { cardKey } from "./review.js";
import { artFor } from "./kids-art.js";
import { orderFits } from "./kids-order.js";

const textOf = (s) => String((s && typeof s === "object" ? s.text : s) ?? "").trim();
const langOf = (s) => (s && typeof s === "object" && s.language === "en" ? "en" : "de");
const flat = (v) => ` ${textOf(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
const shuffle = (list, rnd) => list.map((x) => ({ x, r: rnd() })).sort((a, b) => a.r - b.r).map((e) => e.x);

export const seenAll = (lesson, progress) => stepCount(lesson) > 0 && seenSteps(lesson, progress?.[lesson.id]?.seen) >= stepCount(lesson);

// Die Karten einer Lektion, die das Kind schon kennt (gesehen oder schon gefragt), jede Frage einmal
export function playCards(lesson, progress) {
  const may = shownFilter([lesson], progress), have = new Set();
  return (Array.isArray(lesson?.cards) ? lesson.cards : []).filter((card) => {
    const key = cardKey(card);
    if (!textOf(card?.front) || !textOf(card?.back) || have.has(key) || !may({ lessonId: lesson.id, key, card })) return false;
    have.add(key);
    return true;
  });
}

// Falsche Antworten aus den anderen Karten: gleiche Sprache, ähnlich lang zuerst. Eine, die in der richtigen steckt (oder umgekehrt),
// könnte auch stimmen und fällt weg. known: Karten, die das Kind kennt; nur wenn sie nicht reichen, kommen andere dazu (Prüfung PR 311, B-10).
function optionsFor(card, cards, known, n, rnd) {
  const right = card.back, own = flat(right), size = textOf(right).length, have = new Set([own]), wrong = [];
  const near = (list) => shuffle(list.map((c) => c?.back), rnd).filter((b) => own.trim() && flat(b).trim() && langOf(b) === langOf(right))
    .sort((a, b) => Math.abs(textOf(a).length - size) - Math.abs(textOf(b).length - size));
  for (const b of [...near(known), ...near(cards)]) {
    const t = flat(b);
    if (wrong.length >= n - 1 || have.has(t) || t.includes(own) || own.includes(t)) continue;
    have.add(t);
    wrong.push(b);
  }
  return wrong.length ? shuffle([{ side: right, right: true }, ...wrong.map((side) => ({ side, right: false }))], rnd) : null;
}

// Fragen und Reihenfolge der KI gelten für genau eine Fassung der Lektion und eine Altersgruppe
export const playSig = (settings, signature) => `${cleanAge(settings?.kidsAge)}|${signature}`;
export const quizReady = (extras, sig) => !!sig && !!extras?.kids?.quiz.length && extras.kids.sig === sig;

// Das Quiz: Fragen der KI, sobald die ganze Lektion gesehen ist (sie fragen nach allem); sonst Fragen aus den bekannten Karten.
export function quizFor(lesson, progress, extras, { age, short = false, sig = "", rnd = Math.random } = {}) {
  const n = age === "6-8" ? 3 : 4, max = roundSize(age, short);
  if (seenAll(lesson, progress) && quizReady(extras, sig)) {
    const side = (text) => ({ text, language: lesson.language === "en" ? "en" : "de" });
    return shuffle(extras.kids.quiz, rnd).slice(0, max).map((x) => {
      const wrong = shuffle(x.options.filter((_, i) => i !== x.correct), rnd).slice(0, n - 1);
      return { q: side(x.q), why: x.why, options: shuffle([{ side: side(x.options[x.correct]), right: true },
        ...wrong.map((t) => ({ side: side(t), right: false }))], rnd) };
    });
  }
  const known = playCards(lesson, progress);
  return shuffle(known, rnd).map((c) => ({ q: c.front, why: "", options: optionsFor(c, lesson.cards, known, n, rnd) }))
    .filter((x) => x.options).slice(0, max);
}

// Die Reihenfolge zum Legen, oder null: erst nach der ganzen Lektion und nur zur selben Fassung
export function orderFor(lesson, progress, extras, sig = "") {
  const o = extras?.kids?.order;
  return o && !!sig && extras.kids.sig === sig && seenAll(lesson, progress) && orderFits(lesson, o) ? o : null;
}

// Gemischt, aber nie schon richtig
export function mixed(list, rnd = Math.random) {
  const out = shuffle(list, rnd);
  return out.every((x, i) => x === list[i]) ? [...out.slice(1), out[0]] : out;
}

// Bilder für die Stücke: nur, wenn jedes ein eigenes hat (sonst Text ohne Bild)
export function artTopics(items) {
  const keys = items.map(artFor);
  return keys.every(Boolean) && new Set(keys).size === keys.length ? keys : null;
}
