// Einstellungen → «Recherche-Task»: läuft der Task nur von Hand (Standard) oder automatisch alle 3 Stunden? Dazu die Warteschlange und «Jetzt abarbeiten».
import { scheduleLine, scheduleText } from "./task-schedule.js";
import { runText } from "./queue-run.js";

export function taskBox(ctx) {
  const { h, state, now, keepSetting, scheduler, queueRun, queueCounts, nextRunText, drain } = ctx;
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
    nextAuto.textContent = scheduleLine(true, now()); nextAuto.hidden = !on;
    const c = queueCounts?.() ?? { open: 0, working: 0, error: 0 };
    run.disabled = !c.open; // nichts wartet: kein Lauf
    counts.textContent = `${c.open} ${c.open === 1 ? "wartet" : "warten"} · ${c.working} in Arbeit · ${c.error} mit Fehler`;
  };
  let busy = false;
  const choose = async (ev) => {
    ev.stopPropagation(); // keine gewöhnliche Einstellung: das Formular speichert hier nichts
    const want = autoRadio.checked;
    if (busy || want === auto()) { show(); return; }
    busy = true; manualRadio.disabled = autoRadio.disabled = true;
    msg.textContent = "Der Zeitplan wird umgestellt …";
    try {
      const r = await scheduler.set(want);
      if (r.state === "ok") {
        keepSetting({ taskAuto: want });
        msg.textContent = want ? "Umgestellt: Der Task läuft automatisch alle 3 Stunden." : "Umgestellt: Der Task läuft nur noch, wenn du ihn startest.";
      } else msg.textContent = scheduleText(r.state); // die bisherige Wahl bleibt
    } finally { busy = false; manualRadio.disabled = autoRadio.disabled = false; show(); }
  };
  manualRadio.addEventListener("change", choose); autoRadio.addEventListener("change", choose);
  run = h("button", { type: "button", "data-act": "task-run", text: "Jetzt abarbeiten", onclick: async () => {
    if (run.disabled) return;
    run.disabled = true; msg.textContent = "Der Lauf wird gestartet …";
    try {
      if (drain) { await drain.start(); msg.textContent = "Abarbeiten läuft. Den Stand siehst du in der Warteschlange auf der Wandtafel."; } // wie auf der Wandtafel: Lauf um Lauf, bis alles erledigt ist
      else msg.textContent = runText(await queueRun.fire(), nextRunText());
    } finally { run.disabled = false; show(); }
  } });
  const box = h("fieldset", { class: "group", id: "set-task", tabindex: "-1" }, h("legend", { text: "Recherche-Task" }),
    h("p", { class: "meta", text: "Der Task recherchiert Lektionen gründlich, prüft Probleme und Praxis und liest Websites und Unterlagen ein. Jeder Lauf braucht viel Nutzung." }),
    h("fieldset", { class: "modes" }, h("legend", { text: "Wann er läuft" }),
      h("label", { class: "mode" }, manualRadio, h("span", {}, h("strong", { text: "Nur von Hand" }), " ",
        h("span", { class: "meta", text: "Er läuft, wenn du in einer Lektion «Gründlich recherchieren» drückst oder unten «Jetzt abarbeiten». Sonst nie." }), " ", nextManual)),
      h("label", { class: "mode" }, autoRadio, h("span", {}, h("strong", { text: "Automatisch alle 3 Stunden" }), " ",
        h("span", { class: "meta", text: "7, 10, 13, 16, 19 und 22 Uhr – aber nur, wenn etwas wartet; sonst endet der Lauf nach wenigen Sekunden." }), " ", nextAuto))),
    h("h3", { class: "set-sub", text: "Warteschlange" }), counts,
    h("div", { class: "controls" }, run), msg,
    h("p", { class: "meta", text: "Wartende Aufträge stammen z. B. aus «Alle Lektionen erneuern → Über die Warteschlange». Ohne automatischen Lauf bleiben sie liegen, bis du hier startest." }));
  show();
  // Bleibt die Seite offen, geht der Block mit: jede Minute die Uhrzeit, bei jeder Änderung der Warteschlange die Zähler (app.js ruft state.taskBox.refresh).
  // Endet von selbst, sobald der Block nicht mehr angezeigt wird (anderer Abschnitt, neue Ansicht).
  const refresh = () => { if (!box.isConnected) { stop(); return; } if (!busy) show(); };
  const timer = setInterval(refresh, 60000); timer?.unref?.();
  const own = { refresh };
  const stop = () => { clearInterval(timer); if (state.taskBox === own) state.taskBox = null; };
  if (state.taskBox) state.taskBox.stop?.();
  own.stop = stop; state.taskBox = own;
  return box;
}
