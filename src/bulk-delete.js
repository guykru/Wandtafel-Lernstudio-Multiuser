// Mehrere Lektionen markieren und zusammen löschen (Landkarte und Liste im Modus «Lektionen löschen»).
// box: hier stehen Zahl, Knöpfe und die Rückfrage. remove(id) löscht eine Lektion; after() zeichnet danach neu.
export function createBulkDelete({ h, box, titleOf = (id) => id, remove, say = () => {}, after = () => {} }) {
  const picked = new Set();
  const many = (n, one, more) => (n === 1 ? one : more.replace("%", String(n)));
  let busy = false;
  const draw = () => {
    if (!picked.size) { box.replaceChildren(); return; }
    const n = picked.size;
    box.replaceChildren(h("div", { class: "note", role: "group", "aria-label": "Markierte Lektionen" },
      h("p", { text: many(n, "1 Lektion markiert.", "% Lektionen markiert.") }),
      h("div", { class: "controls" },
        h("button", { type: "button", class: "primary", "data-act": "delete-picked", text: many(n, "1 Lektion löschen", "% Lektionen löschen"), onclick: ask }),
        h("button", { type: "button", "data-act": "pick-clear", text: "Auswahl aufheben", onclick: () => { api.clear(); after(); } }))));
  };
  // Eine Rückfrage für alle; die Titel stehen dabei, damit nichts aus Versehen mitgeht.
  function ask() {
    const ids = [...picked], n = ids.length;
    const confirmBtn = h("button", { type: "button", "data-act": "delete-confirm", text: "Endgültig löschen" });
    const cancelBtn = h("button", { type: "button", "data-act": "delete-cancel", text: "Abbrechen", onclick: () => { draw(); box.querySelector('[data-act="delete-picked"]')?.focus?.(); } });
    confirmBtn.addEventListener("click", async () => {
      if (busy) return;
      busy = true; confirmBtn.disabled = true;
      let done = 0;
      try {
        for (const id of ids) { await remove(id); picked.delete(id); done++; }
        say(many(done, "1 Lektion gelöscht.", "% Lektionen gelöscht."));
      } catch { say(`${done} von ${n} gelöscht. Der Rest hat nicht geklappt. Versuch es nochmals.`); }
      finally { busy = false; draw(); after(); }
    });
    const what = n === 1 ? h("p", { text: `«${titleOf(ids[0])}» wirklich löschen? Das lässt sich nicht rückgängig machen. Unterlektionen bleiben erhalten.` })
      : h("p", { text: `${n} Lektionen wirklich löschen? Das lässt sich nicht rückgängig machen. Unterlektionen bleiben erhalten.` });
    box.replaceChildren(h("div", { class: "note", role: "group", "aria-label": "Lektionen löschen" }, what,
      ...(n > 1 ? [h("ul", { class: "picked-list" }, ...ids.map((id) => h("li", { translate: "no", text: String(titleOf(id)) })))] : []),
      h("div", { class: "controls" }, confirmBtn, cancelBtn)));
    cancelBtn.focus?.();
  }
  const api = {
    has: (id) => picked.has(id), count: () => picked.size,
    toggle(id) { if (busy) return; if (picked.has(id)) picked.delete(id); else picked.add(id); draw(); },
    clear() { picked.clear(); draw(); },
    // Lektionen, die es nicht mehr gibt (anderes Fenster, Task), fallen aus der Auswahl.
    keep(ids) { let changed = false; for (const id of [...picked]) if (!ids.has(id)) { picked.delete(id); changed = true; } if (changed) draw(); },
    // Auswahl auf der Karte nachzeichnen: markiert (auch für Vorleseprogramme) oder, ausserhalb des Löschmodus, ohne Zustand.
    mark(svg, on) {
      for (const g of svg.querySelectorAll(".node")) {
        const is = on && picked.has(g.getAttribute("data-id"));
        g.classList.toggle("picked", is);
        if (on) g.setAttribute("aria-pressed", is ? "true" : "false"); else g.removeAttribute("aria-pressed");
      }
    },
  };
  return api;
}
