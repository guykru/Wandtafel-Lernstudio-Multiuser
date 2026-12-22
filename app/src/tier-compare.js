// Vierte Ideenrunde, Idee 8 (16.12.2026): Blindvergleich der Modellstufen «quick» und «default» an kleinen Aufgaben.
// Nur die App kann die Stufen aufrufen, darum misst sie selbst. Gespeichert wird nur die Zählung je Aufgabe (localStorage),
// nie ein Inhalt. Das Ergebnis ist ein Vorschlag; die App stellt nichts selbst um (Umstellung erst nach Guys Ja).
import { buildMnemonicPrompt, parseMnemonic } from "./lernideen.js";
import { buildQuizPrompt, parseQuiz } from "./mc.js";
import { buildIncidentPrompt, canIncident, cleanIncident, fitIncident } from "./incident.js";
import { buildRoutePrompt, cleanRoute, routeSteps } from "./route.js";
import { parseLessonText, validateLesson } from "./schema.js";

export const COMPARE_KEY = "wandtafel-stufenvergleich";
export const PAIRS_PER_TASK = 10;
const textOf = (s) => (typeof s === "string" ? s : (s?.text ?? ""));
const pick = (list, rnd) => list[Math.floor(rnd() * list.length) % list.length];
const usable = (l) => Array.isArray(l?.steps) && l.steps.length > 0;
const langOf = (l) => (l?.language === "en" ? "en" : "de");
// Zwölfte Prüfung (A-4): Lektionen kommen roh aus der Datenbank (Task, alte Sicherung). Eine einzige mit «steps» als Text liess «Nächstes Paar»
// stumm stehen. compareLesson: bereinigte Lektion oder null (ohne Schritte als Liste, unbrauchbar); je Dokument nur einmal geprüft.
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const checked = new WeakMap();
export function compareLesson(raw) {
  if (!isObj(raw) || !Array.isArray(raw.steps)) return null;
  if (checked.has(raw)) return checked.get(raw);
  let out = null;
  try {
    const { lesson, problems } = validateLesson(raw);
    if (!problems.includes("Keine Schritte") && !problems.includes("Lektion unbrauchbar")) out = lesson;
  } catch {
    out = null;
  }
  checked.set(raw, out);
  return out;
}
// Zweite Sperre in den Aufgaben selbst: nur Lektionen mit Schritten als Liste, Karten nur als Objekte mit Vorder- und Rückseite.
const sideOk = (s) => typeof s === "string" || isObj(s);
export const fitLessons = (ls) =>
  (Array.isArray(ls) ? ls : [])
    .filter((l) => isObj(l) && Array.isArray(l.steps))
    .map((l) => ({ ...l, cards: (Array.isArray(l.cards) ? l.cards : []).filter((c) => isObj(c) && sideOk(c.front) && sideOk(c.back)) }));

