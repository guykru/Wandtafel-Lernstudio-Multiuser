// Kopfbereich der Landkarte in der Fassung «Kompakt»: Die Eingabe für ein neues Thema öffnet sich erst über «Neue Lektion»;
// Suche und Werkzeuge stehen zuoberst, «Weiterlernen» in der Zeile «Heute». So bekommt die Karte den Platz.
// open: die Eingabe ist zu Beginn offen (z. B. solange es noch keine Lektion gibt).
export function compactHead(h, { form, topic, mapTools, todayBox, resumeBox, open = false }) {
  const btn = h("button", { type: "button", class: "primary", "data-act": "new-lesson", "aria-controls": form.id, text: "Neue Lektion" });
  const set = (on) => { form.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false"); };
  btn.addEventListener("click", () => { set(form.hidden); if (!form.hidden) topic.focus?.(); });
  set(open);
  mapTools.prepend(btn);
  todayBox.prepend(resumeBox);
  return set; // set(true): Eingabe öffnen (z. B. wenn die letzte Lektion gelöscht wurde)
}
