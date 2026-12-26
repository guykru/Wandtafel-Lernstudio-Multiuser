// Einstellungen → «Gegenprüfung»: ID des zweiten geplanten Tasks (Entscheid Guy, 24.12.2026), Bestätigung am Gerät, Zähler und Start.
import { CROSS_ID } from "./crosscheck-run.js";

const HINT = "Die ID beginnt mit trig_, danach 6 bis 64 Buchstaben oder Ziffern. Sie wird erst gespeichert, wenn sie stimmt.";
const RESULT = {
  started: "Die Gegenprüfung ist gestartet. Geprüfte Aussagen erscheinen in einigen Minuten.",
  running: "Die Gegenprüfung läuft schon. Geprüfte Aussagen erscheinen in einigen Minuten.",
  none: "Keine Lektion wartet auf die Gegenprüfung.",
  no_task: "Trag zuerst die ID des Tasks «Wandtafel Gegenprüfung» ein.",
  task_changed: "Die Task-ID wurde geändert. Bestätige sie hier.",
  unconfirmed: "Bestätige die Gegenprüfung zuerst auf diesem Gerät.",
  held: "Eine Lektion hat sich inzwischen geändert. Tipp nochmals auf «Jetzt prüfen».",
  no_mcp: "Sofort starten ist in diesem Fenster nicht möglich.",
  unclear: "Unklar, ob der Lauf gestartet ist. Ist in 45 Minuten nichts geprüft, versuch es nochmals.", // so lange bleibt der Eintrag offen (STALE)
  failed: "Der Start hat nicht geklappt. Versuch es später nochmals.",
  off: "Die Gegenprüfung ist ausgeschaltet.",
};
const OFF_NOTE = "Aus (Standard): Neue Lektionen werden wie bisher recherchiert und bewertet.";
const ON_NOTE = "Ein: Neue Recherchen schreiben jede Aussage mit Belegstelle; ein zweiter Task prüft sie, sobald du auf «Jetzt prüfen» tippst. "
  + "Kostet mehr Kontingent.";
// Neues Gerät (dreizehnte Prüfung, A-5): Task-ID und Schalter gelten erst nach «Bestätigen»
const ASK = { new: "Die Gegenprüfung ist auf diesem Gerät noch nicht bestätigt. Bis dahin startet sie hier nicht.",
  changed: "Die Task-ID wurde geändert. Prüf sie und bestätige sie, damit die App diesen Task startet.",
  without: "Auch neue Recherchen laufen ohne sie.", check: "Prüf die Task-ID und bestätige sie einmal." };
// Lektionen aus einer Sicherung (A-1): warum gewartet wird
const HELD = "Beim Prüfen gehen Texte und Adressen aus der Datei an den Task.";
// Nur auf ausdrücklichen Wunsch (Entscheid Guy, 26.12.2026)
const MANUAL = "Die Gegenprüfung startet nur mit «Jetzt prüfen», hier oder in der Lektion. Ein Klick hier prüft höchstens 3 Lektionen.";
export const crossResult = (r) => RESULT[r] ?? RESULT.failed;
// Neue feste Texte, für den Test der englischen Oberfläche
export const CROSS_TEXTS = [RESULT.unconfirmed, RESULT.held, RESULT.unclear, ...Object.values(ASK), HELD, MANUAL, ON_NOTE];
// Meldung nach dem Einlesen einer Sicherung (settings-view.js)
export const heldText = (n) => `${n === 1 ? "1 Lektion daraus wird" : `${n} Lektionen daraus werden`} erst gegengeprüft, `
  + "wenn du in den Einstellungen bei «Gegenprüfung» auf «Jetzt prüfen» tippst.";

