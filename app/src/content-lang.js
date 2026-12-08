// Sprache der Lektionsinhalte für Vorleseprogramme (Prüfung 16): Inhalte aus der Lektion tragen translate="no". Ohne eigene
// Angabe bekommen sie die Sprache der Lektion, damit eine englische Lektion auch bei deutscher Oberfläche englisch vorgelesen wird
// (und umgekehrt). Gilt auch für alles, was später in root gezeichnet wird. lang: "de" | "en" oder eine Funktion, die sie liefert.
export function keepLang(root, lang) {
  if (!root) return;
  const now = () => (typeof lang === "function" ? lang() : lang);
  const mark = (n) => {
    if (n?.nodeType !== 1) return;
    const l = now(); if (!l) return;
    if (n.getAttribute("translate") === "no" && !n.hasAttribute("lang")) n.setAttribute("lang", l);
    for (const e of n.querySelectorAll?.('[translate="no"]:not([lang])') ?? []) e.setAttribute("lang", l);
  };
  mark(root);
  const Observer = root.ownerDocument?.defaultView?.MutationObserver;
  if (Observer) new Observer((list) => { for (const m of list) for (const n of m.addedNodes) mark(n); }).observe(root, { childList: true, subtree: true });
}
// Übersetzte Lektion (Prüfung 5): eine laufende Runde oder gemischte Wiederholung zeigt noch die Karte mit dem alten Text.
// state.cardMoves: Map Lektion → Map alter Schlüssel → heutiger Schlüssel (verkettet über mehrere Übersetzungen); die Bewertung landet so beim richtigen Stand.
export function noteCardMoves(state, lessonId, pairs) {
  const list = (Array.isArray(pairs) ? pairs : []).filter(([a, b]) => a && b && a !== b);
  if (!state || !list.length) return;
  const all = state.cardMoves ?? (state.cardMoves = new Map()), m = all.get(lessonId) ?? new Map(), now = new Map(list);
  for (const [a, b] of m) if (now.has(b)) m.set(a, now.get(b));
  for (const [a, b] of now) m.set(a, b);
  for (const [a, b] of [...m]) if (a === b) m.delete(a);
  all.set(lessonId, m);
}
export const movedCardKey = (state, lessonId, key) => state?.cardMoves?.get(lessonId)?.get(key) ?? key;
// Sprache einer Lektion wie in app.js (languageOf): "en" oder "de"
export const lessonLang = (lesson) => ((lesson?.language ?? lesson?.steps?.[0]?.lines?.[0]?.language) === "en" ? "en" : "de");
