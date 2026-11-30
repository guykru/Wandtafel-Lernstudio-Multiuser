// Erzählmodus an der Tafel: was zusätzlich zur Zeichnung entsteht.
// Beide Modi: Nummern in der Reihenfolge des Erscheinens. calm: der aktuelle Satz als Notiz beim Element (mit gestrichelter
// Linie), Klick oder Enter auf ein Element spricht seinen Satz nochmals. Alles ohne Bewegung; was sich in story bewegt,
// steht in narrate-motion.js.
import { BOARD, layoutScene } from "./scene.js";
import { createMotion } from "./narrate-motion.js";

const NS = "http://www.w3.org/2000/svg";
const NOTE = { w: 380, size: 19, row: 25, pad: 14, gap: 26, margin: 8 };
const byId = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
const visible = (g) => !!g && !g.classList.contains("hidden") && !g.classList.contains("gone");
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Ausdehnung eines Elements auf der Tafel: Kasten und Gruppe als Rahmen; Symbol und Text etwa so gross, wie sie gezeichnet sind.
export function boxesOf(elements) {
  const { boxes } = layoutScene({ elements });
  return new Map(boxes.map((b) => {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (b.type === "icon") return [b.id, { x: cx - Math.min(b.w, 72) / 2, y: cy - Math.min(b.h, 84) / 2 - 6, w: Math.min(b.w, 72), h: Math.min(b.h, 84), type: b.type }];
    if (b.type === "label") { const w = Math.min(b.w, String(b.text ?? "").length * 11 + 16), h = Math.min(b.h, 40); return [b.id, { x: cx - w / 2, y: cy - h / 2, w, h, type: b.type }]; }
    return [b.id, { x: b.x, y: b.y, w: b.w, h: b.h, type: b.type }];
  }));
}

// Platz für die Notiz: unter dem Element; ist dort kein Platz, der nächste freie Rand der Tafel.
export function placeNote(target, others, w, h) {
  const { margin: M, gap: G } = NOTE, W = BOARD.w, H = BOARD.h;
  const inside = (r) => r.x >= M && r.y >= M && r.x + r.w <= W - M && r.y + r.h <= H - M;
  const free = (r) => inside(r) && !overlap(r, target) && !others.some((o) => overlap(o, r));
  const below = { x: clamp(target.x + target.w / 2 - w / 2, M, W - w - M), y: target.y + target.h + G, w, h };
  if (free(below)) return below;
  const cx = target.x + target.w / 2, cy = target.y + target.h / 2;
  const xs = [M, (W - w) / 2, W - w - M], ys = [M, H - h - M];
  const edges = [...xs.flatMap((x) => ys.map((y) => ({ x, y, w, h }))), { x: M, y: clamp(cy - h / 2, M, H - h - M), w, h }, { x: W - w - M, y: clamp(cy - h / 2, M, H - h - M), w, h }]
    .sort((a, b) => Math.hypot(a.x + w / 2 - cx, a.y + h / 2 - cy) - Math.hypot(b.x + w / 2 - cx, b.y + h / 2 - cy));
  return edges.find(free) ?? edges.find((r) => !overlap(r, target)) ?? edges[0];
}
// Zeilen der Notiz: Wörter nach Zeichenzahl umbrochen.
function rowsOf(words, max) {
  const rows = [[]]; let len = 0;
  words.forEach((w, k) => {
    if (len && len + 1 + w.text.length > max) { rows.push([]); len = 0; }
    rows.at(-1).push(k); len += (len ? 1 : 0) + w.text.length;
  });
  return rows;
}

