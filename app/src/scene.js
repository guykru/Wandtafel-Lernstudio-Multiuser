// Tafel zeichnen: Raster-Layout und SVG. Texte nur über textContent.
import { GRID } from "./schema.js";
import { ICONS } from "./icons.js";

export const BOARD = { w: 960, h: 520 };
const PAD = 12;
const NS = "http://www.w3.org/2000/svg";
const CELL = { w: BOARD.w / GRID.cols, h: BOARD.h / GRID.rows };

// Ein Rahmen (group) liegt 8 px ausserhalb seiner Zellen, damit seine gestrichelte Linie nie auf einem Kasten liegt (Design 3.12.2026).
const OUT = 8;
function rectOf(e) {
  const p = e.type === "group" ? PAD - OUT : PAD;
  return {
    x: e.col * CELL.w + p, y: e.row * CELL.h + p,
    w: (e.colSpan ?? 1) * CELL.w - 2 * p, h: (e.rowSpan ?? 1) * CELL.h - 2 * p,
  };
}

// Verschachtelte Rahmen (Design Teil 2, 3.12.2026): Ein Rahmen liegt in einem anderen, wenn seine Zellen ganz in dessen Zellen liegen
// (gleiche Zellen: der spätere in der Szene ist innen). Eltern = der kleinste umfassende Rahmen.
const cellsIn = (a, b) => a.col >= b.col && a.row >= b.row && a.col + (a.colSpan ?? 1) <= b.col + (b.colSpan ?? 1) && a.row + (a.rowSpan ?? 1) <= b.row + (b.rowSpan ?? 1);
const SIDES = ["l", "t", "r", "b"];
const edgeOf = (e, k) => (k === "l" ? e.col : k === "t" ? e.row : k === "r" ? e.col + (e.colSpan ?? 1) : e.row + (e.rowSpan ?? 1));
function nestGroups(boxes) {
  const groups = boxes.map((b, i) => ({ b, i })).filter(({ b }) => b.type === "group");
  const inside = (x, y) => x !== y && cellsIn(x.b, y.b) && (!cellsIn(y.b, x.b) || x.i > y.i); // x liegt in y
  for (const x of groups) {
    const outer = groups.filter((y) => inside(x, y));
    x.parent = outer.sort((p, q) => (p.b.colSpan ?? 1) * (p.b.rowSpan ?? 1) - (q.b.colSpan ?? 1) * (q.b.rowSpan ?? 1) || q.i - p.i)[0] ?? null;
    x.depth = outer.length;
  }
  // Je Seite: Wie viele Ebenen teilen hier die Kante mit ihrem Eltern-Rahmen (eine Kette)? Die Linie liegt je Ebene einen Schritt weiter innen.
  // Der Schritt gilt je Kette, nicht für die ganze Tafel (Prüfer): 6 px, bei K Ebenen 6/K (K = 2: 3 px; ab K = 3 unter 3 px, offener Punkt).
  const sorted = [...groups].sort((p, q) => p.depth - q.depth || p.i - q.i), chain = new Map();
  for (const x of sorted) {
    x.k = {}; x.chain = {};
    for (const k of SIDES) {
      const share = x.parent && edgeOf(x.b, k) === edgeOf(x.parent.b, k);
      x.k[k] = share ? x.parent.k[k] + 1 : 0; x.chain[k] = share ? x.parent.chain[k] : `${x.i}${k}`;
      chain.set(x.chain[k], Math.max(chain.get(x.chain[k]) ?? 0, x.k[k]));
    }
  }
  for (const { b, k, chain: c } of sorted) {
    const o = (side) => { const K = chain.get(c[side]); return PAD - OUT + k[side] * (K > 1 ? NEST / K : NEST); };
    const x0 = b.col * CELL.w + o("l"), y0 = b.row * CELL.h + o("t");
    Object.assign(b, { x: x0, y: y0, w: (b.col + (b.colSpan ?? 1)) * CELL.w - o("r") - x0, h: (b.row + (b.rowSpan ?? 1)) * CELL.h - o("b") - y0 });
  }
  return sorted; // von aussen nach innen
}

