// Browser-Vollbild (Fullscreen API): die App füllt den ganzen Bildschirm. Erlaubt das Fenster es nicht – etwa weil der einbettende
// Rahmen es verbietet –, bleibt alles wie ohne: enabled() ist false, der Knopf versteckt, follow() tut nichts.
//
// Gesteuert wird über einen Soll-Zustand (goal), nicht über einzelne Ein/Aus-Aufrufe: Klicks kurz hintereinander ändern nur das Soll,
// und die Schritte laufen nacheinander ab, bis Ist und Soll übereinstimmen. So bleibt nach «aus, gleich wieder ein» nichts hängen.
// onChange(an): jeder Wechsel, für das Protokoll.
// Was der Vollbildmodus der Lektion verbirgt (styles.css, «:root.focus-mode …»): liegt der Fokus darin, geht er beim Einschalten weiter (Prüfung 15).
export const FOCUS_HIDDEN = ".topbar, #bands, #view > :not(.frame), .frame > .head, .frame > .meta, .frame > .steps, .frame > .ask, [data-act=\"research\"], [data-act=\"cards\"], #narration-hint, .frame > .voice-hint, .frame > .issues, .frame > .lesson-info, #intro, .research-progress, .research-fail";

export function createFullscreen(doc, { onExit = () => {}, onChange = () => {} } = {}) {
  const root = doc.documentElement;
  const request = root.requestFullscreen ?? root.webkitRequestFullscreen, leave = doc.exitFullscreen ?? doc.webkitExitFullscreen;
  const enabled = () => !!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled) && typeof request === "function" && typeof leave === "function";
  const active = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);
  let goal = active();      // was zuletzt gewollt wurde
  let byLesson = false;     // die Vollbild-Ansicht der Lektion hat es eingeschaltet (und beendet es darum auch)
  let own = 0;              // eigene Wechsel, die noch unterwegs sind: ihr Ende ist kein «von aussen beendet»
  let btn = null, waiting = [];
  // Ältere Browser liefern kein Promise: dann auf das Ereignis warten (höchstens eine Sekunde).
  const settled = (result) => (typeof result?.then === "function" ? Promise.resolve(result).then(() => {}, () => {})
    : new Promise((r) => { const done = () => { clearTimeout(t); r(); }; const t = setTimeout(done, 1000); waiting.push(done); }));
  let queue = Promise.resolve();
  const reconcile = () => (queue = queue.then(async () => {
    if (goal === active()) return;
    own++;
    try { await settled(goal ? request.call(root) : leave.call(doc)); } catch { /* abgelehnt (kein Klick, Rahmen verbietet es) */ }
    own--;
    if (goal && !active()) { goal = false; byLesson = false; } // abgelehnt: nichts gilt als eingeschaltet
    draw();
  }));
  const draw = () => { if (!btn) return; btn.hidden = !enabled(); btn.setAttribute("aria-pressed", active() ? "true" : "false"); }; // fester Name, der Zustand steht in aria-pressed (und ist hervorgehoben)
  let was = active();
  const changed = () => {
    draw(); waiting.splice(0).forEach((f) => f());
    if (active() !== was) { was = active(); try { onChange(was); } catch { /* das Protokoll darf nie stören */ } }
    // Von aussen beendet (Escape, Browser): die App zieht nach. Ein eigenes Beenden meldet sich nicht.
    if (!active() && !own && goal) { goal = false; byLesson = false; onExit(); }
  };
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) doc.addEventListener(ev, changed);
  return {
    enabled, active,
    // Knopf für die Kopfzeile: gilt in jeder Ansicht.
    button(h) { btn = h("button", { type: "button", "data-act": "fullscreen", class: "icon-btn", title: "Ganzer Bildschirm", text: "Ganzer Bildschirm", onclick: () => { if (!enabled()) return; goal = !goal; byLesson = false; reconcile(); } }); draw(); return btn; },
    // Die Vollbild-Ansicht der Lektion nimmt das Browser-Vollbild mit – und beendet nur, was sie selbst eingeschaltet hat.
    follow(on) {
      if (!enabled()) return;
      if (on) { if (!goal) { goal = true; byLesson = true; reconcile(); } }
      else if (byLesson) { goal = false; byLesson = false; reconcile(); }
    },
  };
}
