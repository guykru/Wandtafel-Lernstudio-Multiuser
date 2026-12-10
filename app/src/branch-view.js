// Idee 1 «Die Frage wird zur Tafel»: Die Antwort steht als Entwurf in der Lektion (nach dem aktuellen Schritt) und läuft wie jeder Schritt.
// «Als Abzweigung anhängen» speichert sie (Schritt «3a»), «Verwerfen» stellt die Lektion wieder her. Der Entwurf schreibt keinen Fortschritt.

import { understoodBox, listAnd } from "./ask-context.js";

// Nummer eines Schritts im Inhalt: Abzweigungen heissen nach dem Schritt davor «3a», «3b».
export function stepLabel(lesson, i) {
  const steps = Array.isArray(lesson?.steps) ? lesson.steps : []; // auch ein kaputtes Dokument (Prüfung 14)
  let n = 0, letter = 0;
  for (let k = 0; k <= i && k < steps.length; k++) { if (steps[k]?.branch) letter++; else { n++; letter = 0; } }
  return steps[i]?.branch ? `${Math.max(1, n)}${String.fromCharCode(96 + Math.min(26, letter))}` : String(n);
}
// Anzahl der gewöhnlichen Schritte, ohne Abzweigungen (Prüfung 14).
export const mainCount = (lesson) => (Array.isArray(lesson?.steps) ? lesson.steps : []).filter((s) => !s?.branch).length;
// Fügt die Antwort bei «at» ein. Der folgende Schritt zeichnet weiter auf der Tafel davor: sceneOf überspringt Abzweigungen,
// die Antwort erscheint also nicht in seiner Tafel (Prüfung 11; bisher wurde er dafür flachgelegt).
export function insertBranch(lesson, at, answer) {
  const steps = [...lesson.steps];
  steps.splice(at, 0, ...answer);
  return { ...lesson, steps };
}
// Schritt i des Entwurfs in der gespeicherten Lektion (null: ein Schritt der Antwort).
export const originalIndex = (cur, i) => { const d = cur?.draft; if (!d) return i; return i < d.at ? i : i >= d.at + d.n ? i - d.n : null; };

export function previewBranch(ctx, cur, { at, base = at - 1, steps, question, other = false, zoom = null, understood = "", readings = [] }) { // understood, readings: «So verstanden» (ask-context.js) // zoom: Weg beim Hineinzoomen (Paket 4) // other: «Anders erklären» (Idee 1, Paket 2)
  const { state, again } = ctx;
  cur.player?.stop?.();
  // Das Frage-Feld verschwindet mit dem Neuaufbau: der Fokus geht auf die Wiedergabe, wenn er in der Lektion lag (Prüfung 15)
  const doc = ctx.doc ?? ctx.view?.ownerDocument, inView = !!doc && (!doc.activeElement || doc.activeElement === doc.body || !!ctx.view?.contains(doc.activeElement));
  // Eine inzwischen getippte Frage zieht in die neue Ansicht mit (Prüfung 6); lag der Fokus im Feld, bleibt er dort.
  const askEl = doc?.getElementById("ask-input"), askText = askEl && ctx.view?.contains(askEl) && askEl.value.trim() ? askEl.value : "", askFocus = !!askText && doc.activeElement === askEl;
  const shift = (i) => (i >= at ? i + steps.length : i);
  state.current = { ...cur, lesson: insertBranch(cur.lesson, at, steps), player: null, play: true, startAt: at, seen: new Set([...(cur.seen ?? [])].map(shift)),
    draft: { at, base, n: steps.length, question, ...(other ? { other: true } : {}), ...(zoom ? { zoom } : {}), ...(understood ? { understood } : {}), ...(readings?.length ? { readings } : {}), original: cur.lesson, originalSeen: new Set(cur.seen ?? []) }, flash: "", focusPlay: inView && !askFocus, askText, askFocus };
  again();
}

