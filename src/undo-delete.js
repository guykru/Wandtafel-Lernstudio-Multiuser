// Löschen einer einzelnen Lektion mit «Rückgängig» statt Rückfrage: Die Lektion gilt in diesem Fenster sofort als weg (has),
// wirklich gelöscht wird erst nach der Frist. Der zweite Klick eines Doppelklicks zählt bei «Rückgängig» nicht. Wird die Seite vorher geschlossen, bleibt die Lektion.
// bands: Element für die Hinweise. onChange: die Ansichten neu zeichnen. timers: { set, clear } (für Tests ersetzbar).
// refocus(): wohin der Fokus geht, wenn er mit dem Hinweis verschwände und das Neuzeichnen ihn nirgends hinsetzt (Prüfung 5.12.2026, Befund 8).
export function createUndoDelete({ h, bands, removeLesson, messageOf = () => "", onChange = () => {}, say = () => {}, ms = 10000, refocus = () => {},
  timers = { set: (fn, t) => { const id = globalThis.setTimeout(fn, t); id?.unref?.(); return id; }, clear: (id) => globalThis.clearTimeout(id) } }) {
  const pending = new Map(); // id → { timer, band }
  const doc = bands.ownerDocument;
  const lost = () => { const a = doc?.activeElement; return !!doc && (!a || a === doc.body || !a.isConnected); };
  // Stand der Fokus im Hinweis, geht er nach dem Neuzeichnen dorthin, wo onChange ihn setzt, sonst zu refocus()
  const after = (had, done) => Promise.resolve(done).then(() => { if (had && lost()) refocus(); }, () => { if (had && lost()) refocus(); });
  const drop = (id) => { const p = pending.get(id); if (!p) return null; pending.delete(id); p.band.remove(); return p; };
  const undo = (id) => { const p = pending.get(id); if (!p || p.busy) return; const had = p.band.contains(doc?.activeElement); drop(id); timers.clear(p.timer); after(had, onChange(id)); };
  // Strg+Z oder Cmd+Z (Entscheid Guy, 5.12.2026): holt die zuletzt gelöschte Lektion zurück. In einem Textfeld gilt die Taste dem Feld; Umschalt+Z ist Wiederholen.
  // Ein leeres Feld, in das seit dem Fokus nicht getippt wurde, hat nichts rückgängig zu machen: dort gilt die Taste der Lektion
  // (nach dem Löschen der letzten Lektion steht der Fokus im Themenfeld; Prüfung 5.12.2026 nachmittags).
  const typed = new WeakSet();
  doc?.addEventListener("input", (ev) => { if (ev.target) typed.add(ev.target); }, true);
  doc?.addEventListener("focusin", (ev) => { if (ev.target) typed.delete(ev.target); }, true);
  const fresh = (t) => t?.matches?.("input, textarea") && t.value === "" && !typed.has(t);
  const editable = (t) => !!t?.closest?.("input, textarea, select, [contenteditable=''], [contenteditable='true']") && !fresh(t);
  doc?.addEventListener("keydown", (ev) => {
    if (ev.defaultPrevented || !(ev.ctrlKey || ev.metaKey) || ev.shiftKey || ev.altKey || String(ev.key).toLowerCase() !== "z" || editable(ev.target)) return;
    const last = [...pending.entries()].filter(([, p]) => !p.busy).at(-1);
    if (!last) return;
    ev.preventDefault(); undo(last[0]);
  });
  async function commit(id, title) {
    if (!pending.has(id)) return;
    const entry = pending.get(id), band = entry.band, had = band.contains(doc?.activeElement);
    entry.busy = true; // wird gelöscht: Strg+Z holt sie nicht mehr zurück (Prüfer)
    band.remove();
    try { await removeLesson(id); pending.delete(id); await after(had, onChange()); }
    catch (e) { pending.delete(id); await after(had, onChange()); say(`«${title}» wurde nicht gelöscht.`, messageOf(e)); }
  }
  return {
    has: (id) => pending.has(id),
    // Läuft das Löschen schon (busy), ist es zu spät: nichts melden, als bliebe die Lektion (Prüfung 5.12.2026 nachmittags)
    cancel(id) { if (pending.get(id)?.busy) return false; const p = drop(id); if (!p) return false; timers.clear(p.timer); onChange(); return true; },
    // Alle vorgemerkten Lektionen bleiben (vor dem Einspielen einer Sicherung).
    cancelAll() { const ids = [...pending.entries()].filter(([, p]) => !p.busy).map(([id]) => id); for (const id of ids) { const p = drop(id); if (p) timers.clear(p.timer); } if (ids.length) onChange(); },
    start(id, title) {
      if (pending.has(id)) return;
      const name = String(title ?? "Lektion");
      const band = h("div", { class: "band undo-band", role: "status" }, h("span", { text: "«" }), h("span", { class: "undo-title", translate: "no", text: name }), h("span", { text: "»" }) /* Anführungszeichen übersetzbar (“”), der Titel nicht */, h("span", { text: " gelöscht. " }),
        h("button", { type: "button", "data-act": "undo-delete", text: "Rückgängig", title: "Rückgängig (Strg+Z oder Cmd+Z)", "aria-keyshortcuts": "Control+Z Meta+Z", onclick: (ev) => { if (ev.detail > 1) return; undo(id); } }));
      const entry = { band, timer: timers.set(() => commit(id, name), ms) };
      pending.set(id, entry);
      // Solange der Fokus auf dem Hinweis steht, läuft die Frist nicht ab; verlässt er ihn, beginnt sie neu (Befund 8: mit der Tastatur in 10 s kaum erreichbar)
      band.addEventListener("focusin", () => { if (pending.get(id) === entry && entry.timer !== null) { timers.clear(entry.timer); entry.timer = null; } });
      band.addEventListener("focusout", (ev) => { if (pending.get(id) === entry && entry.timer === null && !band.contains(ev.relatedTarget)) entry.timer = timers.set(() => commit(id, name), ms); });
      bands.appendChild(band);
      onChange();
    },
  };
}
