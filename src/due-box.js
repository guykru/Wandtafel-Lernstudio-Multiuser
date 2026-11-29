// Kasten «fällige Karten» in der Zeile «Heute» der Landkarte (Modus «Lernen»).
// due: [{ id, title, due }]. reviewLesson(id) wiederholt eine Lektion; reviewAll (oder null) startet die gemischte Wiederholung.
export function renderDue(h, box, due, { reviewLesson, reviewAll = null }) {
  const total = due.reduce((n, d) => n + d.due, 0);
  const row = (d) => h("p", {}, h("button", { type: "button", "data-act": "review", onclick: () => reviewLesson(d.id) }, h("span", { text: "Wiederholen: " }), h("span", { translate: "no", text: d.title })),
    h("span", { class: "meta", text: d.due === 1 ? " 1 Karte" : ` ${d.due} Karten` }));
  const wasOpen = !!box.querySelector("details")?.open;
  // Eine Lektion: der Knopf steht gleich da. Mehrere: aufklappbar, damit die Zeile kurz bleibt.
  const list = due.length > 1 ? [h("details", {}, h("summary", { text: `${due.length} Lektionen zeigen` }), ...due.slice(0, 8).map(row),
    ...(due.length > 8 ? [h("p", { class: "meta", text: due.length === 9 ? "und 1 weitere Lektion" : `und ${due.length - 8} weitere Lektionen` })] : []))] : due.map(row);
  // Gemischt über alle Lektionen: lohnt sich ab zwei Lektionen mit fälligen Karten
  const all = reviewAll && due.length > 1 ? h("p", {}, h("button", { type: "button", class: "primary", "data-act": "review-all", text: "Alle fälligen Karten gemischt wiederholen", onclick: reviewAll })) : null;
  box.replaceChildren(...[h("p", { class: "today-head", text: total ? `${total} ${total === 1 ? "Karte" : "Karten"} fällig` : "Heute ist keine Karte fällig." }), all, ...list].filter(Boolean));
  if (wasOpen && box.querySelector("details")) box.querySelector("details").open = true;
}
