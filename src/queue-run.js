// Startet den geplanten Task, der die Warteschlange abarbeitet, ausser der Reihe – von Hand («Jetzt abarbeiten») oder gleich nach einem neuen Auftrag.
const GUARD = 120000; // so lange nach einem Start kein zweiter: der laufende Task soll nicht doppelt angestossen werden

// mcp: Connector-Zugang der App (oder null). task: { server, tool }. taskId(): ID des geplanten Tasks oder "". hasOpen(): steht noch etwas Offenes in der Warteschlange?
// trusted(): hat dieses Gerät die ID bestätigt? (Sicherheit, Prüfung 6: die ID steht in der Datenbank, dorthin könnte ein manipulierter Task schreiben)
// quiet(): arbeitet «Jetzt abarbeiten» die Warteschlange gerade ab? Dann keine Folgestarts: sonst liefen mehrere Läufe gleichzeitig (Prüfung 5.12. Abend)
// later: Zeitgeber für den Folgestart (unref: unter Node hält er den Prozess nicht offen; im Browser ohne Wirkung)
export function createQueueRunner({ mcp, task, taskId, now, hasOpen = () => true, quiet = () => false, trusted = () => true, before = async () => {}, beforeMs = 3000, later = (fn, ms) => { const t = setTimeout(fn, ms); t?.unref?.(); return t; }, timeoutMs = 20000 }) {
  let firedAt = -Infinity, busy = null, follows = 0, planned = false;
  // before(): liest die Einstellungen frisch (ein anderes Fenster kann die Task-ID geändert haben, Prüfung 7); Fehler dabei halten den Start nicht auf.
  // after: Zeit des eigenen letzten Starts des Abarbeitens (queue-drain.js), das das Ende dieses Laufs selbst gesehen hat. Die Sperrzeit entfällt nur,
  // wenn seither kein anderer Start kam (z. B. ein Einzelstart: Prüfer W1). Ein Start im Aufruf sperrt immer.
  function fire({ after = null } = {}) {
    if (busy || (now() - firedAt < GUARD && !(after !== null && firedAt <= after))) return Promise.resolve("recent");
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
  // Nach einem neuen Auftrag: sofort starten. Läuft schon ein eben gestarteter Lauf, bekommt jeder weitere Auftrag einen eigenen Folgestart
  // (ein Auftrag pro Lauf, 4.12.2026; Prüfer W3), einer nach dem anderen im Abstand der Sperrzeit, solange noch etwas offen ist.
  // Ist der erste Start noch unterwegs (callTool), zählt die Sperrzeit erst ab seinem Ende (Prüfung 7). Ist ein Folgestart wieder zu früh, wird er einmal neu geplant.
  const plan = (again) => { planned = true; later(async () => {
    planned = false;
    if (!hasOpen() || quiet()) { follows = 0; return; }
    const r = await fire();
    if (r === "recent") { if (again) plan(false); else follows = 0; return; }
    follows = Math.max(0, follows - 1);
    if (follows > 0) plan(true);
  }, Math.max(1000, GUARD - (now() - firedAt)) + 5000); };
  async function soon() {
    const running = busy;
    const r = await fire();
    if (r !== "recent") return r;
    // Ein erster Start ist noch unterwegs: sein Ergebnis zählt. Scheitert er, ist kein Lauf «eben gestartet» (Prüfung 5.12. Abend)
    if (running) { const first = await running.catch(() => "failed"); if (!["started", "unclear", "recent"].includes(first)) return first; }
    if (quiet()) return "recent"; // «Jetzt abarbeiten» läuft: der Auftrag kommt dort an die Reihe
    follows++;
    if (!planned) {
      planned = true;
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
    queued: "Ein Lauf wurde eben gestartet. Dein Auftrag kommt danach in einem eigenen Lauf an die Reihe.",
    recent: "Der Lauf wurde eben gestartet. Gib ihm ein paar Minuten.",
    task_changed: "Die Task-ID wurde geändert. Bestätige sie in den Einstellungen unter «Recherche-Task».",
    no_task: "Es ist noch kein geplanter Task eingetragen. Trag seine ID in den Einstellungen unter «Recherche-Task» ein.",
    no_mcp: `Sofort starten ist in diesem Fenster nicht möglich.${wait}`,
    not_connected: `Der Connector «Claude Code Remote» ist in diesem Fenster nicht verbunden.${wait}`,
    needs_approval: "Der Start braucht deine Freigabe. Öffne die App im Hauptfenster von Claude und klick nochmals; dort fragt Claude nach.",
    unclear: "Unklar, ob der Lauf gestartet ist. Warte ein paar Minuten, bevor du es nochmals versuchst.",
  }[state] ?? `Sofort starten hat nicht geklappt.${wait}`;
}
