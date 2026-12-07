// Browser-Vollbild (Fullscreen API): die App füllt den ganzen Bildschirm. Erlaubt das Fenster es nicht – etwa weil der einbettende
// Rahmen es verbietet –, bleibt alles wie ohne: enabled() ist false, der Knopf versteckt, follow() tut nichts.
//
// Gesteuert wird über einen Soll-Zustand (goal), nicht über einzelne Ein/Aus-Aufrufe: Klicks kurz hintereinander ändern nur das Soll,
// und die Schritte laufen nacheinander ab, bis Ist und Soll übereinstimmen. So bleibt nach «aus, gleich wieder ein» nichts hängen.
// onChange(an): jeder Wechsel, für das Protokoll. onExit(auslöser): von aussen beendet. log(text): weitere Einträge fürs Protokoll.
// Escape: Chrome beendet das Vollbild mit Escape selbst, die Seite bekommt die Taste nicht. Wo erlaubt, sperrt die App Escape
// (navigator.keyboard.lock): Escape kommt dann zuerst zur App. Ein kurzes Escape, das nichts anderes schliesst (Suche, Menü, Dialog
// rufen preventDefault), beendet das Vollbild (Entscheid Guy, 5.12.2026 Abend); gehaltenes Escape beendet es im Browser wie immer.
// storage (sessionStorage): merkt sich beim Entladen ein laufendes Vollbild, damit das nächste Laden «durch Neuladen beendet» meldet.
// Was der Vollbildmodus der Lektion verbirgt (styles.css, «:root.focus-mode …»): liegt der Fokus darin, geht er beim Einschalten weiter (Prüfung 15).
export const FOCUS_HIDDEN = ".topbar, #bands, #view > :not(.frame), .frame > .head, .frame > .lesson-meta, .frame > .meta, .frame > .steps, .frame > .ask, [data-act=\"research\"], [data-act=\"cards\"], #narration-hint, #translate-hint, .frame > .voice-hint, .frame > .issues, .frame > .lesson-info, #intro, .research-progress, .research-fail";

const RELOAD_KEY = "wandtafel.fullscreenReload";
export function createFullscreen(doc, { onExit = () => {}, onChange = () => {}, log = () => {}, storage = null, clock = () => Date.now() } = {}) {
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
  const say = (t) => { try { log(t); } catch { /* das Protokoll darf nie stören */ } };
  const kb = doc.defaultView?.navigator?.keyboard;
  const lockEscape = (on) => {
    if (typeof kb?.lock !== "function") return;
    if (!on) { try { kb.unlock?.(); } catch { /* nichts gesperrt */ } return; }
    Promise.resolve().then(() => kb.lock(["Escape"])).catch(() => say("Escape-Sperre nicht möglich: Escape beendet hier das Vollbild"));
  };
  // Auslöser fürs Protokoll: Escape oder F11 kurz davor in der Seite (nur mit Escape-Sperre sieht die Seite Escape) oder ein verborgenes Fenster.
  let lastKey = null;
  doc.addEventListener("keydown", (ev) => { lastKey = { key: String(ev.key ?? ""), at: clock() }; }, true);
  const cause = () => {
    if (lastKey && ["Escape", "F11"].includes(lastKey.key) && clock() - lastKey.at < 500) return `Taste ${lastKey.key}`; // kurz davor (Chrome beendet beim Drücken); andere Tasten beenden das Vollbild nicht
    if (doc.visibilityState === "hidden") return "Fenster oder Tab verborgen";
    return "ohne Taste in der Seite: Escape im Browser, Browser-Menü oder Fensterwechsel";
  };
  let was = active();
  const changed = () => {
    draw(); waiting.splice(0).forEach((f) => f());
    if (active() !== was) { was = active(); lockEscape(was); try { onChange(was); } catch { /* das Protokoll darf nie stören */ } }
    // Von aussen beendet (Escape, Browser): die App zieht nach. Ein eigenes Beenden meldet sich nicht.
    if (!active() && !own && goal) { goal = false; byLesson = false; onExit(cause()); }
  };
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) doc.addEventListener(ev, changed);
  // Am Fenster (nach allen Tasten-Behandlungen des Dokuments): wer Escape beansprucht, hat preventDefault gerufen.
  doc.defaultView?.addEventListener?.("keydown", (ev) => { if (ev.key !== "Escape" || ev.defaultPrevented || !active()) return; ev.preventDefault(); goal = false; byLesson = false; reconcile(); });
  try { if (storage?.getItem(RELOAD_KEY)) { storage.removeItem(RELOAD_KEY); say("Browser-Vollbild durch Neuladen beendet"); } } catch { /* ohne Speicher kein Eintrag */ }
  doc.defaultView?.addEventListener?.("pagehide", () => { try { if (active()) storage?.setItem(RELOAD_KEY, "1"); } catch { /* nur Protokoll */ } });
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

// Endet das Vollbild von aussen, hat Chrome das Escape verbraucht: was dieses Escape schliessen sollte, schliesst die App selbst
// (Schnellsuche, Anleitung, Menü «Mehr», Vorschlagsliste, Begriffs-Dialog). Die Vollbild-Ansicht der Lektion bleibt stehen.
export function closeEscapables(doc, { quick = null, closeIntro = () => {} } = {}) {
  if (quick?.isOpen?.()) quick.hide();
  if (doc.getElementById("intro")) closeIntro();
  for (const m of doc.querySelectorAll("#lesson-more[open]")) { const inside = m.contains(doc.activeElement); m.open = false; if (inside) m.querySelector("summary")?.focus(); }
  const Key = doc.defaultView?.KeyboardEvent;
  if (Key) for (const i of doc.querySelectorAll('[role="combobox"][aria-expanded="true"]')) i.dispatchEvent(new Key("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  doc.querySelector('[data-act="verify-cancel"]')?.click();
}

// Claude-Stimme in der Einbettung: claude.ai beendet dabei das Browser-Vollbild, die App kann es nicht halten (5.12.2026, Edge).
// Einmal je Sitzung ein Hinweis oben in der Lektion: das Vollbild des Browsers selbst bleibt (Entscheid Guy: beide Tasten nennen).
export const FS_HINT = "Das Vollbild wurde während der Claude-Stimme beendet; claude.ai erlaubt es hier nicht. Tipp: Das Vollbild des Browsers bleibt auch mit der Claude-Stimme – Windows: F11, macOS: Ctrl+Cmd+F. Die Ansicht der Lektion bleibt.";
const HINT_KEY = "wandtafel.fsHint";
export function fullscreenHint(doc, h, { storage = null, refocus = () => {} } = {}) {
  try { if (storage?.getItem(HINT_KEY)) return false; } catch { /* ohne Speicher: einmal je Ansicht */ }
  const frame = doc.querySelector(".frame");
  if (!frame || doc.getElementById("fs-hint")) return false;
  try { storage?.setItem(HINT_KEY, "1"); } catch { /* nur Komfort */ }
  const box = h("div", { id: "fs-hint", class: "band fs-hint", role: "status" }, h("span", { text: FS_HINT }), " ",
    h("button", { type: "button", "data-act": "fs-hint-ok", text: "Verstanden", onclick: () => { const inside = box.contains(doc.activeElement); box.remove(); if (inside) refocus(); } }));
  frame.prepend(box);
  return true;
}