// Beschriftung der Rahmen (Design «Beschriftung von Rahmen», Teil 1 und 2, 3.12.2026). Rein rechnerisch, gleiche Szene → gleiches Ergebnis.
// A: linksbündig in der breitesten freien Lücke des Bands oben im Rahmen. B: oben links, was ganz im Rahmen oben beginnt, rückt 26 px tiefer.
const TAB = 12, GAP = 2; // Reiter: geschätzte halbe Höhe, Abstand zu Nachbarn
const NEST = 6, BAND = 30, INSET = 16, DROP = 26, BASE = 28, TITLE_SCALE = 20 / 24;
const minWidth = (text) => estWidth(text) * TITLE_SCALE * MIN_FIT; // Mindestgrösse, wie fitFactor sie zulässt
const across = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w;
// Mindesthöhe, die ein Reiter einem Kasten oder Symbol lässt (Prüfung 5.12.2026 nachmittags: 4–5 gleich grosse Rahmen drückten Kästen auf 4 px);
// reicht der Platz nicht, verzichtet der Rahmen auf die sichtbare Beschriftung (der Name steht im Tooltip).
const MIN_H = (o) => (o.type === "icon" ? 50 : o.type === "box" || o.type === "label" || o.type === "group" ? 30 : 0);
const within = (o, r) => o.x >= r.x && o.x + o.w <= r.x + r.w; // waagrecht ganz im Rahmen
function placeTitles(boxes) {
  const order = nestGroups(boxes), placed = [];
  const below = (x, y) => { for (let p = x.parent; p; p = p.parent) if (p === y) return true; return false; }; // x liegt (mittelbar) in y
  for (const g of order) {
    const r = g.b, top = r.y - (PAD - OUT), text = String(r.label ?? "").replace(/\s+/g, " ").trim();
    if (!text) { r.title = { variant: "", x: r.x + INSET, y: top + BASE, room: Math.max(0, r.w - 2 * INSET), text: "", full: "" }; continue; } // ohne Beschriftung: nichts verschieben
    const inBand = (o) => o.y < top + BAND && top < o.y + o.h && across(o, r);
    // Freie Abschnitte des Bands (waagrecht im Rahmen) zwischen den Hindernissen.
    const free = (list) => {
      const blocks = list.map((o) => [Math.max(r.x, o.x), Math.min(r.x + r.w, o.x + o.w)]).sort((p, q) => p[0] - q[0]), out = [];
      let from = r.x;
      for (const [a, b] of [...blocks, [r.x + r.w, r.x + r.w]]) { if (a > from) out.push([from, a]); from = Math.max(from, b); }
      return out;
    };
    // Hindernisse: Kästen, Symbole, Texte und innere Rahmen (über ihre ganze Breite); dazu schon gesetzte Beschriftungen anderer Rahmen.
    const inner = order.filter((x) => below(x, g)).map((x) => x.b);
    const obstacles = [...boxes.filter((o) => ["box", "icon", "label"].includes(o.type)), ...inner].filter(inBand), labels = placed.filter((o) => inBand(o) && o.y + o.h > r.y); // über der eigenen Linie: ausserhalb dieses Rahmens
    const fits = ([a, b]) => b - a - 2 * INSET >= minWidth(text);
    let best = null;
    for (const s of free([...obstacles, ...labels])) if (!best || s[1] - s[0] > best[1] - best[0]) best = s; // breiteste, bei Gleichstand die linke
    let title, base = top + BASE, hide = false;
    if (best && fits(best)) title = { variant: "A", x: best[0] + INSET, room: best[1] - best[0] - 2 * INSET };
    else if (g.parent) {
      // Reiter (Design Teil 3): Ein innerer Rahmen ohne Lücke trägt seine Beschriftung auf der eigenen oberen Linie (Linie hinter dem Text
      // durch den Halo unterbrochen). Er überlappt nichts: Liegt darüber eine Beschriftung oder die Linie des Eltern-Rahmens zu nah, rückt
      // die Linie; was im Rahmen oben beginnt, rückt unter den Reiter (wie im Mockup). Keine zweite Titelzeile.
      const old = r.y, band = (o) => o.y < old + TAB + GAP && old - TAB < o.y + o.h && across(o, r);
      const movable = [...boxes.filter((o) => ["box", "icon", "label"].includes(o.type)), ...inner].filter((o) => across(o, r) && o.y >= old && within(o, r) && o.y < old + TAB + GAP + DROP);
      const parts = free([...boxes.filter((o) => ["box", "icon", "label"].includes(o.type) && !movable.includes(o)).filter(band)]);
      const s = parts.find(fits) ?? parts.reduce((m, q) => (!m || q[1] - q[0] > m[1] - m[0] ? q : m), null) ?? [r.x, r.x + r.w];
      title = { variant: "T", x: s[0] + INSET, room: Math.max(0, s[1] - s[0] - 2 * INSET) };
      const w = Math.min(title.room, estWidth(text) * TITLE_SCALE);
      let L = Math.max(old, g.parent.b.y + GAP + TAB);
      // Beschriftungen darüber oder auf gleicher Höhe (kreuzende Rahmen, Prüfer): die Linie rückt darunter, bis nichts mehr überlappt.
      for (let again = true; again;) { again = false; for (const p of placed) if (p.x < title.x + w && title.x < p.x + p.w && p.base - 18 < L + TAB + GAP && L - TAB - GAP < p.base + 6) { L = p.base + 6 + GAP + TAB; again = true; } }
      const d = Math.max(0, ...movable.map((o) => L + TAB + GAP - o.y));
      if (r.h - (L - old) < 30 || movable.some((o) => o.h - d < MIN_H(o))) hide = true; // kein Platz mehr: nichts rückt, kein Reiter
      else { r.y = L; r.h -= L - old; for (const o of movable) { o.y += d; o.h -= d; } }
      base = r.y + 6;
    } else {
      // B: Was waagrecht ganz im Rahmen liegt und im Band beginnt, rückt 26 px tiefer (ein innerer Rahmen samt Inhalt der obersten Reihe).
      // Was hinausragt oder von oben hereinragt, bleibt und bleibt Hindernis.
      const movable = obstacles.filter((o) => o.y >= top && within(o, r)), fixed = obstacles.filter((o) => !movable.includes(o));
      // Um 26 px; liegen die Kästen näher an der Linie (innerer Rahmen), so weit, dass sie wie aussen 10 px unter der Grundlinie stehen.
      // Ein innerer Rahmen rückt so weit, dass seine Linie mindestens 8 px unter der Grundlinie liegt (bei 3 px Abstand sonst zu nah, Prüfer).
      const need = movable.map((o) => (o.type === "group" ? top + BASE + 8 : top + DROP + PAD) - o.y), d = Math.max(DROP, ...need);
      if (movable.some((o) => o.h - d < MIN_H(o))) hide = true; // kein Platz (viele kreuzende Rahmen): nichts rückt, keine Beschriftung
      else for (const o of movable) { o.y += d; o.h -= d; } // ein innerer Rahmen nimmt sein Band mit (top hängt an seiner Linie)
      const parts = free([...fixed, ...labels]); // oben links: der erste Abschnitt, in den die Beschriftung passt, sonst der breiteste
      const s = parts.find(fits) ?? parts.reduce((m, q) => (!m || q[1] - q[0] > m[1] - m[0] ? q : m), null) ?? [r.x, r.x + r.w];
      title = { variant: "B", x: s[0] + INSET, room: Math.max(0, s[1] - s[0] - 2 * INSET) };
    }
    let shown = text;
    if (title.variant !== "A" && minWidth(shown) > title.room) { while (shown.length > 1 && minWidth(shown + "…") > title.room) shown = shown.slice(0, -1).trimEnd(); shown += "…"; }
    // Passt nicht einmal ein Zeichen mit «…» (eine schmale Lücke am Rand), stünde die Beschriftung neben dem Rahmen oder ausserhalb der Tafel: nur im Tooltip.
    if (hide || title.x + minWidth(shown) > r.x + r.w) shown = "";
    r.title = { ...title, y: base, text: shown, full: text };
    if (shown) placed.push({ x: title.x, y: base - 22, w: Math.min(title.room, estWidth(shown) * TITLE_SCALE), h: 30, base });
  }
}

// Linien (Mockup von Guy freigegeben, 5.12.2026): Jede Linie setzt an der Seite ihres Kastens an, die zum anderen Kasten zeigt
// (Mittelpunkte wie bisher). Setzen mehrere Linien an derselben Seite an, verteilen sie sich darauf (nach der Lage des anderen
// Kastens, so kreuzen sie sich nicht); eine einzelne setzt wie bisher in der Mitte an.
const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
function sidesOf(a, b) {
  const ca = center(a), cb = center(b), dx = cb.x - ca.x, dy = cb.y - ca.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? ["r", "l"] : ["l", "r"];
  return dy >= 0 ? ["b", "t"] : ["t", "b"];
}
const ANCHOR_GAP = 26;
function anchorAt(r, side, i, n) {
  const upright = side === "l" || side === "r", len = upright ? r.h : r.w;
  const off = n > 1 ? (i - (n - 1) / 2) * Math.min(ANCHOR_GAP, (len * 0.7) / (n - 1)) : 0;
  if (side === "r") return { x: r.x + r.w, y: r.y + r.h / 2 + off };
  if (side === "l") return { x: r.x, y: r.y + r.h / 2 + off };
  if (side === "b") return { x: r.x + r.w / 2 + off, y: r.y + r.h };
  return { x: r.x + r.w / 2 + off, y: r.y };
}
function anchorArrows(arrows) {
  const ends = new Map(); // "Kasten|Seite" → [{ a, end, other }]
  for (const a of arrows) {
    const [sf, st] = a.sides ?? sidesOf(a.from, a.to);
    for (const [box, side, end, other] of [[a.from, sf, 1, a.to], [a.to, st, 2, a.from]]) {
      const k = `${box.id}|${side}`; if (!ends.has(k)) ends.set(k, []); ends.get(k).push({ a, box, side, end, other });
    }
  }
  for (const list of ends.values()) {
    const along = (e) => (e.side === "l" || e.side === "r" ? center(e.other).y : center(e.other).x);
    list.sort((p, q) => along(p) - along(q)).forEach((e, i) => { const pt = anchorAt(e.box, e.side, i, list.length); e.a[`x${e.end}`] = pt.x; e.a[`y${e.end}`] = pt.y; });
  }
}

