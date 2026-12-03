// Kasten «fällige Karten» in der Zeile «Heute» der Wandtafel (Modus «Lernen»).
// due: [{ id, title, due }]. reviewLesson(id) wiederholt eine Lektion; reviewAll (oder null) startet die gemischte Wiederholung.
export function renderDue(h, box, due, { reviewLesson, reviewAll = null }) {
  const total = due.reduce((n, d) => n + d.due, 0);
  const row = (d, k) => h("p", {}, h("button", { type: "button", "data-act": "review", ...(k === 0 && due.length === 1 ? { class: "primary" } : {}), onclick: () => reviewLesson(d.id) }, h("span", { text: "Wiederholen: " }), h("span", { translate: "no", text: d.title })),
    h("span", { class: "meta", text: d.due === 1 ? " 1 Karte" : ` ${d.due} Karten` }));
  const wasOpen = !!box.querySelector("details")?.open;
  // Eine Lektion: der Knopf steht gleich da. Mehrere: aufklappbar, damit die Zeile kurz bleibt.
  const list = due.length > 1 ? [h("details", {}, h("summary", { "data-act": "due-list", text: `${due.length} Lektionen zeigen` }) /* data-act: nach einem Neuzeichnen findet die Wandtafel den Fokus wieder (Prüfung 16) */, ...due.slice(0, 8).map((d) => row(d, 1)),
    ...(due.length > 8 ? [h("p", { class: "meta", text: due.length === 9 ? "und 1 weitere Lektion" : `und ${due.length - 8} weitere Lektionen` })] : []))] : due.map((d, k) => row(d, k));
  // Gemischt über alle Lektionen: lohnt sich ab zwei Lektionen mit fälligen Karten
  const all = reviewAll && due.length > 1 ? h("p", {}, h("button", { type: "button", class: "primary", "data-act": "review-all", text: "Alle fälligen Karten gemischt wiederholen", onclick: reviewAll })) : null;
  // Zeit grob geschätzt: eine halbe Minute pro Karte, aufgerundet.
  const head = total ? `${total} ${total === 1 ? "Karte" : "Karten"} fällig${due.length > 1 ? ` aus ${due.length} Lektionen` : ""} · ca. ${Math.max(1, Math.ceil(total / 2))} Min.` : "Heute ist keine Karte fällig.";
  box.replaceChildren(...[h("p", { class: "today-head", text: head }), all, ...list].filter(Boolean));
  if (wasOpen && box.querySelector("details")) box.querySelector("details").open = true;
}
