// «Neu erzeugen» einer Lektion (aus lesson-view.js ausgelagert): Rückfrage, Erzeugen, Prüfen und Speichern.
import { generateQuick, progressNote } from "./generate.js"; import { ownEdit } from "./sync.js";
import { T_RUNNING } from "./lesson-translate.js";

export const REGEN_CHANGED = "Die Lektion wurde inzwischen geändert. Die neu erzeugte Fassung wird nicht gespeichert.";
export const REGEN_RESEARCH = "Für diese Lektion wartet eine Recherche. Erzeuge sie danach neu.";
export const REGEN_CHECK = "Für diese Lektion wartet eine Prüfung. Erzeuge sie danach neu.";
export const REGEN_GONE = "Die Lektion wurde inzwischen gelöscht. Die neu erzeugte Fassung wird nicht gespeichert.";
export const REGEN_DROPPED = "Die neu erzeugte Fassung wurde nicht gespeichert, weil die Lektion zum Löschen vorgemerkt war.";
// Wartender Auftrag beim Namen: «check» prüft nur Probleme und Praxis, alle anderen recherchieren.
const waitingText = (q) => (q?.type === "check" || q?.type === "verify" ? REGEN_CHECK : REGEN_RESEARCH);
// Eine Meldung für das nächste Öffnen der Lektion (die Ansicht war nicht offen); lesson-view.js zeigt sie einmal.
export function takeFlash(state, id) { const t = state.regenFlash?.get(id) ?? ""; state.regenFlash?.delete(id); return t; }

