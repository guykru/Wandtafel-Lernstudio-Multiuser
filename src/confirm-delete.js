// Rückfrage vor dem Löschen einer Lektion, in der Seite (kein Dialog des Browsers).
export function createConfirmDelete({ h, now, removeLesson, messageOf }) {
  // Rückfrage in der Seite; `after` läuft nach erfolgreichem Löschen.
  return function confirmDelete(box, { id, title, say, after, returnFocus }) {
    const confirmBtn = h("button", { type: "button", "data-act": "delete-confirm", text: "Endgültig löschen" });
    const shown = now().getTime(), twice = (ev) => ev.detail > 1 && now().getTime() - shown < 700; // der zweite Klick eines Doppelklicks zählt nicht
    const cancelBtn = h("button", { type: "button", "data-act": "delete-cancel", text: "Abbrechen", onclick: (ev) => { if (twice(ev)) return; box.replaceChildren(); returnFocus?.focus(); } });
    confirmBtn.addEventListener("click", async (ev) => {
      if (twice(ev)) return;
      confirmBtn.disabled = true;
      try { await removeLesson(id); box.replaceChildren(); after(); }
      catch (e) { confirmBtn.disabled = false; say(messageOf(e)); }
    });
    box.replaceChildren(h("div", { class: "note", role: "group", "aria-label": "Lektion löschen" },
      h("p", { text: `«${title}» wirklich löschen? Das lässt sich nicht rückgängig machen. Unterlektionen bleiben erhalten.` }),
      h("div", { class: "controls" }, cancelBtn, confirmBtn)));
    cancelBtn.focus();
  };
}
