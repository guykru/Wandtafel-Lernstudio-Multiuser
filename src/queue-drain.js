// «Jetzt abarbeiten» arbeitet die ganze Warteschlange ab. Der geplante Task erledigt einen Auftrag pro Lauf (seit 4.12.2026):
// die App startet Lauf um Lauf, solange dieses Fenster offen ist – nie zwei gleichzeitig.
// fire(opts): startet den Task (Ergebnis wie queueRunner.fire; opts.after übergeht dessen Sperrzeit, wenn seit dem eigenen Start kein anderer kam). counts(): { open, working, error, openIds, workingIds }.
// update() bei jeder Änderung der Warteschlange und regelmässig (die App: jede Minute) aufrufen. onState({ kind, ... }) meldet den Stand.
// later(fn, ms): Zeitgeber für die Prüfung nach der Wartezeit (ohne ihn genügt die Minuten-Abfrage der App).
import { STALE_MS } from "./queue.js";

const QUIET = 20000;         // Wartezeit nach dem Auftrag des eigenen Laufs (war sichtbar «in Arbeit»), gemessen ab der letzten Änderung
const QUIET_UNSEEN = 90000;  // ohne sichtbares «in Arbeit» länger: zwischen «Mehrfach abgebrochen» und dem nächsten Kandidaten können Werkzeugaufrufe liegen (Prüfer W2)
const RETRY = 125000;        // scheitert ein Folgestart an der Sperrzeit des Runners (anderer Start), danach nochmals
const NO_START = 10 * 60000; // beginnt ein Lauf so lange nicht sichtbar und ändert sich nichts, gilt er als gescheitert
const STUCK = STALE_MS + 60000; // ändert sich so lange gar nichts (ein Eintrag hängt auf «working»), ist der Lauf vorbei; erst dann übernimmt der Task den Eintrag wieder
const MAX_STARTS = 40;       // Startversuche je «Jetzt abarbeiten»: offene beim Klick + 3, höchstens 40 (jeder zählt, auch «unclear»)

import { runText } from "./queue-run.js";

// Text zum Stand von «Jetzt abarbeiten» (Wandtafel und Einstellungen). next: Text zum nächsten regulären Lauf oder "".
export function drainMessage(st, next = "") {
  if (!st) return "";
  const left = (st.open ?? 0) + (st.working ?? 0);
  return {
    running: st.runs ? `Arbeitet ab: Auftrag ${st.runs} von ${Math.max(st.total ?? 0, st.runs)}. Lass dieses Fenster offen, bis alles erledigt ist.`
      : `Arbeitet ab: Ein Lauf ist schon unterwegs. Noch ${left} offen; lass dieses Fenster offen.`,
    done: st.failed ? `Die Warteschlange ist abgearbeitet, ${st.failed} mit Fehler.` : "Die Warteschlange ist abgearbeitet.",
    stalled: `Ein Lauf hat nichts abgearbeitet; das Abarbeiten hört hier auf. Noch ${st.open ?? 0} offen.`,
    stopped: "Abarbeiten angehalten. Der Auftrag, der gerade läuft, wird noch fertig; die übrigen warten.",
    limit: `Nach mehreren Starts hört das Abarbeiten hier auf. Noch ${st.open ?? 0} offen; «Jetzt abarbeiten» startet es erneut.`,
  }[st.kind] ?? runText(st.result, next);
}

// Meldung für einen gezielten Auftrag, während «Jetzt abarbeiten» läuft: nie zwei Läufe gleichzeitig, also wartet er auf den laufenden.
// Läuft der schon lange (hängt er vielleicht), sagt sie, wie lange es höchstens dauert (Prüfung 5.12. Nachmittag, Mittel 10).
export function joinMessage(working = [], now = Date.now()) {
  const starts = working.map((q) => Date.parse(q?.startedAt ?? "")).filter(Number.isFinite);
  const oldest = starts.length ? Math.min(...starts) : now, ran = Math.floor((now - oldest) / 60000);
  if (ran < 15) return "Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon.";
  return `Kommt an die Reihe, sobald der laufende Auftrag fertig ist. Er läuft schon seit ${ran} Minuten; hängt er, geht es spätestens in ${Math.max(1, Math.ceil((oldest + STUCK - now) / 60000))} Minuten weiter.`;
}