// v: was die Ansicht mitgibt – editing(), busy/busyOf/release (laufende Arbeiten je Lektion), stop() (Wiedergabe anhalten), say(), stale() (andere Fassung als die gezeigte), showNewer().
export function regenPart(ctx, cur, lesson, v) {
  const { allLessons, clearMode, languageOf, h, lessonLength, messageOf, onLesson, openLesson, pendingFor, profile, lessonProfile = profile, sample, signature, state, store, today, win } = ctx;
  const { editing, busy, busyOf, release, stop, say, stale, sameStored = () => true, showNewer } = v;
  // Meldung in der offenen Ansicht dieser Lektion (auch wenn sie inzwischen neu aufgebaut wurde)
  const notice = (t) => {
    if (state.current?.id === cur.id && win.location.hash === "#lektion" && state.current.notice) state.current.notice(t);
    else (state.regenFlash ?? (state.regenFlash = new Map())).set(cur.id, t); // nicht offen: beim nächsten Öffnen zeigen
  };
  // Gibt es die Lektion noch? Zum Löschen vorgemerkt (Rückgängig läuft) oder schon gelöscht zählt als weg.
  const exists = () => allLessons().some((l) => l.id === cur.id);
  const regenBox = h("div", { id: "regen-box" });
  const regenBtn = h("button", { type: "button", "data-act": "regenerate", text: "Neu erzeugen", onclick: () => {
    if (editing() || regenBtn.getAttribute("aria-disabled") === "true") return;
    regenBox.replaceChildren(h("div", { class: "note" }, h("p", { text: "Diese Lektion neu erzeugen? Der bisherige Inhalt und dein Fortschritt darin werden ersetzt." }),
      h("div", { class: "controls" },
        h("button", { type: "button", class: "primary", "data-act": "regenerate-confirm", text: "Neu erzeugen", onclick: confirm }),
        h("button", { type: "button", text: "Abbrechen", onclick: () => { regenBox.replaceChildren(); regenBtn.focus?.(); } }))));
  } });
  async function confirm() {
    // Läuft schon etwas (Bild, Übersetzung): Rückfrage schliessen und sagen, warum nichts geschieht (Prüfung 5); der Fokus geht zurück auf «Neu erzeugen».
    if (busyOf()) { regenBox.replaceChildren(); say(busyOf() === "image" ? "Es wird gerade ein Bild eingefügt. Warte, bis es fertig ist." : T_RUNNING); regenBtn.focus?.(); return; }
    // Wie bei «Bild hinzufügen»: eine wartende Recherche würde die neue Fassung ohnehin ersetzen.
    if (pendingFor(cur.id)) { regenBox.replaceChildren(); say(waitingText(pendingFor(cur.id))); regenBtn.focus?.(); return; }
    // Gesperrt wird mit aria-disabled, und der Fokus geht vom entfernten Knopf der Rückfrage zurück auf «Neu erzeugen»: mit «disabled» fiele er an den Seitenanfang (Prüfung 8, f-4)
    const mark = { kind: "regenerate" }; regenBtn.setAttribute("aria-disabled", "true"); busy.set(cur.id, mark); cur.busy = "regenerate";
    regenBox.replaceChildren(); regenBtn.focus?.(); stop(); say("Die Lektion wird neu erzeugt …");
    try {
      const r = await generateQuick(sample, { topic: lesson.topic || lesson.title, title: lesson.title, profile: lessonProfile(lesson) /* Zielgruppe der Lektion, nicht der Modus von jetzt */, today: today(), length: lessonLength(), language: languageOf(lesson), clear: clearMode(), /* Sprache der Lektion, nicht die für neue Lektionen (Prüfung 16) */
        onProgress: (p) => { if (onLesson(cur)) say(`Die Lektion wird neu erzeugt … ${progressNote(p)}`); } });
      // Eine unvollständige Fassung ersetzt die bestehende Lektion nicht.
      if (r.incomplete || (r.noAppendix && (lesson.cards.length || lesson.terms.length))) { if (onLesson(cur)) say("Die neue Fassung kam unvollständig an. Die bisherige Lektion bleibt, wie sie ist. Versuch es später nochmals."); return; }
      // Inzwischen gelöscht (auch: Rückgängig läuft noch) oder eine andere Fassung (z. B. recherchiert): nichts speichern.
      if (!exists()) { if (state.lessons.some((l) => l.id === cur.id) || state.local.has(cur.id)) notice(REGEN_DROPPED); return; } // vorgemerkt: kommt die Lektion mit «Rückgängig» zurück, steht der Grund beim Öffnen da
      if (stale()) { notice(REGEN_CHANGED); return; }
      if (pendingFor(cur.id)) { notice(waitingText(pendingFor(cur.id))); return; } // inzwischen eine Recherche angestossen: sie hat Vorrang
      const full = { ...r.lesson, id: cur.id };
      // Eine schon erzeugte Anleitung bleibt erhalten.
      // Aus dem gespeicherten Stand (ein anderes Fenster kann sie inzwischen erzeugt haben), sonst aus dieser Ansicht.
      const now0 = store.ready ? await store.getLesson(cur.id).catch(() => undefined) : undefined;
      // Frisch gelesen (Prüfung 15): inzwischen gelöscht oder in einem anderen Fenster geändert, auch wenn es hier noch nicht angekommen ist
      if (now0 === null) { notice(REGEN_GONE); return; }
      if (now0 && !sameStored(now0)) { notice(REGEN_CHANGED); return; }
      const stored = now0?.practice;
      const kept = stored?.guide?.length ? stored : lesson.practice;
      if (kept?.guide?.length) full.practice = { requirements: [], pitfalls: [], ...(full.practice ?? {}), guide: kept.guide, guideVia: kept.guideVia };
      const had = state.signatures.has(cur.id), before = state.signatures.get(cur.id);
      state.signatures.set(cur.id, signature(full)); // vor dem Schreiben, sonst hält der Abgleich die eigene Fassung für eine fremde
      if (store.ready) {
        // Scheitert das Speichern, gilt wieder die bisherige Fassung (sonst hielte der Abgleich sie später für neu und der Fortschritt ginge verloren).
        const end = ownEdit(state, cur.id); // bis Lektion und Fortschritt geschrieben sind, übergeht der Abgleich sie (Prüfung 8, a-5)
        try { await store.saveLesson(full); } catch (e) { if (had) state.signatures.set(cur.id, before); else state.signatures.delete(cur.id); end(true); throw e; }
        try { await store.resetProgress(cur.id); } finally { end(); }
      } else state.local.set(cur.id, full);
      state.lessons = state.lessons.map((l) => (l.id === cur.id ? full : l));
      release(mark); // vor dem Öffnen: die neue Ansicht soll «Neu erzeugen» wieder anbieten
      if (onLesson(cur)) await openLesson(cur.id, { play: true });
      else showNewer(full, "Die neue Fassung ist da. Sie erscheint, sobald du hier fertig bist.");
    } catch (e) { notice(messageOf(e)); } finally { release(mark); regenBtn.disabled = false; regenBtn.removeAttribute("aria-disabled"); cur.busy = null; if (state.current?.id === cur.id && state.current !== cur) state.current.unlock?.(); }
  }
  return { regenBox, regenBtn };
}
