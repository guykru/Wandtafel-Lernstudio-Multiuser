// Lesbare Zeilen aus dem Protokoll der Stimme (siehe voice.js): wann die natürliche Stimme abgebrochen hat, warum und was danach geschah.
const WHY = {
  viewer_stopped: "von dir beendet (Stopp oder Escape)", hidden: "Fenster oder Tab war verborgen", interrupted: "Mikrofon oder eine Rückfrage kam dazwischen",
  time_limit: "zu lange pausiert", replaced: "durch eine neue Wiedergabe ersetzt", stopped: "von der App beendet", rate_limited: "Limit der natürlichen Stimme erreicht",
  unavailable: "Natürliche Stimme nicht verfügbar", upstream_error: "Fehler des Sprachdienstes", not_granted: "Vorlesen ist für die App ausgeschaltet", busy: "Mikrofon war belegt",
  no_gesture: "noch kein Klick in der Seite, oder kurz nach Stopp oder Escape", invalid_argument: "Text wurde abgelehnt",
};
const THEN = { halted: "Wiedergabe angehalten", retried: "neu versucht", waited: "geht nach «Wiedergabe» beim Satz weiter", resumed: "geht beim Satz weiter", silent: "Lektion läuft ohne Ton weiter", system: "eingebaute Stimme ist eingesprungen" };
const two = (n) => String(n).padStart(2, "0");

// Pro Eintrag drei Stücke: Uhrzeit, Grund, Folge (neueste zuerst).
// Ein Zeitlimit ohne Pause ist kein «zu lange pausiert».
const neutral = (e) => (e?.outcome === "resumed" && e.code === "stopped" && e.reason === "time_limit" ? "Zeitlimit der Stimme" : null);
export function voiceLogParts(log) {
  return (Array.isArray(log) ? log : []).slice().reverse().map((e) => {
    const d = new Date(e.at);
    const why = neutral(e) ?? WHY[e.code === "stopped" ? (e.reason || "stopped") : e.code] ?? `unbekannter Grund (${String(e.code).slice(0, 30)}${e.reason ? `, ${String(e.reason).slice(0, 30)}` : ""})`;
    return [`${two(d.getHours())}:${two(d.getMinutes())} Uhr`, why, THEN[e.outcome] ?? "angehalten"];
  });
}
export const voiceLogLines = (log) => voiceLogParts(log).map((p) => p.join(" · "));
