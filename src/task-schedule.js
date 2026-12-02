// Recherche-Task: läuft «nur von Hand» (Standard, seit 2.12.2026: jeder Lauf braucht viel Nutzung) oder «automatisch alle 3 Stunden».
// Umgeschaltet wird der Zeitplan des geplanten Tasks über update_trigger. Die App schickt dabei nur ID, Zeitplan und Modell, nie den Auftragstext.
import { nextRun, formatRun } from "./sources.js";

export const AUTO_CRON = "CRON_TZ=Europe/Zurich 0 7-22/3 * * *"; // 07, 10, 13, 16, 19, 22 Uhr (RUN_HOURS in sources.js)
// Ganz entfernen lässt sich ein Zeitplan nicht, und ein abgeschalteter Task liesse sich vielleicht nicht mehr von Hand starten:
// darum ein Termin, der nur alle vier Jahre kommt (29. Februar, Mitternacht).
export const MANUAL_CRON = "CRON_TZ=Europe/Zurich 0 0 29 2 *";
export const TASK_MODEL = "claude-opus-5-5"; // immer ausdrücklich mitgeben, sonst könnte das Modell wechseln
const SERVER = "Claude Code Remote";

// taskId(): ID oder "". trusted(): hat dieses Gerät die ID bestätigt? (wie beim Start, Prüfung 6)
export function createScheduler({ mcp, taskId, trusted = () => true, timeoutMs = 20000 }) {
  async function set(auto) {
    const id = taskId();
    if (!id) return { state: "no_task" };
    if (!trusted()) return { state: "task_changed" };
    if (!mcp) return { state: "no_mcp" };
    let timer;
    try {
      const limit = new Promise((_, rej) => { timer = setTimeout(() => rej({ code: "timeout" }), timeoutMs); });
      const r = await Promise.race([mcp.callTool(SERVER, "update_trigger", { trigger_id: id, cron_expression: auto ? AUTO_CRON : MANUAL_CRON, model: TASK_MODEL }), limit]);
      const p = r?.payload ?? {};
      const next = p.trigger?.next_run_at ?? p.next_run_at;
      return { state: "ok", nextRunAt: typeof next === "string" ? next : "" };
    } catch (e) {
      const code = e?.code;
      if (["timeout", "server_unavailable", "upstream_error"].includes(code)) return { state: "unclear" }; // vielleicht doch angekommen
      if (["server_not_connected", "needs_reauth", "selection_required", "server_not_found"].includes(code)) return { state: "not_connected" };
      if (code === "not_in_manifest") return { state: "no_permission" }; // die App hat das Werkzeug nicht im Manifest: Freigeben hilft nicht
      if (["approval_required", "consent_required", "not_granted", "blocked_by_policy"].includes(code)) return { state: "needs_approval" };
      return { state: "failed" };
    } finally { clearTimeout(timer); }
  }
  return { set };
}

export function scheduleText(state) {
  return {
    no_task: "Es ist noch kein geplanter Task eingetragen. Trag seine ID unter «Daten und Technik» ein.",
    task_changed: "Die Task-ID wurde geändert. Bestätige sie unter «Daten und Technik».",
    no_mcp: "Umstellen ist in diesem Fenster nicht möglich.",
    not_connected: "Der Connector «Claude Code Remote» ist in diesem Fenster nicht verbunden.",
    unclear: "Unklar, ob der Zeitplan umgestellt wurde. Wähl die gewünschte Einstellung in ein paar Minuten nochmals.",
    no_permission: "Die App hat keine Berechtigung, den Zeitplan des Tasks zu ändern (update_trigger, siehe EINRICHTUNG.md).",
    needs_approval: "Das Umstellen braucht deine Freigabe. Öffne die App im Hauptfenster von Claude und versuch es nochmals; dort fragt Claude nach.",
  }[state] ?? "Umstellen hat nicht geklappt. Versuch es später nochmals.";
}

function zurichDay(d) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(d); }

// Zeile unter der Wahl: wann der Task das nächste Mal von selbst läuft.
// server: Zeitpunkt, den der Task beim Umstellen gemeldet hat (ISO). Er gilt, solange er in der Zukunft liegt; der Server legt den Lauf
// auf eine Minute nach eigener Wahl (z. B. 13:08 statt 13:00).
export function scheduleLine(auto, now = new Date(), server = "") {
  if (!auto) return "Nächster automatischer Lauf: keiner";
  const s = Date.parse(server ?? "");
  if (Number.isFinite(s) && s > now.getTime()) {
    const at = new Date(s), day = zurichDay(at) === zurichDay(now) ? "heute" : zurichDay(at) === zurichDay(new Date(now.getTime() + 86400000)) ? "morgen" : null;
    if (day) return `Nächster automatischer Lauf: ${day} um ${formatRun(at)}`;
  }
  const at = nextRun(now);
  const day = zurichDay(at) === zurichDay(now) ? "heute" : "morgen";
  return `Nächster automatischer Lauf: ${day} kurz nach ${formatRun(at)}`;
}
