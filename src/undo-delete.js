// Löschen einer einzelnen Lektion mit «Rückgängig» statt Rückfrage: Die Lektion gilt in diesem Fenster sofort als weg (has),
// wirklich gelöscht wird erst nach der Frist. Der zweite Klick eines Doppelklicks zählt bei «Rückgängig» nicht. Wird die Seite vorher geschlossen, bleibt die Lektion.
// bands: Element für die Hinweise. onChange: die Ansichten neu zeichnen. timers: { set, clear } (für Tests ersetzbar).
export function createUndoDelete({ h, bands, removeLesson, messageOf = () => "", onChange = () => {}, say = () => {}, ms = 10000,
  timers = { set: (fn, t) => { const id = globalThis.setTimeout(fn, t); id?.unref?.(); return id; }, clear: (id) => globalThis.clearTimeout(id) } }) {
  const pending = new Map(); // id → { timer, band }
  const drop = (id) => { const p = pending.get(id); if (!p) return null; pending.delete(id); p.band.remove(); return p; };
  async function commit(id, title) {
    if (!pending.has(id)) return;
    pending.get(id).band.remove();
    try { await removeLesson(id); pending.delete(id); onChange(); }
    catch (e) { pending.delete(id); onChange(); say(`«${title}» wurde nicht gelöscht.`, messageOf(e)); }
  }
  return {
    has: (id) => pending.has(id),
    cancel(id) { const p = drop(id); if (!p) return false; timers.clear(p.timer); onChange(); return true; },
    // Alle vorgemerkten Lektionen bleiben (vor dem Einspielen einer Sicherung).
    cancelAll() { const ids = [...pending.keys()]; for (const id of ids) { const p = drop(id); if (p) timers.clear(p.timer); } if (ids.length) onChange(); },
    start(id, title) {
      if (pending.has(id)) return;
      const name = String(title ?? "Lektion");
      const band = h("div", { class: "band undo-band", role: "status" }, h("span", { class: "undo-title", translate: "no", text: `«${name}»` }), h("span", { text: " gelöscht. " }),
        h("button", { type: "button", "data-act": "undo-delete", text: "Rückgängig", onclick: (ev) => { if (ev.detail > 1) return; const p = drop(id); if (p) { timers.clear(p.timer); onChange(id); } } }));
      pending.set(id, { band, timer: timers.set(() => commit(id, name), ms) });
      bands.appendChild(band);
      onChange();
    },
  };
}