// Punkt auf dem Pfeil beim Bruchteil t (0 bis 1): gerade Linie oder Bogen (quadratische Kurve mit Stützpunkt qx/qy).
export function arrowPoint(a, t) {
  if (a.qx === undefined || a.qx === null) return { x: a.x1 + (a.x2 - a.x1) * t, y: a.y1 + (a.y2 - a.y1) * t };
  const u = 1 - t;
  return { x: u * u * a.x1 + 2 * u * t * a.qx + t * t * a.x2, y: u * u * a.y1 + 2 * u * t * a.qy + t * t * a.y2 };
}
// Dasselbe für ein gezeichnetes Pfeil-Element (line oder path, beide tragen x1…y2; der Bogen zusätzlich data-qx/data-qy).
export function strokeGeom(seg) {
  const n = (k) => Number(seg?.getAttribute(k)) || 0, q = seg?.getAttribute("data-qx");
  return { x1: n("x1"), y1: n("y1"), x2: n("x2"), y2: n("y2"), ...(q !== null && q !== undefined ? { qx: Number(q), qy: n("data-qy") } : {}) };
}
const samples = (a, n) => Array.from({ length: n + 1 }, (_, i) => arrowPoint(a, i / n));
// Länge und Punkt nach Weglänge (Bruchteil f der Länge): der Kreidestrich (pathLength) wächst nach Weglänge, nicht nach t.
const lengths = (a) => { const p = samples(a, 64), acc = [0]; for (let i = 1; i < p.length; i++) acc.push(acc[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y)); return acc; };
export function arrowLength(a) { return a.qx === undefined || a.qx === null ? Math.hypot(a.x2 - a.x1, a.y2 - a.y1) : lengths(a).at(-1); }
export function atLength(a, f) {
  if (a.qx === undefined || a.qx === null || f <= 0 || f >= 1) return arrowPoint(a, Math.max(0, Math.min(1, f)));
  const acc = lengths(a), goal = f * acc.at(-1); let i = 1; while (i < acc.length - 1 && acc[i] < goal) i++;
  const k = (goal - acc[i - 1]) / ((acc[i] - acc[i - 1]) || 1);
  return arrowPoint(a, (i - 1 + k) / 64);
}
// Dicht genug abgetastet, dass keine Ecke einer Beschriftung zwischen zwei Punkte fällt (höchstens 6 px Abstand).
const dense = (a) => samples(a, Math.max(40, Math.ceil(arrowLength(a) / 6)));
const inRect = (p, r, m) => p.x > r.x - m && p.x < r.x + r.w + m && p.y > r.y - m && p.y < r.y + r.h + m;

// Läuft eine Linie durch einen fremden Kasten, führt sie im Bogen darum herum: der kleinste Bogen, der frei ist, zuerst auf der
// Seite, die vom Hindernis wegführt. Der eigene Kasten zählt auch (der Bogen darf nicht durch ihn zurück). Findet sich keiner: gerade.
const CLEAR = 6, BENDS = Array.from({ length: 36 }, (_, i) => 24 + i * 12);
function routeArrow(a, solids, fixed = false) {
  const others = solids.filter((b) => b !== a.from && b !== a.to);
  const free = (c) => clear(samples(c, 48)) && clear(dense(c)); // grob zuerst: die meisten Versuche scheitern schon dort
  const clear = (pts) => pts.every((p, i, all) => p.x >= 0 && p.y >= 0 && p.x <= BOARD.w && p.y <= BOARD.h
    && !others.some((b) => inRect(p, b, CLEAR)) && (i === 0 || i === all.length - 1 || ![a.from, a.to].some((b) => inRect(p, b, -2))));
  if (free(a)) return;
  if (bendAround(a, free, solids, others) || fixed) return;
  // Kein Bogen von diesen Seiten (z. B. ein hoher Kasten dazwischen): von den Seiten quer dazu, unten bzw. oben (rechts bzw. links) herum
  const [sf] = sidesOf(a.from, a.to), keep = { x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2 };
  for (const side of sf === "l" || sf === "r" ? ["b", "t"] : ["r", "l"]) {
    const p = anchorAt(a.from, side, 0, 1), q = anchorAt(a.to, side, 0, 1);
    Object.assign(a, { x1: p.x, y1: p.y, x2: q.x, y2: q.y });
    if (free(a) || bendAround(a, free, solids, others)) { a.sides = [side, side]; return; }
  }
  Object.assign(a, keep); // Grenze: gerade wie bisher
}
function bendAround(a, free, solids, others) {
  const dx = a.x2 - a.x1, dy = a.y2 - a.y1, len = Math.hypot(dx, dy) || 1, n = { x: -dy / len, y: dx / len }, m = { x: (a.x1 + a.x2) / 2, y: (a.y1 + a.y2) / 2 };
  const blocking = others.filter((b) => samples(a, 48).some((p) => inRect(p, b, CLEAR)));
  const side = blocking.reduce((s, b) => { const c = center(b); return s + Math.sign(dx * (c.y - a.y1) - dy * (c.x - a.x1)); }, 0) > 0 ? -1 : 1;
  for (const d of BENDS) for (const sg of [side, -side]) {
    const c = { ...a, qx: m.x + n.x * 2 * d * sg, qy: m.y + n.y * 2 * d * sg };
    if (free(c)) { a.qx = Math.round(c.qx * 10) / 10; a.qy = Math.round(c.qy * 10) / 10; a.bend = { x: n.x * sg, y: n.y * sg }; return true; }
  }
  return false;
}

