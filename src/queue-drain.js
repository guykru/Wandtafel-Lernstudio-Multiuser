// «Jetzt abarbeiten» arbeitet die ganze Warteschlange ab: Der geplante Task schafft höchstens 5 Aufträge pro Lauf
// (sonst wird ein Lauf zu lang). Ist ein Lauf fertig und noch etwas offen, startet die App ihn erneut – solange dieses Fenster offen ist.
// fire(): startet den Task (Ergebnis wie queueRunner.fire). counts(): { open, working }. onState({ kind, ... }) meldet den Stand.
const NO_START = 10 * 60000; // beginnt ein Lauf so lange nicht sichtbar, gilt er als vorbei
const MAX_RUNS = 40;
const RETRY = 125000; // Sperrzeit von queue-run.js (120 s) plus Reserve

export function createDrain({ fire, counts, now, later = (fn, ms) => { const t = setTimeout(fn, ms); t?.unref?.(); return t; }, onState = () => {} }) {
  let on = false, phase = "", firedAt = 0, before = 0, runs = 0, timerToken = 0;
  const end = (kind, extra = {}) => { on = false; phase = ""; timerToken++; onState({ kind, runs, ...extra }); };
  const watch = () => { const my = ++timerToken; later(() => { if (on && my === timerToken) update(); }, NO_START + 1); };
  async function launch() {
    const r = await fire();
    if (!on) return;
    if (r === "recent") { phase = "retry"; const my = ++timerToken; later(() => { if (on && my === timerToken) launch(); }, RETRY); onState({ kind: "running", runs, ...counts() }); return; } // eben gestartet: nach der Sperrzeit nochmals
    if (r === "unclear") { phase = "waiting"; firedAt = now(); watch(); onState({ kind: "running", runs, ...counts() }); return; } // läuft vielleicht doch: abwarten
    if (r !== "started") { end("failed", { result: r }); return; }
    runs++; phase = "waiting"; firedAt = now(); watch();
    onState({ kind: "running", runs, ...counts() });
  }
  async function update() {
    if (!on) return;
    const { open, working } = counts();
    if (!open && !working) { end("done"); return; }
    if (phase === "waiting") {
      if (working) { phase = "running"; onState({ kind: "running", runs, open, working }); return; }
      if (now() - firedAt <= NO_START) return;
    } else if (phase === "running") {
      if (working) { onState({ kind: "running", runs, open, working }); return; }
    } else return;
    // Ein Lauf ist vorbei. Ohne Fortschritt nicht endlos weiter starten.
    if (open >= before) { end("stalled", { open }); return; }
    if (runs >= MAX_RUNS) { end("stalled", { open }); return; }
    before = open; phase = "";
    await launch();
  }
  return {
    active: () => on,
    async start() { if (on) return; on = true; runs = 0; before = counts().open; await launch(); },
    stop() { if (on) end("stopped"); },
    update,
  };
}
