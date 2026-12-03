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
// Sprache einer Lektion wie in app.js (languageOf): "en" oder "de"
export const lessonLang = (lesson) => ((lesson?.language ?? lesson?.steps?.[0]?.lines?.[0]?.language) === "en" ? "en" : "de");
