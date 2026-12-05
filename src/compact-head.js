// Kopfbereich der Wandtafel in der Fassung «Kompakt»: Die Eingabe für ein neues Thema öffnet sich erst über «Neue Lektion»;
// Suche und Werkzeuge stehen zuoberst, «Weiterlernen» in der Zeile «Heute». So bekommt die Karte den Platz.
// open: die Eingabe ist zu Beginn offen (z. B. solange es noch keine Lektion gibt).
export function compactHead(h, { form, topic, mapTools, todayBox, resumeBox, open = false }) {
  const btn = h("button", { type: "button", class: "primary", "data-act": "new-lesson", "aria-controls": form.id, text: "Neue Lektion" });
  const set = (on) => { form.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false"); };
  // Der zweite Klick eines Doppelklicks schliesst nicht wieder (der Fokus stünde sonst im verborgenen Feld); schliesst die Eingabe mit dem Fokus darin, geht er zum Knopf.
  btn.addEventListener("click", (ev) => { if (ev?.detail > 1) return; const inForm = form.contains(btn.ownerDocument?.activeElement); set(form.hidden); if (!form.hidden) topic.focus?.(); else if (inForm) btn.focus?.(); });
  set(open);
  mapTools.prepend(btn);
  // «Heute» als nummerierte Reihenfolge: zuerst die fälligen Karten, dann Weiterlernen (Paket B, Variante A).
  todayBox.classList.add("today-steps"); todayBox.setAttribute("role", "region"); todayBox.setAttribute("aria-labelledby", "today-head");
  const due = todayBox.querySelector("#due");
  if (due) due.after(resumeBox); else todayBox.prepend(resumeBox);
  todayBox.prepend(h("h3", { id: "today-head", class: "hand", text: "Heute" }));
  for (const el of [due, resumeBox]) el?.classList.add("today-item");
  return set; // set(true): Eingabe öffnen (z. B. wenn die letzte Lektion gelöscht wurde)
}
