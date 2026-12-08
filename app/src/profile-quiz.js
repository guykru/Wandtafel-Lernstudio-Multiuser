// Fragebogen «Was du schon kannst» (6.12.2026, Mockup von Guy freigegeben): fünf kurze Fragen füllen die bestehenden
// Einstellungen «Dein Vorwissen» (profile) und «Deine Interessen» (interests). Kein Aufruf von Claude.
// Hier nur die reinen Teile (Fragen, Text bauen, Zusammenführen, Bereinigen); die Ansicht steht in profile-quiz-view.js.

export const ROLES = ["IT-Admin", "Consultant", "Entwicklung", "Support", "Lernend"];
export const AREAS = ["Citrix", "Windows Server", "Active Directory", "Azure", "Microsoft 365", "Netzwerke", "Linux", "PowerShell", "Datenbanken", "Programmierung"];
export const HOBBIES = ["Velofahren", "Wandern", "Kochen", "Fotografie", "Musik", "Fussball", "Modellbau", "Gamen", "Lesen", "Reisen"];
export const LEVELS = [["basic", "Grundlagen"], ["daily", "Im Alltag"], ["expert", "Sehr gut"]];
export const STYLES = [["compare", "Mit Vergleichen aus meinem Wissen"], ["technical", "Rein technisch"]];
// Was im Text steht, je Sprache der Bedienoberfläche (der Text geht so an Claude und steht so in den Einstellungen)
const WORDS = { de: { expert: "Sehr gut", daily: "Im Alltag", basic: "Grundlagen", none: "Kennt" }, en: { expert: "Very good", daily: "Day to day", basic: "Basics", none: "Knows" } };
// Englische Namen der Auswahl (die Antworten speichern den deutschen Namen)
export const NAMES_EN = { "IT-Admin": "IT admin", Consultant: "Consultant", Entwicklung: "Development", Support: "Support", Lernend: "Learner", "Windows Server": "Windows Server", "Active Directory": "Active Directory",
  "Microsoft 365": "Microsoft 365", Netzwerke: "Networking", Linux: "Linux", PowerShell: "PowerShell", Datenbanken: "Databases", Programmierung: "Programming", Citrix: "Citrix", Azure: "Azure",
  Velofahren: "Cycling", Wandern: "Hiking", Kochen: "Cooking", Fotografie: "Photography", Musik: "Music", Fussball: "Football", Modellbau: "Model building", Gamen: "Gaming", Lesen: "Reading", Reisen: "Travel" };
const MAX_TEXT = 500, MAX_ITEM = 80, MAX_ITEMS = 20;

