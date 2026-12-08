// Wissensposter (Ideen-Paket 4, Idee 10) und «Wo bin ich?» (Idee 14): alle Tafeln eines Hauptthemas auf einem Bild.
// Gleiche Kästen aus allen Lektionen werden zu einem; jeder Kasten führt zur Lektion und zum Schritt, wo er zuerst steht.
// Gestrichelt: Begriffe der Lektionen, zu denen es noch keine Lektion gibt. Ohne Claude, deterministisch.
import { topicTree } from "./map.js";
import { sceneOf } from "./schema.js";
import { flat } from "./explain.js";

export const POSTER = { cols: 6, cellW: 160, cellH: 74, boxW: 140, boxH: 46, pad: 20, head: 56, maxNodes: 24, maxMissing: 4 };
const SVG_NS = "http://www.w3.org/2000/svg";
export const posterKey = (s) => flat(s).toLowerCase().replace(/[«»"“”„'’()[\]{}.,:;!?]/g, " ").replace(/\s+/g, " ").trim();

// Hauptthema einer Lektion: die Wurzel ihres Baums auf der Wandtafel und alle darunter (Wurzel zuerst).
export function topicMembers(lessons, edges, id) {
  const roots = topicTree(lessons, edges);
  const all = (n) => [n.lesson, ...n.children.flatMap(all)];
  const has = (n) => n.lesson.id === id || n.children.some(has);
  const root = roots.find(has);
  return root ? { root: root.lesson, members: all(root) } : { root: null, members: [] };
}
// Hauptthemen mit mindestens einer Tafel (für die Auswahl auf der Wandtafel)
// Es zählt die ganze Familie: ein Hauptthema nur aus Bildern, dessen Unterlektionen Tafeln haben, ist wählbar (Prüfung 6).
export const posterTopics = (lessons, edges) => { const board = (n) => (Array.isArray(n.lesson.steps) ? n.lesson.steps : [] /* Rohdaten: «steps» kann alles sein (Prüfung 9) */).some((s) => s && !s.image) || n.children.some(board); return topicTree(lessons, edges).filter(board).map((n) => n.lesson); };

// Kästen und Pfeile je Schritt einer Lektion. Gemerkt je Lektionsobjekt: Lektionen werden nie verändert, der Abgleich gibt
// unveränderte als dasselbe Objekt zurück; so rechnet «Wo bin ich?» beim Zeichnen der Lektion nicht alles neu (Prüfung 6).
const BOXES = new WeakMap();
function stepBoxes(l) {
  const hit = BOXES.get(l); if (hit) return hit;
  const out = [];
  (Array.isArray(l.steps) ? l.steps : []).forEach((st, i) => {
    if (!st || st.image || st.branch) return;
    let els = []; try { els = sceneOf(l, i).elements.filter((e) => e && typeof e === "object"); } catch { return; } // ein Element «null» in Rohdaten (Prüfung 9)
    const keyOf = new Map(), boxes = [], arrows = [];
    for (const e of els) {
      const k = e.type === "box" || e.type === "icon" ? posterKey(e.label) : "";
      if (k) { keyOf.set(e.id, k); boxes.push({ key: k, label: flat(e.label).slice(0, 40), col: e.col ?? 0, row: e.row ?? 0 }); }
    }
    for (const e of els) if (e.type === "arrow" && keyOf.has(e.from) && keyOf.has(e.to) && keyOf.get(e.from) !== keyOf.get(e.to)) arrows.push([keyOf.get(e.from), keyOf.get(e.to)]);
    out.push({ i, boxes, arrows });
  });
  BOXES.set(l, out);
  return out;
}

// known: alle Lektionen der Wandtafel. Ein Begriff, zu dem es irgendwo eine Lektion gibt, gilt nicht als fehlend (Prüfung 6).
export function buildPoster(members, { known = members } = {}) {
  const nodes = new Map(), links = new Map(), titles = new Set([...members, ...known].map((l) => posterKey(l.title)));
  let order = 0;
  for (const l of members) for (const { i, boxes, arrows } of stepBoxes(l)) {
    for (const b of boxes) {
      const n = nodes.get(b.key);
      if (n) { n.count++; if (!n.lessons.includes(l.id)) n.lessons.push(l.id); }
      else nodes.set(b.key, { ...b, count: 1, lesson: l.id, step: i, order: order++, lessons: [l.id] });
    }
    for (const [a, b] of arrows) links.set(`${a}\u0000${b}`, [a, b]);
  }
  // die häufigsten bleiben, in der Reihenfolge, in der sie zuerst vorkommen
  const kept = [...nodes.values()].sort((a, b) => b.count - a.count || a.order - b.order).slice(0, POSTER.maxNodes).sort((a, b) => a.order - b.order);
  const keys = new Set(kept.map((n) => n.key));
  const terms = new Map();
  for (const l of members) for (const t of Array.isArray(l.terms) ? l.terms : []) {
    const term = flat(t?.term ?? "").slice(0, 120), label = term.slice(0, 40), k = posterKey(term);
    if (!k || keys.has(k) || titles.has(k)) continue;
    terms.set(k, { key: k, label, term, count: (terms.get(k)?.count ?? 0) + 1, missing: true }); // term: ungekürzt für «Neue Lektion»
  }
  const missing = [...terms.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, POSTER.maxMissing);
  // Raster: jeder Kasten möglichst dort, wo er zuerst stand; besetzt → nächstes freies Feld
  const used = new Set(), free = (c, r) => !used.has(`${c},${r}`), take = (n, c, r) => { used.add(`${c},${r}`); n.col = c; n.row = r; };
  const scan = (n) => { for (let r = 0; ; r++) for (let c = 0; c < POSTER.cols; c++) if (free(c, r)) return take(n, c, r); };
  for (const n of kept) { const c = Math.min(POSTER.cols - 1, Math.max(0, n.col)), r = Math.max(0, n.row); if (free(c, r)) take(n, c, r); else scan(n); }
  const rows = kept.reduce((m, n) => Math.max(m, n.row + 1), 0);
  missing.forEach((n, k) => take(n, k % POSTER.cols, rows + Math.floor(k / POSTER.cols)));
  // all: ungekürzt, für die Nachbarn in «Wo bin ich?» (in grossen Themen fallen seltene Kästen vom Poster; Prüfung)
  return { nodes: kept, missing, links: [...links.values()].filter(([a, b]) => keys.has(a) && keys.has(b)), all: { nodes: [...nodes.values()], links: [...links.values()] } };
}

// Zeichnet das Poster. here: Schlüssel, die hell erscheinen («Du bist hier»). onPick(node) beim Klick oder Enter.
export function renderPoster(doc, poster, { title = "", here = new Set(), onPick = null, label = "Wissensposter", print = false, max = 16, roving = false, tr = (t) => t } = {}) {
  const P = POSTER, all = [...poster.nodes, ...poster.missing];
  const rows = all.reduce((m, n) => Math.max(m, n.row + 1), 1);
  const w = P.pad * 2 + P.cols * P.cellW, hgt = P.pad * 2 + (title ? P.head : 0) + rows * P.cellH;
  const el = (tag, attrs = {}) => { const n = doc.createElementNS(SVG_NS, tag); for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) n.setAttribute(k, String(v)); return n; };
  const svg = el("svg", { class: `poster${print ? " print" : ""}`, viewBox: `0 0 ${w} ${hgt}`, role: "group", "aria-label": print ? label : tr(label), xmlns: SVG_NS, translate: "no", ...(print ? {} : { "data-ui-label": "" }) });
  if (print) svg.append(el("style", {}), el("rect", { x: 0, y: 0, width: w, height: hgt, fill: "#ffffff" }));
  if (print) svg.firstChild.textContent = ".poster-box rect{fill:#fff;stroke:#222;stroke-width:2}.poster-box.missing rect{stroke-dasharray:6 4;stroke:#888}.poster-box.here rect{stroke:#C2410C;stroke-width:3}.poster-link{stroke:#555;stroke-width:1.5}text{font-family:sans-serif;font-size:17px;fill:#222}.poster-title{font-size:22px;font-weight:600}";
  const top = P.pad + (title ? P.head : 0), at = (n) => [P.pad + n.col * P.cellW + (P.cellW - P.boxW) / 2, top + n.row * P.cellH + (P.cellH - P.boxH) / 2];
  if (title) { // lange Titel gekürzt (das Bild ist 1000 breit), der ganze steht als <title> (Prüfung 6)
    const full = print ? title : tr(title), at = full.lastIndexOf(" · "), tail = at > 0 ? full.slice(at) : "", head = at > 0 ? full.slice(0, at) : full, room = 62 - tail.length;
    const tip = el("title"); tip.textContent = full; svg.appendChild(tip);
    const t = el("text", { x: P.pad, y: P.pad + 30, class: "poster-title" }); t.textContent = head.length > room ? `${head.slice(0, room - 1).trimEnd()}…${tail}` : full; svg.appendChild(t);
  }
  const byKey = new Map(poster.nodes.map((n) => [n.key, n]));
  for (const [a, b] of poster.links) {
    const [x1, y1] = at(byKey.get(a)), [x2, y2] = at(byKey.get(b));
    svg.appendChild(el("line", { class: "poster-link", x1: x1 + P.boxW / 2, y1: y1 + P.boxH / 2, x2: x2 + P.boxW / 2, y2: y2 + P.boxH / 2, "aria-hidden": "true" }));
  }
  // roving: nur ein Kasten ist ein Tab-Stopp, Pfeiltasten wechseln (die kleine Karte soll die Tab-Reihe nicht füllen; Prüfung P4)
  const first = roving ? (all.find((n) => here.has(n.key)) ?? all[0])?.key : null, gs = [];
  for (const n of all) {
    const [x, y] = at(n), on = here.has(n.key);
    const g = el("g", { class: `poster-box${n.missing ? " missing" : ""}${on ? " here" : ""}`, "data-key": n.key, ...(onPick && !print ? { tabindex: !roving || n.key === first ? "0" : "-1", role: "button" } : {}) });
    g.setAttribute("aria-label", n.missing ? tr(`${n.label} – noch keine Lektion`) : on ? tr(`${n.label} – du bist hier`) : n.label);
    g.append(el("rect", { x, y, width: P.boxW, height: P.boxH, rx: 8 }));
    const t = el("text", { x: x + P.boxW / 2, y: y + P.boxH / 2 + 5, "text-anchor": "middle" }); t.textContent = n.label.length > max ? `${n.label.slice(0, max - 1).trimEnd()}…` : n.label;
    g.append(t);
    if (onPick && !print) {
      g.addEventListener("click", () => onPick(n));
      g.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onPick(n); return; }
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key], k = gs.indexOf(g);
        if (!roving || !d) return;
        ev.preventDefault(); ev.stopPropagation(); const to = gs[(k + d + gs.length) % gs.length];
        for (const o of gs) o.setAttribute("tabindex", o === to ? "0" : "-1");
        to.focus();
      });
    }
    gs.push(g); svg.appendChild(g);
  }
  return svg;
}
// Im Browser nachmessen: eine Beschriftung, die breiter ist als ihr Kasten, wird auf dessen Breite gestaucht (Prüfung 6;
// die Schrift ist je Design verschieden breit). Ohne Messung (nicht eingehängt, Test-DOM) bleibt sie, wie sie ist.
export function fitLabels(svg, room = POSTER.boxW - 12) {
  for (const t of svg.querySelectorAll(".poster-box text")) {
    let w = 0; try { w = t.getComputedTextLength?.() ?? 0; } catch { w = 0; }
    if (w > room) { t.setAttribute("textLength", String(room)); t.setAttribute("lengthAdjust", "spacingAndGlyphs"); }
  }
}
// Kästen eines Schritts, die auf dem Poster stehen («Wo bin ich?»)
export function hereKeys(lesson, i) {
  try { return new Set(sceneOf(lesson, i).elements.filter((e) => e.type === "box" || e.type === "icon").map((e) => posterKey(e.label)).filter(Boolean)); } catch { return new Set(); }
}
