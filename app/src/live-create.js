// «Sofort starten»: begleitet eine Lektion, die gerade entsteht. Beim ersten fertigen Schritt wird sie gespeichert und geöffnet,
// weitere Schritte wachsen in die offene Lektion hinein, am Schluss kommt der Anhang (Begriffe, Karten, Tipps, Probleme, Praxis).
// Solange eine Lektion hier entsteht, gilt keine ihrer Zwischenfassungen als «neue Fassung» (siehe skip()).
const READY = "Begriffe und Karteikarten sind da.";
const WAITING = "Der Anhang der Lektion ist da (Begriffe, Karteikarten, Tipps). Er erscheint, sobald die Wiedergabe anhält.";
const MISSING = "Begriffe und Karteikarten kamen nicht an. «Neu erzeugen» im Menü «Mehr» holt sie nach.";
// Lektionen aus einer eigenen Unterlage haben kein «Neu erzeugen».
const MISSING_DOC = "Begriffe und Karteikarten kamen nicht an. Lies den Text nochmals ein, wenn du sie brauchst.";
const INCOMPLETE_DOC = "Die Lektion ist unvollständig, ein Teil kam nicht an. Lösch sie und lies den Text nochmals ein, wenn dir Schritte fehlen.";
export function createLive({ state, keepLesson, openLesson, signature, stopCurrent, showLesson, onLessonView, incompleteText, hasStore, exists: existsRaw = async () => true, clock = () => Date.now() }) {
  const exists = async (id) => { try { return await existsRaw(id); } catch { return true; } }; // Lesefehler: lieber speichern als die fertige Lektion verlieren
  const building = new Map(); // id → { outline, cancelled, sig, until }  (until: nach dem Abschluss noch kurz Nachzügler des Abgleichs übergehen)
  const cur = (id) => (state.current?.id === id ? state.current : null);
  // Die offene Lektion nachführen: mit sichtbarer Ansicht über deren grow/settle, sonst direkt im Zustand (die Ansicht baut sich später daraus auf).
  function apply(id, lesson, final) {
    const c = cur(id);
    if (!c) return;
    const view = onLessonView() && c.player;
    if (view && !final && c.grow) { c.grow(lesson.steps, building.get(id)?.outline); return; }
    if (view && final && c.settle) { c.settle(lesson); return; }
    if (final) c.lesson.steps.length = Math.min(c.lesson.steps.length, lesson.steps.length);
    for (let k = c.lesson.steps.length; k < lesson.steps.length; k++) c.lesson.steps.push(lesson.steps[k]);
    if (final) Object.assign(c.lesson, { terms: lesson.terms, cards: lesson.cards, next: lesson.next, issues: lesson.issues, practice: lesson.practice });
  }
  // Neuaufbau an derselben Stelle, sobald er niemanden stört (die Ansicht entscheidet das in tryIdle).
  function rebuild(id, flash, waiting) {
    const c = cur(id);
    if (!c) return;
    const run = () => { c.onIdle = null; if (cur(id) !== c) return; const at = c.player?.position?.().index ?? c.startAt ?? 0; if (onLessonView()) stopCurrent({ keepDictation: true }); c.player = null; c.play = false; c.startAt = at; c.flash = flash; if (onLessonView()) showLesson(); };
    if (!onLessonView() || !c.player || !c.tryIdle) { run(); return; }
    c.onIdle = run; c.tryIdle();
    if (c.onIdle) c.notice?.(waiting);
  }
  // Entwürfe aus anderen Fenstern (building). Älter als 15 Minuten gilt die Markierung als hängengeblieben (Fenster mitten im Entstehen geschlossen).
  const foreign = new Set();
  const STALE = 15 * 60000;
  return {
    // Für den Abgleich, nach skip(): "draft" = Zwischenstand aus einem anderen Fenster (übergehen), "done" = dessen fertige Fassung, sonst null.
    other(l) {
      if (building.has(l.id)) { foreign.delete(l.id); return null; } // entsteht in diesem Fenster
      const fresh = l.building && clock() - Date.parse(l.buildingAt ?? "") < STALE;
      if (fresh) { foreign.add(l.id); return "draft"; }
      return foreign.delete(l.id) ? "done" : null;
    },
    // Für die Lektionsansicht: der Plan einer entstehenden Lektion (oder null).
    planOf: (id) => { const b = building.get(id); return b && !b.until && !b.cancelled ? b.outline : null; },
    // Die Lektion wurde gelöscht: weitere Entwürfe und die fertige Fassung werden nicht mehr gespeichert.
    // Liefert ein Versprechen, das wartet, bis ein gerade laufendes Speichern fertig ist (danach kann sicher gelöscht werden).
    cancel(id) { const b = building.get(id); if (!b) return Promise.resolve(); b.cancelled = true; return Promise.resolve(b.wait?.()).catch(() => {}); },
    // Das Löschen scheiterte: die Lektion bleibt und darf weiter entstehen.
    resume(id) { const b = building.get(id); if (b) b.cancelled = false; },
    // Für den Abgleich: true = diese Fassung gehört zum Entstehen und wird übergangen.
    skip(id, sig) {
      const b = building.get(id);
      if (!b || b.cancelled) return false;
      if (b.until && (sig === b.sig || clock() > b.until)) { building.delete(id); return sig === b.sig; }
      return true;
    },
    // Eine Sitzung für eine Lektion. mayOpen(): die Person ist noch dort, wo sie die Lektion bestellt hat.
    start({ mayOpen = () => true, play = true, onReady = null } = {}) { // onReady(id): gespeichert, Schritt 1 lässt sich ansehen
      let id = null, last = null, opened = false, chain = Promise.resolve(), over = false; // over: finish() ist bestellt, kein Entwurf mehr (B-1)
      const then = (fn) => { chain = chain.then(fn, fn); chain.catch(() => {}); return chain; };
      const gone = () => id !== null && building.get(id)?.cancelled;
      return {
        // Entwurf mit den bisher fertigen Schritten.
        draft: (lesson, { outline = [] } = {}) => (over ? chain : then(async () => {
          if (gone()) return;
          last = lesson;
          if (id === null) {
            id = await keepLesson({ ...lesson, building: true, buildingAt: new Date(clock()).toISOString() }); // building: andere Fenster sehen, dass die Lektion noch entsteht
            building.set(id, { outline, wait: () => chain });
            onReady?.(id);
            if (mayOpen()) { opened = true; await openLesson(id, { play }); }
            return;
          }
          if (outline.length) building.get(id).outline = outline;
          // In einem anderen Fenster gelöscht (Prüfung 12): nicht wieder anlegen.
          if (hasStore() && !(await exists(id))) { building.get(id).cancelled = true; return; }
          await keepLesson({ ...lesson, id, building: true, buildingAt: new Date(clock()).toISOString() });
          if (!gone()) apply(id, lesson, false);
        })),
        // Die fertige Lektion (oder, nach einem Abbruch, der letzte Entwurf als unvollständige Lektion). noAppendix: Begriffe und Karten fehlen.
        finish: (lesson, { incomplete = false, noAppendix = false } = {}) => { over = true; return then(async () => {
          const full = { ...(lesson ?? last), id: id ?? "" };
          if (id === null) { id = await keepLesson(full); return id; } // kein Entwurf unterwegs: wie bisher erst am Schluss
          if (gone() || (hasStore() && !(await exists(id)))) { building.delete(id); return id; }
          const b = building.get(id); foreign.delete(id); // der erste Entwurf kann vor dem Eintrag hier angekommen sein
          b.sig = signature(full); b.until = hasStore() ? clock() + 5000 : 1;
          try { await keepLesson(full); } catch (e) { building.delete(id); throw e; } // sonst gälte die Lektion in diesem Fenster für immer als «entsteht»
          if (!hasStore()) building.delete(id);
          if (gone()) return id;
          apply(id, full, true);
          const c = cur(id);
          if (c) {
            const got = full.terms.length || full.cards.length || full.next.length || full.issues.length;
            const doc = full.sourceType === "document", inc = doc ? INCOMPLETE_DOC : incompleteText;
            const text = incomplete ? inc : noAppendix ? (doc ? MISSING_DOC : MISSING) : got ? READY : "";
            if (got) rebuild(id, text, `${incomplete ? `${inc} ` : ""}${WAITING}`);
            else if (onLessonView()) c.notice?.(text); else c.flash = text; // nicht in der Lektion: die Meldung steht beim nächsten Öffnen da
          }
          return id;
        }); },
        hasDraft: () => last !== null,
        opened: () => opened,
      };
    },
  };
}