// Pfeilbeschriftung: neben der eigenen Linie, an ihrer Mitte (beim Bogen auf der Aussenseite). Sie berührt keinen Kasten, keine
// Rahmen- oder Pfeilbeschriftung und keine Linie (auch nicht die eigene); sonst rückt sie entlang der Linie weiter. Findet sich
// dort nichts: wie bisher (Design Teil 3) bei waagrechten Pfeilen über den Kästen, sonst darunter; bei senkrechten rechts der
// Linie und der beiden Kästen, sonst links davon. Nie über den Rand. Findet sich gar nichts: mittig (Grenze).
const ARROW_SCALE = 18 / 24, LABEL_GAP = 8, LABEL_MARGIN = 3;
const labelRect = (c, w) => ({ x: c.anchor === "start" ? c.lx : c.anchor === "end" ? c.lx - w : c.lx - w / 2, y: c.ly - 18, w, h: 24 }); // gemessen im Chrome (Kreide 18 px)
const touches = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const grow = (r, m) => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });
const ALONG = [0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78];
// Zwei Plätze neben der Linie beim Bruchteil t, je einer auf jeder Seite: die Beschriftung liegt ganz auf der Seite der Normalen
// (waagrecht: darüber oder darunter, senkrecht: rechts oder links, schräg: in der freien Ecke), 8 px von der Linie entfernt.
const SLANT = 0.38;
function besideLine(a, t) {
  const p = arrowPoint(a, t), e = 0.01, q = arrowPoint(a, Math.min(1, t + e)), o = arrowPoint(a, Math.max(0, t - e));
  const tx = q.x - o.x, ty = q.y - o.y, len = Math.hypot(tx, ty) || 1, n = { x: -ty / len, y: tx / len };
  const at = (nx, ny) => ({ lx: nx > SLANT ? p.x + LABEL_GAP : nx < -SLANT ? p.x - LABEL_GAP : p.x, ly: ny < -SLANT ? p.y - LABEL_GAP : ny > SLANT ? p.y + LABEL_GAP + 18 : p.y + 6,
    anchor: nx > SLANT ? "start" : nx < -SLANT ? "end" : "middle", nx, ny });
  const one = at(n.x, n.y), two = at(-n.x, -n.y);
  const b = a.bend; // Bogen: zuerst die Aussenseite; sonst darüber, bei steilen Linien rechts
  const first = b ? (b.x * n.x + b.y * n.y > 0 ? one : two) : Math.abs(n.y) > SLANT ? (one.ny < 0 ? one : two) : (one.nx > 0 ? one : two);
  return [first, first === one ? two : one].map(({ lx, ly, anchor }) => ({ lx, ly, anchor }));
}
function placeArrowLabels(boxes, arrows) {
  const taken = [...boxes.filter((b) => b.type !== "group").map((b) => grow(b, LABEL_MARGIN)),
    ...boxes.filter((b) => b.type === "group" && b.title?.text).map((b) => ({ x: b.title.x, y: b.title.y - 18, w: Math.min(b.title.room, estWidth(b.title.text) * TITLE_SCALE), h: 24 }))];
  const lines = arrows.map(dense);
  for (const a of arrows) {
    const m = arrowPoint(a, 0.5), mid = { lx: m.x, ly: m.y - 8, anchor: "middle" };
    if (!a.label) { Object.assign(a, mid); continue; }
    const w = estWidth(String(a.label).slice(0, 24)) * ARROW_SCALE, A = a.from, B = a.to;
    const ok = (c) => { const r = labelRect(c, w); return r.x >= 0 && r.y >= 0 && r.x + r.w <= BOARD.w && r.y + r.h <= BOARD.h && !taken.some((t) => touches(r, t)) && !lines.some((l) => l.some((p) => inRect(p, r, 1))); };
    const cands = ALONG.flatMap((t) => besideLine(a, t));
    const mx = (a.x1 + a.x2) / 2, my = (a.y1 + a.y2) / 2;
    if (Math.abs(B.x + B.w / 2 - A.x - A.w / 2) >= Math.abs(B.y + B.h / 2 - A.y - A.h / 2)) { // Richtung wie sidesOf (Mittelpunkte)
      cands.push({ lx: mx, ly: Math.min(A.y, B.y) - LABEL_GAP - 6, anchor: "middle" }, { lx: mx, ly: Math.max(A.y + A.h, B.y + B.h) + LABEL_GAP + 18, anchor: "middle" });
    } else {
      const ly = my + 6;
      cands.push({ lx: Math.max(mx, A.x + A.w, B.x + B.w) + LABEL_GAP, ly, anchor: "start" }, { lx: Math.min(mx, A.x, B.x) - LABEL_GAP, ly, anchor: "end" });
    }
    // Linie ohne freien Bogen (Grenze): lieber neben einer Linie als auf einem Kasten
    const noBox = (c) => { const r = labelRect(c, w); return r.x >= 0 && r.y >= 0 && r.x + r.w <= BOARD.w && r.y + r.h <= BOARD.h && !taken.some((t) => touches(r, t)); };
    const raw = boxes.filter((b) => b.type !== "group"), tight = (c) => { const r = labelRect(c, w); return r.x >= 0 && r.y >= 0 && r.x + r.w <= BOARD.w && r.y + r.h <= BOARD.h && !raw.some((t) => touches(r, t)) && !taken.slice(raw.length).some((t) => touches(r, t)); };
    const snug = [{ lx: mx, ly: Math.max(A.y + A.h, B.y + B.h) + 18, anchor: "middle" }, { lx: mx, ly: Math.min(A.y, B.y) - 6, anchor: "middle" }]; // dicht an den Kästen, in einer schmalen Lücke
    // Nie über den Rand (Prüfung 5.12.2026): auch die Grenzfälle «snug» und «mid» rücken waagrecht und senkrecht in die Tafel
    const clampIn = (c0) => { const r = labelRect(c0, w), dx = r.x < 0 ? -r.x : r.x + r.w > BOARD.w ? BOARD.w - r.x - r.w : 0, dy = r.y < 0 ? -r.y : r.y + r.h > BOARD.h ? BOARD.h - r.y - r.h : 0;
      return dx || dy ? { ...c0, lx: c0.lx + dx, ly: c0.ly + dy } : c0; };
    const c = cands.find(ok) ?? cands.find(noBox) ?? cands.find(tight) ?? snug.map(clampIn).find(tight) ?? clampIn(mid);
    Object.assign(a, c);
    taken.push(labelRect(c, w));
  }
}

export function layoutScene(scene) {
  const elements = Array.isArray(scene?.elements) ? scene.elements : [];
  const boxes = elements.filter((e) => e.type !== "arrow").map((e) => ({ ...e, ...rectOf(e) }));
  placeTitles(boxes); // vor den Pfeilen: sie folgen verschobenen Kästen
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const arrows = elements.filter((e) => e.type === "arrow" && byId.has(e.from) && byId.has(e.to))
    .map((e) => ({ id: e.id, label: e.label ?? "", ...(e.wrong ? { wrong: true } : {}), fromId: e.from, toId: e.to, from: byId.get(e.from), to: byId.get(e.to) }));
  anchorArrows(arrows);
  const solids = boxes.filter((b) => b.type !== "group");
  for (const a of arrows) routeArrow(a, solids);
  if (arrows.some((a) => a.sides)) { // eine Linie setzt an einer Querseite an: die Ränder neu verteilen, dann nochmals führen
    for (const a of arrows) { delete a.qx; delete a.qy; delete a.bend; }
    anchorArrows(arrows);
    for (const a of arrows) routeArrow(a, solids, true);
  }
  placeArrowLabels(boxes, arrows);
  for (const a of arrows) { delete a.from; delete a.to; delete a.bend; delete a.sides; }
  return { boxes, arrows };
}