// Jede Aufgabe: Name, ob sie mit den Lektionen geht, und make(lessons, rnd) → { prompt, show(text) → Zeilen | null }.
export const TASKS = [
  {
    id: "mnemonic",
    name: "Merkbild",
    fits: (ls) => ls.some((l) => (l.cards ?? []).length),
    make(ls, rnd) {
      const l = pick(
          ls.filter((x) => (x.cards ?? []).length),
          rnd,
        ),
        c = pick(l.cards, rnd);
      return {
        prompt: buildMnemonicPrompt({ front: textOf(c.front), back: textOf(c.back), title: l.title, lesson: l, language: langOf(l) }),
        show: (t) => {
          const m = parseMnemonic(t);
          return m
            ? [
                m.hint,
                `Tafel: ${m.elements
                  .map((e) => e.label ?? e.text ?? "")
                  .filter(Boolean)
                  .join(", ")}`,
              ]
            : null;
        },
      };
    },
  },
  {
    id: "quiz",
    name: "Multiple Choice",
    fits: (ls) => ls.some(usable),
    make(ls, rnd) {
      const l = pick(ls.filter(usable), rnd);
      return {
        prompt: buildQuizPrompt({ lesson: l, language: langOf(l) }),
        show: (t) => {
          const q = parseQuiz(String(t ?? ""));
          return q.length ? q.slice(0, 3).map((x) => `${x.q} – ${x.options[x.correct]}`) : null;
        },
      };
    },
  },
  {
    id: "incident",
    name: "Störfall",
    fits: (ls) => ls.some(canIncident),
    make(ls, rnd) {
      const l = pick(ls.filter(canIncident), rnd);
      return {
        prompt: buildIncidentPrompt({ lesson: l, language: langOf(l) }),
        show: (t) => {
          const i = fitIncident(cleanIncident(parseLessonText(String(t ?? ""))), l);
          return i ? [i.situation, `Ursache: ${i.cause}`, ...(i.fix ? [`Behebung: ${i.fix}`] : [])] : null;
        },
      };
    },
  },
  {
    id: "route",
    name: "Lernpfad",
    fits: (ls) => new Set(ls.map((l) => l.id)).size >= 3, // drei verschiedene Lektionen (A-4: sonst fehlte dem Weg das Ziel)
    make(ls, rnd) {
      const from = pick(ls, rnd),
        to = pick(
          ls.filter((l) => l.id !== from.id),
          rnd,
        );
      return {
        prompt: buildRoutePrompt({ lessons: ls, from: from.id, to: to.id }),
        show: (t) => {
          const r = cleanRoute(parseLessonText(String(t ?? "")), ls, from.id, to.id);
          return r ? routeSteps(r, ls).map((s) => s.text) : null;
        },
      };
    },
  },
];
// Jede Aufgabe sieht nur brauchbare Lektionen (A-4); wirft die Prüfung «geht die Aufgabe?» trotzdem, geht die Aufgabe nicht.
for (const t of TASKS) {
  const { fits, make } = t;
  t.fits = (ls) => {
    try {
      return !!fits(fitLessons(ls));
    } catch {
      return false;
    }
  };
  t.make = (ls, rnd) => make(fitLessons(ls), rnd);
}

const emptyCount = () => ({ quick: 0, same: 0, default: 0 });
export function cleanCounts(raw) {
  const out = {};
  for (const t of TASKS) {
    const c = raw?.[t.id],
      n = (v) => (Number.isInteger(v) && v >= 0 && v < 10000 ? v : 0);
    out[t.id] = { quick: n(c?.quick), same: n(c?.same), default: n(c?.default) };
  }
  return out;
}
export function readCounts(storage) {
  try {
    return cleanCounts(JSON.parse(storage?.getItem(COMPARE_KEY) ?? "null"));
  } catch {
    return cleanCounts(null);
  }
}
export function saveCounts(storage, counts) {
  try {
    if (!storage) return false; // ohne Speicher ist nichts gespeichert (Prüfung PR 270, B-6)
    storage.setItem(COMPARE_KEY, JSON.stringify(cleanCounts(counts)));
    return true;
  } catch {
    return false;
  }
}
// winner: "quick" | "same" | "default"
export const addVote = (counts, task, winner) => ({
  ...counts,
  [task]: { ...(counts[task] ?? emptyCount()), [winner]: (counts[task]?.[winner] ?? 0) + 1 },
});
export const pairsOf = (c) => (c?.quick ?? 0) + (c?.same ?? 0) + (c?.default ?? 0);

// Vorschlag je Aufgabe: Unter 10 Paaren keiner. Die schnelle Stufe reicht, wenn «Standard besser» höchstens jedes fünfte Mal gewählt wurde.
export function suggestion(c) {
  const n = pairsOf(c);
  if (n < PAIRS_PER_TASK) return `noch ${PAIRS_PER_TASK - n} ${PAIRS_PER_TASK - n === 1 ? "Paar" : "Paare"}`;
  return c.default * 5 <= n ? "schnelle Stufe" : "so lassen";
}

// Nächste Aufgabe: die mit den wenigsten Paaren, die mit den Lektionen geht und noch nicht 10 Paare hat.
export function nextTask(counts, lessons) {
  const open = TASKS.filter((t) => t.fits(lessons) && pairsOf(counts[t.id]) < PAIRS_PER_TASK);
  return open.sort((a, b) => pairsOf(counts[a.id]) - pairsOf(counts[b.id]))[0] ?? null;
}
