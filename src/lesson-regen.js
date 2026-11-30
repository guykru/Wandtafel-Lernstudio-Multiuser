// «Neu erzeugen» einer Lektion (aus lesson-view.js ausgelagert): Rückfrage, Erzeugen, Prüfen und Speichern.
import { generateQuick, progressNote } from "./generate.js";

export const REGEN_CHANGED = "Die Lektion wurde inzwischen geändert. Die neu erzeugte Fassung wird nicht gespeichert.";
export const REGEN_RESEARCH = "Für diese Lektion wartet eine Recherche. Erzeuge sie danach neu.";

// v: was die Ansicht mitgibt – editing(), busy/busyOf/release (laufende Arbeiten je Lektion), stop() (Wiedergabe anhalten), say(), stale() (andere Fassung als die gezeigte), showNewer().
export function regenPart(ctx, cur, lesson, v) {
  const { allLessons, clearMode, contentLanguage, h, lessonLength, messageOf, onLesson, openLesson, pendingFor, profile, sample, signature, state, store, today, win } = ctx;
  const { editing, busy, busyOf, release, stop, say, stale, showNewer } = v;
  // Meldung in der offenen Ansicht dieser Lektion (auch wenn sie inzwischen neu aufgebaut wurde)
  const notice = (t) => { if (state.current?.id === cur.id && win.location.hash === "#lektion") state.current.notice?.(t); };
  // Gibt es die Lektion noch? Zum Löschen vorgemerkt (Rückgängig läuft) oder schon gelöscht zählt als weg.
  const exists = () => allLessons().some((l) => l.id === cur.id);
  const regenBox = h("div", { id: "regen-box" });
  const regenBtn = h("button", { type: "button", "data-act": "regenerate", text: "Neu erzeugen", onclick: () => {
    if (editing()) return;
    regenBox.replaceChildren(h("div", { class: "note" }, h("p", { text: "Diese Lektion neu erzeugen? Der bisherige Inhalt und dein Fortschritt darin werden ersetzt." }),
      h("div", { class: "controls" },
        h("button", { type: "button", class: "primary", "data-act": "regenerate-confirm", text: "Neu erzeugen", onclick: confirm }),
        h("button", { type: "button", text: "Abbrechen", onclick: () => { regenBox.replaceChildren(); regenBtn.focus?.(); } }))));
  } });
  async function confirm() {
    if (busyOf()) { if (busyOf() === "image") { regenBox.replaceChildren(); say("Es wird gerade ein Bild eingefügt. Warte, bis es fertig ist."); } return; }
    // Wie bei «Bild hinzufügen»: eine wartende Recherche würde die neue Fassung ohnehin ersetzen.
    if (pendingFor(cur.id)) { regenBox.replaceChildren(); say(REGEN_RESEARCH); regenBtn.focus?.(); return; }
    const mark = { kind: "regenerate" }; regenBtn.disabled = true; busy.set(cur.id, mark); cur.busy = "regenerate";
    regenBox.replaceChildren(); stop(); say("Die Lektion wird neu erzeugt …");
    try {
      const r = await generateQuick(sample, { topic: lesson.topic || lesson.title, title: lesson.title, profile: profile(), today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode(),
        onProgress: (p) => { if (onLesson(cur)) say(`Die Lektion wird neu erzeugt … ${progressNote(p)}`); } });
      // Eine unvollständige Fassung ersetzt die bestehende Lektion nicht.
      if (r.incomplete || (r.noAppendix && (lesson.cards.length || lesson.terms.length))) { if (onLesson(cur)) say("Die neue Fassung kam unvollständig an. Die bisherige Lektion bleibt, wie sie ist. Versuch es später nochmals."); return; }
      // Inzwischen gelöscht (auch: Rückgängig läuft noch) oder eine andere Fassung (z. B. recherchiert): nichts speichern.
      if (!exists()) return;
      if (stale()) { notice(REGEN_CHANGED); return; }
      if (pendingFor(cur.id)) { notice(REGEN_RESEARCH); return; } // inzwischen eine Recherche angestossen: sie hat Vorrang
      const full = { ...r.lesson, id: cur.id };
      // Eine schon erzeugte Anleitung bleibt erhalten.
      if (lesson.practice?.guide?.length) full.practice = { requirements: [], pitfalls: [], ...(full.practice ?? {}), guide: lesson.practice.guide, guideVia: lesson.practice.guideVia };
      const had = state.signatures.has(cur.id), before = state.signatures.get(cur.id);
      state.signatures.set(cur.id, signature(full)); // vor dem Schreiben, sonst hält der Abgleich die eigene Fassung für eine fremde
      if (store.ready) {
        // Scheitert das Speichern, gilt wieder die bisherige Fassung (sonst hielte der Abgleich sie später für neu und der Fortschritt ginge verloren).
        try { await store.saveLesson(full); } catch (e) { if (had) state.signatures.set(cur.id, before); else state.signatures.delete(cur.id); throw e; }
        await store.resetProgress(cur.id);
      } else state.local.set(cur.id, full);
      state.lessons = state.lessons.map((l) => (l.id === cur.id ? full : l));
      release(mark); // vor dem Öffnen: die neue Ansicht soll «Neu erzeugen» wieder anbieten
      if (onLesson(cur)) await openLesson(cur.id, { play: true });
      else showNewer(full, "Die neue Fassung ist da. Sie erscheint, sobald du hier fertig bist.");
    } catch (e) { notice(messageOf(e)); } finally { release(mark); regenBtn.disabled = false; cur.busy = null; if (state.current?.id === cur.id && state.current !== cur) state.current.unlock?.(); }
  }
  return { regenBox, regenBtn };
}
