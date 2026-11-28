// Karteikarten: umdrehen, blättern, vorlesen. Ohne Bewertung und ohne Zähler für richtig/falsch.
export function renderCards(el, cards, { speak } = {}) {
  const doc = el.ownerDocument;
  el.replaceChildren();
  const list = Array.isArray(cards) ? cards : [];
  if (!list.length) {
    const p = doc.createElement("p");
    p.className = "empty";
    p.textContent = "Zu dieser Lektion gibt es noch keine Karteikarten.";
    el.appendChild(p);
    return;
  }
  let i = 0, back = false;
  const card = doc.createElement("button");
  card.type = "button"; card.className = "card"; card.setAttribute("translate", "no"); // Inhalt der Lektion
  const count = doc.createElement("span"); count.className = "count";
  const bar = doc.createElement("div"); bar.className = "controls";
  const mk = (label, fn) => { const b = doc.createElement("button"); b.type = "button"; b.textContent = label; b.addEventListener("click", fn); bar.appendChild(b); return b; };
  const side = () => (back ? list[i].back : list[i].front);
  const show = () => {
    card.textContent = side().text;
    card.lang = side().language || "de";
    card.setAttribute("aria-label", (back ? "Rückseite: " : "Vorderseite: ") + side().text);
    count.textContent = `Karte ${i + 1} von ${list.length}`;
  };
  card.addEventListener("click", () => { back = !back; show(); });
  mk("Zurück", () => { if (i > 0) { i--; back = false; show(); } });
  mk("Weiter", () => { if (i < list.length - 1) { i++; back = false; show(); } });
  if (speak) mk("Vorlesen", () => speak({ text: side().text, language: side().language || "de" }));
  bar.appendChild(count);
  el.appendChild(card); el.appendChild(bar);
  show();
}
