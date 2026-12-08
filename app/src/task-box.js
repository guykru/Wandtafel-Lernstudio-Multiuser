// Einstellungen → «Recherche-Task»: läuft der Task nur von Hand (Standard) oder automatisch alle 3 Stunden? Dazu die Warteschlange und «Jetzt abarbeiten».
import { scheduleLine, scheduleText } from "./task-schedule.js";
import { runText } from "./queue-run.js";
import { drainMessage } from "./queue-drain.js";

export function taskBox(ctx, { idField = [], newField = [] } = {}) { // idField: Feld der Task-ID samt Hinweisen (aus den Einstellungen)
  const { h, state, now, store, scheduler, queueRun, queueCounts, nextRunText, drain, freshTask } = ctx;
  let serverNext = state.taskNext ?? ""; // vom Task gemeldeter nächster Lauf (nur in diesem Fenster bekannt)
  const auto = () => state.settings.taskAuto === true;
  const msg = h("p", { id: "task-msg", class: "msg", role: "status" });
  const manualRadio = h("input", { id: "set-task-manual", type: "radio", name: "task-mode", value: "manual" });
  const autoRadio = h("input", { id: "set-task-auto", type: "radio", name: "task-mode", value: "auto" });
  const nextManual = h("span", { id: "task-next-manual", class: "meta task-next" });
  let run = null;
  const nextAuto = h("span", { id: "task-next-auto", class: "meta task-next" });
  const counts = h("p", { id: "task-counts", class: "meta" });
  const show = () => {
    const on = auto();
    manualRadio.checked = !on; autoRadio.checked = on;
    nextManual.textContent = scheduleLine(false, now()); nextManual.hidden = on;
    nextAuto.textContent = scheduleLine(true, now(), serverNext); nextAuto.hidden = !on;
    const c = queueCounts?.() ?? { open: 0, working: 0, error: 0 };
    run.setAttribute("aria-disabled", !c.open || running ? "true" : "false"); // nichts wartet: kein Lauf. aria-disabled statt disabled: der Fokus bleibt (Prüfung 11)
    if (drain?.last && drain.last.at >= since) msg.textContent = drainMessage(drain.last, nextRunText()); // Stand des hier gestarteten Abarbeitens
    counts.textContent = `${c.open} ${c.open === 1 ? "wartet" : "warten"} · ${c.working} in Arbeit · ${c.error} mit Fehler`;
  };
  let busy = false;
  // Task-ID frisch gelesen, erst wenn wirklich umgestellt wird: ein anderes Fenster kann sie geändert oder geleert haben (Prüfung 5.12. Nachmittag). taskAuto bleibt (taskSwitching).
  const setFresh = async (want) => { if (freshTask) await freshTask().catch(() => {}); return scheduler.set(want); };
  const choose = async (ev) => {
    ev.stopPropagation(); // keine gewöhnliche Einstellung: das Formular speichert hier nichts
    const want = autoRadio.checked;
    if (busy || want === auto()) { show(); return; }
    busy = true; since = Infinity; state.taskSwitching = true; state.taskGen = (state.taskGen ?? 0) + 1; // die Radios bleiben bedienbar und fokussiert; busy hält einen zweiten Wechsel ab (Prüfung 11). since: der Stand von «Jetzt abarbeiten» überschreibt diese Meldung nicht (Nachprüfung)
    msg.textContent = "Der Zeitplan wird umgestellt …";
    try {
      // Über den Speicher: zwei Fenster stellen nie gleichzeitig um, und eine schon umgestellte Wahl wird nur übernommen (2.12.2026)
      const r = store?.ready && store.switchTask ? await store.switchTask(want, () => setFresh(want), { from: auto() }) : await setFresh(want);
      if (r.state === "same") { state.settings = { ...state.settings, taskAuto: want }; msg.textContent = "Das ist schon so eingestellt (in einem anderen Fenster umgestellt)."; }
      else if (r.state === "busy") msg.textContent = "Ein anderes Fenster stellt gerade um. Versuch es in ein paar Sekunden nochmals.";
      else if (r.state === "ok") {
        state.settings = { ...state.settings, taskAuto: want };
        serverNext = state.taskNext = want ? r.nextRunAt : "";
        msg.textContent = want ? "Umgestellt: Der Task läuft automatisch alle 3 Stunden." : "Umgestellt: Der Task läuft nur noch, wenn du ihn startest.";
        // Gespeichert wird direkt: scheitert es, stimmt die Anzeige nach dem Neuladen nicht mehr mit dem Task überein (Prüfung 11)
        if (r.saved !== true) msg.textContent += " Die Wahl liess sich aber nicht speichern; beim nächsten Öffnen der Einstellungen zeigt die App vielleicht wieder die alte. Stell sie dann nochmals um.";
      } else msg.textContent = scheduleText(r.state); // die bisherige Wahl bleibt
    } catch { msg.textContent = scheduleText("failed"); // unerwarteter Fehler: die bisherige Wahl bleibt (Review 2.12.2026)
    } finally { busy = false; state.taskSwitching = false; show(); }
  };
  manualRadio.addEventListener("change", choose); autoRadio.addEventListener("change", choose);
  let running = false, since = Infinity;
  run = h("button", { type: "button", "data-act": "task-run", text: "Jetzt abarbeiten", onclick: async () => {
    if (run.getAttribute("aria-disabled") === "true") return;
    running = true; since = now().getTime(); run.setAttribute("aria-disabled", "true"); msg.textContent = "Der Lauf wird gestartet …";
    try {
      // wie auf der Wandtafel: Lauf um Lauf, bis alles erledigt ist; die Meldung sagt, was wirklich passiert ist (auch ein gescheiterter Start, Prüfung 11)
      if (drain) { await drain.start(); msg.textContent = drainMessage(drain.last, nextRunText()); }
      else msg.textContent = runText(await queueRun.fire(), nextRunText());
    } finally { running = false; show(); }
  } });
  const box = h("fieldset", { class: "group", id: "set-task", tabindex: "-1" }, h("legend", { text: "Recherche-Task" }),
    h("p", { class: "meta", text: "Der Task recherchiert Lektionen gründlich, prüft Probleme und Praxis und liest Websites und Unterlagen ein. Jeder Lauf braucht viel KI-Kontingent." }),
    ...idField, // Task-ID gleich oben: ohne sie läuft nichts (aufgeräumt 2.12.2026)
    ...newField, // «Neue Lektion zu einem Thema»: Schnell oder Gründlich (8.12.2026)
    h("fieldset", { class: "modes" }, h("legend", { text: "Wann er läuft" }),
      // Name des Felds ist nur die fette Zeile; Erklärung und nächster Lauf als Beschreibung (kürzer für Vorleseprogramme, Prüfung 11)
      h("label", { class: "mode" }, manualRadio, h("span", {}, h("strong", { id: "task-manual-name", text: "Nur von Hand" }), " ",
        h("span", { id: "task-manual-desc", class: "meta", text: "Er läuft nur, wenn du ihn in der App anstösst: «Gründlich recherchieren», «Nur Probleme und Praxis prüfen», eine Website einlesen, «Alle Lektionen erneuern» oder «Jetzt abarbeiten». Nie nach Zeitplan." }), " ", nextManual)),
      h("label", { class: "mode" }, autoRadio, h("span", {}, h("strong", { id: "task-auto-name", text: "Automatisch alle 3 Stunden" }), " ",
        h("span", { id: "task-auto-desc", class: "meta", text: "7, 10, 13, 16, 19 und 22 Uhr – aber nur, wenn etwas wartet; sonst endet der Lauf nach wenigen Sekunden. Jeder geplante Lauf erledigt einen Auftrag; die übrigen warten auf den nächsten Lauf oder auf «Jetzt abarbeiten»." }), " ", nextAuto))),
    h("h3", { class: "set-sub", text: "Warteschlange" }), counts,
    h("div", { class: "controls" }, run), msg,
    h("p", { class: "meta", text: "Wartende Aufträge stammen z. B. aus «Alle Lektionen erneuern → Über die Warteschlange». Scheitert der Sofortstart (z. B. fehlende Freigabe), bleiben sie ohne automatischen Lauf liegen, bis du «Jetzt abarbeiten» drückst (hier oder auf der Wandtafel)." }));
  manualRadio.setAttribute("aria-labelledby", "task-manual-name"); manualRadio.setAttribute("aria-describedby", "task-manual-desc task-next-manual");
  autoRadio.setAttribute("aria-labelledby", "task-auto-name"); autoRadio.setAttribute("aria-describedby", "task-auto-desc task-next-auto");
  show();
  // Bleibt die Seite offen, geht der Block mit: jede Minute die Uhrzeit, bei jeder Änderung der Warteschlange die Zähler (app.js ruft state.taskBox.refresh).
  // Endet von selbst, sobald der Block nicht mehr angezeigt wird (anderer Abschnitt, neue Ansicht).
  // Die Wahl frisch lesen (Prüfung 14): sonst zeigt ein Fenster, dessen Einstellungen schon offen waren, weiter die alte Wahl,
  // und ein Klick auf das schon gewählte Radio stellt nichts um.
  let reading = false; // höchstens ein Lesen gleichzeitig
  const reread = () => { if (!freshTask || busy || reading) return; reading = true; freshTask().catch(() => {}).finally(() => { reading = false; if (!busy && box.isConnected) show(); }); };
  const refresh = () => { if (!box.isConnected) { stop(); return; } if (!busy) show(); reread(); };
  box.addEventListener("focusin", (ev) => { if (!box.contains(ev.relatedTarget)) reread(); }); // beim Hineinkommen; nicht bei jedem Fokuswechsel innerhalb
  const timer = setInterval(refresh, 60000); timer?.unref?.();
  const own = { refresh };
  const stop = () => { clearInterval(timer); if (state.taskBox === own) state.taskBox = null; };
  if (state.taskBox) state.taskBox.stop?.();
  own.stop = stop; state.taskBox = own;
  return box;
}