export function crossBox(h, cross) {
  const input = h("input", { id: "set-cross-task", type: "text", placeholder: "trig_…", autocomplete: "off",
    spellcheck: "false", "aria-describedby": "set-cross-hint" });
  const hint = h("p", { id: "set-cross-hint", class: "msg", role: "status" });
  const confirmBox = h("p", { id: "set-cross-confirm", class: "note" }); confirmBox.hidden = true;
  const count = h("p", { class: "meta", id: "set-cross-count" });
  const msg = h("p", { class: "msg", role: "status", id: "set-cross-msg" }), heldBox = h("p", { class: "note", id: "set-cross-held" });
  const showCount = () => {
    const n = cross.pending();
    count.textContent = n === 1 ? "1 Lektion wartet auf die Gegenprüfung." : `${n} Lektionen warten auf die Gegenprüfung.`;
    // Gescheitert oder aufgegeben (B5): sichtbar, mit dem Weg zum neuen Versuch
    const bad = cross.problems?.() ?? 0;
    if (bad) count.textContent += bad === 1 ? " Bei 1 Lektion ist die Gegenprüfung gescheitert; «Jetzt prüfen» versucht es nochmals."
      : ` Bei ${bad} Lektionen ist die Gegenprüfung gescheitert; «Jetzt prüfen» versucht es nochmals.`;
    const held = cross.held?.() ?? 0; heldBox.hidden = !held;
    if (held && !n && !bad) count.textContent = ""; // «0 Lektionen warten» gleich über «2 Lektionen … warten» verwirrt
    heldBox.replaceChildren(...(held ? [h("span", { text: held === 1 ? "1 Lektion aus einer Sicherung wartet auf dein «Jetzt prüfen»."
      : `${held} Lektionen aus einer Sicherung warten auf dein «Jetzt prüfen».` }), " ", h("span", { text: HELD })] : []));
  };
  // Sicherheit (wie beim Recherche-Task): eine anderswo eingetragene ID startet erst nach Bestätigen auf diesem Gerät
  const showConfirm = () => {
    const id = cross.taskId(), ask = cross.asks?.() ?? "";
    if (!ask) { confirmBox.replaceChildren(); confirmBox.hidden = true; return; }
    confirmBox.hidden = false;
    const known = cross.known(), say = [ASK[ask], cross.switchOk() ? "" : ASK.without, ask === "new" && id ? ASK.check : ""].filter(Boolean);
    confirmBox.replaceChildren(...say.flatMap((t) => [h("span", { text: t }), " "]), ask === "new"
      ? (id ? h("span", { class: "task-ids" }, h("span", { text: "Task-ID:" }), " ", h("code", { translate: "no", text: id })) : "")
      : h("span", { class: "task-ids" }, h("span", { text: "Bisher auf diesem Gerät:" }), " ",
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
  const startBtn = h("button", { type: "button", "data-act": "cross-start", "aria-describedby": "set-cross-held", text: "Jetzt prüfen", onclick: async () => {
    if (startBtn.getAttribute("aria-disabled") === "true") return; // aria-disabled statt disabled: der Fokus bleibt auf dem Knopf (C-1)
    startBtn.setAttribute("aria-disabled", "true");
    try { msg.textContent = crossResult(await cross.retry()); }
    finally { startBtn.removeAttribute("aria-disabled"); showCount(); }
  } });
  // Schalter (Entscheid Guy, 24.12.2026): Option, Standard aus; die Felder des Tasks erscheinen erst, wenn sie eingeschaltet ist
  const onBox = h("input", { type: "checkbox", id: "set-cross-on" }), onNote = h("p", { class: "meta", id: "set-cross-note" });
  const parts = h("div", { id: "set-cross-parts" });
  const showOn = () => { const v = cross.isOn?.() === true; onBox.checked = v; parts.hidden = !v; onNote.textContent = v ? ON_NOTE : OFF_NOTE; };
  onBox.addEventListener("change", async () => {
    const want = onBox.checked;
    try { await cross.setOn(want); msg.textContent = "Gespeichert"; } catch { msg.textContent = "Nicht gespeichert. Versuch es nochmals."; }
    showOn(); showConfirm(); showCount();
  });
  cross.load().then((id) => { if (!input.value) input.value = id; showConfirm(); showOn(); showCount(); }, () => {});
  showOn(); showCount();
  // Im Abschnitt «Recherche-Task», als eigene Gruppe mit Überschrift (kein eigener Abschnitt: die Gliederung der Einstellungen bleibt)
  return h("div", { class: "cross-box", id: "set-cross", role: "group", "aria-labelledby": "set-cross-title" },
    h("h3", { class: "cross-title", id: "set-cross-title", text: "Gegenprüfung" }),
    h("p", { class: "meta", text: "Ein zweiter Task prüft jede Aussage einer neuen Recherche an ihrer Quelle, ohne den Entwurf zu kennen. "
      + "Erst danach steht «belegt»." }),
    h("label", { class: "check" }, onBox, "Gegenprüfung jeder Aussage einschalten (Probe)"), onNote,
    (parts.append(h("label", {}, "Geplanter Task «Wandtafel Gegenprüfung» (ID, siehe EINRICHTUNG.md)", input),
      hint, confirmBox, h("p", { class: "meta", id: "set-cross-manual", text: MANUAL }), count, heldBox, startBtn), parts), msg);
}
