// Direkt löschen auf der Wandtafel oder in der Liste (aus map-view.js ausgelagert, 22.12.2026).
// War der Tastaturfokus dort, geht er danach zum Nachbarn statt verloren. parts(): die Teile der offenen Wandtafel.
export const createDeleteHere = ({ doc, deleteLesson, allLessons }, parts) => (id, title) => {
  const at = doc.activeElement, home = at?.closest?.("svg.map, #lesson-list"), onMap = !!home?.matches("svg.map");
  const sel = onMap ? ".node" : '[data-act="row-delete"]', key = onMap ? id : `delete:${id}`;
  const all = home ? [...home.querySelectorAll(sel)] : [], i = all.findIndex((n) => n.getAttribute("data-id") === key);
  const next = i < 0 ? null : (all[i + 1] ?? all[i - 1])?.getAttribute("data-id") ?? null;
  deleteLesson(id, title);
  if (!home || i < 0) return;
  const now = [...(doc.querySelector(onMap ? "svg.map" : "#lesson-list")?.querySelectorAll(sel) ?? [])];
  const to = next === null ? null : now.find((n) => n.getAttribute("data-id") === next);
  // die letzte Lektion: weiter mit einer neuen
  if (!allLessons().length) { parts()?.openForm?.(true); parts()?.topic?.focus?.({ preventScroll: true }); return; }
  (to ?? doc.getElementById("map-search"))?.focus?.({ preventScroll: true });
};
