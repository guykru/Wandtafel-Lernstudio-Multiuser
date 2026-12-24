// Eine Lektion, die noch entsteht («Sofort starten»): Die Schrittleiste zeigt geplante Schritte gesperrt und gibt sie einzeln frei.
// lesson.steps wächst dabei an Ort; die Ansicht wird nicht neu aufgebaut. planned: Titel aller geplanten Schritte oder null.
export function createGrowth({ h, lesson, stepList, stepBtns, stepBtn, planned = null, tr = (t) => t }) {
  const total = () => Math.max(lesson.steps.length, planned?.length ?? 0);
  const pendingBtn = (title, i) => h("button", { type: "button", class: "pending", disabled: "", title: tr(`${title} – wird noch geschrieben`) }, h("b", { text: String(i + 1) }), h("span", { class: "step-name", text: title }));
  function drawPending() {
    [...stepList.children].slice(lesson.steps.length).forEach((li) => li.remove());
    for (let i = lesson.steps.length; i < total(); i++) stepList.appendChild(h("li", {}, pendingBtn(planned[i], i)));
    stepList.style?.setProperty("--rows", String(Math.max(1, Math.ceil(stepList.children.length / 3)))); // Inhaltsverzeichnis: drei Spalten von oben nach unten
  }
  drawPending();
  return {
    total, building: () => planned !== null,
    // Titel des nächsten, noch nicht geschriebenen Schritts nach Schritt i (oder null).
    pendingAfter: (i) => (i >= lesson.steps.length - 1 && i < total() - 1 ? planned[i + 1] : null),
    // Neue Schritte anhängen. Liefert, ob etwas dazukam.
    grow(steps, outline) {
      if (Array.isArray(outline) && outline.length) planned = outline;
      const from = lesson.steps.length;
      for (let k = from; k < steps.length; k++) {
        lesson.steps.push(steps[k]);
        const b = stepBtn(steps[k], k); stepBtns.push(b);
        const li = stepList.children[k];
        if (li) li.replaceChildren(b); else stepList.appendChild(h("li", {}, b));
      }
      drawPending();
      return lesson.steps.length > from;
    },
    // Das Entstehen ist zu Ende: die fertige Lektion gilt. Geplante, nie geschriebene Schritte verschwinden; überzählige Entwurfs-Schritte auch.
    settle(full) {
      this.grow(full.steps, null);
      planned = null;
      if (full.steps.length < lesson.steps.length) { lesson.steps.length = full.steps.length; stepBtns.length = full.steps.length; }
      drawPending();
      Object.assign(lesson, { terms: full.terms, cards: full.cards, next: full.next, issues: full.issues, practice: full.practice });
    },
  };
}

// Ein wartender Neuaufbau läuft, sobald er nichts wegnimmt: keine Wiedergabe, Schritt zu Ende gesprochen, kein offenes «Mehr zu …»,
// nichts getippt, keine Bearbeitung (quiet()). Geprüft wird beim Aufruf und nach Eingaben, Klicks und Fokuswechseln in der Ansicht.
// alive(): diese Ansicht ist noch die gezeigte. pending(): die wartende Funktion oder null. Liefert die Prüf-Funktion.
// Neuere Fassung für eine andere, neu geöffnete Ansicht derselben Lektion: neu aufbauen, sobald dort nichts gestört wird (watchIdle); bis dahin ein Hinweis.
export function refreshWhenIdle(c, run, waiting) {
  c.onIdle = () => { c.onIdle = null; run(); };
  c.tryIdle?.();
  if (c.onIdle) c.notice?.(waiting);
}
export function watchIdle({ view, doc, alive, quiet, pending }) {
  const events = ["input", "focusout", "click"];
  const later = () => setTimeout(tryIdle, 0);
  function tryIdle() {
    if (!alive()) { for (const ev of events) view.removeEventListener(ev, later); return; }
    const run = pending();
    if (!run || !quiet()) return;
    const inside = view.contains(doc.activeElement) && doc.activeElement !== view;
    run();
    if (inside && doc.activeElement !== view && view.contains(doc.activeElement)) return; // der Neuaufbau hat ihn selbst gesetzt (Aussage)
    if (inside) doc.querySelector('[data-act="play"]')?.focus?.({ preventScroll: true });
  }
  for (const ev of events) view.addEventListener(ev, later);
  return tryIdle;
}
