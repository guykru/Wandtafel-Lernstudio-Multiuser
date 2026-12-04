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

export function createDictation(d, { onPartial = () => {}, onFinal = () => {}, onState = () => {} } = {}) {
  const api = {
    available: !!d,
    // Muss direkt aus dem Klick heraus laufen: nichts vor d.start() abwarten.
    start() {
      if (!d || !api.available) return;
      d.start().catch((e) => { if (e?.code === "not_granted") api.available = false; onState("idle", e?.code ?? "failed"); });
    },
    stop() { if (d) return d.stop().catch(() => {}); },
  };
  if (d) {
    d.onPartial(({ text }) => onPartial(text));
    d.onFinal(({ text }) => onFinal(text));
    d.onState(({ state, reason }) => onState(state, reason));
  }
  return api;
}
