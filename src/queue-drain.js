// «Jetzt abarbeiten» arbeitet die ganze Warteschlange ab: Der geplante Task bearbeitet alles in einem Lauf (seit 30.11.2026).
// Bricht ein Lauf vorher ab (Limit, Länge) und ist noch etwas offen, startet die App ihn erneut – solange dieses Fenster offen ist.
// fire(): startet den Task (Ergebnis wie queueRunner.fire). counts(): { open, working, error, openIds }.
// update() bei jeder Änderung der Warteschlange und regelmässig (die App: jede Minute) aufrufen. onState({ kind, ... }) meldet den Stand.
import { STALE_MS } from "./queue.js";

const QUIET = 3 * 60000;     // so lange nichts «in Arbeit»: der Lauf ist vorbei (zwischen zwei Einträgen ist es nur Sekunden still)
const NO_START = 10 * 60000; // beginnt ein Lauf so lange nicht sichtbar und ändert sich nichts, gilt er als gescheitert
const STUCK = STALE_MS + 60000; // ändert sich so lange gar nichts (ein Eintrag hängt auf «working»), ist der Lauf vorbei; erst dann übernimmt der Task den Eintrag wieder
const MAX_ATTEMPTS = 10;     // Startversuche je «Jetzt abarbeiten» (jeder zählt, auch «unclear»): kein endloses Neustarten

import { runText } from "./queue-run.js";

// Text zum Stand von «Jetzt abarbeiten» (Wandtafel und Einstellungen). next: Text zum nächsten regulären Lauf oder "".
export function drainMessage(st, next = "") {
  if (!st) return "";
  const left = (st.open ?? 0) + (st.working ?? 0);
  return {
    running: st.runs ? `Arbeitet alles ab: Lauf ${st.runs}, noch ${left} offen. Lass dieses Fenster offen, bis alles erledigt ist.`
      : `Arbeitet alles ab: Ein Lauf ist schon unterwegs und arbeitet alles ab. Noch ${left} offen; lass dieses Fenster offen.`,
    done: st.failed ? `Die Warteschlange ist abgearbeitet, ${st.failed} mit Fehler.` : "Die Warteschlange ist abgearbeitet.",
    stalled: `Ein Lauf hat nichts abgearbeitet; das Abarbeiten hört hier auf. Noch ${st.open ?? 0} offen.`,
    stopped: "Abarbeiten angehalten. Ein Lauf, der schon arbeitet, bearbeitet trotzdem noch alle wartenden Einträge.",
    limit: `Nach mehreren Starts hört das Abarbeiten hier auf. Noch ${st.open ?? 0} offen; «Jetzt abarbeiten» startet es erneut.`,
  }[st.kind] ?? runText(st.result, next);
}

export function createDrain({ fire, counts, now, onState = () => {} }) {
  let on = false, waiting = false, firedAt = 0, lastBusy = 0, lastChange = 0, sig = "", seen = false, adopted = false, revived = false, away = new Map(), before = new Set(), errAtStart = 0, runs = 0, attempts = 0;
  const sigOf = (c) => `${c.open}|${c.working}|${c.error ?? 0}|${(c.openIds ?? []).join(",")}`;
  // Arbeitet schon ein Lauf (der reguläre oder einer aus einem anderen Fenster), wird er abgewartet statt ein zweiter gestartet.
  const adopt = (c) => { before = new Set(c.openIds); seen = true; adopted = true; waiting = true; firedAt = lastBusy = lastChange = now(); sig = sigOf(c); report(c); };
  const end = (kind, extra = {}) => { on = false; waiting = false; onState({ kind, runs, ...extra }); };
  const report = (c) => onState({ kind: "running", runs, open: c.open, working: c.working });
  async function launch(force = false) {
    const c = counts();
    if (c.working && !force) { adopt(c); return; }
    if (attempts >= MAX_ATTEMPTS) { end("limit", { open: c.open }); return; }
    attempts++;
    before = new Set(c.openIds); seen = false; adopted = false; waiting = false; revived = false; away = new Map();
    const r = await fire();
    if (!on) return;
    if (r === "started") runs++;
    else if (r !== "recent" && r !== "unclear") { end("failed", { result: r }); return; }
    // «recent» / «unclear»: ein Lauf ist (vielleicht) schon unterwegs – abwarten wie einen eigenen, nicht ein zweites Mal starten
    waiting = true; firedAt = lastBusy = lastChange = now(); sig = sigOf(counts());
    report(counts());
  }
  async function update() {
    if (!on) return;
    const c = counts();
    if (!c.open && !c.working) { end("done", { failed: Math.max(0, (c.error ?? 0) - errAtStart) }); return; }
    if (!waiting) return;
    const t = now();
    const sg = sigOf(c);
    if (sg !== sig) { if (t - lastChange >= STALE_MS - 5 * 60000) revived = true; sig = sg; lastChange = t; } // nach langer Stille tut sich etwas: ein hängender Eintrag gilt wieder als offen
    const open = new Set(c.openIds);
    // Ein Eintrag, der lange weg war («in Arbeit») und wieder offen ist, stammt aus einem abgebrochenen Lauf: neu starten statt «Stillstand» –
    // auch wenn sich inzwischen anderes geändert hat (Prüfung 8).
    for (const id of before) { if (!open.has(id)) { if (!away.has(id)) away.set(id, t); } else if (away.has(id)) { if (t - away.get(id) >= STALE_MS - 5 * 60000) revived = true; away.delete(id); } }
    const stuck = t - lastChange >= STUCK; // ein hängender Eintrag zählt nicht als Arbeit
    if (c.working && !stuck) { seen = true; lastBusy = t; report(c); return; }
    const progressed = [...before].some((id) => !open.has(id)); // gezählt an den Einträgen vom Start: neue Aufträge stören nicht
    if ((seen || progressed) && (t - lastBusy >= QUIET || stuck)) {
      if (!progressed && !adopted && !revived) { end("stalled", { open: c.open }); return; } // ein fremder, abgewarteter Lauf zählt nicht als Stillstand
      await launch(stuck); // hängt ein Eintrag, startet trotzdem ein Lauf: der Task überspringt Einträge, die ein anderer Lauf hält
      return;
    }
    if (!seen && !progressed && t - firedAt > NO_START) end("stalled", { open: c.open });
  }
  return {
    active: () => on,
    async start() { if (on) return; on = true; runs = 0; attempts = 0; errAtStart = counts().error ?? 0; await launch(); },
    stop() { if (on) end("stopped"); },
    update,
  };
}
