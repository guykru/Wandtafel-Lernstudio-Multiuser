// Menü «…» der Werkzeugleiste (Mockup «Werkzeugleiste», Guy 7.12.2026): Auf schmalen Fenstern stehen «Tafel aufräumen» und «Weg zeigen» darin;
// breit zeigt das CSS die Knöpfe direkt in der Zeile (.more-items { display: contents }). items: [{ button, box }] – box: was der Knopf öffnet.
export function mapMoreMenu(h, win, items) {
  const moreItems = h("span", { class: "more-items", id: "map-more-items" }, ...items.map((i) => i.button));
  const moreBtn = h("button", { type: "button", class: "icon-btn", "data-act": "map-more", "aria-expanded": "false", "aria-controls": "map-more-items", title: "Weitere Werkzeuge", text: "Weitere Werkzeuge" });
  const node = h("span", { class: "map-more" }, moreBtn, moreItems);
  const isOpen = () => node.classList.contains("open");
  const set = (on) => { node.classList.toggle("open", on); moreBtn.setAttribute("aria-expanded", String(on)); };
  moreBtn.addEventListener("click", () => set(!isOpen()));
  // Im Menü verschwindet der gewählte Knopf: der Fokus geht in das, was er öffnet, sonst auf «…» (Prüfer 1)
  moreItems.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("button"); if (!b || !isOpen()) return;
    set(false);
    const box = items.find((i) => i.button === b)?.box;
    (box?.querySelector("button, select, input, [tabindex]") ?? moreBtn).focus?.();
  });
  node.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && isOpen()) { ev.preventDefault(); set(false); moreBtn.focus?.(); } });
  node.addEventListener("focusout", (ev) => { if (ev.relatedTarget && !node.contains(ev.relatedTarget)) set(false); });
  // Knopf im zugeklappten Menü: der Fokus geht auf «…»
  const reachable = (b) => (win.getComputedStyle?.(moreItems)?.display === "none" && !moreBtn.hidden ? moreBtn : b);
  // «…» nur, wenn darin etwas steht (Prüfer 6)
  const sync = () => { moreBtn.hidden = items.every((i) => i.button.hidden); if (moreBtn.hidden) set(false); };
  sync();
  return { node, reachable, sync };
}
