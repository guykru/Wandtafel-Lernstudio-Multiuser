// Fragen in der Lektion genauer übernehmen (Guy, 9.12.2026): Die KI bekommt den Aufbau der ganzen Lektion und die früheren Fragen,
// sagt in einem Satz, wie sie die Frage versteht («So verstanden»), und nennt bei einer mehrdeutigen Frage andere Lesarten.
// Belege (docs/Neuerungen-3.md nennt die Quellen): Eine Rückmeldung, die erklärt, hilft dem Lernen mehr als ein blosses «richtig/falsch»
// (Shute 2008); Fragen nach dem Warum festigen neues Wissen (Dunlosky u. a. 2013). Kleine, klar erklärte Schritte sind für autistische
// Lernende gut belegt, für ADHS erst schwach (AERO 2026); darum ein Schritt bei einfachen Fragen und höchstens drei.

// Eine Zeile ohne Steuerzeichen und Umbrüche (wie flat in explain.js; hier eigenständig, damit generate.js die Datei ohne Kreis lädt).
// Auch unsichtbare Zeichen und Richtungszeichen fallen weg (wie plain in schema.js); gekürzt wird nach Zeichen, nie mitten in einem Zeichenpaar.
const flat = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/[\u0080-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g, "").replace(/\s+/g, " ").trim();
// Eine Zeile, höchstens n Zeichen (für Aufträge: Frage, schnelle Antwort).
export const oneLine = (s, n) => (typeof s === "string" ? [...flat(s)].slice(0, n).join("") : "");
const cut = (s, n) => { const t = [...flat(s)]; return t.length > n ? `${t.slice(0, n - 1).join("")}…` : t.join(""); };
// In einer Aufzählung zwischen «…» darf das Material die Klammer nicht selbst schliessen.
const quoted = (s, n) => cut(s, n).replace(/[«»“”"]/g, "'");

// Abzweigungen, die keine Frage der Person sind: «Anders erklären» und «Hineinschauen» tragen ihren Titel im Feld der Frage.
const NOT_ASKED = /^(Anders erklärt \(|Explained differently \(|Hineingeschaut: |Zoomed in: )/;
// Ist dieser Schritt die Antwort auf eine selbst gestellte Frage?
// Neu trägt eine solche Abzweigung branch.kind ("other", "zoom"); das Muster gilt für ältere (und überlebt eine Übersetzung nicht sicher).
export const isAsked = (st) => !!st?.branch && !st.branch.kind && !!flat(st.branch.question) && !NOT_ASKED.test(flat(st.branch.question));

const labelAt = (steps, i) => { // wie stepLabel (branch-view.js): «3», «3a», «3b»
  let n = 0, letter = 0;
  for (let k = 0; k <= i && k < steps.length; k++) { if (steps[k]?.branch) letter++; else { n++; letter = 0; } }
  return steps[i]?.branch ? `${Math.max(1, n)}${String.fromCharCode(96 + Math.min(26, letter))}` : String(n);
};

// Zusammenhang für die Antwort: Aufbau der Lektion (Nummer und Titel) und die letzten eigenen Fragen. Begrenzt, damit der Auftrag klein bleibt.
export function askContext(lesson, stepIndex) {
  const steps = Array.isArray(lesson?.steps) ? lesson.steps : [];
  const outline = steps.slice(0, 40).map((s, i) => `${labelAt(steps, i)}${i === stepIndex ? " (hier)" : ""}: ${quoted(s?.title, 60)}`).join("; ");
  const seen = new Set(), asked = [];
  steps.forEach((s, i) => { if (!isAsked(s)) return; const q = quoted(s.branch.question, 160), k = s.branch.id ? `#${s.branch.id}` : q; if (seen.has(k)) return; seen.add(k); asked.push(`«${q}» (Schritt ${labelAt(steps, i)})`); });
  return [
    outline ? `Aufbau der ganzen Lektion (Nummer: Titel): ${outline}` : "",
    asked.length ? `Frühere Fragen der Person in dieser Lektion: ${asked.slice(-3).join("; ")}` : "",
  ].filter(Boolean);
}

// Regeln für die Antwort: genau die gestellte Frage, jeder Teil, direkt zuerst, dann die Begründung.
export const PRECISE = [
  "- Nimm die Frage genau so, wie sie gestellt ist, und beantworte genau sie: Der erste Satz beantwortet die Frage direkt. Hat sie mehrere Teile, beantworte jeden Teil. Danach folgt die Begründung (warum das so ist) und, wo es hilft, ein konkretes Beispiel oder die Grenze der Aussage.",
  "- Knüpfe an das an, was die Lektion schon erklärt hat, und nenne dabei die Nummer des Schritts. Wiederhole keine frühere Antwort; baue darauf auf.",
  "- Schreibe ohne Metaphern, Vergleiche oder Redewendungen. Erfinde nichts: Was du nicht sicher weisst, sagst du im Satz selbst.",
].join("\n");
export const UNDERSTOOD = [
  '- "understood": ein Satz in Du-Form (höchstens 25 Wörter), wie du die Frage im Zusammenhang dieses Schritts verstehst. Er nennt, worauf sich die Frage bezieht; er lobt nicht und antwortet noch nicht.',
  '- "readings": nur wenn die Frage mehrdeutig ist: 1 bis 2 andere naheliegende Lesarten, jede als ausformulierte Frage (höchstens 14 Wörter). Ist die Frage eindeutig: [].',
].join("\n");

// Liest «So verstanden» und die Lesarten aus der Antwort: nur Text, begrenzt, keine Lesart gleich der Frage oder doppelt.
export function readUnderstanding(parsed, question = "") {
  const understood = typeof parsed?.understood === "string" ? cut(parsed.understood, 240) : "";
  const same = (a, b) => flat(a).toLowerCase().replace(/[?!.\s]+$/, "") === flat(b).toLowerCase().replace(/[?!.\s]+$/, "");
  const readings = [];
  for (const r of Array.isArray(parsed?.readings) ? parsed.readings.slice(0, 6) : []) {
    const t = typeof r === "string" ? cut(r, 140) : "";
    if (t && !same(t, question) && !readings.some((x) => same(x, t)) && readings.length < 2) readings.push(t);
  }
  return { understood, readings };
}

// Der Block «So verstanden» mit den Lesarten als Knöpfen. onReading(frage): stellt die Lesart als neue Frage. onRephrase(): die Frage steht wieder im Feld.
export function understoodBox(h, { understood = "", readings = [], onReading = () => {}, onRephrase = null } = {}) {
  if (!understood && !readings.length) return null;
  return h("div", { class: "understood" },
    understood ? h("p", { class: "meta understood-line" }, h("b", { text: "So verstanden:" }), " ", h("span", { translate: "no", text: understood })) : null,
    h("div", { class: "controls understood-other", role: "group", "aria-label": "Anders gemeint?" },
      h("span", { class: "meta", "aria-hidden": "true", text: "Anders gemeint?" }), // der Name der Gruppe sagt es schon
      ...readings.map((r) => h("button", { type: "button", "data-act": "ask-reading", translate: "no", text: r, onclick: () => onReading(r) })),
      onRephrase ? h("button", { type: "button", "data-act": "ask-rephrase", text: "Frage umformulieren", onclick: () => onRephrase() }) : null));
}

// Vorspann der übernommenen Korrektur im Abschnitt, in der Sprache der Lektion (section-research.js).
export const FIX_PREFIX = { de: "Korrektur nach der Recherche:", en: "Correction after research:" };
// «6a, 6b und 6c»
export const listAnd = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} und ${a[a.length - 1]}` : String(a[0] ?? ""));
