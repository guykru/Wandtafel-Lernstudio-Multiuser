// Fragen während der Lektion: per Mikrofon (dictation) oder Tastatur.
import { buildAnswerPrompt } from "./generate.js";
import { parseLessonText, validateLesson } from "./schema.js";
import { readUnderstanding } from "./ask-context.js";

export async function askQuestion({ sample, question, lesson, stepIndex, profile, language, clear, tutor, previous }) {
  const q = String(question ?? "").trim();
  if (!q) throw { code: "empty", message: "Stell zuerst eine Frage." };
  if (!sample) throw { code: "no_sample", message: "Fragen ist hier nicht möglich." };
  try {
    const r = await sample(buildAnswerPrompt({ lesson, stepIndex, question: q, profile, language, clear, tutor, previous }), { modelTier: "default", cache: false, usage: "Frage" });
    const raw = String(r?.text ?? "").trim();
    const parsed = parseLessonText(raw);
    const text = parsed && typeof parsed.answer === "string" ? parsed.answer.trim() : "";
    if (!text) {
      if (!raw || raw.startsWith("{")) throw { code: "failed" }; // leeres, abgeschnittenes oder unbrauchbares JSON
      return { text: raw, scene: null }; // reine Textantwort, auch wenn darin ein JSON-Beispiel steht
    }
    const scene = validateLesson({ steps: [{ title: "Antwort", scene: parsed.scene, lines: [{ text }] }] }).lesson.steps[0].scene;
    // «So verstanden» und andere Lesarten (nicht beim Lernbegleiter, der selbst zurückfragt); die Felder fehlen, wenn nichts kam
    const u = tutor ? { understood: "", readings: [] } : readUnderstanding(parsed, q);
    return { text, scene: scene.elements.some((e) => e.type !== "arrow") ? scene : null, ...(u.understood ? { understood: u.understood } : {}), ...(u.readings.length ? { readings: u.readings } : {}) };
  } catch (e) {
    throw { code: ["rate_limited", "not_granted", "ai_timeout"].includes(e?.code) ? e.code : "failed", message: e?.message ?? "" };
  }
}

// Diktat der Plattform. Zustände: idle → starting → listening → finishing → idle; nur die Rückkehr zu idle trägt einen Grund
// (stopped, viewer_stopped, hidden, time_limit, not_granted, dismissed, unavailable, rate_limited, upstream_error). Stille beendet es nicht.
// api.listening: hört zu. api.active: irgendetwas ausser idle (auch «öffnet gerade»). api.stopping: stop() läuft, idle steht noch aus.
// Fertige Stücke werden angehängt: onPartial(text) und onFinal(text, stück) bekommen den ganzen Text seit fresh() (Prüfung 6).
export function createDictation(d, { onPartial = () => {}, onFinal = () => {}, onState = () => {} } = {}) {
  // stale: start() während des Beendens – «finishing» und das nächste idle gehören noch zur alten Sitzung und gehen nicht ans Ziel.
  // run zählt die Starts: eine späte Absage eines früheren Starts beendet den neuen nicht. watch: kommt nach dem alten Ende kein neuer Zustand, gilt der Start als gescheitert.
  let wanted = false, seen = false, settled = "", stale = false, run = 0, watch = null;
  const join = (a, b) => (a && b && !/\s$/.test(a) && !/^\s/.test(b) ? `${a} ${b}` : a + b).replace(/^\s+/, "");
  const unwatch = () => { clearTimeout(watch); watch = null; };
  const failed = (code) => { unwatch(); stale = false; wanted = false; api.active = api.listening = api.stopping = false; onState("idle", code); };
  const api = {
    available: !!d, listening: false, active: false, stopping: false, lostMs: 1500,
    // Muss direkt aus dem Klick heraus laufen: nichts vor d.start() abwarten.
    start() {
      if (!d || !api.available) return;
      const my = ++run; unwatch();
      stale = api.stopping; wanted = true; seen = false; api.active = true; api.stopping = false;
      // Die Plattform meldet ein Scheitern nach «starting» selbst als idle mit Grund; nur ohne jede Meldung (z. B. no_gesture) melden wir es hier.
      d.start().catch((e) => { if (e?.code === "not_granted") api.available = false; if (my === run && !seen && wanted) failed(e?.code ?? "failed"); });
    },
    stop() { if (!d) return; unwatch(); wanted = false; api.listening = false; api.stopping = api.active; return d.stop().catch(() => {}); }, // listening sofort: die Plattform meldet «finishing» erst später
    fresh(seed = "") { settled = String(seed ?? ""); }, // neues Ziel oder Feld geleert: der Text beginnt von vorn (seed: was im Feld schon steht)
  };
  if (d) {
    d.onPartial(({ text }) => onPartial(join(settled, String(text ?? ""))));
    d.onFinal(({ text }) => { const piece = String(text ?? ""); settled = join(settled, piece); onFinal(settled, piece); });
    d.onState(({ state, reason }) => {
      if (stale && (state === "finishing" || state === "idle" || state === "listening")) { // Nachzügler der alten Sitzung
        if (state !== "idle") return;
        stale = false; api.stopping = false; api.listening = false;
        if (reason === "not_granted" || reason === "unavailable") { api.available = false; failed(reason); return; }
        // Hat die Plattform den neuen Start übergangen (sie hörte beim Aufruf noch zu), nochmals starten; lehnt sie ab und meldet sich nicht, gilt er als gescheitert
        const my = run; d.start().catch(() => {});
        watch = setTimeout(() => { if (my === run && wanted && !seen) failed("failed"); }, api.lostMs); watch?.unref?.();
        return;
      }
      stale = false; seen = true; unwatch(); api.listening = state === "listening" && wanted;
      if (state === "idle") { api.stopping = false; wanted = false; if (reason === "not_granted" || reason === "unavailable") api.available = false; }
      else if (!wanted && state !== "finishing") d.stop().catch(() => {}); // inzwischen abbestellt (Lektion verlassen, während das Mikrofon öffnete)
      api.active = state !== "idle" || wanted;
      onState(state, reason);
    });
  }
  return api;
}

// Etwas vorlesen, das sich anhalten lässt (Antwort, Auflösung von «Was wäre, wenn», Rückblick; Prüfung 8, d-3): meldet sich als cur.hushAnswer an.
// Der Sprachbefehl «stopp» und jedes Mikrofon bringen es so zum Schweigen (die Stimme diktierte sich sonst selbst ins Feld).
export function speakHushable(cur, voice, parts, opt) {
  const reading = voice?.speak?.(parts, opt);
  const hush = () => { if (cur.hushAnswer === hush) { cur.hushAnswer = null; voice?.stop?.(); } };
  cur.hushAnswer = hush;
  Promise.resolve(reading).catch(() => {}).finally(() => { if (cur.hushAnswer === hush) cur.hushAnswer = null; });
  return reading;
}
