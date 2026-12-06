// Fragen während der Lektion: per Mikrofon (dictation) oder Tastatur.
import { buildAnswerPrompt } from "./generate.js";
import { parseLessonText, validateLesson } from "./schema.js";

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
    return { text, scene: scene.elements.some((e) => e.type !== "arrow") ? scene : null };
  } catch (e) {
    throw { code: ["rate_limited", "not_granted"].includes(e?.code) ? e.code : "failed", message: e?.message ?? "" };
  }
}

// Diktat der Plattform. Zustände: idle → starting → listening → finishing → idle; nur die Rückkehr zu idle trägt einen Grund
// (stopped, viewer_stopped, hidden, time_limit, not_granted, dismissed, unavailable, rate_limited, upstream_error). Stille beendet es nicht.
// api.listening: hört zu. api.active: irgendetwas ausser idle (auch «öffnet gerade»). api.stopping: stop() läuft, idle steht noch aus.
// Fertige Stücke werden angehängt: onPartial(text) und onFinal(text, stück) bekommen den ganzen Text seit fresh() (Prüfung 6).
export function createDictation(d, { onPartial = () => {}, onFinal = () => {}, onState = () => {} } = {}) {
  let wanted = false, seen = false, settled = "", stale = false; // stale: start() während des Beendens – das nächste idle gehört noch zur alten Sitzung
  const join = (a, b) => (a && b && !/\s$/.test(a) && !/^\s/.test(b) ? `${a} ${b}` : a + b).replace(/^\s+/, "");
  const api = {
    available: !!d, listening: false, active: false, stopping: false,
    // Muss direkt aus dem Klick heraus laufen: nichts vor d.start() abwarten.
    start() {
      if (!d || !api.available) return;
      stale = api.stopping; wanted = true; seen = false; api.active = true; api.stopping = false;
      // Die Plattform meldet ein Scheitern nach «starting» selbst als idle mit Grund; nur ohne jede Meldung (z. B. no_gesture) melden wir es hier.
      d.start().catch((e) => { if (e?.code === "not_granted") api.available = false; if (!seen && wanted) { wanted = false; api.active = api.listening = false; onState("idle", e?.code ?? "failed"); } });
    },
    stop() { if (!d) return; wanted = false; api.stopping = api.active; return d.stop().catch(() => {}); },
    fresh() { settled = ""; }, // neues Ziel oder Feld geleert: der Text beginnt von vorn
  };
  if (d) {
    d.onPartial(({ text }) => onPartial(join(settled, String(text ?? ""))));
    d.onFinal(({ text }) => { const piece = String(text ?? ""); settled = join(settled, piece); onFinal(settled, piece); });
    d.onState(({ state, reason }) => {
      seen = true; api.listening = state === "listening";
      if (state === "idle") { api.stopping = false; if (stale) stale = false; else wanted = false; if (reason === "not_granted" || reason === "unavailable") api.available = false; }
      else if (!wanted && state !== "finishing") d.stop().catch(() => {}); // inzwischen abbestellt (Lektion verlassen, während das Mikrofon öffnete)
      api.active = state !== "idle" || wanted;
      onState(state, reason);
    });
  }
  return api;
}
