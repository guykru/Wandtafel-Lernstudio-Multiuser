// Mehrere Lektionen markieren und zusammen löschen (Wandtafel und Liste im Modus «Lektionen löschen»).
// box: hier stehen Zahl, Knöpfe und die Rückfrage. remove(id) löscht eine Lektion; after() zeichnet danach neu.
// say(t): t ist ein Satz oder eine Liste von Sätzen (dann je Satz ein Element, damit die Übersetzung greift).
// onBusy(an): das Löschen beginnt oder endet (die Einstellungen lesen solange keine Sicherung ein, Prüfung 5.12. Abend M4).
// begin() / end(): um den bestätigten Lauf herum, end() auch im Fehlerfall (Prüfung 5, L2: Abgleich anhalten, Kanten und Warteschlange einmal lesen).
// onChange(): die Auswahl hat sich geändert (die Karte zeichnet die Markierung nach). returnFocus: dorthin geht der Fokus, wenn alles gelöscht ist.
export function createBulkDelete({ h, box, titleOf = (id) => id, remove, say = () => {}, after = () => {}, onChange = () => {}, messageOf = () => "Der Rest hat nicht geklappt. Versuch es nochmals.", returnFocus = null, backup = null, onBusy = () => {}, begin = null, end = () => {}, clock = () => Date.now(), limit = () => { let t; return Object.assign(new Promise((r) => { t = globalThis.setTimeout(r, 30000); t.unref?.(); }), { cancel: () => globalThis.clearTimeout(t) }); } }) {
  const picked = new Set();
  const many = (n, one, more) => (n === 1 ? one : more.replace("%", String(n)));
  const pending = new Map(); // Löschaufträge, die das Zeitlimit überschritten haben und noch laufen
  let busy = false, run = 0, allBefore = null; // allBefore: die Rückfrage für alle ist offen; die Auswahl von vorher // run: ein neuer Stand der Auswahl macht eine wartende Sicherung gegenstandslos
  const draw = () => {
    run++; allBefore = null; onChange();
    // Während des Löschens gibt es nichts zu klicken: ein «Aufheben» könnte den bestätigten Lauf nicht mehr stoppen.
    if (busy) { box.replaceChildren(h("p", { class: "note", role: "status", text: "Die Lektionen werden gelöscht …" })); return; }
    if (!picked.size) { box.replaceChildren(); return; }
    const n = picked.size;
    box.replaceChildren(h("div", { class: "note", role: "group", "aria-label": "Markierte Lektionen" },
      h("p", { text: many(n, "1 Lektion markiert.", "% Lektionen markiert.") }),
      h("div", { class: "controls" },
        h("button", { type: "button", class: "primary", "data-act": "delete-picked", text: many(n, "1 Lektion löschen", "% Lektionen löschen"), onclick: () => ask() }),
        h("button", { type: "button", "data-act": "pick-clear", text: "Auswahl aufheben", onclick: () => { api.clear(); after(); returnFocus?.focus?.(); } })))); // der Knopf ist weg: zurück zum auslösenden Knopf
  };
  // Eine Rückfrage für alle; die Titel stehen dabei, damit nichts aus Versehen mitgeht.
  // note: Zeilen, die über der Rückfrage stehen (z. B. das Ergebnis der Sicherung).
  // before: die Auswahl vor «Alle löschen»; «Abbrechen» stellt sie wieder her.
  function ask(note = [], all = false, before = []) {
    const ids = [...picked], n = ids.length, shown = clock();
    const twice = (ev) => ev?.detail > 1 && clock() - shown < 700; // der zweite Klick eines Doppelklicks zählt nicht
    const confirmBtn = h("button", { type: "button", "data-act": "delete-confirm", text: "Endgültig löschen" });
    // Nach «Alle löschen» hebt «Abbrechen» die Auswahl wieder auf: sonst bliebe alles markiert, ohne dass man es gewählt hat.
    const cancelBtn = h("button", { type: "button", "data-act": "delete-cancel", text: "Abbrechen", onclick: (ev) => { if (twice(ev)) return; if (all) { picked.clear(); for (const id of before) picked.add(id); draw(); after(); returnFocus?.focus?.(); } else { draw(); box.querySelector('[data-act="delete-picked"]')?.focus?.(); } } });
    // Alle löschen braucht eine bewusste zweite Handlung: erst das Häkchen gibt den Knopf frei.
    const sure = all ? h("input", { type: "checkbox", "data-act": "delete-all-sure", onchange: () => { confirmBtn.disabled = !sure.checked; } }) : null;
    if (sure) confirmBtn.disabled = true;
    confirmBtn.addEventListener("click", async (ev) => {
      if (busy || confirmBtn.disabled || twice(ev)) return; // der zweite Klick eines Doppelklicks ist keine Bestätigung
      busy = true; try { onBusy(true); } catch { /* nur Meldung */ } draw();
      let done = 0, known = null;
      // begin(): einmal vor dem Lauf (Abgleich anhalten, Kanten und Warteschlange lesen); was es liefert, geht an jedes remove(id, known). Scheitert oder hängt es, liest jedes Löschen selbst.
      if (begin) { const wait = limit(); try { known = (await Promise.race([Promise.resolve().then(begin), wait.then(() => null)])) ?? null; } catch { known = null; } finally { wait.cancel?.(); } }
      try {
        for (const id of ids) {
          const job = pending.get(id) ?? remove(id, known);
          const timer = limit();
          try { await Promise.race([job, timer.then(() => { throw { code: "timeout" }; })]); }
          catch (e) {
            // Wird der Auftrag später doch fertig, zieht die Anzeige nach; ein neuer Versuch wartet auf denselben Auftrag.
            if (e?.code === "timeout" && !pending.has(id)) { pending.set(id, job); job.then(() => { pending.delete(id); picked.delete(id); if (!busy) { try { onBusy(pending.size > 0); } catch { /* nur Meldung */ } if (allBefore) { const before = allBefore; picked.clear(); for (const b of before) if (b !== id) picked.add(b); } const d = box.ownerDocument, had = box.contains(d.activeElement); draw(); after(); say("Eine Lektion, deren Löschen hing, ist jetzt gelöscht."); if (had && (!d.activeElement || d.activeElement === d.body)) returnFocus?.focus?.(); } }, () => { pending.delete(id); if (!busy) try { onBusy(pending.size > 0); } catch { /* nur Meldung */ } }); }
            throw e;
          } finally { timer.cancel?.(); }
          pending.delete(id); picked.delete(id); done++;
        } // limit: ein hängender Speicher blockiert nicht für immer
        say(many(done, "1 Lektion gelöscht.", "% Lektionen gelöscht."));
      } catch (e) { say([`${done} von ${n} gelöscht.`, messageOf(e)]); } // je Satz ein Stück: einzeln übersetzbar
      finally { busy = false; try { end(); } catch { /* nur Aufräumen */ } try { onBusy(pending.size > 0); /* ein hängendes Löschen läuft weiter: die Sperre bleibt (Prüfer) */ } catch { /* nur Meldung */ } draw(); after(); (box.querySelector('[data-act="delete-picked"]') ?? returnFocus)?.focus?.(); }
    });
    const what = all && n > 1 ? h("p", { text: `Alle ${n} Lektionen endgültig löschen? Das lässt sich nicht rückgängig machen.` }) : n === 1 ? h("p", { text: `«${titleOf(ids[0])}» wirklich löschen? Das lässt sich nicht rückgängig machen. Unterlektionen bleiben erhalten.` })
      : h("p", { text: `${n} Lektionen wirklich löschen? Das lässt sich nicht rückgängig machen. Unterlektionen bleiben erhalten.` });
    box.replaceChildren(h("div", { class: "note", role: "group", "aria-label": "Lektionen löschen" }, what,
      ...note.map((t) => h("p", t.startsWith("Achtung") ? { class: "warn", role: "alert", text: t } : { class: "meta", text: t })),
      ...(n > 1 ? [h("ul", { class: "picked-list" }, ...ids.slice(0, 12).map((id) => h("li", { translate: "no", text: String(titleOf(id)) })), ...(n > 12 ? [h("li", { text: `und ${n - 12} weitere` })] : []))] : []),
      sure ? h("label", { class: "check" }, sure, h("span", { text: n === 1 ? "Ja, die Lektion löschen" : `Ja, alle ${n} Lektionen löschen` })) : null,
      h("div", { class: "controls" }, cancelBtn, confirmBtn)));
    allBefore = all ? before : null;
    cancelBtn.focus?.();
  }
  // Ganze Wandtafel löschen: zuerst die Sicherung anbieten, dann dieselbe Rückfrage wie sonst. backup(): lädt die Sicherung herunter und liefert die Sätze dazu.
  function askAll(allIds) {
    if (busy) return;
    const first = allIds();
    if (!first.length) return;
    draw(); // ein früherer Ablauf ist damit erledigt
    const my = run, opened = clock();
    // Die Lektionen werden erst jetzt gezählt: was inzwischen dazukam oder verschwand, stimmt in der Rückfrage.
    const before = [...picked];
    const go = (note) => { if (busy || my !== run) return; const ids = allIds(); picked.clear(); for (const id of ids) picked.add(id); onChange(); if (ids.length) ask(note, true, before); else box.replaceChildren(); };
    const status = h("p", { class: "msg", role: "status" });
    const skip = h("button", { type: "button", "data-act": "delete-all-skip", text: "Ohne Sicherung fortfahren", onclick: () => { if (skip.getAttribute("aria-disabled") === "true") return; go(["Du fährst ohne Sicherung fort."]); } });
    const lock = (on) => { for (const b of [save, skip]) b?.setAttribute("aria-disabled", on ? "true" : "false"); }; // aria-disabled: der geklickte Knopf behält den Fokus
    const save = backup ? h("button", { type: "button", class: "primary", "data-act": "delete-all-backup", text: "Sicherung herunterladen", onclick: async () => {
      if (save.getAttribute("aria-disabled") === "true") return;
      lock(true); status.textContent = "Die Sicherung wird zusammengestellt …";
      try { go(await backup(allIds())); } catch { lock(false); status.textContent = "Die Sicherung wurde nicht gespeichert. Versuch es nochmals."; }
    } }) : null;
    box.replaceChildren(h("div", { class: "note", role: "group", "aria-label": "Alle Lektionen löschen" },
      h("p", { text: first.length === 1 ? "Die eine Lektion löschen?" : `Alle ${first.length} Lektionen löschen?` }),
      h("p", { text: backup ? "Fortschritt, Notizen, eigene Karten und Bilder gehen mit. Sichere die Wandtafel zuerst: Aus der Datei lässt sich alles wieder einlesen." : "Fortschritt, Notizen, eigene Karten und Bilder gehen mit. In diesem Fenster lässt sich keine Sicherung herunterladen." }),
      status, h("div", { class: "controls" }, save, skip,
        h("button", { type: "button", "data-act": "delete-cancel", text: "Abbrechen", onclick: (ev) => { if (ev?.detail > 1 && clock() - opened < 700) return; draw(); returnFocus?.focus?.(); } }))));
    (save ?? box.querySelector('[data-act="delete-cancel"]'))?.focus?.();
  }
  const api = {
    allButton: (allIds) => h("button", { type: "button", "data-act": "delete-all", text: "Alle Lektionen löschen", onclick: () => askAll(allIds) }),
    has: (id) => picked.has(id), count: () => picked.size, busy: () => busy,
    toggle(id) { if (busy) return; if (picked.has(id)) picked.delete(id); else picked.add(id); draw(); },
    clear() { if (busy) return; picked.clear(); draw(); },
    // Lektionen, die es nicht mehr gibt (anderes Fenster, Task), fallen aus der Auswahl.
    // Ist eine Lektion anderswo verschwunden, während die Rückfrage für alle offen ist, gilt wieder die Auswahl von vorher (nicht «alle» ohne Häkchen).
    keep(ids) { if (busy) return; let changed = false; for (const id of [...picked]) if (!ids.has(id)) { picked.delete(id); changed = true; } if (!changed) return; if (allBefore) { const before = allBefore; picked.clear(); for (const id of before) if (ids.has(id)) picked.add(id); } draw(); },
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
