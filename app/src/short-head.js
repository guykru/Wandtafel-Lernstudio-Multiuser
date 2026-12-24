// Handy (Idee 7, Guy 24.12.2026): Beginnt die Wiedergabe, wird der Kopf der Lektion einmal kürzer, damit die ganze Tafel Platz hat.
// Titel, Stand, die Warnung «evtl. veraltet» und veraltete Stellen bleiben, «Details» öffnet den Rest. Kein Übergang, kein Hin und Her
// bei Pause; die Abspielknöpfe bleiben beim Start, wo sie sind, auch wenn dabei der Rückblick («Letztes Mal …») verschwindet.
// Abschaltbar: Einstellung shortHead.
const NARROW = 600;
// Stand der zuletzt gezeigten Lektion ({ id, how }): bleibt über Neuaufbau, neue Fassung und Übersetzung hinweg
const memo = new WeakMap();

// Liefert { play }. play(Stand des Players): nach jeder Bedienung und bei jedem Wechsel der Wiedergabe.
export function shortHead({ h, win, doc, state }, cur, frame) {
  const meta = frame.querySelector(".lesson-meta"), links = frame.querySelector(".lesson-links"), bar = frame.querySelector(".playbar");
  if (!meta || !links || !bar) return { play() {} };
  links.id = "lesson-links";
  const btn = h("button", { type: "button", class: "pill head-details", "data-act": "head-details", "aria-controls": links.id, text: "Details" });
  const last = () => (memo.get(state)?.id === cur.id ? memo.get(state).how : null);
  const keep = (how) => memo.set(state, { id: cur.id, how });
  const top = () => bar.getBoundingClientRect().top;
  // Höhe des Kopfs: Abstand vom Rahmen bis zum Schritttitel
  const height = () => (frame.querySelector(".step-title")?.getBoundingClientRect().top ?? 0) - frame.getBoundingClientRect().top;
  let gap = 0; // bleibt bis zum nächsten Aufbau: sonst rutschte die Leiste mitten in der Wiedergabe unter dem Finger weg
  const setGap = (n) => {
    gap = Math.max(0, Math.round(n));
    if (gap) bar.style.setProperty("--head-gap", `${gap}px`); else bar.style.removeProperty("--head-gap");
  };
  const hold = (before) => setGap(gap + before - top()); // was oben wegfällt, kommt über der Leiste wieder dazu
  const set = (short) => {
    if (!btn.isConnected) (meta.children[1] ?? meta.lastElementChild)?.after(btn); // erst jetzt: in der ersten Zeile, neben dem Stand
    frame.classList.toggle("head-short", short); frame.classList.toggle("head-open", !short);
    btn.setAttribute("aria-expanded", String(!short)); keep(short ? "short" : "open");
  };
  btn.addEventListener("click", () => {
    const before = top(), short = !frame.classList.contains("head-short");
    set(short); if (short) hold(before); else setGap(0);
  });
  if (state.settings.shortHead === false || memo.get(state)?.id !== cur.id) memo.delete(state);
  else if (["short", "open"].includes(last())) set(last() === "short");
  // Wer gerade etwas aus der Zeile offen hat oder bedient, behält sie.
  const inUse = () => [meta, links].some((row) => row.contains(doc.activeElement)
    || !!row.querySelector('details[open], [aria-expanded="true"]'));
  const narrow = () => (win.innerWidth ?? 1200) <= NARROW;
  const shorten = () => {
    if (last() || !frame.isConnected || state.settings.shortHead === false || !narrow() || inUse()) return;
    const before = height(); set(true);
    if (before <= 0 || height() < before) return;
    btn.remove(); frame.classList.remove("head-short"); keep("none"); // brächte nichts (sehr schmal mit langer Warnung): der Kopf bleibt ganz
  };
  return {
    play({ playing = false, index } = {}) {
      const recap = cur.recap?.isOpen() && (playing || index !== cur.recap.at) ? cur.recap : null; // Rückblick: weg, sobald es weitergeht
      if (!playing && !recap) return;
      const before = top(); recap?.dismiss(); if (playing) shorten();
      if (narrow() && frame.isConnected && !doc.documentElement.classList.contains("focus-mode")) hold(before); // im Vollbild gibt es keine Lücke
    },
  };
}
