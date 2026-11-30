// «Jetzt abarbeiten» arbeitet die ganze Warteschlange ab: Der geplante Task bearbeitet alles in einem Lauf (seit 30.11.2026).
// Bricht ein Lauf vorher ab (Limit, Länge) und ist noch etwas offen, startet die App ihn erneut – solange dieses Fenster offen ist.
// fire(): startet den Task (Ergebnis wie queueRunner.fire). counts(): { open, working, error, openIds }.
// update() bei jeder Änderung der Warteschlange und regelmässig (die App: jede Minute) aufrufen. onState({ kind, ... }) meldet den Stand.
const QUIET = 3 * 60000;     // so lange nichts «in Arbeit»: der Lauf ist vorbei (zwischen zwei Einträgen ist es nur Sekunden still)
const NO_START = 10 * 60000; // beginnt ein Lauf so lange nicht sichtbar und ändert sich nichts, gilt er als gescheitert
const MAX_RUNS = 40;

export function createDrain({ fire, counts, now, onState = () => {} }) {
  let on = false, waiting = false, firedAt = 0, lastBusy = 0, seen = false, before = new Set(), errAtStart = 0, runs = 0;
  const end = (kind, extra = {}) => { on = false; waiting = false; onState({ kind, runs, ...extra }); };
  const report = (c) => onState({ kind: "running", runs, open: c.open, working: c.working });
  async function launch() {
    const c = counts();
    before = new Set(c.openIds); seen = false; waiting = false;
    const r = await fire();
    if (!on) return;
    if (r === "started") runs++;
    else if (r !== "recent" && r !== "unclear") { end("failed", { result: r }); return; }
    // «recent» / «unclear»: ein Lauf ist (vielleicht) schon unterwegs – abwarten wie einen eigenen, nicht ein zweites Mal starten
    waiting = true; firedAt = lastBusy = now();
    report(counts());
  }
  async function update() {
    if (!on) return;
    const c = counts();
    if (!c.open && !c.working) { end("done", { failed: Math.max(0, (c.error ?? 0) - errAtStart) }); return; }
    if (!waiting) return;
    const t = now();
    if (c.working) { seen = true; lastBusy = t; report(c); return; }
    const open = new Set(c.openIds);
    const progressed = [...before].some((id) => !open.has(id)); // gezählt an den Einträgen vom Start: neue Aufträge stören nicht
    if ((seen || progressed) && t - lastBusy >= QUIET) {
      if (!progressed) { end("stalled", { open: c.open }); return; }
      if (runs >= MAX_RUNS) { end("stalled", { open: c.open }); return; }
      await launch();
      return;
    }
    if (!seen && !progressed && t - firedAt > NO_START) end("stalled", { open: c.open });
  }
  return {
    active: () => on,
    async start() { if (on) return; on = true; runs = 0; errAtStart = counts().error ?? 0; await launch(); },
    stop() { if (on) end("stopped"); },
    update,
  };
}