function el(doc, name, attrs = {}) {
  const node = doc.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

// Bricht Text auf höchstens 2 Zeilen um; Rest wird mit … gekürzt.
export function wrapText(text, maxChars) {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  const lines = [""];
  for (const w of words) {
    const cur = lines[lines.length - 1];
    const next = cur ? cur + " " + w : w;
    if (next.length <= maxChars || !cur) lines[lines.length - 1] = next;
    else lines.push(w);
  }
  if (lines.length <= 2) return lines.map((l) => (l.length > maxChars + 4 ? l.slice(0, maxChars) + "…" : l));
  const second = lines[1].length > maxChars - 1 ? lines[1].slice(0, maxChars - 1) : lines[1];
  return [lines[0], second + "…"];
}

// Bricht Text auf höchstens n Zeilen um; Rest mit … gekürzt.
export function wrapLines(text, maxChars, n) {
  const out = [];
  for (const w of String(text ?? "").split(/\s+/).filter(Boolean)) {
    const cur = out[out.length - 1];
    if (cur !== undefined && (cur + " " + w).length <= maxChars) out[out.length - 1] = cur + " " + w; else out.push(w.length > maxChars + 4 ? w.slice(0, maxChars) + "…" : w);
  }
  return out.length <= n ? out : [...out.slice(0, n - 1), out[n - 1].replace(/…$/, "") + "…"];
}
// Unterzeile eines Kastens: eine Zeile; passt sie nicht, zwei Zeilen (wenn Platz ist), sonst enger gesetzt, sonst mit «…» gekürzt.
// Nie stumm abgeschnitten (früher fiel alles nach der ersten Zeile weg). room: freie Höhe unter der Beschriftung.
export function subLines(text, width, room, maxChars) {
  const wide = wrapText(text, maxChars);
  if (wide.length === 1) return { lines: wide, cls: "sub" };
  if (room >= 36) return { lines: wide, cls: "sub" }; // zwei Zeilen à 20 px passen auch in einen Kasten mit Symbol (gemessen)
  const tight = wrapText(text, Math.floor(width / 8.5));
  if (tight.length === 1) return { lines: tight, cls: "sub tight" };
  return { lines: [tight[0].replace(/…$/, "") + "…"], cls: "sub tight" };
}

// Geschätzte Breite einer Zeile in der Grundgrösse der Beschriftung (24 px Kreideschrift bzw. 19 px in den übrigen Designs), eher zu breit als zu schmal.
const CHAR = 10.4;
export function estWidth(text) {
  let w = 0;
  for (const c of String(text ?? "")) w += /[MWmw@%]/.test(c) ? 1.5 : /[iljtfI1.,:;'|!\- ]/.test(c) ? 0.6 : /[A-ZÄÖÜ0-9]/.test(c) ? 1.15 : 1;
  return w * CHAR;
}
// Faktor für die Schriftgrösse, damit eine Zeile der Breite est in room passt. measured: im Browser gemessene Breite beim geschätzten Faktor
// (verkleinert weiter, wenn die Schätzung zu knapp war). Unter 0.55 wird die Schrift unleserlich: dann staucht fitLabels die Zeile.
const MIN_FIT = 0.55;
export function fitFactor(est, room, measured = 0) {
  let f = Math.min(1, room / Math.max(1, est));
  if (measured > room) f *= room / measured;
  return Math.max(MIN_FIT, Math.round(f * 1000) / 1000);
}
const setFit = (t, f) => { t.classList.toggle("fit", f < 1); if (f < 1) t.style.setProperty("--fit", String(f)); else t.style.removeProperty("--fit"); };

// fit: { room: verfügbare Breite, scale: Grösse dieser Textart im Verhältnis zur Beschriftung }. Eine zu breite Zeile wird kleiner gesetzt, nicht abgeschnitten.
function addText(doc, g, lines, x, y, cls, lineHeight, fit = null) {
  const t = el(doc, "text", { x, y, class: `${cls} halo`, "text-anchor": "middle" }); // halo: Rand in der Farbe der Fläche dahinter (styles.css)
  lines.forEach((line, i) => {
    const s = el(doc, "tspan", { x, dy: i === 0 ? 0 : lineHeight });
    s.textContent = line;
    t.appendChild(s);
  });
  if (lines.length === 1) { t.textContent = lines[0]; }
  if (fit && lines.length) {
    t.setAttribute("data-room", String(Math.round(fit.room))); t.setAttribute("data-scale", String(fit.scale ?? 1));
    setFit(t, fitFactor(Math.max(...lines.map(estWidth)) * (fit.scale ?? 1), fit.room));
  }
  g.appendChild(t);
  return t;
}

// Im Browser nachmessen (auch für verborgene Elemente, darum über eine Zeichenfläche): Die Schätzung kennt die wirkliche Schrift nicht.
function canvasMeasure(svg) {
  try {
    const doc = svg.ownerDocument, ctx = doc.createElement("canvas").getContext("2d"), view = doc.defaultView;
    if (!ctx || !view) return null;
    return (t, line) => { const cs = view.getComputedStyle(t); ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return ctx.measureText(line).width; };
  } catch { return null; }
}
export function fitLabels(svg, measure = canvasMeasure(svg)) {
  if (!measure) return;
  for (const t of svg.querySelectorAll("text[data-room]")) {
    const room = Number(t.getAttribute("data-room")), parts = t.children.length ? [...t.children] : [t];
    const cur = Number(t.style.getPropertyValue("--fit") || 1), widths = parts.map((n) => measure(t, n.textContent) || 0), widest = Math.max(...widths);
    if (!(widest > 0)) continue;
    // Die Messung ersetzt die Schätzung in beide Richtungen: nicht kleiner als nötig, nie grösser als die Grundgrösse.
    const want = Math.min(1, cur * room / widest), f = Math.max(MIN_FIT, Math.floor(want * 1000) / 1000);
    setFit(t, f);
    // Passt es auch mit der kleinsten Schrift nicht, wird die Zeile auf die Breite gestaucht: lieber eng als über den Rand.
    for (const [k, n] of parts.entries()) if (widths[k] * f / cur > room + 0.5) { n.setAttribute("textLength", String(room)); n.setAttribute("lengthAdjust", "spacingAndGlyphs"); }
  }
}

// Zeichnet ein Piktogramm (24er-Feld) mit der Mitte bei cx/cy in der Grösse `size`.
function addIcon(doc, g, name, cx, cy, size) {
  const shapes = ICONS[name];
  if (!shapes) return null;
  const k = size / 24;
  const ico = el(doc, "g", { class: "icon", "data-icon": name, transform: `translate(${cx - size / 2} ${cy - size / 2}) scale(${k})` });
  for (const [kind, ...v] of shapes) {
    if (kind === "path") ico.appendChild(el(doc, "path", { d: v[0] }));
    else if (kind === "circle") ico.appendChild(el(doc, "circle", { cx: v[0], cy: v[1], r: v[2] }));
    else if (kind === "rect") ico.appendChild(el(doc, "rect", { x: v[0], y: v[1], width: v[2], height: v[3], rx: v[4] ?? 0 }));
  }
  g.appendChild(ico);
  return ico;
}

let arrowIds = 0; // fortlaufend je Seite: Kennung der Pfeilspitze je Tafel
const flowRuns = new WeakMap(); // svg -> Laufnummer; jede neue Zeichnung und jeder neue Ablauf macht alte ungültig
const bump = (svg) => { const n = (flowRuns.get(svg) ?? 0) + 1; flowRuns.set(svg, n); return n; };

// Feste Bildsprache: ein kleines Symbol an der Ecke (Zylinder, Pfeil im Kasten, Person, Warndreieck), damit Farbe nie allein trägt.
const ROLE_PATHS = { data: "M4 6c0-2 4-3 8-3s8 1 8 3-4 3-8 3-8-1-8-3zM4 6v12c0 2 4 3 8 3s8-1 8-3V6", process: "M3 7h12v10H3zM15 12h6M18 9l3 3-3 3", person: "M12 3a4 4 0 100 8 4 4 0 000-8zM4 21c0-5 4-7 8-7s8 2 8 7", risk: "M12 3L22 20H2zM12 10v5M12 18v.1" };
function addRoleMark(doc, g, b) {
  if (!Object.hasOwn(ROLE_PATHS, b.role)) return;
  const m = el(doc, "g", { class: "role-mark", "aria-hidden": "true", transform: `translate(${b.x + 8} ${b.y + 8}) scale(0.75)` });
  m.appendChild(el(doc, "path", { d: ROLE_PATHS[b.role] }));
  g.appendChild(m);
}

export function renderScene(svg, scene) {
  const doc = svg.ownerDocument;
  bump(svg);
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  svg.setAttribute("viewBox", `0 0 ${BOARD.w} ${BOARD.h}`);
  const defs = el(doc, "defs");
  // Eigene Kennung je Tafel (Prüfung 16): mehrere kleine Tafeln auf einer Seite hatten sonst dieselbe id
  const arrowId = svg.getAttribute("data-arrow-id") || `chalk-arrow-${++arrowIds}`; svg.setAttribute("data-arrow-id", arrowId);
  const marker = el(doc, "marker", { id: arrowId, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: "auto" });
  marker.appendChild(el(doc, "path", { d: "M0 0L10 5L0 10", class: "arrowhead" }));
  defs.appendChild(marker); svg.appendChild(defs);
  const { boxes, arrows } = layoutScene(scene);
  // Pfeile zuerst (Design Teil 2, 3.12.2026): Ihre Linien liegen unter allen Texten der Tafel, nichts wird durchgestrichen.
  const arrowLabels = [];
  for (const a of arrows) {
    const m = arrowPoint(a, 0.5);
    const g = el(doc, "g", { "data-el": a.id, class: `el el-arrow hidden${a.wrong ? " wrong" : ""}`, "data-cx": m.x, "data-cy": m.y, "data-tx": m.x, "data-ty": m.y });
    const ends = { x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2, class: "stroke", pathLength: 100, "marker-end": `url(#${svg.getAttribute("data-arrow-id") || "chalk-arrow"})` };
    // Bogen als path (behält x1…y2 für Kreide, Pakete und Notiz), gerade Linien bleiben line
    g.appendChild(a.qx === undefined ? el(doc, "line", ends) : el(doc, "path", { ...ends, d: `M${a.x1} ${a.y1}Q${a.qx} ${a.qy} ${a.x2} ${a.y2}`, "data-qx": a.qx, "data-qy": a.qy }));
    if (a.label) { // eigene Ebene über Kästen und Texten (sonst verdeckt die Füllung eines Kastens die Beschriftung); Klassen folgen dem Pfeil
      const lg = el(doc, "g", { class: "el-arrow-label", "data-of": a.id }); // data-of: Fahren und Klicken finden den Pfeil (elIdOf)
      addText(doc, lg, [String(a.label).slice(0, 24)], a.lx, a.ly, "sub", 20).setAttribute("text-anchor", a.anchor);
      arrowLabels.push([g, lg]);
    }
    svg.appendChild(g);
  }
  const order = { group: 0, box: 1, icon: 1, label: 2 };
  for (const b of [...boxes].sort((p, q) => order[p.type] - order[q.type])) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const g = el(doc, "g", { "data-el": b.id, class: `el el-${b.type} hidden${b.accent ? " accent" : ""}${b.wrong ? " wrong" : ""}${Object.hasOwn(ROLE_PATHS, b.role) ? ` role-${b.role}` : ""}`,
      "data-cx": cx, "data-cy": cy, "data-tx": b.x + b.w * 0.82, "data-ty": b.y + b.h * 0.82 });
    const maxChars = Math.max(6, Math.floor(b.w / 11));
    if (b.type === "label") {
      addText(doc, g, wrapText(b.text, maxChars), cx, cy + 6, "lbl", 24, { room: b.w - 8 });
    } else if (b.type === "icon") {
      const lines = b.label ? wrapText(b.label, maxChars).slice(0, 1) : [];
      const size = Math.max(12, Math.min(56, b.h - (lines.length ? 34 : 8))); // nie negativ: sonst stünde das Symbol gespiegelt (Prüfung 5.12.2026 nachmittags)
      addIcon(doc, g, b.icon, cx, cy - (lines.length ? 14 : 0), size);
      if (lines.length) addText(doc, g, lines, cx, cy + size / 2 + 12, "lbl", 24, { room: b.w - 8 });
    } else {
      const rect = el(doc, "rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, class: "stroke", ...(b.type === "group" ? {} : { pathLength: 100 }) });
      g.appendChild(rect);
      if (b.type === "group") {
        const T = b.title;
        if (T.full && T.text !== T.full) { const tip = el(doc, "title", {}); tip.textContent = T.full; g.appendChild(tip); } // gekürzt oder ohne Platz: ganz im Tooltip
        if (T.text) {
          const t = addText(doc, g, [T.text], T.x, T.y, "lbl small", 22, { room: T.room, scale: TITLE_SCALE }); t.setAttribute("text-anchor", "start");
          if (T.variant === "T") t.classList.add("tab"); // Reiter auf der Linie: breiterer Halo unterbricht die Linie
        }
      } else {
        // Symbol: 30 px; ist der Kasten dafür zu niedrig (z. B. nach dem Rücken unter eine Beschriftung), kleiner, unter 16 px weggelassen (Teil 3, Chrome).
        const fitIcon = b.icon ? Math.min(30, b.h - wrapText(b.label, maxChars).length * 24 - (b.sub ? 18 : 0) - 8) : 0;
        const ICON = fitIcon >= 16 ? fitIcon : 0, icon = ICON ? b.icon : null;
        const shift = icon ? (ICON + 4) / 2 : 0;
        const roomFor = (n) => b.h - (icon ? ICON + 4 : 0) - n * 24 - 12;
        let lines = wrapText(b.label, maxChars);
        let sub = b.sub ? subLines(b.sub, b.w, roomFor(lines.length), maxChars + 4) : null;
        // Kürzt der Platz die Unterzeile, rückt eine zweizeilige Beschriftung auf eine (kleiner gesetzte) Zeile, wenn sie dort noch gut lesbar ist.
        const cut = (x) => x && x.lines.length === 1 && wrapText(b.sub, maxChars + 4).length > 1; // zwei Zeilen hätten mehr gezeigt
        if (cut(sub) && lines.length === 2 && fitFactor(estWidth(b.label), b.w - 16) >= 0.7) { lines = [String(b.label).trim()]; sub = subLines(b.sub, b.w, roomFor(1), maxChars + 4); }
        // Immer noch gekürzt: kompakt setzen (kleineres Symbol, Beschriftung auf einer Zeile, Unterzeile kleiner und bis zu drei Zeilen), damit der ganze Text dasteht.
        const tiny = sub && /…$/.test(sub.lines[sub.lines.length - 1]) ? wrapLines(b.sub, Math.floor((b.w - 16) / 6.2), 3) : null;
        const one = fitFactor(estWidth(b.label), b.w - 16) >= 0.6 ? [String(b.label).trim()] : lines, IC = b.icon ? 22 : 0, LH = 15;
        const h = tiny ? (IC ? IC + 4 : 0) + one.length * 22 + 4 + tiny.length * LH : Infinity, y0 = b.y + (b.h - h) / 2;
        if (tiny && !/…$/.test(tiny[tiny.length - 1]) && h <= b.h - 8) { // nur, wenn alles im Kasten bleibt
          if (/…$/.test(one[one.length - 1])) { const tip = el(doc, "title", {}); tip.textContent = String(b.label); g.appendChild(tip); }
          if (IC) addIcon(doc, g, b.icon, cx, y0 + IC / 2, IC);
          const base = y0 + (IC ? IC + 4 : 0) + 17;
          addText(doc, g, one, cx, base, "lbl", 22, { room: b.w - 16 });
          addText(doc, g, tiny, cx, base + (one.length - 1) * 22 + 4 + LH, "sub tiny", LH, { room: b.w - 12, scale: 14 / 24 }).setAttribute("data-lh", String(LH));
          if (b.role) addRoleMark(doc, g, b);
          svg.appendChild(g); continue;
        }
        const cutSub = sub && /…$/.test(sub.lines[sub.lines.length - 1]), cutLabel = /…$/.test(lines[lines.length - 1]);
        if (cutSub || cutLabel) { const tip = el(doc, "title", {}); tip.textContent = b.sub && cutSub ? `${b.label} – ${b.sub}` : String(b.label); g.appendChild(tip); } // was gekürzt bleibt, steht ganz im Tooltip
        const top = cy + 6 - (lines.length - 1) * 12 - (sub ? 10 * sub.lines.length : 0) + shift;
        if (icon) addIcon(doc, g, icon, cx, top - 22 - ICON / 2, ICON);
        addText(doc, g, lines, cx, top, "lbl", 24, { room: b.w - 16 });
        if (sub) addText(doc, g, sub.lines, cx, top + lines.length * 24 - (sub.lines.length > 1 ? 2 : 0), sub.cls, 18, { room: b.w - 16, scale: (sub.cls.includes("tight") ? 15 : 18) / 24 }); // zwei Zeilen etwas enger: Abstand zum Rand
      }
    }
    if (b.role) addRoleMark(doc, g, b);
    svg.appendChild(g);
  }
  for (const [g, lg] of arrowLabels) {
    const sync = () => { lg.setAttribute("class", `${g.getAttribute("class") ?? ""} el-arrow-label`); const st = g.getAttribute("style"); if (st) lg.setAttribute("style", st); else lg.removeAttribute("style"); };
    sync(); svg.appendChild(lg);
    const MO = doc.defaultView?.MutationObserver;
    if (MO) new MO(sync).observe(g, { attributes: true, attributeFilter: ["class", "style"] });
  }
  // Nur im Browser (document.fonts gibt es dort): gleich messen und nochmals, sobald die Schrift geladen ist.
  if (doc.fonts?.ready) { fitLabels(svg); doc.fonts.ready.then(() => { if (svg.isConnected) fitLabels(svg); }).catch(() => {}); }
}

const byId = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
// Element zu einem Ziel auf der Tafel, auch für die Ebene der Pfeilbeschriftungen (data-of).
export const elIdOf = (target) => { const n = target?.closest?.("[data-el], [data-of]"); return n ? n.getAttribute("data-el") ?? n.getAttribute("data-of") : null; };

// Schmale Fenster (Prüfung 10): Die Tafel ist dort breiter als ihr Rahmen. Das besprochene Element kommt in die Mitte, ohne Gleiten.
export function keepVisible(svg, target) {
  const wrap = svg?.parentNode;
  if (!target || !wrap || svg.classList?.contains("zoomed") || !(wrap.scrollWidth > wrap.clientWidth + 1)) return; // hineingezoomt ist der Rahmen fest
  const r = target.getBoundingClientRect?.(), w = wrap.getBoundingClientRect?.();
  if (!r || !w || !r.width) return;
  wrap.scrollLeft = Math.max(0, wrap.scrollLeft + (r.left + r.width / 2) - (w.left + w.width / 2));
}

// Folgt dem wandernden Punkt Bild für Bild (rund 0,7 s, so lange wie seine Fahrt): liegt er nahe am Rand oder ausserhalb, rollt der Rahmen nach,
// höchstens 40 px je Bild (kein Sprung, kein «smooth»-Rollen des Browsers, Prüfung 10).
// Wie beim Folgen der Kreide (narrate.js, Nachprüfung 13): wer von Hand rollt, behält den Rahmen (Nachprüfung 15). Anders als dort auch in der Pause:
// «Ablauf abspielen» läuft oft gerade in der Pause, und der Punkt soll zu sehen sein.
function followDot(svg, dot, my, follow = { mine: null, off: false }) {
  const wrap = svg?.parentNode, win = svg.ownerDocument.defaultView;
  if (follow.off || !wrap || !win?.requestAnimationFrame || svg.classList?.contains("zoomed") || !(wrap.scrollWidth > wrap.clientWidth + 1)) return;
  const until = Date.now() + 700;
  const step = () => {
    if (flowRuns.get(svg) !== my || !dot.isConnected || Date.now() > until || follow.off) return;
    if (follow.mine !== null && Math.abs(wrap.scrollLeft - follow.mine) > 1) { follow.off = true; return; } // von Hand gerollt
    const d = dot.getBoundingClientRect(), w = wrap.getBoundingClientRect(), x = d.left + d.width / 2, pad = Math.min(60, w.width / 5);
    const by = x < w.left + pad ? x - (w.left + pad) : x > w.right - pad ? x - (w.right - pad) : 0;
    if (by) wrap.scrollLeft += Math.max(-40, Math.min(40, by)); // höchstens 40 px je Bild: kein Sprung, auch wenn der Punkt weit weg erscheint
    follow.mine = wrap.scrollLeft;
    win.requestAnimationFrame(step);
  };
  win.requestAnimationFrame(step);
}

// Zeigt mit dem Kreide-Zeiger auf ein Element und hebt es hervor. null oder unbekannt: aufräumen.
// scroll false: der Aufrufer rückt das Ziel selbst ins Bild (keepVisible), nachdem er die Dauer der Fahrt gesetzt hat.
// keepVisible liest das Layout; der Browser berechnet dabei den Stil und startete die Fahrt sonst mit der alten Dauer (Prüfung 13).
export function pointAt(svg, id, { scroll = true } = {}) {
  const doc = svg.ownerDocument;
  for (const n of svg.querySelectorAll(".focus")) n.classList.remove("focus");
  let ptr = svg.querySelector("g.pointer");
  const target = id ? byId(svg, id) : null;
  if (!target || target.classList.contains("hidden") || target.classList.contains("gone")) { if (ptr) ptr.classList.add("hidden"); return; } // nie auf etwas zeigen, das noch nicht dasteht
  if (!ptr) {
    ptr = el(doc, "g", { class: "pointer hidden", "aria-hidden": "true" });
    ptr.appendChild(el(doc, "path", { d: "M0 0 L26 26 M0 0 L13 2 M0 0 L2 13" }));
  }
  // Nur einhängen, wenn er fehlt: ein erneutes Einhängen verwirft im Browser den alten Stil, die Kreide spränge dann, statt zu fahren.
  if (ptr.parentNode !== svg) svg.appendChild(ptr);
  target.classList.add("focus");
  ptr.setAttribute("transform", `translate(${target.getAttribute("data-tx")} ${target.getAttribute("data-ty")})`);
  ptr.style.transform = `translate(${target.getAttribute("data-tx")}px, ${target.getAttribute("data-ty")}px)`; // CSS-Variante, damit die Bewegung weich läuft
  ptr.classList.remove("hidden");
  if (scroll) keepVisible(svg, target);
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Lässt einen Punkt die Stationen der Reihe nach besuchen. "done" oder "stopped".
// Hält einen laufenden Ablauf an und räumt Punkt und Hervorhebung weg.
export function stopFlow(svg) { bump(svg); for (const n of svg.querySelectorAll(".flowdot")) n.remove(); for (const n of svg.querySelectorAll(".station")) n.classList.remove("station"); }
// Zeitregler (Ideen-Paket 3): den Punkt von Hand an Station k setzen, ohne Bewegung (ein laufender Ablauf hält an). k < 0: aufräumen.
export function placeFlow(svg, ids, k) {
  stopFlow(svg);
  const list = Array.isArray(ids) ? ids : [], target = k >= 0 ? byId(svg, list[k]) : null;
  if (!target) return false;
  target.classList.add("station");
  const dot = el(svg.ownerDocument, "circle", { class: "flowdot still", r: 10, cx: 0, cy: 0, "aria-hidden": "true" });
  dot.style.transform = `translate(${target.getAttribute("data-cx")}px, ${target.getAttribute("data-cy")}px)`;
  svg.appendChild(dot);
  return true;
}
export async function playFlow(svg, ids, { wait = () => pause(750) } = {}) {
  const doc = svg.ownerDocument;
  const my = bump(svg);
  // «Ruhige Darstellung», Schalter «Datenfluss auf Pfeilen» aus oder «Bewegung reduzieren» im System: kein wandernder Punkt, kein Wechsel der Hervorhebung.
  if (doc.documentElement?.classList.contains("calm") || doc.documentElement?.classList.contains("no-anim-flow") || svg.getAttribute("data-narr") === "calm" || doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return "done";
  for (const n of svg.querySelectorAll(".flowdot")) n.remove();
  const clear = () => { for (const n of svg.querySelectorAll(".station")) n.classList.remove("station"); };
  const dot = el(doc, "circle", { class: "flowdot", r: 10, cx: 0, cy: 0, "aria-hidden": "true" });
  let placed = false;
  const follow = { mine: null, off: false }; // off: von Hand gerollt – für den Rest dieses Ablaufs folgt der Rahmen nicht mehr
  for (const id of Array.isArray(ids) ? ids : []) {
    const target = byId(svg, id);
    if (!target) continue;
    if (!placed) { svg.appendChild(dot); placed = true; }
    clear(); target.classList.add("station");
    followDot(svg, dot, my, follow); // schmale Fenster: der Rahmen folgt dem Punkt wie der Kreide (Prüfung 15; bisher lief er ausserhalb)
    dot.style.transform = `translate(${target.getAttribute("data-cx")}px, ${target.getAttribute("data-cy")}px)`;
    await wait();
    if (flowRuns.get(svg) !== my) { dot.remove(); return "stopped"; }
  }
  dot.remove(); clear();
  return "done";
}

function each(svg, ids, fn) {
  for (const node of svg.querySelectorAll("[data-el]")) {
    if (ids === null || ids.includes(node.getAttribute("data-el"))) fn(node);
  }
}

export function reveal(svg, ids) {
  each(svg, Array.isArray(ids) ? ids : [], (n) => { n.classList.remove("hidden", "gone"); n.classList.add("draw"); });
}
// Zeigt Elemente sofort, ohne Zeichen-Animation (was schon an der Tafel stand).
export function revealQuiet(svg, ids) {
  each(svg, Array.isArray(ids) ? ids : [], (n) => { n.classList.remove("hidden", "gone"); });
}
export function revealAll(svg) {
  each(svg, null, (n) => { n.classList.remove("hidden"); });
}
export function highlight(svg, ids) {
  each(svg, null, (n) => n.classList.remove("lit"));
  each(svg, Array.isArray(ids) ? ids : [], (n) => n.classList.add("lit"));
}
