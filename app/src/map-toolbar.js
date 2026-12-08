// Werkzeugleiste der Wandtafel (Mockup «Werkzeugleiste», Guy 7.12.2026): Umschalter Tafel · Liste · Poster, Zoom als Gruppe, Menü «…».

import { closeOutside } from "./topbar.js";

// Zoom als schmale Gruppe; pct zeigt den Massstab (100 % = ganze Tafel).
export function zoomGroupOf(h, { zoomBy, zoomFit }) {
  const pct = h("span", { class: "zoom-pct", "aria-hidden": "true", translate: "no", text: "100 %" });
  const node = h("span", { class: "zoom-group keep-space", role: "group", "aria-label": "Zoom" },
    h("button", { type: "button", "data-act": "zoom-out", "aria-label": "Tafel verkleinern", title: "Verkleinern", text: "−", onclick: () => zoomBy(0.8) }), pct,
    h("button", { type: "button", "data-act": "zoom-in", "aria-label": "Tafel vergrössern", title: "Vergrössern", text: "+", onclick: () => zoomBy(1.25) }),
    h("span", { class: "zoom-sep", "aria-hidden": "true" }),
    h("button", { type: "button", "data-act": "zoom-fit", class: "icon-btn", title: "Ganze Tafel", text: "Ganze Tafel", onclick: zoomFit }));
  return { node, pct };
}

// Knöpfe «Tafel» und «Liste» des Umschalters; show(list) wählt die Ansicht. sync zeigt, welche gilt (beim Poster keine der beiden;
// der Poster-Knopf trägt selbst aria-pressed, damit genau eine der drei Ansichten als gewählt gilt: neunte Prüfung, E7).
export function viewButtons(h, show) {
  const mapBtn = h("button", { type: "button", "data-act": "map-view", "aria-pressed": "true", text: "Tafel", onclick: () => show(false) });
  const listBtn = h("button", { type: "button", "data-act": "list-view", "aria-pressed": "false", text: "Liste", onclick: () => show(true) });
  const sync = (listOn, posterOn) => { mapBtn.setAttribute("aria-pressed", String(!listOn && !posterOn)); listBtn.setAttribute("aria-pressed", String(listOn && !posterOn)); };
  return { mapBtn, listBtn, sync };
}

// Die Gruppe rechts in der Zeile; die Sortierung der Liste steht im Platz des Zooms (beide in derselben Zelle): nichts verschiebt sich beim Umschalten.
export const toolGroup = (h, { views, zoom, listSel, more }) => h("span", { class: "tool-group" },
  h("span", { class: "view-seg", role: "group", "aria-label": "Ansicht" }, ...views), h("span", { class: "zoom-slot" }, zoom, listSel), more);

// Menü «…»: Auf schmalen Fenstern stehen «Tafel aufräumen» und «Weg zeigen» darin;
// breit zeigt das CSS die Knöpfe direkt in der Zeile (.more-items { display: contents }). items: [{ button, box }] – box: was der Knopf öffnet.
export function mapMoreMenu(h, win, items) {
  const moreItems = h("span", { class: "more-items", id: "map-more-items" }, ...items.map((i) => i.button));
  const moreBtn = h("button", { type: "button", class: "icon-btn", "data-act": "map-more", "aria-expanded": "false", "aria-controls": "map-more-items", title: "Weitere Werkzeuge", text: "Weitere Werkzeuge" });
  const node = h("span", { class: "map-more" }, moreBtn, moreItems);
  const isOpen = () => node.classList.contains("open");
  const set = (on) => { node.classList.toggle("open", on); moreBtn.setAttribute("aria-expanded", String(on)); watch(on); };
  const watch = closeOutside(node, win, () => set(false)); // Klick daneben, Ansichtswechsel (neunte Prüfung, E1)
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
