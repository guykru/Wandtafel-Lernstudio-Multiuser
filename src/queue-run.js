// Startet den geplanten Task, der die Warteschlange abarbeitet, ausser der Reihe – von Hand («Jetzt abarbeiten») oder gleich nach einem neuen Auftrag.
const GUARD = 120000; // so lange nach einem Start kein zweiter: der laufende Task soll nicht doppelt angestossen werden

// mcp: Connector-Zugang der App (oder null). task: { server, tool }. taskId(): ID des geplanten Tasks oder "". hasOpen(): steht noch etwas Offenes in der Warteschlange?
// trusted(): hat dieses Gerät die ID bestätigt? (Sicherheit, Prüfung 6: die ID steht in der Datenbank, dorthin könnte ein manipulierter Task schreiben)
export function createQueueRunner({ mcp, task, taskId, now, hasOpen = () => true, trusted = () => true, later = (fn, ms) => setTimeout(fn, ms), timeoutMs = 20000 }) {
  let firedAt = -Infinity, busy = false, follow = false;
  async function fire() {
    if (busy || now() - firedAt < GUARD) return "recent";
    if (!taskId()) return "no_task";
    if (!trusted()) return "task_changed";
    if (!mcp) return "no_mcp";
    busy = true;
    try {
      let timer;
      // Hängt der Aufruf (Netz, offene Freigabe im Hauptfenster), gilt der Start nach dem Zeitlimit als unklar.
      const limit = new Promise((_, rej) => { timer = setTimeout(() => rej({ code: "server_unavailable" }), timeoutMs); });
      try { await Promise.race([mcp.callTool(task.server, task.tool, { trigger_id: taskId() }), limit]); } finally { clearTimeout(timer); }
      firedAt = now();
      return "started";
    } catch (e) {
      const code = e?.code;
      if (["server_unavailable", "upstream_error"].includes(code)) { firedAt = now(); return "unclear"; } // vielleicht läuft er doch
      if (["server_not_connected", "needs_reauth", "selection_required", "server_not_found"].includes(code)) return "not_connected";
      if (["approval_required", "not_in_manifest", "consent_required", "not_granted", "blocked_by_policy"].includes(code)) return "needs_approval";
      return "failed";
    } finally { busy = false; }
  }
  // Nach einem neuen Auftrag: sofort starten. Läuft schon ein eben gestarteter Lauf, hat er den neuen Auftrag vielleicht nicht mehr gelesen:
  // dann folgt nach der Sperrzeit genau ein weiterer Start, falls dann noch etwas offen ist.
  async function soon() {
    const r = await fire();
    if (r !== "recent") return r;
    if (!follow) {
      follow = true;
      later(async () => { follow = false; if (hasOpen()) await fire(); }, Math.max(1000, GUARD - (now() - firedAt)) + 5000);
    }
    return "queued";
  }
  return { fire, soon };
}

// Meldung zum Ergebnis. next: Text zum nächsten regulären Lauf (z. B. «kurz nach 16:00»).
export function runText(state, next = "") {
  const wait = next ? ` Der nächste Lauf: ${next}.` : "";
  return {
    started: "Der Lauf ist gestartet. Recherchierte Lektionen erscheinen in einigen Minuten von selbst.",
    queued: "Ein Lauf wurde eben gestartet. Dein Auftrag kommt gleich danach in einem zweiten Lauf an die Reihe.",
    recent: "Der Lauf wurde eben gestartet. Gib ihm ein paar Minuten.",
    task_changed: "Die Task-ID wurde geändert. Bestätige sie in den Einstellungen unter «Daten und Technik».",
    no_task: "Es ist noch kein geplanter Task eingetragen. Trag seine ID in den Einstellungen unter «Geplanter Task» ein.",
    no_mcp: `Sofort starten ist in diesem Fenster nicht möglich.${wait}`,
    not_connected: `Der Connector «Claude Code Remote» ist in diesem Fenster nicht verbunden.${wait}`,
    needs_approval: "Der Start braucht deine Freigabe. Öffne die App im Hauptfenster von Claude und klick nochmals; dort fragt Claude nach.",
    unclear: "Unklar, ob der Lauf gestartet ist. Warte ein paar Minuten, bevor du es nochmals versuchst.",
  }[state] ?? `Sofort starten hat nicht geklappt.${wait}`;
}