// Felder der Einstellungen sind einzeilig: Zeilenumbrüche und Tabulatoren werden zu einem Leerzeichen (Prüfung 6)
export const oneLine = (v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
const clip = (v, n = MAX_ITEM) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
// Freitext «Eigenes ergänzen»: durch Komma, Strichpunkt oder Zeilenumbruch getrennt
export const splitList = (text) => String(text ?? "").split(/[,;\n]/).map((x) => clip(x)).filter(Boolean);
const unique = (list) => { const seen = new Set(); return list.filter((x) => { const k = x.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); };

export const emptyAnswers = () => ({ role: "", roleOther: "", areas: [], areasExtra: "", levels: {}, hobbies: [], hobbiesExtra: "", style: "" });

// Gewählte und selbst geschriebene Gebiete (bzw. Hobbies) zusammen, ohne Doppelte
export const areasOf = (a) => unique([...(a?.areas ?? []), ...splitList(a?.areasExtra)]).slice(0, MAX_ITEMS);
export const hobbiesOf = (a) => unique([...(a?.hobbies ?? []), ...splitList(a?.hobbiesExtra)]).slice(0, MAX_ITEMS);
export const roleOf = (a) => (a?.role === "other" ? clip(a.roleOther) : clip(a?.role));

// Aus den Antworten der Text für die Einstellungen. profileOn nur, wenn die Frage nach der Art beantwortet ist.
export function buildProfile(a, lang = "de") {
  const w = WORDS[lang] ?? WORDS.de, name = (x) => (lang === "en" && Object.hasOwn(NAMES_EN, x) ? NAMES_EN[x] : x);
  const areas = areasOf(a), by = { expert: [], daily: [], basic: [], none: [] };
  for (const x of areas) (by[a?.levels?.[x]] ?? by.none).push(name(x));
  const parts = [name(roleOf(a)), ...["expert", "daily", "basic", "none"].filter((k) => by[k].length).map((k) => `${w[k]}: ${by[k].join(", ")}`)].filter(Boolean);
  const out = { profile: parts.join(". ").slice(0, MAX_TEXT), interests: hobbiesOf(a).map(name).join(", ").slice(0, MAX_TEXT) };
  if (a?.style === "compare") out.profileOn = true;
  else if (a?.style === "technical") out.profileOn = false;
  return out;
}

// «Zum Bisherigen ergänzen»: Neues hinten anhängen; was schon drinsteht, nicht doppelt. Verglichen wird Eintrag für Eintrag
// (ein Gebiet, das schon unter einer anderen Stufe steht, kommt nicht nochmals; «Musik» zählt neben «Musiktheorie» als neu).
// Derselbe Eintrag in der anderen Sprache der Bedienoberfläche («Netzwerke» / «Networking») zählt als vorhanden (Prüfung 6).
const OTHER = new Map([...Object.entries(NAMES_EN), ...["expert", "daily", "basic", "none"].map((k) => [WORDS.de[k], WORDS.en[k]])].flatMap(([de, en]) => [[de.toLowerCase(), en.toLowerCase()], [en.toLowerCase(), de.toLowerCase()]]));
export function mergeText(old, add, sep) {
  const o = oneLine(old), n = oneLine(add);
  if (!n) return o.slice(0, MAX_TEXT);
  if (!o) return n.slice(0, MAX_TEXT);
  const have = new Set(o.split(/[.,;:]\s*|\s*:\s*/).map((x) => x.trim().toLowerCase()).filter(Boolean));
  have.add(o.toLowerCase());
  for (const x of [...have]) if (OTHER.has(x)) have.add(OTHER.get(x));
  let pieces;
  if (sep === ", ") pieces = splitList(n).filter((x) => !have.has(x.toLowerCase()));
  else pieces = n.split(/\.\s+/).map((x) => x.trim().replace(/\.$/, "")).filter(Boolean).map((p) => {
    const at = p.indexOf(":");
    if (at < 0) return have.has(p.toLowerCase()) ? "" : p;
    const items = p.slice(at + 1).split(",").map((x) => x.trim()).filter((x) => x && !have.has(x.toLowerCase()));
    return items.length ? `${p.slice(0, at)}: ${items.join(", ")}` : "";
  }).filter(Boolean);
  if (!pieces.length) return o.slice(0, MAX_TEXT);
  return `${o.replace(/[.,;]\s*$/, "")}${sep}${pieces.join(sep)}`.slice(0, MAX_TEXT);
}

// Gespeicherte Antworten (settings.profileQuiz) nur in bekannter Form: sie kommen auch aus einer Sicherung.
export function cleanAnswers(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const list = (v) => (Array.isArray(v) ? unique(v.filter((s) => typeof s === "string").map((s) => clip(s)).filter(Boolean)).slice(0, MAX_ITEMS) : []);
  const a = emptyAnswers();
  a.role = typeof x.role === "string" && (ROLES.includes(x.role) || x.role === "other") ? x.role : "";
  const text = (v, n) => (typeof v === "string" ? clip(v, n) : "");
  a.roleOther = text(x.roleOther);
  a.areas = list(x.areas); a.hobbies = list(x.hobbies);
  a.areasExtra = text(x.areasExtra, 300); a.hobbiesExtra = text(x.hobbiesExtra, 300);
  const names = new Set(areasOf(a)), ok = new Set(LEVELS.map(([k]) => k));
  if (x.levels && typeof x.levels === "object" && !Array.isArray(x.levels)) for (const [k, v] of Object.entries(x.levels)) if (names.has(k) && ok.has(v)) a.levels[k] = v;
  a.style = STYLES.some(([k]) => k === x.style) ? x.style : "";
  return a;
}

// settings.profileQuiz ist ein JSON-Text (flach: ein Speichern ersetzt nicht das ganze Dokument der Einstellungen)
export function readAnswers(text) {
  if (typeof text !== "string" || !text || text.length > 20000) return null;
  try { return cleanAnswers(JSON.parse(text)); } catch { return null; }
}

// Ist überhaupt etwas beantwortet?
export const answered = (a) => !!(roleOf(a) || areasOf(a).length || hobbiesOf(a).length || a?.style);
