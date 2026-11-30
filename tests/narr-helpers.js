// Helfer für die Tests zum Erzählmodus.
import { createPlayer } from "../src/player.js";
import { createVoice } from "../src/voice.js";
import { validateLesson } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";
import { noWait, fakeTimer } from "./fakes.js";

export const tick = () => new Promise((r) => setTimeout(r, 5));
// Stimme aus: Satz 1 dauert 1680 ms («Benutzer» ab 4/28 → 240 ms, «meldet» → 780 ms), Satz 2 1500 ms («Host» ab 13/23 → 848 ms).
export function setupNarr({ mode = "story", mutate, win = makeDom(), wrap = null, playerWait = noWait } = {}) {
  const raw = sampleLesson(); if (mutate) mutate(raw);
  const { lesson } = validateLesson(raw);
  const svg = makeSvg(win);
  const box = wrap ?? win.document.createElement("div"); box.classList.add("boardwrap"); if (!box.isConnected) win.document.body.appendChild(box);
  box.appendChild(svg);
  const textEl = win.document.createElement("div"); win.document.body.appendChild(textEl);
  const demoEl = win.document.createElement("div");
  let release = () => {}; const gate = () => new Promise((r) => { release = r; });
  const timer = fakeTimer();
  const voice = createVoice({ mode: "off", wait: gate, timer });
  const seen = [];
  const player = createPlayer({ lesson, svg, textEl, demoEl, voice, wait: playerWait, narration: () => mode, onSeen: (i) => seen.push(i) });
  return { win, lesson, svg, textEl, player, timer, voice, seen, next: async () => { release(); await tick(); } };
}
export const el = (svg, id) => svg.querySelector(`[data-el="${id}"]`);
export const hidden = (svg, id) => el(svg, id).classList.contains("hidden");

