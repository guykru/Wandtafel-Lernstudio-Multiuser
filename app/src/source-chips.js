// Quellen für eine neue Lektion als Auswahl unter der Eingabe: «Oder aus: Bildern · Website · Text · PDF».
// Jede Auswahl zeigt oder verbirgt ihr Feld. items: [[Beschriftung, Kennung, Feld]] – ein fehlendes Feld (null) bekommt keinen Knopf.
let seq = 0;
export function sourceChips(h, items) {
  const row = h("div", { class: "sources", role: "group", "aria-label": "Lektion aus einer Quelle" }, h("span", { class: "meta", text: "Oder aus:" }));
  const panel = h("div", { class: "newtopic source-fields" });
  const hint = h("p", { class: "meta source-hint", role: "status" });
  const filled = (node) => [node, ...node.querySelectorAll("input, textarea")].some((f) => (f.files?.length ?? 0) > 0 || (typeof f.value === "string" && f.type !== "file" && f.type !== "checkbox" && f.value.trim() !== ""));
  for (const [label, key, node] of items) {
    if (!node) continue;
    if (!node.id) node.id = `source-${key}-${++seq}`;
    node.hidden = true;
    const chip = h("button", { type: "button", class: "chip", "data-act": "source", "data-source": key, "aria-expanded": "false", "aria-controls": node.id, text: label });
    chip.addEventListener("click", () => {
      // Schliessen nur, wenn das Feld leer ist: nichts Eingegebenes verschwindet unbemerkt (es würde beim Erstellen trotzdem mitzählen).
      const open = node.hidden || filled(node);
      hint.textContent = !node.hidden && open ? "Das Feld hat Inhalt. Leere es, um es zu schliessen." : "";
      node.hidden = !open; chip.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) (node.matches("input, textarea") ? node : node.querySelector("input, textarea"))?.focus?.();
    });
    row.appendChild(chip); panel.appendChild(node);
  }
  panel.addEventListener("input", () => { hint.textContent = ""; });
  return { node: h("div", { class: "source-box" }, row, hint, panel), row };
}
