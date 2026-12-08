// Kopfzeile auf dem Handy (Mockup «weitere Teile» 1, Guy 7.12.2026): schmale Zeile, die Reiter stehen unten (nur CSS),
// Anleitung und Vollbild im Menü «…». Breit zeigt das CSS beide Knöpfe direkt in der Zeile (.topbar-items { display: contents }).
// Ein offenes Menü «…» schliesst auch bei Klick oder Tippen daneben und beim Wechsel der Ansicht (neunte Prüfung, E1):
// focusout allein genügt nicht, wenn die Stelle daneben keinen Fokus nimmt. Die Lauscher hängen nur, solange das Menü offen ist.
export function closeOutside(node, win, close) {
  const doc = node.ownerDocument;
  const onDown = (ev) => { if (!node.contains(ev.target)) close(); };
  return (on) => {
    for (const t of ["pointerdown", "mousedown"]) { doc.removeEventListener(t, onDown, true); if (on) doc.addEventListener(t, onDown, true); }
    win?.removeEventListener?.("hashchange", close); if (on) win?.addEventListener?.("hashchange", close);
  };
}

export function topbarMenu(h, win, buttons) {
  const items = h("span", { class: "topbar-items", id: "topbar-items" }, ...buttons.filter(Boolean));
  const more = h("button", { type: "button", class: "icon-btn topbar-more", "data-act": "topbar-more", "aria-expanded": "false", "aria-controls": "topbar-items", title: "Weitere", text: "Weitere" });
  const node = h("span", { class: "topbar-menu" }, more, items);
  const isOpen = () => node.classList.contains("open");
  const set = (on) => { node.classList.toggle("open", on); more.setAttribute("aria-expanded", String(on)); watch(on); };
  const watch = closeOutside(node, win, () => set(false));
  more.addEventListener("click", () => set(!isOpen()));
  // Nach der Aktion schliesst das Menü; der Fokus darf nicht im verborgenen Menü bleiben oder auf <body> fallen (Prüfung PR 216).
  items.addEventListener("click", (ev) => { if (!ev.target.closest?.("button") || !isOpen()) return; set(false); const a = node.ownerDocument.activeElement; if (!a || a === node.ownerDocument.body || items.contains(a)) more.focus(); });
  node.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && isOpen()) { ev.preventDefault(); ev.stopPropagation(); set(false); more.focus(); } });
  node.addEventListener("focusout", (ev) => { if (ev.relatedTarget && !node.contains(ev.relatedTarget)) set(false); });
  // Im zugeklappten Menü lässt sich ein Knopf nicht fokussieren (z. B. «i» nach dem Schliessen der Anleitung): dann bekommt «…» den Fokus.
  const folded = () => !isOpen() && win.getComputedStyle?.(items)?.display === "none";
  for (const b of buttons.filter(Boolean)) { const own = b.focus.bind(b); b.focus = (o) => (folded() ? more.focus(o) : own(o)); }
  return node;
}

// Zahl der fälligen Karten am Reiter «Karteikarten» (nur Modus Lernen; null nimmt sie weg).
export function markDue(link, total) {
  if (!link) return;
  if (total > 0) link.setAttribute("data-count", String(total)); else link.removeAttribute("data-count");
}
