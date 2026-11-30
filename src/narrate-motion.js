// Erzählmodus mit Bewegung (story): Kamera, Kreidestrich der Pfeile im Satztakt, Zeiger als Kreidestück, fliegendes Wort.
// Hier werden nur Klassen und Stile gesetzt; ob sich etwas bewegt, entscheidet das CSS (nie bei «Ruhiger Darstellung»
// oder «Bewegung reduzieren» – dann gilt ohnehin calm).
import { BOARD } from "./scene.js";

const NS = "http://www.w3.org/2000/svg";
export const ZOOM = 1.35;   // Kamera: sanfter Zoom auf das gerade erschienene Element
const FLY_MS = 650;         // so lange fliegt ein Wort (styles.css: .narr-fly)
const byId = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pct = (v) => `${Math.round(v * 10000) / 100}%`;

export function createMotion({ svg, textEl }) {
  const doc = svg.ownerDocument, win = doc.defaultView;
  let plan = null, on = false, boxes = new Map(), line = -1, still = false, flies = [], tidy = null;
  const wrap = () => svg.parentElement;
  // Die Tafel rollt seitlich (schmales Fenster): dann keine Kamera. Gemessen wird die Breite ohne Vergrösserung –
  // läuft die Kamera schon (.cam), zählt ihr eigener Zoom nicht als Rollen.
  const rolls = () => {
    const w = wrap();
    if (!w || svg.classList.contains("cam")) return false;
    return (svg.clientWidth > 0 ? svg.clientWidth : w.scrollWidth) > w.clientWidth + 1;
  };
  const noZoom = () => !!doc.documentElement?.classList.contains("no-anim-zoom"); // Schalter «Hineinzoomen» aus: keine Kamera
  const home = () => svg.style.getPropertyValue("--cam-s") === "1";
  // Zurück auf dem Gesamtbild und der Übergang ist vorbei: Klasse und Abschneiden am Rahmen wieder weg.
  function settle() { if (svg.classList.contains("cam") && home()) dropCamera(); }
  svg.addEventListener("transitionend", (ev) => { if (ev.target === svg) settle(); });
  function camera(id) {
    const b = id ? boxes.get(id) : null;
    win?.clearTimeout(tidy); tidy = null;
    if (!b) {
      if (!svg.classList.contains("cam")) return;
      svg.style.setProperty("--cam-s", "1"); svg.style.setProperty("--cam-x", "0%"); svg.style.setProperty("--cam-y", "0%");
      tidy = win?.setTimeout(settle, 1100) ?? null; // falls kein transitionend kommt (verborgener Tab)
      return;
    }
    if (still || noZoom() || svg.classList.contains("zoomed") || rolls()) return;
    const s = ZOOM, cx = (b.x + b.w / 2) / BOARD.w, cy = (b.y + b.h / 2) / BOARD.h;
    wrap()?.classList.add("narr-cam");
    svg.classList.add("cam");
    svg.style.setProperty("--cam-s", String(s));
    svg.style.setProperty("--cam-x", pct(clamp(0.5 - cx * s, 1 - s, 0)));
    svg.style.setProperty("--cam-y", pct(clamp(0.5 - cy * s, 1 - s, 0)));
  }
  function dropCamera() {
    win?.clearTimeout(tidy); tidy = null;
    svg.classList.remove("cam");
    for (const k of ["--cam-s", "--cam-x", "--cam-y"]) svg.style.removeProperty(k);
    wrap()?.classList.remove("narr-cam");
  }
  // Wo die Beschriftung eines Elements auf dem Bildschirm steht, wenn die Kamera ihr Ziel erreicht hat.
  // Die Lage der Tafel ohne Kamera ergibt sich aus ihrem Rechteck und der gerade wirkenden Verschiebung und Vergrösserung.
  function landing(id) {
    const b = boxes.get(id), r = svg.getBoundingClientRect?.();
    if (!b || !r || !r.width) return null;
    let a = 1, e = 0, f = 0;
    try { const m = String(win.getComputedStyle(svg).transform ?? "").match(/matrix\(([^)]+)\)/); if (m) { const v = m[1].split(",").map(Number); if (v[0] > 0) { a = v[0]; e = v[4]; f = v[5]; } } } catch { /* ohne Kamera */ }
    const w0 = r.width / a, h0 = r.height / a, left = r.left - e, top = r.top - f;
    const cam = svg.classList.contains("cam") && !svg.classList.contains("zoomed");
    const s = cam ? Number(svg.style.getPropertyValue("--cam-s")) || 1 : 1;
    const tx = cam ? parseFloat(svg.style.getPropertyValue("--cam-x")) / 100 || 0 : 0, ty = cam ? parseFloat(svg.style.getPropertyValue("--cam-y")) / 100 || 0 : 0;
    const cx = (b.x + b.w / 2) / BOARD.w, cy = (b.type === "group" ? b.y + 24 : b.y + b.h / 2) / BOARD.h;
    return { x: left + w0 * (tx + cx * s), y: top + h0 * (ty + cy * s), size: 24 * (w0 / BOARD.w) * s };
  }
  function land() { for (const f of flies.splice(0)) { win?.clearTimeout(f.timer); f.node.remove(); for (const s of f.spans) s.classList.remove("flying"); } }
  // Das gesprochene Wort fliegt aus dem Erklärtext zur Beschriftung. Ist der Text nicht sichtbar, entfällt der Flug.
  function fly(id, k) {
    const link = plan.lines[k]?.links.find((l) => l.id === id), g = byId(svg, id), p = textEl.children[k];
    if (!link || !g || !p || !win) return;
    const spans = [...p.querySelectorAll(".w")].filter((s) => { const w = Number(s.getAttribute("data-w")); return w >= link.at && w < link.at + link.len; });
    // Ziel: die Beschriftung dort, wo sie nach der Kamerafahrt steht (die Fahrt hat eben erst begonnen).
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

  return {
    reset() { land(); dropCamera(); plan = null; on = false; boxes = new Map(); line = -1; still = false; },
    prepare(p, mode, b) { plan = p; on = mode === "story"; boxes = b; },
    line(k, L) {
      if (!on) return;
      line = k;
      still = L?.anim?.type === "zoom"; // eigene Animation zoom: keine Kamera in diesem Satz
      // Letzter Satz des Schritts und Sätze ohne Element: zurück aufs Gesamtbild.
      if (still || k === plan.lines.length - 1 || !Object.keys(L?.at ?? {}).length) camera(null);
    },
    appeared(ids, { k, w, rest }) {
      if (!on) return;
      const box = ids.filter((id) => plan.byId.get(id)?.type !== "arrow").at(-1);
      if (box && k === line && k < plan.lines.length - 1) camera(box); // zuerst die Kamera: der Flug zielt auf die Lage danach
      for (const id of ids) {
        const e = plan.byId.get(id);
        // Pfeile: vom Erscheinen bis zum Satzende gezogen
        if (e?.type === "arrow") byId(svg, id)?.style.setProperty("--draw-ms", `${Math.round(clamp(Number(rest) || 600, 400, 6000))}ms`);
        if (w >= 0 && plan.lines[k]?.links.some((l) => l.id === id && l.at === w)) fly(id, k);
      }
    },
    // Der Zeiger ist ein Kreidestück; es gleitet (CSS) statt zu springen.
    pointer() {
      const ptr = svg.querySelector("g.pointer");
      if (!on || !ptr || ptr.querySelector("rect.chalk")) return;
      const r = doc.createElementNS(NS, "rect");
      for (const [a, v] of Object.entries({ class: "chalk", x: 2, y: -5, width: 34, height: 10, rx: 3, transform: "rotate(40)" })) r.setAttribute(a, String(v));
      ptr.appendChild(r);
    },
    end() { if (on) camera(null); },
    stop() { land(); if (on) camera(null); },
  };
}
