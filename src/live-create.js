// «Sofort starten»: begleitet eine Lektion, die gerade entsteht. Beim ersten fertigen Schritt wird sie gespeichert und geöffnet,
// weitere Schritte wachsen in die offene Lektion hinein, am Schluss kommt der Anhang (Begriffe, Karten, Tipps, Probleme, Praxis).
// Solange eine Lektion hier entsteht, gilt keine ihrer Zwischenfassungen als «neue Fassung» (siehe skip()).
export function createLive({ state, keepLesson, openLesson, signature, stopCurrent, showLesson, onLessonView, incompleteText, hasStore, clock = () => Date.now() }) {
  const building = new Map(); // id → { outline, until }  (until: nach dem Abschluss noch kurz Nachzügler des Abgleichs übergehen)
  const cur = (id) => (state.current?.id === id ? state.current : null);
  // Neuaufbau an derselben Stelle, sobald er niemanden stört.
  function rebuild(id, flash) {
    const c = cur(id);
    if (!c) return;
    const run = () => { c.onIdle = null; if (cur(id) !== c) return; const at = c.player?.position?.().index ?? c.startAt ?? 0; stopCurrent(); c.player = null; c.play = false; c.startAt = at; c.flash = flash; if (onLessonView()) showLesson(); };
    if (!onLessonView() || c.canRefresh?.() !== false) run(); else { c.onIdle = run; c.notice?.(`${flash} Sie erscheinen, sobald die Wiedergabe anhält.`); }
  }
  return {
    // Für die Lektionsansicht: der Plan einer entstehenden Lektion (oder null).
    planOf: (id) => (building.has(id) && !building.get(id).until ? building.get(id).outline : null),
    // Für den Abgleich: true = diese Fassung gehört zum Entstehen und wird übergangen.
    skip(id, sig) {
      const b = building.get(id);
      if (!b) return false;
      if (b.until && (sig === b.sig || clock() > b.until)) { building.delete(id); return sig === b.sig; }
      return true;
    },
    // Eine Sitzung für eine Lektion. open: false = nur speichern (die Person hat die Landkarte inzwischen verlassen).
    start({ mayOpen = () => true } = {}) {
      let id = null, last = null, chain = Promise.resolve();
      const then = (fn) => (chain = chain.then(fn, fn));
      return {
        id: () => id,
        // Entwurf mit den bisher fertigen Schritten.
        draft: (lesson, { outline = [] } = {}) => then(async () => {
          last = lesson;
          if (id === null) {
            id = await keepLesson(lesson);
            building.set(id, { outline });
            if (mayOpen()) await openLesson(id, { play: true });
            return;
          }
          building.get(id).outline = outline;
          await keepLesson({ ...lesson, id });
          cur(id)?.grow?.(lesson.steps, outline);
        }),
        // Die fertige Lektion (oder, nach einem Abbruch, der letzte Entwurf als unvollständige Lektion).
        finish: (lesson, incomplete) => then(async () => {
          const full = { ...(lesson ?? last), id: id ?? "" };
          if (id === null) { id = await keepLesson(full); return id; } // kein Entwurf unterwegs: wie bisher erst am Schluss
          const b = building.get(id);
          b.sig = signature(full); b.until = hasStore() ? clock() + 5000 : 1;
          await keepLesson(full);
          if (!hasStore()) building.delete(id);
          const c = cur(id);
          if (c) {
            c.settle?.(full);
            const got = full.terms.length || full.cards.length || full.next.length || full.issues.length;
            if (incomplete) c.notice?.(incompleteText);
            if (got) rebuild(id, incomplete ? incompleteText : "Begriffe und Karteikarten sind da.");
            else if (!incomplete) c.notice?.("");
          }
          return id;
        }),
        hasDraft: () => last !== null,
      };
    },
  };
}
