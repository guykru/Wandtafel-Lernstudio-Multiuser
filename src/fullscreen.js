// Browser-Vollbild (Fullscreen API): die App füllt den ganzen Bildschirm. Erlaubt das Fenster es nicht – etwa weil der einbettende
// Rahmen es verbietet –, bleibt alles wie ohne: enabled() ist false, der Knopf versteckt, follow() tut nichts.
export function createFullscreen(doc, { onExit = () => {} } = {}) {
  const root = doc.documentElement;
  const request = root.requestFullscreen ?? root.webkitRequestFullscreen, leave = doc.exitFullscreen ?? doc.webkitExitFullscreen;
  const enabled = () => !!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled) && typeof request === "function" && typeof leave === "function";
  const active = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);
  let byLesson = false, btn = null;
  // Der Browser darf ablehnen (kein Klick, Rahmen verbietet es): dann bleibt die Ansicht, wie sie ist.
  // Nacheinander (queue): ein «aus» direkt nach einem «ein» wartet, bis das Vollbild wirklich begonnen hat – sonst bliebe es stehen.
  let queue = Promise.resolve();
  const next = (fn) => (queue = queue.then(fn, fn));
  const enter = () => next(async () => { if (!enabled() || active()) return; try { await request.call(root); } catch { /* abgelehnt */ } });
  const exit = () => next(async () => { if (!active()) return; try { await leave.call(doc); } catch { /* schon beendet */ } });
  const draw = () => { if (!btn) return; btn.hidden = !enabled(); btn.setAttribute("aria-pressed", active() ? "true" : "false"); btn.textContent = active() ? "Ganzen Bildschirm verlassen" : "Ganzer Bildschirm"; };
  const changed = () => { draw(); if (!active()) { byLesson = false; onExit(); } }; // von aussen beendet (Escape, Browser): die App zieht nach
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) doc.addEventListener(ev, changed);
  return {
    enabled, active,
    // Knopf für die Kopfzeile: gilt in jeder Ansicht.
    button(h) { btn = h("button", { type: "button", "data-act": "fullscreen", onclick: () => { byLesson = false; if (active()) exit(); else enter(); } }); draw(); return btn; },
    // Die Vollbild-Ansicht der Lektion nimmt das Browser-Vollbild mit – und beendet nur, was sie selbst eingeschaltet hat.
    follow(on) {
      if (on) { if (enabled() && !active()) { byLesson = true; enter(); } }
      else if (byLesson) { byLesson = false; exit(); }
    },
  };
}
