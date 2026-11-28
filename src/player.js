// Schritt-Ablauf einer Lektion: zeichnen, sprechen, Auto-Play, «gesehen» melden.
import { renderScene, reveal, revealAll, highlight } from "./scene.js";
import { renderDemo } from "./demo.js";

const realWait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createPlayer({ lesson, svg, textEl, demoEl, voice, autoPlay = false,
  onStep = () => {}, onSeen = () => {}, wait = realWait }) {
  const last = lesson.steps.length - 1;
  const seen = new Set();
  let index = 0, playing = false, token = 0, speaking = false, auto = autoPlay;

  function showLines(step, current) {
    textEl.replaceChildren();
    step.lines.forEach((l, k) => {
      const p = textEl.ownerDocument.createElement("p");
      p.textContent = l.text;
      if (l.language && l.language !== "de") p.lang = l.language;
      if (k === current) p.className = "now";
      textEl.appendChild(p);
    });
  }

  function go(i) {
    index = Math.max(0, Math.min(last, i));
    const my = ++token;
    const step = lesson.steps[index];
    renderScene(svg, step.scene);
    showLines(step, -1);
    renderDemo(demoEl, step.demo, { onHighlight: (ids) => highlight(svg, ids) });
    playing = true; speaking = true;
    onStep(index);
    voice.speak(step.lines, { onLine: (k) => {
      if (my !== token) return;
      reveal(svg, step.lines[k]?.reveal ?? []);
      showLines(step, k);
    } }).then(async (result) => {
      if (my !== token || result !== "done") return;
      speaking = false;
      revealAll(svg);
      if (!seen.has(index)) { seen.add(index); onSeen(index); }
      if (auto && !step.demo && index < last) {
        await wait(800);
        if (my === token && playing) go(index + 1);
      } else playing = false;
    });
  }

  function show(i) {
    index = Math.max(0, Math.min(last, i));
    token++;
    voice.stop();
    const step = lesson.steps[index];
    renderScene(svg, step.scene);
    revealAll(svg);
    showLines(step, -1);
    renderDemo(demoEl, step.demo, { onHighlight: (ids) => highlight(svg, ids) });
    playing = false; speaking = false;
    onStep(index);
  }

  return {
    go, show,
    next() { if (index < last) go(index + 1); },
    prev() { if (index > 0) go(index - 1); },
    play() {
      if (speaking && !playing) { playing = true; voice.resume(); }
      else if (!playing) go(index);
    },
    pause() { if (playing) { playing = false; if (speaking) voice.pause(); } },
    setAutoPlay(v) { auto = !!v; },
    stop() { token++; playing = false; speaking = false; voice.stop(); },
    state: () => ({ index, playing }),
  };
}
