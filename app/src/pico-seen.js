// Pico fragt nur, was das Kind gesehen hat, und rät nur Naheliegendes (Entscheid Guy, 24.12.2026, nach der Auswertung der ersten echten Runde).
// Karten tragen keinen Verweis auf ihren Schritt; er wird aus dem Text bestimmt. Im Zweifel fragt Pico später, nie zu früh. Ohne KI, ohne Speichern.
import { MAX_STEPS } from "./schema.js";
import { stepCount, seenSteps } from "./step-count.js";
import { mixedDue } from "./mixed.js";

const textOf = (s) => String((s && typeof s === "object" ? s.text : s) ?? "").trim();
// Nur Buchstaben und Ziffern, mit Rand: so trifft « cat » nicht «cats»
const flat = (v) => ` ${String(v ?? "").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
const wordsOf = (v, min = 4) => [...new Set(flat(v).trim().split(" ").filter((w) => w.length >= min))];

// Was in einem Schritt zu lesen und zu hören ist. Dieselbe Folge wie in der Ansicht (step-count.js): «gesehen» zählt darin.
function stepTexts(lesson) {
  const steps = (Array.isArray(lesson?.steps) ? lesson.steps : []).filter((s) => s && typeof s === "object" && !Array.isArray(s)).slice(0, MAX_STEPS);
  return steps.map((s) => stepText([s.title, ...(Array.isArray(s.lines) ? s.lines : []).map(textOf),
    ...(Array.isArray(s.scene?.elements) ? s.scene.elements : []).flatMap((e) => [e?.label, e?.sub, textOf(e)])].join(" · ")));
}
// Text und Wortmenge eines Schritts: Wörter werden nachgeschlagen, nicht im ganzen Text gesucht (dreizehnte Prüfung, A-3)
function stepText(v) { const text = flat(v); return { text, words: new Set(text.trim().split(" ")) }; }

// In welchem Schritt (ab 0) die Antwort einer Karte vorkommt, oder -1. Das Gesamtbild (Schritt 0) nennt vieles nur kurz: es zählt nur,
// wenn die Antwort sonst nirgends steht. Zuerst der genaue Wortlaut, sonst (ganze Sätze) mindestens zwei Drittel der längeren Wörter.
export function cardStep(lesson, card, texts = stepTexts(lesson)) {
  const answer = flat(textOf(card?.back)), about = wordsOf(textOf(card?.front)), long = wordsOf(textOf(card?.back));
  if (!answer.trim()) return -1;
  const share = (words, t) => words.filter((w) => t.words.has(w)).length;
  const exact = texts.map((t, i) => (t.text.includes(answer) ? i : -1)).filter((i) => i >= 0);
  const near = long.length < 3 ? [] : texts.map((t, i) => (share(long, t) * 3 >= long.length * 2 ? i : -1)).filter((i) => i >= 0);
  const hits = exact.length ? exact : near, later = hits.filter((i) => i > 0);
  // Kurze Antworten («Drei») stehen oft an mehreren Orten: zuerst der Schritt, der auch ein Wort der Frage nennt
  return later.find((i) => share(about, texts[i]) > 0) ?? later[0] ?? hits[0] ?? -1;
}

// Darf Pico nach dieser Karte fragen? Schon einmal gefragte bleiben (sie sollen nicht verschwinden, wenn die Lektion neu geschrieben wird).
// Steht die Antwort in keinem Schritt, erst nach der ganzen Lektion. Eine Lektion ohne Schritte hat nichts anzusehen.
export function shownFilter(lessons, progress) {
  const byId = new Map((lessons ?? []).map((l) => [l.id, l])), memo = new Map();
  const of = (id) => {
    if (!memo.has(id)) {
      const l = byId.get(id), seen = progress?.[id]?.seen, total = stepCount(l);
      memo.set(id, { l, all: seenSteps(l, seen) >= total, seen: new Set(Array.isArray(seen) ? seen : []), texts: stepTexts(l) });
    }
    return memo.get(id);
  };
  return ({ lessonId, key, card }) => {
    if (progress?.[lessonId]?.cards?.[key]) return true;
    const s = of(lessonId);
    return s.all || s.seen.has(cardStep(s.l, card, s.texts));
  };
}

// Die angefangene Lektion, die noch Fragen hätte, deren Schritte das Kind aber nicht gesehen hat (zuletzt besuchte zuerst), oder null.
// shown: der Filter der Runde, wenn er schon gebaut ist
export function waitingLesson(lessons, progress, now, shown = shownFilter(lessons, progress)) {
  const ids = new Set(mixedDue(lessons, progress, now).filter((x) => !shown(x)).map((x) => x.lessonId));
  const visit = (l) => String(progress?.[l.id]?.lastVisit ?? "");
  return (lessons ?? []).filter((l) => ids.has(l.id)).sort((a, b) => visit(b).localeCompare(visit(a)))[0] ?? null;
}

// Für «Das kam in Schritt 3: …»: Nummer und Titel, wenn der Schritt gesehen ist und sein Titel die Antwort nicht verrät. Sonst null.
export function shownWhere(lesson, card, seen) {
  const i = cardStep(lesson, card), step = i < 0 ? null : lesson.steps.filter((s) => s && typeof s === "object" && !Array.isArray(s))[i];
  const title = String(step?.title ?? "").trim(), answer = textOf(card?.back);
  if (!title || step.branch || !(seen ?? []).includes(i) || lesson.steps.slice(0, i).some((s) => s?.branch)) return null;
  const words = wordsOf(answer, 3);
  return flat(title).includes(flat(answer)) || words.some((w) => flat(title).includes(` ${w} `)) ? null : { no: i + 1, title };
}

// Picos falscher Tipp (9–12): die Antwort einer anderen Karte derselben Lektion, die auf dieselbe Art gefragt wird, in derselben Sprache steht
// und ähnlich lang ist. Gibt es keine, rät Pico nicht. may: nur, was das Kind schon gesehen hat.
const ASK = new Set(["was", "wer", "wo", "wann", "warum", "wozu", "what", "who", "where", "when", "why"]);
const frame = (front) => {
  const t = textOf(front), open = t.replace(/«[^»]*»|“[^”]*”|"[^"]*"/gu, " … ");
  if (open !== t) return `=${flat(open)}`;
  const w = flat(t).trim().split(" ");
  return ASK.has(w[0]) ? w[0] : w.slice(0, 2).join(" ");
};
const langOf = (s) => (s && typeof s === "object" && s.language === "en" ? "en" : "de");
const count = (s) => flat(textOf(s)).trim().split(" ").length;
export function likelyGuess(item, lesson, may = () => true, rnd = Math.random) {
  const right = item?.card?.back, asked = flat(textOf(item?.card?.front)), form = frame(item?.card?.front), n = count(right);
  const fits = (Array.isArray(lesson?.cards) ? lesson.cards : []).filter((c) => {
    const t = textOf(c?.back), m = count(c?.back);
    if (!t || flat(t) === flat(textOf(right)) || langOf(c.back) !== langOf(right) || frame(c.front) !== form || !may(c)) return false;
    if (Math.abs(m - n) > Math.max(1, n / 2)) return false;
    // Ein Tipp, der ein Wort seiner eigenen oder dieser Frage wiederholt («a dog» zu «Wort: apple»), fällt sofort auf
    return !wordsOf(t, 3).some((w) => asked.includes(` ${w} `) || flat(textOf(c.front)).includes(` ${w} `));
  });
  return fits.length ? fits[Math.min(fits.length - 1, Math.floor(rnd() * fits.length))].back : null;
}
