// Feste Texte der App: Beschriftungen und die Meldungen zu Fehlern.
export const SOURCE_LABEL = { claude: "KI-Wissen", document: "eigene Unterlage", website: "Website", research: "Recherche" };
export const VOICE_LABEL = { claude: "Natürliche Stimme", system: "Eingebaute Stimme", off: "Ohne Stimme" };
export const CLAUDE_VOICE_LABEL = { buttery: "Weich (Standard)", airy: "Luftig", glassy: "Klar", rounded: "Rund" }; // Stimmen der natürlichen Stimme
// Probehören abgelehnt (Punkt 7d): der Hinweis nennt die Stimme.
export const probeText = (v) => (CLAUDE_VOICE_LABEL[v] ? `Die natürliche Stimme «${CLAUDE_VOICE_LABEL[v]}» ist gerade nicht erreichbar oder am Limit. Probehören geht später wieder.` : "Die natürliche Stimme ist gerade nicht erreichbar oder am Limit. Probehören geht später wieder.");
export const MESSAGES = {
  no_sample: "Erzeugen ist hier nicht möglich, weil kein KI-Modell verbunden ist.",
  rate_limited: "Im Moment sind zu viele Anfragen offen. Versuch es in ein paar Minuten nochmals.",
  not_granted: "Der Zugriff auf das KI-Modell wurde nicht erlaubt. Ohne ihn kann die App keine Lektionen erzeugen.",
  no_db: "Speichern ist hier nicht möglich.",
  quota_exceeded: "Der Speicher der App ist voll.",
  image_rejected: "Das KI-Modell konnte das Bild nicht annehmen. Versuch es mit einem kleineren Ausschnitt als PNG oder JPEG.",
  images_unavailable: "In diesem Fenster kann die App keine Bilder an das KI-Modell senden.",
};
const INPUT_CODES = ["too_long", "bad_image", "empty", "bad_url", "no_text", "bad_pdf", "no_pdfjs", "no_assets", "upload_failed", "bad_files", "mixed_sources", "too_many_steps", "need_topic", "busy_research", "empty_card", "duplicate_card", "too_many_cards", "too_many_notes", "bad_backup", "explain_short", "replaced", "not_found", "draft", "own_parts"];
export const messageOf = (e) => MESSAGES[e?.code] ?? (INPUT_CODES.includes(e?.code) && e.message ? e.message : "Das hat nicht geklappt. Versuch es nochmals.");
export const formatDate = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "") ? iso.split("-").reverse().join(".") : "unbekannt");
