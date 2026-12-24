// Hinweis zur Sicherung auf der Wandtafel (Idee 5, Guy 24.12.2026): «Jetzt sichern» lädt die Datei gleich hier herunter, ohne Umweg über die Einstellungen.
import { saveBackup, backupSentences } from "./backup.js";
import { calendarDays } from "./days.js";

const running = new WeakMap(); // store -> { done }: läuft weiter, auch wenn die Wandtafel inzwischen neu gezeichnet wird

export function backupHint(ctx, { later }) {
  const { h, store, downloads, fetchBlob, today, now, keepSetting } = ctx;
  let saved = false; // saved: die Meldung bleibt stehen, bis die Wandtafel neu gezeichnet wird
  const text = h("p", { tabindex: "-1" }), msg = h("p", { class: "msg" });
  const save = h("button", { type: "button", class: "primary", "data-act": "backup-now", text: "Jetzt sichern", onclick: async () => {
    if (running.has(store)) return;
    if (!downloads) { msg.textContent = "Herunterladen ist in diesem Fenster nicht möglich. Öffne die App in einem normalen Browserfenster."; return; }
    const run = { done }; running.set(store, run); wait();
    let r = null;
    try { r = await saveBackup({ store, downloads, fetchBlob, today }); keepSetting({ lastBackup: now().toISOString() }); } catch { /* Meldung unten */ }
    running.delete(store); run.done(r); // geht an den Hinweis, der gerade gezeigt wird
  } });
  const wait = () => { save.setAttribute("aria-disabled", "true"); msg.textContent = "Die Sicherung wird zusammengestellt …"; };
  const done = (r) => { // r: was in der Sicherung ist, null: gescheitert
    save.removeAttribute("aria-disabled");
    if (!r) { msg.textContent = "Die Sicherung wurde nicht gespeichert. Versuch es nochmals."; return; }
    const held = bar.contains(box.ownerDocument.activeElement);
    saved = true; msg.textContent = ""; bar.hidden = true;
    text.replaceChildren(...backupSentences(r).flatMap((t, i) => [...(i ? [" "] : []), h("span", { text: t })])); // je Satz ein Element: einzeln übersetzt
    if (held) text.focus({ preventScroll: true }); // der Knopf ist weg
  };
  const snooze = h("button", { type: "button", "data-act": "backup-later", text: "Später erinnern", onclick: () => { if (!running.has(store)) later(); } });
  const bar = h("div", { class: "controls" }, save, snooze);
  const box = h("div", { id: "backup-hint", class: "note", role: "status" }, text, bar, msg);
  box.hidden = true;
  if (running.has(store)) { running.get(store).done = done; wait(); }
  // due: fällig; last: Zeitpunkt der letzten Sicherung (NaN: noch keine)
  const update = (due, last) => {
    if (saved) return;
    box.hidden = !due;
    const t = Number.isFinite(last) ? `Deine letzte Sicherung ist ${calendarDays(last, now())} Tage her. Die Lektionen liegen sonst nur in dieser App.`
      : "Du hast noch keine Sicherung gemacht. Die Lektionen liegen sonst nur in dieser App.";
    if (due) text.replaceChildren(h("span", { text: t }));
  };
  return { box, update };
}