export function createDrain({ fire, counts, now, onState = () => {}, later = null }) {
  let on = false, waiting = false, launching = false, timerAt = Infinity, retryAt = 0, myFire = null, firedAt = 0, lastChange = 0, sig = "", seen = false, adopted = false, revived = false, away = new Map(), before = new Set(), extra = new Set(), errAtStart = 0, runs = 0, attempts = 0, limit = MAX_STARTS, total = 0;
  const sigOf = (c) => `${c.open}|${c.working}|${c.error ?? 0}|${(c.openIds ?? []).join(",")}`;
  // Arbeitet schon ein Lauf (der reguläre oder einer aus einem anderen Fenster), wird er abgewartet statt ein zweiter gestartet.
  const adopt = (c) => { before = new Set(c.openIds); extra = new Set(c.workingIds ?? []); seen = true; adopted = true; waiting = true; firedAt = lastChange = now(); sig = sigOf(c); report(c); };
  const end = (kind, extra = {}) => { on = false; waiting = false; onState({ kind, runs, ...extra }); };
  const report = (c) => { if (runs) total = Math.max(total, runs - 1 + c.open + c.working); onState({ kind: "running", runs, total, open: c.open, working: c.working }); };
  // Nach der Wartezeit nochmals nachsehen. Ein neuer Zeitgeber nur, wenn er früher fällig ist als der ausstehende (sonst hielte ein später den früheren zurück).
  const recheck = (ms) => { const at = now() + Math.max(0, ms) + 50; if (!later || at >= timerAt) return; timerAt = at; later(() => { if (timerAt === at) timerAt = Infinity; return update(); }, at - now()); };
  async function launch(force = false, next = false, own = false) {
    const c = counts();
    if (c.working && !force) { adopt(c); return; }
    if (attempts >= limit) { end("limit", { open: c.open }); return; }
    attempts++;
    before = new Set(c.openIds); extra = new Set(c.workingIds ?? []); seen = false; adopted = false; waiting = false; revived = false; away = new Map();
    const mine = own && myFire !== null; // own: Folgestart nach dem sichtbaren Ende des eigenen Laufs: Sperrzeit nur übergehen, wenn seither kein anderer Start kam (Prüfer W1)
    launching = true; retryAt = 0;
    let r;
    try { r = await (mine ? fire({ after: myFire }) : fire()); } finally { launching = false; }
    if (!on) return;
    if (r === "started") runs++;
    else if (r !== "recent" && r !== "unclear") { end("failed", { result: r }); return; }
    if (r !== "recent") myFire = now();
    else if (next) { retryAt = now() + RETRY; recheck(RETRY); } // ein anderer Start liegt in der Sperrzeit: abwarten und dann nochmals
    // «recent» / «unclear»: ein Lauf ist (vielleicht) schon unterwegs – abwarten wie einen eigenen, nicht ein zweites Mal starten
    waiting = true; firedAt = lastChange = now(); sig = sigOf(counts());
    report(counts());
  }
  async function update() {
    if (!on || launching) return; // während ein Start unterwegs ist, nie ein zweiter
    const c = counts();
    if (!c.open && !c.working) { end("done", { failed: Math.max(0, (c.error ?? 0) - errAtStart) }); return; }
    if (!waiting) return;
    const t = now();
    const sg = sigOf(c);
    if (sg !== sig) { if (t - lastChange >= STALE_MS - 5 * 60000) revived = true; sig = sg; lastChange = t; } // nach langer Stille tut sich etwas: ein hängender Eintrag gilt wieder als offen
    const open = new Set(c.openIds), busy = new Set(c.workingIds ?? []);
    // Auch Aufträge, die erst nach dem Start dazukamen (Vorrang, anderes Fenster), zählen, sobald der Lauf sie erledigt (Prüfung 5.12.2026, Befund 3)
    for (const id of [...open, ...busy]) if (!before.has(id)) extra.add(id);
    // Ein Eintrag, der lange weg war («in Arbeit») und wieder offen ist, stammt aus einem abgebrochenen Lauf: neu starten statt «Stillstand» (Prüfung 8).
    for (const id of before) { if (!open.has(id)) { if (!away.has(id)) away.set(id, t); } else if (away.has(id)) { if (t - away.get(id) >= STALE_MS - 5 * 60000) revived = true; away.delete(id); } }
    const stuck = t - lastChange >= STUCK; // ein hängender Eintrag zählt nicht als Arbeit
    if (c.working && !stuck) { seen = true; retryAt = 0; report(c); return; }
    if (retryAt) { if (t >= retryAt) await launch(false, true); else recheck(retryAt - t); return; }
    const progressed = [...before].some((id) => !open.has(id)) || [...extra].some((id) => !open.has(id) && !busy.has(id)); // Einträge vom Start und später gesehene
    if (seen || progressed) {
      const quiet = seen ? QUIET : QUIET_UNSEEN;
      if (t - lastChange < quiet && !stuck) { recheck(quiet - (t - lastChange)); return; }
      if (!progressed && !adopted && !revived) { end("stalled", { open: c.open }); return; } // ein fremder, abgewarteter Lauf zählt nicht als Stillstand
      await launch(stuck, true, seen && !adopted); // hängt ein Eintrag, startet trotzdem ein Lauf: der Task überspringt Einträge, die ein anderer Lauf hält
      return;
    }
    if (t - firedAt > NO_START) end("stalled", { open: c.open });
  }
  return {
    active: () => on,
    async start() {
      if (on) { const c = counts(); limit = Math.min(Math.max(limit, attempts + c.open + 3), MAX_STARTS); for (const id of c.openIds) before.add(id); return; } // läuft schon (z. B. «Alle erneuern»): die Grenze wächst mit den neuen Aufträgen (Prüfung 5.12. Nachmittag, Mittel 11)
      const c = counts();
      on = true; runs = 0; attempts = 0; total = 0; retryAt = 0; myFire = null; errAtStart = c.error ?? 0; limit = Math.min(c.open + 3, MAX_STARTS);
      await launch();
    },
    stop() { if (on) end("stopped"); },
    // Ein gezielter Auftrag kommt dazu (Punkt 3): er bekommt einen eigenen Start, damit die Grenze ihn nicht liegen lässt.
    join() { if (!on) return; limit = Math.min(limit + 1, MAX_STARTS + 20); for (const id of counts().openIds) before.add(id); }, // erledigt der Lauf den vorgezogenen Auftrag, zählt das als Fortschritt (Prüfer, Befund 1)
    update,
  };
}
