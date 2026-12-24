// Einstellungen → «Gegenprüfung»: ID des zweiten geplanten Tasks (Entscheid Guy, 24.12.2026), Bestätigung am Gerät, Zähler und Start.
import { CROSS_ID } from "./crosscheck-run.js";

const HINT = "Die ID beginnt mit trig_, danach 6 bis 64 Buchstaben oder Ziffern. Sie wird erst gespeichert, wenn sie stimmt.";
const RESULT = {
  started: "Die Gegenprüfung ist gestartet. Geprüfte Aussagen erscheinen in einigen Minuten.",
  recent: "Die Gegenprüfung wurde eben gestartet. Gib ihr ein paar Minuten.",
  none: "Keine Lektion wartet auf die Gegenprüfung.",
  no_task: "Trag zuerst die ID des Tasks «Wandtafel Gegenprüfung» ein.",
  task_changed: "Die Task-ID wurde geändert. Bestätige sie hier.",
  no_mcp: "Sofort starten ist in diesem Fenster nicht möglich.",
  failed: "Der Start hat nicht geklappt. Versuch es später nochmals.",
  off: "Die Gegenprüfung ist ausgeschaltet.",
};
const OFF_NOTE = "Aus (Standard): Neue Lektionen werden wie bisher recherchiert und bewertet.";
const ON_NOTE = "Ein: Neue Recherchen schreiben jede Aussage mit Belegstelle; ein zweiter Task prüft sie. Kostet mehr Kontingent.";

export function crossBox(h, cross) {
  const input = h("input", { id: "set-cross-task", type: "text", placeholder: "trig_…", autocomplete: "off",
    spellcheck: "false", "aria-describedby": "set-cross-hint" });
  const hint = h("p", { id: "set-cross-hint", class: "msg", role: "status" });
  const confirmBox = h("p", { id: "set-cross-confirm", class: "note" }); confirmBox.hidden = true;
  const count = h("p", { class: "meta", id: "set-cross-count" });
  const msg = h("p", { class: "msg", role: "status", id: "set-cross-msg" });
  const showCount = () => {
    const n = cross.pending();
    count.textContent = n === 1 ? "1 Lektion wartet auf die Gegenprüfung." : `${n} Lektionen warten auf die Gegenprüfung.`;
    // Gescheitert oder aufgegeben (B5): sichtbar, mit dem Weg zum neuen Versuch
    const bad = cross.problems?.() ?? 0;
    if (bad) count.textContent += bad === 1 ? " Bei 1 Lektion ist die Gegenprüfung gescheitert; «Jetzt prüfen» versucht es nochmals."
      : ` Bei ${bad} Lektionen ist die Gegenprüfung gescheitert; «Jetzt prüfen» versucht es nochmals.`;
  };
  // Sicherheit (wie beim Recherche-Task): eine anderswo eingetragene ID startet erst nach Bestätigen auf diesem Gerät
  const showConfirm = () => {
    const id = cross.taskId();
    if (!id || cross.trusted()) { confirmBox.replaceChildren(); confirmBox.hidden = true; return; }
    confirmBox.hidden = false;
    const known = cross.known();
    confirmBox.replaceChildren(h("span", { text: "Die Task-ID wurde geändert. Prüf sie und bestätige sie, damit die App diesen Task startet." }), " ",
      h("span", { class: "task-ids" }, h("span", { text: "Bisher auf diesem Gerät:" }), " ",
        h("code", { translate: "no", text: known && known !== "-" ? known : "–" }), " ",
        h("span", { text: "Neu in den Einstellungen:" }), " ", h("code", { translate: "no", text: id })), " ",
      h("button", { type: "button", "data-act": "confirm-cross", text: "Bestätigen", onclick: () => {
        if (cross.taskId() === id) { cross.confirm(id); msg.textContent = "Gespeichert"; }
        showConfirm(); input.focus();
      } }));
  };
  input.addEventListener("change", async () => {
    const v = input.value.trim(), bad = v !== "" && !CROSS_ID.test(v);
    input.setAttribute("aria-invalid", bad ? "true" : "false"); hint.textContent = bad ? HINT : "";
    if (bad) return;
    try { await cross.save(v); msg.textContent = "Gespeichert"; } catch { msg.textContent = "Nicht gespeichert. Versuch es nochmals."; }
    showConfirm();
  });
  const startBtn = h("button", { type: "button", "data-act": "cross-start", text: "Jetzt prüfen", onclick: async () => {
    startBtn.disabled = true;
    try { msg.textContent = RESULT[await (cross.retry ? cross.retry() : cross.update(false))] ?? RESULT.failed; }
    finally { startBtn.disabled = false; showCount(); }
  } });
  // Schalter (Entscheid Guy, 24.12.2026): Option, Standard aus; die Felder des Tasks erscheinen erst, wenn sie eingeschaltet ist
  const onBox = h("input", { type: "checkbox", id: "set-cross-on" }), onNote = h("p", { class: "meta", id: "set-cross-note" });
  const parts = h("div", { id: "set-cross-parts" });
  const showOn = () => { const v = cross.isOn?.() === true; onBox.checked = v; parts.hidden = !v; onNote.textContent = v ? ON_NOTE : OFF_NOTE; };
  onBox.addEventListener("change", async () => {
    const want = onBox.checked;
    try { await cross.setOn(want); msg.textContent = "Gespeichert"; } catch { msg.textContent = "Nicht gespeichert. Versuch es nochmals."; }
    showOn(); showCount();
  });
  cross.load().then((id) => { if (!input.value) input.value = id; showConfirm(); showOn(); }, () => {});
  showOn(); showCount();
  // Im Abschnitt «Recherche-Task», als eigene Gruppe mit Überschrift (kein eigener Abschnitt: die Gliederung der Einstellungen bleibt)
  return h("div", { class: "cross-box", id: "set-cross", role: "group", "aria-labelledby": "set-cross-title" },
    h("h3", { class: "cross-title", id: "set-cross-title", text: "Gegenprüfung" }),
    h("p", { class: "meta", text: "Ein zweiter Task prüft jede Aussage einer neuen Recherche an ihrer Quelle, ohne den Entwurf zu kennen. "
      + "Erst danach steht «belegt»." }),
    h("label", { class: "check" }, onBox, "Gegenprüfung jeder Aussage einschalten (Probe)"), onNote,
    (parts.append(h("label", {}, "Geplanter Task «Wandtafel Gegenprüfung» (ID, siehe EINRICHTUNG.md)", input), hint, confirmBox, count, startBtn), parts), msg);
}
