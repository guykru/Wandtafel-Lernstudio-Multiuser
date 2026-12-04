// Startet den geplanten Task, der die Warteschlange abarbeitet, ausser der Reihe – von Hand («Jetzt abarbeiten») oder gleich nach einem neuen Auftrag.
const GUARD = 120000; // so lange nach einem Start kein zweiter: der laufende Task soll nicht doppelt angestossen werden

// mcp: Connector-Zugang der App (oder null). task: { server, tool }. taskId(): ID des geplanten Tasks oder "". hasOpen(): steht noch etwas Offenes in der Warteschlange?
// trusted(): hat dieses Gerät die ID bestätigt? (Sicherheit, Prüfung 6: die ID steht in der Datenbank, dorthin könnte ein manipulierter Task schreiben)
// later: Zeitgeber für den Folgestart (unref: unter Node hält er den Prozess nicht offen; im Browser ohne Wirkung)
export function createQueueRunner({ mcp, task, taskId, now, hasOpen = () => true, trusted = () => true, before = async () => {}, beforeMs = 3000, later = (fn, ms) => { const t = setTimeout(fn, ms); t?.unref?.(); return t; }, timeoutMs = 20000 }) {
  let firedAt = -Infinity, busy = null, follow = false;
  // before(): liest die Einstellungen frisch (ein anderes Fenster kann die Task-ID geändert haben, Prüfung 7); Fehler dabei halten den Start nicht auf.
  // force: das Abarbeiten hat das Ende des letzten Laufs selbst festgestellt (queue-drain.js) und übergeht die Sperrzeit; ein Start im Aufruf sperrt trotzdem.
  function fire({ force = false } = {}) {
    if (busy || (!force && now() - firedAt < GUARD)) return Promise.resolve("recent");
    busy = start().finally(() => { busy = null; });
    return busy;
  }
  async function start() {
    // Zeitlimit (Nachprüfung 7): hängt das Lesen, startet der Lauf mit dem bekannten Stand, statt nie mehr
    let timer;
    try { await Promise.race([before(), new Promise((r) => { timer = setTimeout(r, beforeMs); })]); } catch { /* mit dem bekannten Stand weiter */ } finally { clearTimeout(timer); }
    if (!taskId()) return "no_task";
    if (!trusted()) return "task_changed";
    if (!mcp) return "no_mcp";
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
    }
  }
  // Nach einem neuen Auftrag: sofort starten. Läuft schon ein eben gestarteter Lauf, hat er den neuen Auftrag vielleicht nicht mehr gelesen:
  // dann folgt nach der Sperrzeit genau ein weiterer Start, falls dann noch etwas offen ist.
  // Ist der erste Start noch unterwegs (callTool), zählt die Sperrzeit erst ab seinem Ende (Prüfung 7: sonst fiel der zweite Lauf aus).
  const plan = (again) => later(async () => {
    follow = false;
    if (!hasOpen()) return;
    // Wieder «recent» (inzwischen ein anderer Start): genau einmal neu planen
    if ((await fire()) === "recent" && again && !follow) { follow = true; plan(false); }
  }, Math.max(1000, GUARD - (now() - firedAt)) + 5000);
  async function soon() {
    const running = busy;
    const r = await fire();
    if (r !== "recent") return r;
    if (!follow) {
      follow = true;
      const wait = running ?? busy;
      if (wait) wait.then(() => plan(true), () => plan(true)); else plan(true);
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
    task_changed: "Die Task-ID wurde geändert. Bestätige sie in den Einstellungen unter «Recherche-Task».",
    no_task: "Es ist noch kein geplanter Task eingetragen. Trag seine ID in den Einstellungen unter «Recherche-Task» ein.",
    no_mcp: `Sofort starten ist in diesem Fenster nicht möglich.${wait}`,
    not_connected: `Der Connector «Claude Code Remote» ist in diesem Fenster nicht verbunden.${wait}`,
    needs_approval: "Der Start braucht deine Freigabe. Öffne die App im Hauptfenster von Claude und klick nochmals; dort fragt Claude nach.",
    unclear: "Unklar, ob der Lauf gestartet ist. Warte ein paar Minuten, bevor du es nochmals versuchst.",
  }[state] ?? `Sofort starten hat nicht geklappt.${wait}`;
}
