// Reiter: mehrere Bereiche an derselben Stelle, immer nur einer sichtbar. Bedienbar mit Maus und Tastatur (Pfeile, Pos1, Ende).
// names: [[id, Beschriftung], …]. h: der Element-Helfer der App.
export function createTabs(h, names, { label = "", onPick = () => {} } = {}) {
  const panels = new Map(), buttons = new Map();
  let now = names[0]?.[0] ?? null;
  const usable = () => names.map(([id]) => id).filter((id) => !buttons.get(id).disabled);
  const draw = () => {
    // Liegt der Fokus im Bereich, der gleich verschwindet, geht er auf den gewählten Reiter statt auf die Seite (Prüfung 5 vom 6.12.2026).
    // Ebenso, wenn er auf einem Reiter liegt, der nicht mehr gewählt ist (neunte Prüfung, D7): sonst stünde er auf einem Reiter mit tabindex -1.
    const a = buttons.get(now)?.ownerDocument?.activeElement, lost = !!a && ([...panels].some(([id, p]) => id !== now && !p.hidden && p.contains(a)) || [...buttons].some(([id, b]) => id !== now && b === a));
    for (const [id, p] of panels) p.hidden = id !== now;
    for (const [id, b] of buttons) { b.setAttribute("aria-selected", String(id === now)); b.tabIndex = id === now ? 0 : -1; }
    if (lost) buttons.get(now).focus?.({ preventScroll: true });
  };
  const pick = (id, { focus = false, silent = false } = {}) => {
    if (!buttons.has(id) || buttons.get(id).disabled) return false;
    const changed = id !== now;
    now = id; draw();
    if (focus) buttons.get(id).focus?.();
    if (changed && !silent) onPick(id);
    return true;
  };
  const bar = h("div", { class: "tabs", role: "tablist", "aria-label": label || null }, ...names.map(([id, text]) => {
    const b = h("button", { type: "button", role: "tab", id: `tab-${id}`, "aria-controls": `panel-${id}`, text, onclick: () => pick(id) });
    buttons.set(id, b); return b;
  }));
  const hint = h("span", { id: "tabs-hint", text: "mit Inhalt" }); hint.hidden = true; bar.appendChild(hint); // Beschreibung für Reiter mit Punkt
  bar.addEventListener("keydown", (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return; // Alt+Pfeil ist im Browser «Zurück/Vor»: nicht schlucken (neunte Prüfung, D6)
    const list = usable(), at = list.indexOf(now);
    const to = ev.key === "ArrowRight" ? list[(at + 1) % list.length] : ev.key === "ArrowLeft" ? list[(at - 1 + list.length) % list.length] : ev.key === "Home" ? list[0] : ev.key === "End" ? list.at(-1) : null;
    if (!to) return;
    ev.preventDefault(); pick(to, { focus: true });
  });
  const panel = (id, ...kids) => {
    const p = h("div", { class: "tabpanel", role: "tabpanel", id: `panel-${id}`, "aria-labelledby": `tab-${id}`, tabindex: "0" }, ...kids.filter(Boolean));
    panels.set(id, p); draw(); return p;
  };
  // Reiter sperren oder freigeben. Wird der gewählte gesperrt, gilt wieder der erste wählbare.
  const enable = (id, on) => {
    const b = buttons.get(id); if (!b) return;
    const had = !on && b.ownerDocument?.activeElement === b; // ein gesperrter Knopf verliert im Browser den Fokus (Prüfung 16)
    b.disabled = !on;
    if (!on && now === id) { now = usable()[0] ?? now; draw(); }
    if (had && now !== id) buttons.get(now)?.focus?.();
  };
  // Punkt am Reiter: dieser Bereich hat gerade Inhalt. Eine Zahl erscheint als Zähler.
  const dot = (id, on) => {
    const b = buttons.get(id); if (!b) return;
    b.classList.toggle("has", !!on);
    if (typeof on === "number" && on > 0) b.setAttribute("data-count", String(on)); else if (on !== true) b.removeAttribute("data-count"); // Zahl am Reiter (z. B. Notizen); true lässt einen Zähler stehen
    // Beschreibung statt zusammengesetztem Etikett: der Name des Reiters und «mit Inhalt» werden je für sich übersetzt.
    if (on) b.setAttribute("aria-describedby", hint.id); else b.removeAttribute("aria-describedby");
  };
  // Beschriftung eines Reiters ändern (ein Punkt für «mit Inhalt» bleibt)
  const rename = (id, text) => { const b = buttons.get(id); if (!b || b.textContent === text) return; const had = b.classList.contains("has"); b.textContent = text; if (had) dot(id, true); };
  draw();
  return { bar, panel, pick, enable, dot, rename, current: () => now };
}

// Ein Knopf, der verschwindet, gibt den Fokus vorher an «to» ab (Prüfung 5 vom 6.12.2026).
export function hideFocused(doc, b, off, to) { if (off && !b.hidden && doc.activeElement === b) to.focus({ preventScroll: true }); b.hidden = off; }

// Eine Antwort ist da: zum Reiter «Fragen und Notizen» – ausser in einem anderen Bereich wird gerade getippt oder geübt (dann nur Punkt und Meldung).
export function answerTab(tabs, doc, { busy, say }) {
  const tab = tabs.current(), a = doc.activeElement, inside = !!doc.getElementById(`panel-${tab}`)?.contains(a);
  if (tab !== "ask" && ((tab === "test" && (inside || busy())) || (inside && a.matches?.("input, textarea, select")))) { tabs.dot("ask", true); say("Die Antwort steht im Reiter «Fragen und Notizen»."); }
  else tabs.pick("ask");
}
