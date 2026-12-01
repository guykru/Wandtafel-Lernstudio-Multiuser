// Erzählmodus mit Bewegung (story): Kreidestrich der Pfeile im Satztakt, Zeiger als aktives Kreidestück, fliegendes Wort.
// Die Kamera (Hineinzoomen auf das Element) ist seit 30.11.2026 entfernt: sie schnitt Elemente am Rand ab und war nicht nötig.
// Hier werden nur Klassen und Stile gesetzt; ob sich etwas bewegt, entscheidet das CSS (nie bei «Ruhiger Darstellung»
// oder «Bewegung reduzieren» – dann gilt ohnehin calm).
import { BOARD } from "./scene.js";

const NS = "http://www.w3.org/2000/svg";
const FLY_MS = 650;         // so lange fliegt ein Wort (styles.css: .narr-fly)
const byId = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createMotion({ svg, textEl }) {
  const doc = svg.ownerDocument, win = doc.defaultView;
  let plan = null, on = false, boxes = new Map(), flies = [];
  let trace = null, taps = [], going = null, frozen = null; // going: laufende Fahrt auf einem Pfeil; frozen: in der Pause angehalten
  // Wo die Beschriftung eines Elements auf dem Bildschirm steht.
  function landing(id) {
    const b = boxes.get(id), r = svg.getBoundingClientRect?.();
    if (!b || !r || !r.width) return null;
    const cx = (b.x + b.w / 2) / BOARD.w, cy = (b.type === "group" ? b.y + 24 : b.y + b.h / 2) / BOARD.h;
    return { x: r.left + r.width * cx, y: r.top + r.height * cy, size: 24 * (r.width / BOARD.w) };
  }
  function land() { for (const f of flies.splice(0)) { win?.clearTimeout(f.timer); f.node.remove(); for (const s of f.spans) s.classList.remove("flying"); } }
  // Das gesprochene Wort fliegt aus dem Erklärtext zur Beschriftung. Ist der Text nicht sichtbar, entfällt der Flug.
  function fly(id, k) {
    const link = plan.lines[k]?.links.find((l) => l.id === id), g = byId(svg, id), p = textEl.children[k];
    if (!link || !g || !p || !win) return;
    const spans = [...p.querySelectorAll(".w")].filter((s) => { const w = Number(s.getAttribute("data-w")); return w >= link.at && w < link.at + link.len; });
    const from = spans[0]?.getBoundingClientRect?.(), to = landing(id);
    const view = win.innerHeight || doc.documentElement?.clientHeight || 0;
    if (!from || !to || !from.width || from.bottom < 0 || (view && from.top > view)) return;
    const node = doc.createElement("div");
    node.className = `narr-fly tint-${plan.tints.get(id)}`;
    node.setAttribute("aria-hidden", "true");
    node.textContent = spans.map((s) => s.textContent).join(" ").replace(/[.,;:!?»«"]+$/u, "");
    node.style.left = `${from.left}px`; node.style.top = `${from.top}px`;
    try { node.style.fontSize = win.getComputedStyle(spans[0]).fontSize; } catch { /* Standardgrösse */ }
    doc.body.appendChild(node);
    for (const s of spans) s.classList.add("flying");
    const dx = to.x - (from.left + from.width / 2), dy = to.y - (from.top + from.height / 2);
    const scale = clamp(to.size / Math.max(1, from.height), 0.6, 2.2);
    // Erst im nächsten Bild das Ziel setzen, damit der Übergang läuft.
    const go = () => { node.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(${scale.toFixed(2)})`; };
    if (typeof win.requestAnimationFrame === "function") win.requestAnimationFrame(() => win.requestAnimationFrame(go)); else go();
    const f = { node, spans, timer: null };
    f.timer = win.setTimeout(() => { node.remove(); for (const s of spans) s.classList.remove("flying"); flies = flies.filter((x) => x !== f); }, FLY_MS);
    flies.push(f);
  }

  // Kreide zur Ruhe: kein Nachziehen, kein Antippen mehr unterwegs.
  function calm() {
    if (trace) { win?.clearTimeout(trace); trace = null; }
    going = null; frozen = null; svg.classList.remove("narr-paused");
    for (const t of taps.splice(0)) { win?.clearTimeout(t.timer); t.g.classList.remove("tapped"); }
    const ptr = svg.querySelector("g.pointer");
    if (ptr) { ptr.classList.remove("writing", "tap"); ptr.style.transition = ""; }
  }
  // Pfeil nachziehen: kurz an den Anfang, dann im Tempo des Strichs zum Ende.
  const HOP = 220;
  const put = (ptr, x, y) => { ptr.setAttribute("transform", `translate(${x} ${y})`); ptr.style.transform = `translate(${x}px, ${y}px)`; };
  const ends = (seg) => ["x1", "y1", "x2", "y2"].map((a) => Number(seg.getAttribute(a)) || 0);
  // Fahrt vom Bruchteil «from» des Pfeils bis zum Ende, in ms Millisekunden.
  function run(ptr, seg, from, ms) {
    const [, , x2, y2] = ends(seg);
    ptr.classList.add("writing");
    ptr.style.transition = `transform ${ms}ms linear`; put(ptr, x2, y2);
    going = { seg, from, ms, t0: Date.now() };
    trace = win?.setTimeout(() => { trace = null; going = null; ptr.classList.remove("writing"); ptr.style.transition = ""; }, ms) ?? null; // Strich fertig: die Kreide ruht am Pfeilende
  }
  function draw(ptr, seg, ms) {
    const [x1, y1] = ends(seg);
    ptr.classList.remove("hidden"); ptr.classList.add("writing");
    ptr.style.transition = `transform ${HOP}ms ease-out`;
    put(ptr, x1, y1);
    const left = Math.max(200, ms - HOP);
    going = { seg, from: 0, ms: left, t0: null }; // t0 null: noch im Anflug
    trace = win?.setTimeout(() => run(ptr, seg, 0, left), HOP) ?? null;
  }
  // Pause: Strich, Paket und Kreide halten an (die Kreide dort, wo sie auf dem Pfeil gerade ist).
  function freeze() {
    svg.classList.add("narr-paused");
    const ptr = svg.querySelector("g.pointer");
    if (!going || !ptr) return;
    if (trace) { win?.clearTimeout(trace); trace = null; }
    const g = going; going = null;
    const f = g.t0 === null ? 0 : Math.min(1, g.from + (1 - g.from) * ((Date.now() - g.t0) / g.ms));
    const [x1, y1, x2, y2] = ends(g.seg);
    ptr.style.transition = "none"; put(ptr, x1 + (x2 - x1) * f, y1 + (y2 - y1) * f);
    frozen = { seg: g.seg, from: f, ms: Math.max(120, g.t0 === null ? g.ms : g.ms - (Date.now() - g.t0)) };
  }
  function thaw() {
    svg.classList.remove("narr-paused");
    const ptr = svg.querySelector("g.pointer"), f = frozen; frozen = null;
    if (f && ptr && on) run(ptr, f.seg, f.from, f.ms);
  }

  return {
    reset() { land(); calm(); plan = null; on = false; boxes = new Map(); },
    prepare(p, mode, b) { plan = p; on = mode === "story"; boxes = b; },
    appeared(ids, { k, w, rest }) {
      if (!on) return;
      for (const id of ids) {
        const e = plan.byId.get(id);
        // Pfeile: vom Erscheinen bis zum Satzende gezogen
        if (e?.type === "arrow") byId(svg, id)?.style.setProperty("--draw-ms", `${Math.round(clamp(Number(rest) || 600, 400, 6000))}ms`);
        if (w >= 0 && plan.lines[k]?.links.some((l) => l.id === id && l.at === w)) fly(id, k);
      }
    },
    // Der Zeiger ist ein Kreidestück; es gleitet (CSS) statt zu springen.
    // how.arrow: diesen Pfeil nachziehen (Dauer how.rest); sonst das Element antippen.
    pointer(id, how = {}) {
      const ptr = svg.querySelector("g.pointer");
      if (!on || !ptr) return;
      if (!ptr.querySelector("rect.chalk")) {
        const hand = doc.createElementNS(NS, "g"); hand.setAttribute("class", "hand");
        const r = doc.createElementNS(NS, "rect");
        for (const [a, v] of Object.entries({ class: "chalk", x: 2, y: -5, width: 34, height: 10, rx: 3, transform: "rotate(40)" })) r.setAttribute(a, String(v));
        hand.appendChild(r); ptr.appendChild(hand);
      }
      calm();
      const seg = how.arrow ? byId(svg, how.arrow)?.querySelector("line") : null;
      if (seg) { draw(ptr, seg, clamp(Number(how.rest) || 600, 400, 6000)); return; }
      if (!id || ptr.classList.contains("hidden")) return;
      // Antippen: beim Ankommen (CSS wartet den Flug ab); die Klasse neu setzen, damit es jedes Mal läuft.
      ptr.classList.remove("tap"); void ptr.getBoundingClientRect?.(); ptr.classList.add("tap");
      const g = byId(svg, id);
      if (g && win) { g.classList.add("tapped"); taps.push({ g, timer: win.setTimeout(() => g.classList.remove("tapped"), 1400) }); }
    },
    rest() { if (on) freeze(); else calm(); },
    resume() { thaw(); },
    settle() { calm(); },
    end() { calm(); },
    stop() { land(); calm(); },
  };
}