export function createBoard({ svg, textEl, tr = (t) => t, onReplay = () => {}, lineOf = () => -1 }) {
  const doc = svg.ownerDocument;
  const make = (name, attrs = {}) => { const n = doc.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
  let plan = null, mode = "classic", boxes = new Map(), count = 0, numbered = new Set();
  let note = null, noteFor = null, noteLine = -1, noteWords = [], said = [], last = null, latest = null; // last: laufender Satz; latest: sein zuletzt erschienenes Element
  const motion = createMotion({ svg, textEl });

  const clickable = (id) => mode === "calm" && !!plan && plan.byId.get(id)?.type !== "arrow" && lineOf(id) >= 0 && visible(byId(svg, id));
  const idOf = (ev) => ev.target?.closest?.("[data-el]")?.getAttribute("data-el") ?? null;
  // Vor den Lauschern der Ansicht: im ruhigen Modus spricht ein Element seinen Satz nochmals. Das Angebot «Mehr zu …»
  // der Ansicht kommt danach trotzdem (sie hält die Wiedergabe dafür nicht an), sonst wäre es im ruhigen Modus nicht mehr erreichbar.
  svg.addEventListener("click", (ev) => { const id = idOf(ev); if (clickable(id)) onReplay(lineOf(id)); }, true);
  svg.addEventListener("keydown", (ev) => { if (ev.key !== "Enter" && ev.key !== " ") return; const id = idOf(ev); if (clickable(id)) { ev.preventDefault(); onReplay(lineOf(id)); } }, true); // Leertaste: nicht rollen

  function number(id) {
    const e = plan.byId.get(id), g = byId(svg, id), b = boxes.get(id);
    if (!e || e.type === "arrow" || numbered.has(id) || !g || !b) return;
    numbered.add(id);
    const badge = make("g", { class: "narr-num", "aria-hidden": "true" });
    const x = Math.max(14, b.x + 2), y = Math.max(14, b.y + 2);
    badge.appendChild(make("circle", { cx: x, cy: y, r: 13 }));
    const t = make("text", { x, y: y + 5, "text-anchor": "middle" }); t.textContent = String(++count);
    badge.appendChild(t); g.appendChild(badge);
  }

  const dropNote = () => { note?.remove(); note = null; noteFor = null; noteLine = -1; noteWords = []; said = []; };
  // Wovon der Satz handelt: das zuletzt erschienene Element des Satzes, sonst focus.
  function about(k) {
    if (latest && visible(byId(svg, latest)) && boxes.has(latest)) return latest;
    const f = plan.lines[k]?.focus;
    return f && visible(byId(svg, f)) && boxes.has(f) ? f : null;
  }
  // Notiz bauen oder an ein anderes Element versetzen; der Text entsteht je Satz einmal.
  function showNote(k) {
    if (mode !== "calm") return;
    const id = about(k);
    if (!id) { dropNote(); return; }
    if (note && noteFor === id && noteLine === k) return;
    const L = plan.lines[k], tint = new Map();
    for (const { id: x, at, len } of L.links) for (let j = at; j < at + len; j++) tint.set(j, plan.tints.get(x));
    const rows = rowsOf(L.words, Math.floor((NOTE.w - 2 * NOTE.pad) / (NOTE.size * 0.52)));
    const h = rows.length * NOTE.row + 2 * NOTE.pad - 6;
    const target = boxes.get(id);
    const others = [...boxes].filter(([x, b]) => x !== id && b.type !== "group" && visible(byId(svg, x))).map(([, b]) => b);
    const r = placeNote(target, others, NOTE.w, h);
    const g = make("g", { class: "narr-note", "aria-hidden": "true" });
    // Linie vom Element zum nächsten Punkt der Notiz
    const tcx = target.x + target.w / 2, tcy = target.y + target.h / 2;
    const nx = clamp(tcx, r.x, r.x + r.w), ny = clamp(tcy, r.y, r.y + r.h);
    g.appendChild(make("line", { class: "narr-tie", x1: clamp(nx, target.x, target.x + target.w), y1: clamp(ny, target.y, target.y + target.h), x2: nx, y2: ny }));
    g.appendChild(make("rect", { class: "narr-paper", x: r.x, y: r.y, width: r.w, height: r.h, rx: 10 }));
    const text = make("text", { class: "narr-text", x: r.x + NOTE.pad, y: r.y + NOTE.pad + NOTE.size - 4 });
    noteWords = L.words.map(() => null);
    rows.forEach((row, i) => {
      const line = make("tspan", { x: r.x + NOTE.pad, dy: i ? NOTE.row : 0 });
      row.forEach((k2, j) => {
        const s = make("tspan", { "data-w": k2, class: tint.has(k2) ? `link tint-${tint.get(k2)}` : "" });
        s.textContent = L.words[k2].text + (j < row.length - 1 ? " " : "");
        noteWords[k2] = s; line.appendChild(s);
      });
      text.appendChild(line);
    });
    g.appendChild(text);
    note?.remove();
    note = g; noteFor = id; noteLine = k;
    svg.appendChild(g);
    const ptr = svg.querySelector("g.pointer"); if (ptr) svg.appendChild(ptr); // der Zeiger bleibt zuoberst
  }
  function sayInNote(w) {
    for (const s of said) s.classList.remove("said");
    said = [];
    const s = noteWords[w];
    if (s) { s.classList.add("said"); said = [s]; }
  }

  return {
    reset() { dropNote(); motion.reset(); plan = null; mode = "classic"; boxes = new Map(); count = 0; numbered = new Set(); last = null; latest = null; },
    prepare(p, m) { plan = p; mode = m; boxes = boxesOf([...p.byId.values()]); motion.prepare(p, m, boxes); },
    // Elemente sind erschienen; live: im Takt der Stimme (sonst Spulen oder Satzende).
    appeared(ids, info) {
      for (const id of ids) number(id);
      if (info.k !== last) return;
      latest = ids.filter((id) => plan.byId.get(id)?.type !== "arrow").at(-1) ?? latest;
      if (mode === "story" && info.live) motion.appeared(ids, info);
      showNote(last);
    },
    pointer(id) { if (mode === "story") motion.pointer(id); },
    line(k, L, replay = false) {
      last = k; latest = null;
      // Nochmals sprechen: alles steht schon; die Notiz gehört zum letzten Element des Satzes.
      if (replay) latest = Object.keys(L.at).filter((id) => plan.byId.get(id)?.type !== "arrow").sort((a, b) => L.at[a] - L.at[b]).at(-1) ?? null;
      dropNote();
      if (mode === "story" && !replay) motion.line(k, L);
      showNote(k); sayInNote(-1);
    },
    word(k, w) { if (k !== last) return; showNote(k); sayInNote(w); },
    end() { dropNote(); last = null; latest = null; if (mode === "story") motion.end(); },
    // calm: Elemente, deren Satz sich nochmals anhören lässt, sind echte Ziele für Maus und Tastatur.
    label() {
      if (mode !== "calm" || !plan) return;
      for (const [id, e] of plan.byId) {
        if (e.type === "arrow" || lineOf(id) < 0) continue;
        const g = byId(svg, id); if (!g) continue;
        const name = String((e.type === "label" ? e.text : e.label) ?? "").trim();
        g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
        const more = name && (e.type === "box" || e.type === "icon"); // dort bietet die Ansicht auch «Mehr zu …» an
        g.setAttribute("aria-label", tr(!name ? "Satz dazu nochmals anhören" : more ? `Satz zu ${name} nochmals anhören, mehr dazu` : `Satz zu ${name} nochmals anhören`));
      }
    },
    stop() { dropNote(); motion.stop(); },
  };
}
