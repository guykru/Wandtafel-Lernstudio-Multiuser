// Reiter «Üben» als Kacheln (Mockup «weitere Teile» 3, Guy 7.12.2026): drei Gruppen, je Übung ein Satz und die ungefähre Dauer.
// Die Übungen selbst bleiben die bisherigen Klappen (details.selftest); zu sehen sind zugeklappt nur ihre Kopfzeilen, als Kacheln.
// Eine geöffnete Übung steht allein im Reiter, «‹ Alle Übungen» klappt sie zu und führt zurück. Ohne Bewegung (nur CSS-Zustände).
export const TILE_TEXT = {
  selftest: ["Fragen aus den Karteikarten, mit eigener Antwort.", "ca. 2 Min. · ohne Claude"],
  mc: ["Auswahlfragen zur Lektion, sofort ausgewertet.", "ca. 2 Min. · Claude schreibt die Fragen einmal"],
  explain: ["In eigenen Worten; Claude sagt, was stimmt und was fehlt.", "ca. 3 Min. · 1 Claude-Aufruf"],
  rebuild: ["Die Kästen in der richtigen Reihenfolge setzen. Keine Note.", "ca. 2 Min. · ohne Claude"],
  "explain-board": ["Per Stimme oder Text; Pfeile leuchten, wenn du sie erklärst.", "ca. 3 Min. · 1 Claude-Aufruf"],
  trouble: ["Symptom lesen, Ursache finden.", "ca. 3 Min. · ohne Claude"],
  incident: ["Eine Lage aus der Praxis; du entscheidest, was du prüfst.", "ca. 5 Min. · Claude schreibt die Lage einmal"],
};
const GROUPS = [["Wissen prüfen", ["selftest", "mc", "explain"]], ["An der Tafel", ["rebuild", "explain-board"]], ["Praxis", ["trouble", "incident"]]];

// boxes: die Klappen in beliebiger Reihenfolge (null wird übergangen). Liefert { nodes, sync }: nodes kommen in den Reiter,
// sync() blendet leere Gruppen aus (nach einem Moduswechsel oder geänderten Lernhilfen).
export function practiceTiles(h, boxes) {
  const all = boxes.filter(Boolean);
  for (const box of all) {
    const t = TILE_TEXT[box.id], sum = box.querySelector(":scope > summary");
    if (!t || !sum || sum.querySelector(".tile-desc")) continue;
    sum.classList.add("tile-sum");
    sum.append(h("span", { class: "tile-desc", text: t[0] }), h("span", { class: "tile-meta", text: t[1] }));
  }
  const back = h("button", { type: "button", class: "tile-back", "data-act": "tiles-back", text: "Alle Übungen" });
  const groups = GROUPS.map(([title, ids]) => {
    const mine = ids.map((id) => all.find((b) => b.id === id)).filter(Boolean);
    return mine.length ? h("section", { class: "tile-group", "aria-label": title }, h("p", { class: "tile-head", text: title }), h("div", { class: "tile-grid" }, ...mine)) : null;
  }).filter(Boolean);
  const rest = all.filter((b) => !groups.some((g) => g.contains(b))); // unbekannte Klappen bleiben sichtbar, unten
  const open = () => all.find((b) => b.open && !b.hidden) ?? null;
  const mark = () => { const o = open(); back.hidden = !o; back.parentElement?.classList.toggle("tile-open", !!o); };
  for (const b of all) b.addEventListener("toggle", () => {
    if (b.open) for (const other of all) if (other !== b && other.open) other.open = false; // eine Übung auf einmal
    mark();
  });
  back.addEventListener("click", () => { const o = open(); if (!o) return; o.open = false; mark(); o.querySelector(":scope > summary")?.focus?.(); });
  const sync = () => { for (const g of groups) g.hidden = ![...g.querySelectorAll("details.selftest")].some((b) => !b.hidden); mark(); };
  back.hidden = true;
  return { nodes: [back, ...groups, ...rest], sync, mark };
}
