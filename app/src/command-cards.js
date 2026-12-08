// Karten aus den Befehlen einer Lektion (Paket B): Befehle ruft man besser aktiv ab, als sie wiederzuerkennen.
// Vorderseite: was der Befehl tut; Rückseite: der Befehl. Nur Befehle mit Beschreibung, höchstens 6 pro Lektion.
const MAX = 6;
export function commandCards(lesson) {
  const en = lesson?.language === "en";
  const out = [], seen = new Set();
  for (const st of Array.isArray(lesson?.steps) ? lesson.steps : []) {
    for (const c of Array.isArray(st?.commands) ? st.commands : []) {
      const code = String(c?.code ?? "").trim(), note = String(c?.note ?? "").trim(), shell = String(c?.shell ?? "").trim();
      if (!code || !note || seen.has(code)) continue;
      seen.add(code);
      const q = en ? `Which command${shell ? ` (${shell})` : ""}? ${note}` : `Welcher Befehl${shell ? ` (${shell})` : ""}? ${note}`;
      out.push({ front: { text: q, language: en ? "en" : "de" }, back: { text: code, language: "en" }, command: true });
      if (out.length >= MAX) return out;
    }
  }
  return out;
}