// Leiste über den Reitern, solange ein Entwurf offen ist. saveEdited(steps, startAt, remap): speichert die Lektion (lesson-view.js).
// Meldung nach «Als Abzweigung anhängen»: sagt, wo der neue Schritt steht (Rückmeldung Guy, 1.12.2026).
export function attachedText(labels, title) {
  // Der Schritt davor: vor «4a» steht «4», vor «4b» steht «4a».
  const m = /^(\d+)([a-z]?)$/.exec(String(labels[0])) ?? [null, String(labels[0]), ""];
  const after = m[2] && m[2] !== "a" ? m[1] + String.fromCharCode(m[2].charCodeAt(0) - 1) : m[1];
  return labels.length > 1
    ? `Die Antwort ist jetzt fester Teil der Lektion: Schritte ${listAnd(labels)}, gleich nach Schritt ${after}. Du findest sie unter «Inhalt».`
    : `Die Antwort ist jetzt fester Teil der Lektion: Schritt ${labels[0]} «${title}», gleich nach Schritt ${after}. Du findest ihn unter «Inhalt».`;
}
// Während einer Unterlagen-Prüfung (verify) verschiebt keine Änderung die Schritte: ihre Ergebnisse nennen Schritte nach der jetzigen Zählung.
export const VERIFY_BUSY = "Für diese Unterlage läuft eine Prüfung; ihre Ergebnisse gehören zu den jetzigen Schritten. Hänge die Antwort danach an oder speichere sie als Notiz.";
export function draftBar(ctx, cur, lesson, { saveEdited, say, keepNote = null }) {
  const d = cur.draft;
  if (!d) return null;
  const { h, state, again, messageOf } = ctx;
  const mine = lesson.steps.slice(d.at, d.at + d.n), labels = mine.map((_, k) => stepLabel(lesson, d.at + k));
  const text = mine.flatMap((s) => (s.lines ?? []).map((l) => l.text)).join(" ");
  const keep = h("button", { type: "button", class: "primary", "data-act": "branch-keep", text: "Als Abzweigung anhängen", onclick: async () => {
    if (keep.getAttribute("aria-disabled") === "true") return; // aria-disabled statt disabled: der Knopf behält den Fokus (Prüfung 5.12.2026 nachmittags)
    // Wartet eine Recherche, ersetzt der Task die ganze Lektion: die Abzweigung ginge verloren (wie beim Bild; Prüfung 16)
    const wait = ctx.pendingFor?.(cur.id); if (wait && wait.type !== "check") { say(wait.type === "verify" ? VERIFY_BUSY : "Für diese Lektion läuft eine Recherche, sie ersetzt die Lektion. Speichere die Antwort stattdessen als Notiz."); return; }
    // Eine laufende Unterlagen-Prüfung liefert Schrittnummern nach der jetzigen Zählung: eine Abzweigung verschöbe sie (Prüfung 5.12. Abend, M2)
    keep.setAttribute("aria-disabled", "true"); cur.draft = null;
    // «Fragen automatisch gründlich recherchieren»: der Kasten des neuen Abschnitts legt den Auftrag selbst an (section-research.js)
    if (asked && mine[0]?.branch?.id) state.autoSection = { lesson: cur.id, id: mine[0].branch.id };
    // Solange gespeichert wird, gilt die Antwort als angehängt: «Verwerfen» und «Als Notiz speichern» sind gesperrt (Prüfung 13: sonst hiess es «verworfen», gespeichert war sie trotzdem).
    const others = [...keep.parentNode.querySelectorAll("button")].filter((b) => b !== keep && !b.disabled); for (const b of others) b.disabled = true;
    cur.flash = attachedText(labels, mine[0].title);
    cur.focusPlay = true; // der Neuaufbau gibt den Fokus der Wiedergabe (lesson-view.js)
    try { await saveEdited(lesson.steps, d.at, (i) => i, (i) => (i >= d.at ? i + d.n : i)); } // gespeicherter Fortschritt: Schritte ab der Einfügestelle rücken nach hinten
    catch (e) { state.autoSection = null; cur.draft = d; cur.flash = ""; cur.focusPlay = false; keep.setAttribute("aria-disabled", "false"); for (const b of others) b.disabled = false; say(messageOf(e)); }
  } });
  // extra: was die Ansicht nach dem Verwerfen gleich tut (andere Lesart fragen: askNow; Frage umformulieren: askText im Feld)
  const discard = (extra = {}) => {
    if (keep.getAttribute("aria-disabled") === "true") return; // wird gerade angehängt
    cur.player?.stop?.();
    // Im Entwurf gesehene Schritte der Lektion bleiben gesehen (Prüfung 12: sonst löschte das nächste «Anhängen» sie auch im Speicher).
    const seen = new Set([...(d.originalSeen ?? []), ...[...(cur.seen ?? [])].map((i) => originalIndex(cur, i)).filter((i) => i !== null)]);
    state.current = { ...cur, lesson: d.original, draft: null, player: null, play: false, startAt: d.base ?? Math.max(0, d.at - 1), seen, flash: d.zoom ? "Wieder die ganze Tafel." : d.other ? "Wieder das Original." : "Die Antwort ist verworfen.", focusPlay: true, ...extra };
    again();
  };
  const drop = h("button", { type: "button", "data-act": "branch-drop", text: d.zoom ? "Herauszoomen" : d.other ? "Zurück zum Original" : "Verwerfen", onclick: () => discard() });
  const asked = !d.other && !d.zoom;
  const understood = asked ? understoodBox(h, { understood: d.understood, readings: d.readings,
    onReading: (r) => discard({ flash: "", focusPlay: true, askNow: r }),
    onRephrase: () => discard({ flash: "", focusPlay: false, askText: d.question, askFocus: true }) }) : null;
  return h("div", { id: "draft-bar", class: "note draft-bar" },
    h("p", { class: "hand", translate: "no", text: d.question }), understood,
    h("p", { class: "meta", text: d.zoom ? `Hineingeschaut: ${d.zoom.join(" › ")}. Noch nicht gespeichert; «Herauszoomen» oder Escape geht zurück, «Als Abzweigung anhängen» behält die Tafel.` : d.other ? `Anders erklärt: Schritt ${labels[0]}. Noch nicht gespeichert; «Als Abzweigung anhängen» behält beide Bilder.` : `Antwort auf deine Frage: ${labels.length > 1 ? `Schritte ${listAnd(labels)}` : `Schritt ${labels[0]}`}. Noch nicht gespeichert. Aus KI-Wissen, nicht belegt.` }),
    h("div", { class: "controls" }, keep, drop, keepNote && !d.other ? keepNote(d.question, text) : null));
}
// Wohin eine neue Frage bei Schritt index kommt (Prüfung 12): sie gehört zum gewöhnlichen Schritt (base, auch wenn man gerade eine Abzweigung ansieht)
// und steht nach dessen bisherigen Abzweigungen (2a bleibt 2a, die neue wird 2b).
export function branchAt(lesson, index) {
  const steps = Array.isArray(lesson?.steps) ? lesson.steps : []; // auch ein kaputtes Dokument (Prüfung 14)
  let base = index;
  while (base > 0 && steps[base]?.branch) base--;
  let at = base + 1;
  while (steps[at]?.branch) at++;
  return { at, base };
}
