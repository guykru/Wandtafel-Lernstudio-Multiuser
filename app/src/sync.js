// Abgleich der Lektionen: was ein Snapshot der Datenbank für die offene Lektion und die Wandtafel bedeutet.
// Neue Fassung (Fortschritt beginnt neu), Änderung aus einem anderen Fenster (Fortschritt bleibt), Teil-Aktualisierung, Löschen anderswo.
// Welcher Schritt der neuen Fassung entspricht welchem der alten? Gesucht über Titel und Abzweigung (Kennung, sonst Frage);
// gleiche Schritte der Reihe nach. null: den Schritt gibt es nicht mehr.
import { confirmText } from "./renew-policy.js";
import { focusClaim } from "./report-view.js";
import { crossKey, putCross, crossDone, judgedCount, checkMark } from "./cross-live.js"; import { refutedClaims } from "./refuted.js";
import { isResearched, isVerifiedDoc } from "./schema.js";
const stepKey = (s) => `${s?.branch ? (s.branch.id ? `#${s.branch.id}` : `?${s.branch.question ?? ""}`) : ""}\u0001${s?.title ?? ""}\u0001${s?.image?.assetId ?? ""}`; // Bild: Bildschritte heissen oft gleich («Bild», Prüfung 15)
export function stepMap(oldSteps, newSteps) {
  const used = new Set(), to = Array.isArray(newSteps) ? newSteps : [];
  return (Array.isArray(oldSteps) ? oldSteps : []).map((s) => { const k = stepKey(s), j = to.findIndex((n, x) => !used.has(x) && stepKey(n) === k); if (j < 0) return null; used.add(j); return j; });
}
const canonOf = (v) => JSON.stringify(v ?? null);
// Eigene Änderung an einer Lektion läuft (Markierungen, Bildschritt, Abzweigung, Neufassung; Prüfung 8, a-5): vor dem Schreiben aufrufen,
// die gelieferte Funktion nach dem Speichern (bei einem Fehler mit true). Solange übergeht der Abgleich die Lektion wie live.skip:
// ein Snapshot wegen einer anderen Lektion bringt sie noch mit dem alten Stand und gälte sonst als «neue Fassung» (Fortschritt weg).
// Nach einem Fehler wird der übergangene Stand nachgeholt (dann kommt kein eigener Snapshot mehr).
export function ownEdit(state, id) {
  const m = state.ownEdits ?? (state.ownEdits = new Map()), e = m.get(id) ?? { n: 0, skipped: false }; e.n++; m.set(id, e);
  let open = true;
  return (failed = false) => { if (!open) return; open = false; if (--e.n > 0) return; m.delete(id); if (failed && e.skipped) state.resync?.(); };
}
export function createLessonSync({ state, store, live, win, validateLesson, signature: signatureOf, sideOf: sideOnly,
  stopCurrent, showLesson, showCards, openLesson, mapView, onList = () => {}, onNew = () => {} }) {
  const where = () => win.location.hash || "#karte";
  const sideOf = (l) => sideOnly(l) + crossKey(l); // auch die Gegenprüfung (Probe 24.12.2026): vorher erschien ihr Ergebnis erst nach dem Neuladen
  // Je Lektions-Objekt nur einmal rechnen (Prüfung 5, L1): der Abgleich liefert für unveränderte Lektionen dasselbe Objekt wieder (store.js, watch).
  const once = (fn) => { const memo = new WeakMap(); return (l) => { if (!l || typeof l !== "object") return fn(l); let v = memo.get(l); if (v === undefined) { v = fn(l); memo.set(l, v); } return v; }; };
  const signature = once(signatureOf);
  // Was die Wandtafel von einer Lektion zeigt (auch Begriffe und Tipps für «Wie weiter»); ändert sich nur der Inhalt eines Schritts, bleibt die Zeichnung stehen.
  // Auch Art, Prüfstand und «nicht belegt» (Rahmen, Symbol, «N veraltet», Legende; Prüfung 5, F1).
  const nodeKey = once((l) => [l.id, l.title, l.topic, l.status, Array.isArray(l.steps) ? l.steps.length : 0, l.building ?? "", l.asOf ?? "", l.sourceType ?? "", checkMark(l), isResearched(l) || isVerifiedDoc(l) ? 1 : 0, Array.isArray(l.outdated) ? l.outdated.filter((x) => x?.hidden !== true).length : 0,
    hashOf(JSON.stringify([l.terms ?? [], l.next ?? [], Array.isArray(l.cards) ? l.cards.length : 0]))].join("\u0001"));
  const mapKey = (list) => list.map(nodeKey).join("\u0002");
  let lastKey = null, edgeTick = null, first = true;
  // Der Fortschritt trägt die Kennung der Fassung, an der gelernt wurde (neunte Prüfung, A1): ein Fenster, das geschlafen hat, löscht beim Aufwachen
  // nicht mehr, was ein anderes Gerät schon an der neuen Fassung gelernt hat. Wer die neue Fassung schreibt, setzt selbst zurück.
  store.trackVersions?.((id) => state.signatures.get(id));
  // kurzer Fingerabdruck (FNV-1a): erkennt auch Änderungen gleicher Länge
  const hashOf = (s) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193); } return (x >>> 0).toString(36); };
  // Offene Lektion am selben Schritt neu aufbauen; aufgeklappte Aussagen und Quellen und die Stelle auf der Seite bleiben
  const rebuild = (open, flash) => {
    const at = open.player?.position?.().index ?? open.startAt, doc = win.document, y = win.scrollY;
    flash = flash || doc?.getElementById("lesson-msg")?.textContent || ""; // z. B. «Gemeldet. …» bleibt stehen
    const act = doc?.activeElement, inClaim = [...(doc?.querySelectorAll(".claim-list > .claim") ?? [])].findIndex((c) => c.contains(act));
    const kept = ["details.claims", "#sources"].filter((q) => doc?.querySelector(q)?.open);
    stopCurrent({ keepDictation: true }); Object.assign(open, { player: null, play: false, startAt: at, flash }); showLesson();
    for (const q of kept) { const el = doc.querySelector(q); if (el) el.open = true; }
    if (inClaim >= 0) focusClaim(doc.querySelectorAll(".claim-list > .claim")[inClaim]); // der Fokus bleibt bei der Aussage
    if (y > 0) win.scrollTo?.({ top: y, behavior: "instant" });
  };
  state.resync = () => run(state.lessons);
  state.mapFresh = () => { if (mapView.active()) mapView.refresh(); }; // Zustand der Gegenprüfung geändert (crosscheck-run.js)
  return run;
  function run(list) {
    const quiet = first && state.signatures.size === 0; first = false; // Erstladen gescheitert: der erste Abgleich bringt alles, das ist nichts Neues
    state.lessons = list; onList(); // der Abgleich hat die Lektionen doch gebracht
    // Anderswo gelöscht (anderes Fenster, Task): die offene Lektion schliesst sich, statt als Geist weiterzulaufen.
    const ids = new Set(list.map((l) => l.id));
    // Nur eine Lektion, die schon einmal in der Liste stand, gilt als gelöscht (eine eben erzeugte kann noch unterwegs sein).
    const wasListed = !!state.current && state.signatures.has(state.current.id);
    for (const id of [...state.signatures.keys()]) if (!ids.has(id)) { state.signatures.delete(id); state.edits.delete(id); }
    if (state.current && wasListed && !ids.has(state.current.id) && !state.local.has(state.current.id) && !state.importing) {
      stopCurrent(); state.current = null;
      if (where() === "#lektion") showLesson(); else if (where() === "#karten") showCards();
    }
    for (const l of list) {
      const own = state.ownEdits?.get(l.id); if (own) { own.skipped = true; continue; } // eigene Änderung unterwegs: die Kennung der neuen Fassung bleibt stehen
      const sig = signature(l), old = state.signatures.get(l.id);
      state.signatures.set(l.id, sig);
      const edit = String(l.editedAt ?? ""), wasEdit = state.edits.get(l.id) ?? ""; state.edits.set(l.id, edit);
      if (live.skip(l.id, sig)) continue; // entsteht gerade in diesem Fenster: keine «neue Fassung»
      // Entsteht sie in einem anderen Fenster, ist kein Zwischenstand und auch die fertige Fassung keine «neue Fassung»: der Fortschritt bleibt.
      const other = live.other(l), grown = other === "done";
      if (other === "draft") continue;
      // Teil-Aktualisierung der offenen Lektion: gleiche Schritte, neue Angaben zu Problemen und Praxis. Der Fortschritt bleibt.
      const open = state.current?.id === l.id ? state.current : null;
      if (open && old === sig && !state.importing && !grown && !open.freshSwap && state.busy?.get(l.id)?.kind !== "translate") { // eine eben übersetzte Fassung zeigt lesson-translate.js selbst; // wartet eine neue Fassung, gehören die neuen Angaben zu ihr, nicht in die alte
        const fresh = validateLesson(l).lesson, saved = open.draft?.original ?? open.lesson;
        // Aussagen immer gegen die gespeicherte Fassung vergleichen: ein offener Entwurf hat mehr Schritte (Prüfung PR 289, K1)
        const sideNow = sideOnly(open.lesson) + crossKey(saved);
        const ownGuide = !!open.guideSaving && sideOf({ ...fresh, practice: { ...fresh.practice, guide: open.lesson.practice?.guide, guideVia: open.lesson.practice?.guideVia } }) === sideNow; // die eigene Anleitung wird gerade gespeichert
        if (sideOf(fresh) !== sideNow && !ownGuide) {
          // In die offene Lektion schreiben statt sie zu ersetzen: andere Ansichten und spätere eigene Änderungen arbeiten mit demselben Stand weiter.
          // Nur die Anleitung «In der Praxis» ist neu (in einem anderen Fenster erzeugt): das ist keine Prüfung.
          const onlyGuide = sideOf({ ...fresh, practice: { ...fresh.practice, guide: open.lesson.practice?.guide, guideVia: open.lesson.practice?.guideVia } }) === sideNow;
          const plain = (list) => JSON.stringify((list ?? []).map(({ hidden, ...x }) => x)); // Stellen ohne das Ausblenden
          const verified = fresh.verifiedAt !== (open.lesson.verifiedAt ?? "") || canonOf(fresh.verifyTerms) !== canonOf(open.lesson.verifyTerms ?? []) || plain(fresh.outdated) !== plain(open.lesson.outdated) || canonOf(fresh.noClaim ?? []) !== canonOf(open.lesson.noClaim ?? []); // auch eine Neuprüfung am selben Tag mit denselben Begriffen // eine neue Prüfung der Unterlage, kein blosses Ausblenden
          const onlyHidden = !verified && sideOf({ ...fresh, outdated: open.lesson.outdated }) === sideNow; // ein Hinweis wurde in einem anderen Fenster aus- oder eingeblendet
          const onlyReason = sideOf({ ...fresh, changedReason: open.lesson.changedReason }) === sideNow; // nur der Grund der Neufassung kam dazu (Punkt 1): still neu zeichnen
          const confirmed = !!fresh.confirmedAt && fresh.confirmedAt !== (open.lesson.confirmedAt ?? ""); // Änderungsprüfung: unverändert (4.12.2026)
          const side = { issues: fresh.issues, practice: fresh.practice, sources: fresh.sources, checkedAt: fresh.checkedAt, outdated: fresh.outdated, noClaim: fresh.noClaim, verifiedAt: fresh.verifiedAt, verifyTerms: fresh.verifyTerms, confirmedAt: fresh.confirmedAt, changedReason: fresh.changedReason, excluded: fresh.excluded }; // excluded: das Protokoll «Quellen ausgeschlossen» (Prüfung 7)
          const cross = crossKey(fresh) !== crossKey(saved), had = judgedCount(saved), was = structuredClone(saved), bad = JSON.stringify(refutedClaims(open.lesson));
          const onlyCross = cross && sideOnly({ ...fresh, sources: open.lesson.sources }) === sideOnly(open.lesson);
          const put = (t) => { Object.assign(t, side); if (cross) putCross(t, fresh, t === saved ? null : open.draft);
            if (side.excluded === undefined) delete t.excluded; if (side.noClaim === undefined) delete t.noClaim; }; // kein Feld «undefined» in die Datenbank
          put(open.lesson);
          if (saved !== open.lesson) put(saved); // offener Entwurf: «Verwerfen» stellt sonst die Fassung ohne das Ergebnis wieder her
          const done = onlyCross ? crossDone(fresh, had, was)
            : onlyHidden || onlyReason ? "" : confirmed ? confirmText(fresh) : onlyGuide ? "Die Anleitung unter «In der Praxis» wurde in einem anderen Fenster erzeugt." : verified ? "Die Unterlage wurde mit der Recherche geprüft." : "«Aktuelle Probleme» und «In der Praxis» wurden geprüft.";
          if (cross && where() === "#lektion") open.crossFresh?.();
          if (onlyCross && where() === "#lektion" && open.crossFresh) {
            if (done) open.notice?.(done);
            // Neu nicht belegt (oder wieder belegt): der Hinweis-Satz am Schritt (W7) kommt mit dem Neuaufbau, sobald es niemanden stört
            if (JSON.stringify(refutedClaims(open.lesson)) !== bad && !open.onIdle) {
              open.onIdle = () => { // ein verworfener Entwurf ist eine neue Ansicht mit demselben Auftrag
                const cur = state.current; open.onIdle = null; if (cur?.id === l.id) { cur.onIdle = null; rebuild(cur, done); } };
              open.tryIdle?.();
            }
          } else if (where() === "#lektion") {
            // Nur neu aufbauen, wenn es niemanden stört (keine laufende Wiedergabe, keine angefangene Eingabe).
            // Prüfung «unverändert»: an der Lektion ändert sich nichts Sichtbares – der Knopf «Trotzdem neu schreiben» erscheint gleich, ohne Neuaufbau.
            if (open.canRefresh?.() === false) { if (confirmed && open.offerRewrite) open.offerRewrite(done); else if (done) open.notice?.(`${done} Du siehst sie, sobald du die Lektion neu öffnest.`); }
            else { if (confirmed) open.confirmed = true; // der Neuaufbau zeigt einmal «Trotzdem neu schreiben»
 const at = open.player?.position?.().index ?? open.startAt; stopCurrent({ keepDictation: true }); /* «Hören» bleibt an (Prüfung 7) */ open.player = null; open.play = false; open.startAt = at; open.flash = done; showLesson(); }
          }
        }
      }
      if (old === undefined && !state.importing && !quiet && !store.wrote?.(l.id)) onNew(l); // neu aus einem anderen Fenster oder vom Task: kurzer Hinweis (live-refresh.js)
      if (old === undefined || (old === sig && !grown) || state.importing) continue; // beim Einlesen einer Sicherung kommt der Fortschritt aus der Datei
      // Eine Änderung aus einem anderen Fenster (Bildmarkierung, Bildschritt) trägt ein neues editedAt: Sie ist keine neue Fassung, der Fortschritt bleibt.
      // Fehlt der Stempel oder ist er gleich geblieben, ist es eine neue Fassung (Task, «Neu erzeugen»): der Fortschritt beginnt neu.
      const edited = grown || (!!edit && edit !== wasEdit);
      const reset = () => store.resetProgress(l.id, { version: sig }).then((had) => { if (had && mapView.active()) mapView.refresh(); }).catch(() => {}); // die Karte zeigt sonst weiter «fertig»
      const waits = !edited && state.current?.id === l.id && where() === "#lektion" && state.current.canRefresh?.() === false && !!state.current.tryIdle; // die neue Fassung wartet: der Fortschritt beginnt erst mit ihr neu
      // Wartet die neue Fassung, beginnt der Fortschritt trotzdem gleich neu (Prüfung 12: wer zuerst eine andere Lektion öffnet, behielte sonst den alten Stand) und beim Erscheinen nochmals.
      if (!edited) reset();
      if (edited && state.current?.id === l.id && where() === "#lektion") {
        const open = state.current, translated = (x) => (x?.language === "en" ? "en" : "de") !== (open.lesson?.language === "en" ? "en" : "de") && x.steps?.length === open.lesson?.steps?.length; // anderswo übersetzt: die Titel sind neu, die Schritte dieselben
        const flash = translated(l) ? "Die Lektion wurde in einem anderen Fenster übersetzt." : "Die Lektion wurde in einem anderen Fenster bearbeitet.";
        // Position und Gesehenes bleiben. Die Schritte können sich verschoben haben (Abzweigung, Bildschritt aus dem anderen Fenster):
        // die Position wird in der neuen Fassung über Titel und Abzweigung gesucht, nicht über die alte Nummer (Prüfung 13).
        const reopen = () => {
          const cur = state.current; if (cur?.id !== l.id) return; // auch ein Entwurf ({...cur}) dieser Ansicht
          const latest = state.lessons.find((x) => x.id === l.id) ?? l, map = translated(latest) ? latest.steps.map((_, i) => i) : stepMap(cur.lesson?.steps, latest.steps);
          const at = cur.player?.position?.().index ?? cur.startAt;
          let startAt = Number.isInteger(at) ? map[at] ?? null : undefined;
          if (startAt === null) { startAt = 0; for (let i = at - 1; i >= 0; i--) if (Number.isInteger(map[i])) { startAt = map[i]; break; } } // den Schritt gibt es nicht mehr: der letzte davor
          // Was während des Wartens gesehen wurde, zählt beim richtigen Schritt der neuen Fassung.
          // Erst speichern, dann öffnen (Nachprüfung 13): die neue Ansicht liest den Fortschritt und zeigte die Schritte sonst als ungesehen.
          const kept = [...(cur.heldSeen ?? [])].map((i) => map[i]).filter(Number.isInteger);
          if (!kept.length) { openLesson(l.id, { startAt, flash }); return; }
          Promise.allSettled(kept.map((i) => store.markSeen(l.id, i))).then(() => { if (state.current === cur) openLesson(l.id, { startAt, flash }); });
        };
        // Wer zuhört oder tippt, wird nicht unterbrochen (Prüfung 12): die Änderung erscheint an der nächsten ruhigen Stelle.
        if (open.canRefresh?.() === false && open.tryIdle) {
          open.waitingEdit = true; // bis dahin schreibt die alte Ansicht keinen Fortschritt mit ihren alten Schrittnummern (lesson-view.js)
          open.freshSwap = open.onIdle = () => { open.onIdle = null; open.freshSwap = null; reopen(); };
          open.notice?.(`${flash} Die Änderung erscheint, sobald du fertig bist.`); open.tryIdle();
        } else reopen();
      }
      else if (state.current?.id === l.id) {
        const open = state.current;
        const swap = () => {
          if (state.current?.id !== l.id) return; // auch ein Entwurf ({...cur}) dieser Ansicht (Nachprüfung 12)
          // Erst jetzt lesen (Prüfung 13): Was seit dem Eintreffen dazukam (z. B. das Ergebnis der Prüfung «Aktuelle Probleme»), gehört zur neuen Fassung.
          const checked = validateLesson(state.lessons.find((x) => x.id === l.id) ?? l), fresh = { ...checked.lesson, id: l.id };
          // Was die Prüfung der neuen Fassung meldet, steht in der Meldezeile (Prüfung 10): unbrauchbar ist nie «Recherchierte Fassung ist da».
          const flash = checked.problems.includes("Keine Schritte") || checked.problems.includes("Lektion unbrauchbar") ? "Die neue Fassung war unbrauchbar. Starte die Recherche nochmals."
            : `${fresh.status === "researched" ? "Recherchierte Fassung ist da." : "Die Lektion wurde aktualisiert."}${checked.problems.some((p) => p.startsWith("Zu viele Schritte")) ? " Sie war zu lang und wurde auf 16 Schritte gekürzt." : ""}`;
          if (waits) reset();
          const hears = where() === "#lektion" && !!state.current.listening; // «Hören» bleibt über die neue Fassung an (Prüfung 7)
          stopCurrent({ keepDictation: hears });
          state.current = { id: l.id, lesson: fresh, play: false, player: null, flash, ...(hears ? { listening: true } : {}) };
          if (where() === "#lektion") showLesson();
          else if (win.location.hash === "#karten") showCards();
        };
        // Wer gerade tippt oder zuhört, verliert nichts: die neue Fassung wartet, bis es niemanden stört (wie die Teil-Aktualisierung).
        if (waits) { open.newVersion = true; /* die alte Fassung schreibt keinen Fortschritt mehr */ open.freshSwap = open.onIdle = () => { open.onIdle = null; open.freshSwap = null; swap(); }; open.notice?.("Die neue Fassung ist da. Sie erscheint, sobald du fertig bist."); }
        else swap();
      }
    }
    // Während des Sammel-Löschens zeichnet die Wandtafel nicht nach jedem Löschen neu (Prüfung 5, L2): am Schluss einmal (bulk-delete.js, after);
    // der Stand von vorher bleibt gemerkt, damit der nächste Abgleich danach die Änderung noch sieht.
    if (state.bulkRun) return;
    const key = mapKey(list), changed = key !== lastKey; lastKey = key;
    if (mapView.active() && changed) mapView.refresh();
    // «Wo bin ich?» zieht mit (umbenannt, gelöscht, neu; Prüfung 7); eine neue Lektion bringt meist eine neue Verbindung mit
    // Die Verbindung wird nach der Lektion geschrieben und hat keinen eigenen Abgleich: darum gleich und kurz danach nochmals lesen.
    if (changed && where() === "#lektion" && state.current?.whereRefresh) {
      const cur = state.current, read = () => { if (state.current !== cur) return; const again = () => { if (state.current === cur) cur.whereRefresh?.(); }; Promise.resolve().then(() => store.listEdges?.({ fresh: true })).then((e) => { if (Array.isArray(e)) state.edges = e; again(); }, again); };
      read(); clearTimeout(edgeTick); edgeTick = setTimeout(read, 1500); edgeTick?.unref?.();
    }
  }
}
