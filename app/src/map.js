// Wissenslandkarte: Lektionen als Netz. Gespeicherte Positionen haben Vorrang.
import { isResearched, isVerifiedDoc } from "./schema.js";
import { stepCount, seenSteps } from "./step-count.js";
import { checkMark, researchedText } from "./cross-live.js";
export const MAP = { w: 960, h: 560, minH: 320, nodeW: 180, nodeH: 56, gapX: 24, gapY: 18, margin: 120 };
const NS = "http://www.w3.org/2000/svg";
// Die Karte wächst nach rechts und unten mit; nur der linke und obere Rand ist fest.
const clampX = (x) => Math.max(0, Math.round(x));
const clampY = (y) => Math.max(0, Math.round(y));
const hits = (a, b) => Math.abs(a.x - b.x) < MAP.nodeW + MAP.gapX / 2 && Math.abs(a.y - b.y) < MAP.nodeH + MAP.gapY / 2;

function tree(lessons, edges) {
  const list = [...(lessons ?? [])].sort((a, b) => String(a.title).localeCompare(String(b.title), "de") || String(a.id).localeCompare(String(b.id)));
  const ids = new Set(list.map((l) => l.id));
  const links = [...(edges ?? [])].filter((e) => ids.has(e.from) && ids.has(e.to) && e.from !== e.to)
    .sort((a, b) => (a.from + a.to).localeCompare(b.from + b.to));
  const parentOf = new Map();
  for (const e of links) if (!parentOf.has(e.to)) parentOf.set(e.to, e.from);
  // Zyklen brechen: wer über die Elternkette wieder bei sich landet, wird Wurzel
  for (const l of list) {
    const seen = new Set([l.id]);
    let p = parentOf.get(l.id);
    let loop = false;
    while (p) { if (seen.has(p)) { loop = true; break; } seen.add(p); p = parentOf.get(p); }
    if (!loop) continue;
    // Die Glieder des Kreises, von l aus rückwärts.
    const ring = [l.id];
    for (let q = parentOf.get(l.id), n = 0; q && q !== l.id && n < list.length; q = parentOf.get(q), n++) ring.push(q);
    if (parentOf.get(ring.at(-1)) !== l.id) continue; // l hängt nur unter einem Kreis: der wird bei seinen eigenen Gliedern gelöst, l behält sein Elternthema
    const inRing = new Set(ring);
    // Führt von ausserhalb eine Verbindung in den Kreis, wird dort geschnitten: Der Kreis hängt dann unter jenem Thema statt als eigenes Hauptthema zu erscheinen.
    const below = (id) => { for (let q = id, n = 0; q && n < list.length + 1; q = parentOf.get(q), n++) if (inRing.has(q)) return true; return false; };
    const entry = links.find((e) => inRing.has(e.to) && !below(e.from));
    if (entry) parentOf.set(entry.to, entry.from); else parentOf.delete(l.id);
  }
  return { list, links, parentOf };
}

// Baum für die Liste nach Thema: dieselbe Zuordnung wie auf der Karte. Jede Lektion steht genau einmal (children);
// erwähnt ein weiteres Thema sie auch, steht sie dort als Verweis (refs, mit home = ihr Elternthema oder null für ein Hauptthema).
export function topicTree(lessons, edges) {
  const { list, links, parentOf } = tree(lessons, edges);
  const node = new Map(list.map((l) => [l.id, { lesson: l, children: [], refs: [] }]));
  for (const l of list) { const p = parentOf.get(l.id); if (p) node.get(p).children.push(node.get(l.id)); }
  const seen = new Set();
  const above = (id) => { const up = new Set(); for (let p = parentOf.get(id); p && !up.has(p); p = parentOf.get(p)) up.add(p); return up; };
  for (const e of links) {
    if (seen.has(e.from + "\u0000" + e.to) || above(e.from).has(e.to) || parentOf.get(e.to) === e.from) continue; // kein Verweis auf das eigene Kind oder einen Vorfahren
    seen.add(e.from + "\u0000" + e.to);
    node.get(e.from).refs.push({ lesson: node.get(e.to).lesson, home: node.get(parentOf.get(e.to))?.lesson ?? null });
  }
  return list.filter((l) => !parentOf.has(l.id)).map((l) => node.get(l.id));
}

// Verwandtschaft zweier Bäume für «Aufräumen»: gemeinsame Wörter in Titel, Thema, Begriffen und Tipps (Jaccard)
// plus je eine Verbindung, die von einem Baum in den anderen führt. Ohne Claude, deterministisch.
const STOP = new Set("und oder der die das den dem des ein eine einen einem wie was wer mit für von zum zur bei auf aus im in ist sind man the and for with how what you your from into über unter nach mehr kann soll".split(" "));
const wordsOf = (l) => new Set([l.title, l.topic, ...(Array.isArray(l.terms) ? l.terms.map((t) => t?.term) : []), ...(Array.isArray(l.next) ? l.next.map((t) => t?.topic) : [])]
  .flatMap((s) => String(s ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u)).filter((w) => w.length >= 3 && !STOP.has(w)));
function relatedOrder(roots, members, byId, links) {
  const words = new Map(roots.map((r) => [r, new Set([...members.get(r)].flatMap((id) => [...wordsOf(byId.get(id))]))]));
  const home = new Map(); for (const r of roots) for (const id of members.get(r)) home.set(id, r);
  // Einmal vorberechnet: Verbindungen je Baumpaar und Bewertung je Paar (sonst wird es bei vielen Themen langsam).
  const pair = (a, b) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);
  const linkCount = new Map();
  for (const e of links) { const a = home.get(e.from), b = home.get(e.to); if (a && b && a !== b) linkCount.set(pair(a, b), (linkCount.get(pair(a, b)) ?? 0) + 1); }
  const memo = new Map();
  const score = (a, b) => {
    const key = pair(a, b);
    if (memo.has(key)) return memo.get(key);
    const A = words.get(a), B = words.get(b);
    let common = 0; for (const w of A) if (B.has(w)) common++;
    const union = A.size + B.size - common;
    const v = (linkCount.get(key) ?? 0) + (union ? common / union : 0);
    memo.set(key, v); return v;
  };
  const best = new Map(); // je übriges Thema: beste Bewertung gegen alle schon gesetzten (laufend nachgeführt)
  const left = roots.slice(1), order = roots.length ? [roots[0]] : [];
  for (const r of left) best.set(r, order.length ? score(order[0], r) : 0);
  while (left.length) {
    const last = order.at(-1);
    let pick = -1, pickScore = 0;
    left.forEach((r, i) => { const v = score(last, r); if (v > pickScore) { pickScore = v; pick = i; } });
    if (pick < 0) left.forEach((r, i) => { const v = best.get(r); if (v > pickScore) { pickScore = v; pick = i; } });
    const [next] = left.splice(pick < 0 ? 0 : pick, 1);
    order.push(next);
    for (const r of left) best.set(r, Math.max(best.get(r), score(next, r)));
  }
  return order;
}

// «Aufräumen»: alle Punkte neu als Bäume anordnen, Kinder unter den Eltern, nichts überlappt.
export function tidyPositions(lessons, edges) {
  const { list, links, parentOf } = tree(lessons, edges);
  const kids = new Map(list.map((l) => [l.id, []]));
  for (const l of list) { const p = parentOf.get(l.id); if (p) kids.get(p).push(l.id); }
  const slotW = MAP.nodeW + MAP.gapX, rowH = MAP.nodeH + 64, perRow = 4; // vier Spalten passen ohne Querscrollen in die Grundbreite
  const pos = {};
  let x0 = 0, y0 = 20, rowDepth = 0;
  const widthOf = (id) => Math.max(1, kids.get(id).reduce((n, k) => n + widthOf(k), 0));
  const depthOf = (id) => 1 + Math.max(0, ...kids.get(id).map(depthOf));
  const put = (id, left, depth) => {
    const w = widthOf(id);
    pos[id] = { x: Math.round(20 + (left + (w - 1) / 2) * slotW), y: Math.round(y0 + depth * rowH) };
    let at = left;
    for (const k of kids.get(id)) { put(k, at, depth + 1); at += widthOf(k); }
  };
  const byId = new Map(list.map((l) => [l.id, l]));
  const members = new Map();
  const collect = (r, id) => { members.get(r).add(id); for (const k of kids.get(id)) collect(r, k); };
  const rootIds = list.filter((l) => !parentOf.has(l.id)).map((l) => l.id);
  for (const r of rootIds) { members.set(r, new Set()); collect(r, r); }
  for (const id of relatedOrder(rootIds, members, byId, links)) {
    const root = { id };
    const w = widthOf(root.id);
    if (x0 > 0 && x0 + w > perRow) { x0 = 0; y0 += rowDepth * rowH + 30; rowDepth = 0; }
    put(root.id, x0, 0);
    x0 += w; rowDepth = Math.max(rowDepth, depthOf(root.id));
  }
  return pos;
}

export function layoutMap(lessons, edges, positions = {}, progress = {}) {
  const { list, links, parentOf } = tree(lessons, edges);
  const pos = new Map();
  // Ein neuer Punkt weicht aus, bis er keinen anderen mehr berührt: zuerst nach unten, dann eine Spalte weiter.
  // Belegte Plätze in einem Raster (Prüfung 5, L4): eine Zelle ist so gross wie der Abstand, ab dem sich zwei Punkte nicht mehr berühren –
  // ein neuer Punkt wird nur gegen die Punkte seiner und der acht Nachbarzellen geprüft statt gegen alle. Das Ergebnis ist dasselbe.
  const CW = MAP.nodeW + MAP.gapX / 2, CH = MAP.nodeH + MAP.gapY / 2, grid = new Map();
  const put = (id, p) => { pos.set(id, p); const k = `${Math.floor(p.x / CW)},${Math.floor(p.y / CH)}`, cell = grid.get(k); if (cell) cell.push(p); else grid.set(k, [p]); };
  const taken = (p) => { const cx = Math.floor(p.x / CW), cy = Math.floor(p.y / CH); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (grid.get(`${cx + i},${cy + j}`)?.some((q) => hits(p, q))) return true; return false; };
  const place = (id, x, y) => {
    let p = { x: clampX(x), y: clampY(y) };
    const startY = p.y;
    for (let tries = 0; tries < 400 && taken(p); tries++) {
      p = { x: p.x, y: p.y + MAP.nodeH + MAP.gapY };
      if (p.y > startY + 6 * (MAP.nodeH + MAP.gapY)) p = { x: p.x + MAP.nodeW + MAP.gapX, y: startY };
    }
    put(id, p);
  };
  for (const l of list) { const p = positions[l.id]; if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) put(l.id, { x: clampX(p.x), y: clampY(p.y) }); }
  const kids = new Map(); // Geschwister je Elternthema, in der Reihenfolge der Liste (einmal gerechnet statt je Punkt)
  for (const l of list) { const up = parentOf.get(l.id); if (up !== undefined) { const row = kids.get(up); if (row) row.push(l.id); else kids.set(up, [l.id]); } }
  const roots = list.filter((l) => !parentOf.has(l.id));
  const cols = Math.max(1, Math.min(3, roots.length));
  roots.forEach((l, i) => {
    if (pos.has(l.id)) return;
    const col = i % cols, row = Math.floor(i / cols);
    place(l.id, (MAP.w / cols) * (col + 0.5) - MAP.nodeW / 2, 50 + row * 240);
  });
  let pendingNodes = list.filter((l) => !pos.has(l.id)), guard = 0;
  while (pendingNodes.length && guard++ < 50) {
    for (const l of pendingNodes) {
      const parent = pos.get(parentOf.get(l.id));
      if (!parent) continue;
      const siblings = kids.get(parentOf.get(l.id)) ?? [];
      const k = siblings.indexOf(l.id), n = siblings.length;
      const angle = Math.PI * (0.15 + (0.7 * (k + 0.5)) / n);
      place(l.id, parent.x + Math.cos(angle) * 250, parent.y + Math.sin(angle) * 130);
    }
    pendingNodes = list.filter((l) => !pos.has(l.id));
  }
  for (const l of pendingNodes) place(l.id, 20, 20);
  // Fortschritt: Anteil der gesehenen Schritte (nur Schritte, die es noch gibt)
  const seenOf = (l) => ({ steps: stepCount(l), seen: seenSteps(l, progress[l.id]?.seen) }); // gezählt wie in der Lektion (step-count.js, Prüfung 8)
  const nodes = list.map((l) => { const { steps, seen } = seenOf(l), checkText = researchedText(l); return { check: checkMark(l, checkText), checkText, id: l.id, title: String(l.title ?? ""), status: isResearched(l) || isVerifiedDoc(l) ? "researched" : "quick", own: l.sourceType === "document", verified: isVerifiedDoc(l), old: Array.isArray(l.outdated) ? Math.min(12, l.outdated.filter((x) => x?.hidden !== true).length) : 0, /* ausgeblendete zählen nicht (wie Schrittliste und Spickzettel) */ /* geprüfte Unterlage: gelber Rahmen, «N veraltet» (3.12.2026) */ web: l.sourceType === "website", steps, seen, progress: steps ? seen / steps : 0, ...pos.get(l.id) }; });
  const center = (id) => { const p = pos.get(id); return { x: p.x + MAP.nodeW / 2, y: p.y + MAP.nodeH / 2 }; };
  // Grundgrösse, solange alles hineinpasst; sonst so gross wie nötig, mit Rand zum Weiterbauen.
  const right = Math.max(0, ...nodes.map((n) => n.x + MAP.nodeW)), bottom = Math.max(0, ...nodes.map((n) => n.y + MAP.nodeH));
  const w = right <= MAP.w ? MAP.w : right + MAP.margin, h = Math.max(MAP.minH, bottom + MAP.margin); // so hoch wie nötig: mit wenigen Lektionen bleibt die Tafel niedrig
  return { nodes, links: links.map((e) => { const a = center(e.from), b = center(e.to); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, from: e.from, to: e.to }; }), w, h };
}

// Titel auf höchstens zwei Zeilen; was nicht passt, endet mit «…».
const LINE = 20;
export function titleLines(title) {
  const words = String(title ?? "").trim().split(/\s+/).filter(Boolean);
  const rows = [""];
  for (const w of words) {
    const cur = rows[rows.length - 1];
    if (!cur) rows[rows.length - 1] = w;
    else if ((cur + " " + w).length <= LINE) rows[rows.length - 1] = cur + " " + w;
    else if (rows.length < 2) rows.push(w);
    else { rows[1] = cur + " " + w; break; }
  }
  const cut = (r, more) => (r.length > LINE || more ? r.slice(0, LINE - 1).trimEnd() + "…" : r);
  const used = rows.join(" ").length;
  const more = used < words.join(" ").length;
  return rows.map((r, i) => (i === rows.length - 1 ? cut(r, more) : cut(r, false)));
}

// onDelete(id, title): gibt es ihn, hat jede Lektion einen Papierkorb (sichtbar beim Überfahren, bei Fokus oder nach langem Drücken) und Entf/Rücktaste löscht.
// Gleiche Daten wie beim letzten Zeichnen (Punkte, Linien, Löschknöpfe, Verblassen, salt z. B. die Sprache): die Punkte bleiben stehen,
// nur die Handler werden ersetzt. Bei 300 Lektionen spart das beim Zurückkehren zur Tafel den Neubau (Prüfung 12, C-14). Liefert true, wenn neu gebaut.
const drawn = new WeakMap(); // svg → { key, on }
export function renderMap(svg, layout, { onOpen = () => {}, onMove = () => {}, onDelete = null, fade = null, salt = "" } = {}) {
  const key = JSON.stringify([layout, !!onDelete, fade ? [...fade] : null, salt]), was = drawn.get(svg);
  if (was && was.key === key && svg.firstChild) { Object.assign(was.on, { onOpen, onMove, onDelete }); return false; }
  const on = { onOpen, onMove, onDelete }, mine = { key, on }; drawn.set(svg, mine);
  const doc = svg.ownerDocument;
  const mk = (name, attrs = {}) => { const n = doc.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const W = layout.w ?? MAP.w, H = layout.h ?? MAP.h;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const inX = (x) => Math.max(0, Math.min(W - MAP.nodeW, Math.round(x))), inY = (y) => Math.max(0, Math.min(H - MAP.nodeH, Math.round(y)));
  const lineEls = layout.links.map((l) => { const n = mk("line", l); svg.appendChild(n); return { n, l }; });
  for (const node of layout.nodes) {
    const fd = fade?.get?.(node.id); // «Verblassende Kreide»: Stufe 1 und 2 blasser, dazu ein Text (nie nur die Helligkeit)
    const g = mk("g", { class: `node ${node.status}${node.own ? " own" : ""}${fd?.level ? ` fade-${fd.level}` : ""}`, "data-id": node.id, tabindex: 0, role: "button", transform: `translate(${node.x} ${node.y})` });
    g.setAttribute("aria-label", node.verified ? `${node.title} – eigene Unterlage – recherchiert${node.old ? `, ${node.old} veraltet` : ""}` : `${node.title}${node.own ? " – eigene Unterlage" : node.web ? " – aus Website" : ""} – ${node.status === "researched" ? node.checkText.replace("R", "r") : "Schnellversion"}`);
    if (fd?.level) g.setAttribute("aria-label", `${g.getAttribute("aria-label")} – ${fd.label}`);
    g.appendChild(mk("rect", { width: MAP.nodeW, height: MAP.nodeH, rx: 10 }));
    if (node.progress > 0) { // schmaler Balken unten im Punkt: so viel ist schon gesehen
      g.setAttribute("aria-label", `${g.getAttribute("aria-label")} – ${node.seen} von ${node.steps} Schritten gesehen`);
      const x0 = node.own ? 24 : 10; // neben dem Dokument-Symbol unten links
      g.appendChild(mk("rect", { class: "bar", x: x0, y: MAP.nodeH - 9, width: Math.round((MAP.nodeW - 10 - x0) * node.progress), height: 4, rx: 2, "aria-hidden": "true" }));
    }
    const tip = mk("title", { translate: "no" }); tip.textContent = node.title; g.appendChild(tip); // voller Titel beim Überfahren
    const rows = titleLines(node.title);
    const t = mk("text", { x: MAP.nodeW / 2, y: MAP.nodeH / 2 + 7 - (rows.length - 1) * 10, "text-anchor": "middle", translate: "no" });
    rows.forEach((row, k) => { const ts = mk("tspan", { x: MAP.nodeW / 2, dy: k ? 20 : 0 }); ts.textContent = row; t.appendChild(ts); });
    g.appendChild(t);
    if (node.steps > 0 && node.seen >= node.steps) { // Häkchen oben rechts: fertig (alle Schritte gesehen); «recherchiert» zeigt der durchgezogene Rahmen
      const mark = mk("g", { class: "mark", transform: `translate(${MAP.nodeW - 6} 6)`, "aria-hidden": "true" });
      mark.appendChild(mk("circle", { r: 11 }));
      mark.appendChild(mk("path", { d: "M-5 0.5 L-1.5 4 L5.5 -3.5" }));
      g.appendChild(mark);
    }
    if (node.own) { // Dokument-Symbol unten links: die Lektion stammt aus einer eigenen Unterlage (PDF, Text, Bilder)
      const om = mk("g", { class: "own-mark", transform: `translate(2 ${MAP.nodeH - 2})`, "aria-hidden": "true" }); // halb über die Ecke nach aussen: berührt auch zweizeilige Titel nicht (Prüfung 10)
      om.appendChild(mk("circle", { r: 10 }));
      om.appendChild(mk("path", { d: "M-3.6 -5.2h4.4l2.8 2.8v7.6h-7.2z M0.8 -5.2v2.8h2.8" }));
      g.appendChild(om);
      if (node.verified && node.old) { // unter dem Punkt neben dem Blatt-Symbol: berührt weder zweizeilige Titel noch den Fortschrittsbalken (Messung in Chrome, 3.12.2026)
        const t = mk("g", { class: "old-mark", transform: `translate(14 ${MAP.nodeH + 1})`, "aria-hidden": "true" }), label = `${node.old} veraltet`;
        t.appendChild(mk("rect", { width: 10 + label.length * 6.2, height: 15, rx: 7 })); const tx = mk("text", { x: 5, y: 11, style: "font-size: 11px" }); /* fest: die Design-Regel für Kartentitel gilt hier nicht */ tx.textContent = label; t.appendChild(tx); g.appendChild(t);
      }
    }
    if (node.check) { // Aussagen ohne Gegenprüfung: Schild unter dem Punkt links (Entscheid Guy, 24.12.2026)
      const m = mk("g", { class: "check-mark", transform: `translate(4 ${MAP.nodeH + 1})`, "aria-hidden": "true" });
      const w = 14 + node.check.length * 5.6; m.appendChild(mk("rect", { width: w, height: 15, rx: 7 }));
      const tx = mk("text", { x: w / 2, y: 11, "text-anchor": "middle", style: "font-size: 11px" });
      tx.textContent = node.check; m.appendChild(tx); g.appendChild(m);
    }
    if (fd?.level) { // unter dem Punkt rechts: «Verblasst» / «Fast weg»
      const fm = mk("g", { class: "fade-mark", transform: `translate(${MAP.nodeW - 4} ${MAP.nodeH + 12})`, "aria-hidden": "true" });
      const ft = mk("text", { "text-anchor": "end", style: "font-size: 12px" }); /* fest: die Design-Regel für Kartentitel gilt hier nicht */ ft.textContent = fd.label; fm.appendChild(ft); g.appendChild(fm);
    }
    let drag = null, moved = false, hold = null, held = false;
    if (onDelete) { // Papierkorb oben links (oben rechts steht das Häkchen «fertig»)
      const trash = mk("g", { class: "trash", transform: "translate(6 6)", "aria-hidden": "true" });
      const tt = mk("title"); tt.textContent = "Lektion löschen"; trash.appendChild(tt);
      g.setAttribute("aria-keyshortcuts", "Delete");
      trash.appendChild(mk("circle", { r: 12 })); trash.appendChild(mk("path", { d: "M-5 -4h10M-2 -4v-2h4v2M-4 -4l1 9h6l1 -9" }));
      trash.addEventListener("pointerdown", (ev) => ev.stopPropagation()); // kein Ziehen, kein Öffnen
      trash.addEventListener("click", (ev) => { ev.stopPropagation(); on.onDelete?.(node.id, node.title); });
      g.appendChild(trash);
    }
    const toSvg = (ev) => { const r = svg.getBoundingClientRect(); const s = r.width ? W / r.width : 1; return { x: (ev.clientX - r.left) * s, y: (ev.clientY - r.top) * s }; };
    g.addEventListener("pointerdown", (ev) => { const p = toSvg(ev); drag = { dx: p.x - node.x, dy: p.y - node.y, sx: p.x, sy: p.y }; moved = false; g.setPointerCapture?.(ev.pointerId);
      // Langes Drücken (Touch): der Papierkorb bleibt stehen, die Lektion öffnet dabei nicht.
      held = false; clearTimeout(hold); for (const o of svg.querySelectorAll(".show-trash")) if (o !== g) o.classList.remove("show-trash"); // nur ein Papierkorb steht
      if (onDelete && (ev.pointerType === "touch" || ev.pointerType === "pen")) hold = setTimeout(() => { if (!moved) { held = true; g.classList.add("show-trash"); } }, 550); });
    g.addEventListener("pointermove", (ev) => {
      if (!drag) return;
      const p = toSvg(ev);
      if (!moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 5) return;
      moved = true; mine.key = null;
      node.x = inX(p.x - drag.dx); node.y = inY(p.y - drag.dy);
      g.setAttribute("transform", `translate(${node.x} ${node.y})`);
      for (const { n, l } of lineEls) {
        if (l.from === node.id) { n.setAttribute("x1", node.x + MAP.nodeW / 2); n.setAttribute("y1", node.y + MAP.nodeH / 2); }
        if (l.to === node.id) { n.setAttribute("x2", node.x + MAP.nodeW / 2); n.setAttribute("y2", node.y + MAP.nodeH / 2); }
      }
    });
    g.addEventListener("pointerup", () => { clearTimeout(hold); if (drag && moved) on.onMove(node.id, { x: node.x, y: node.y }); drag = null; });
    g.addEventListener("pointercancel", () => { clearTimeout(hold); drag = null; moved = false; }); // System hat das Ziehen abgebrochen (z. B. Geste): nichts speichern, nicht weiter folgen
    g.addEventListener("click", () => { if (moved) { moved = false; return; } if (held) { held = false; return; } on.onOpen(node.id); });
    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); on.onOpen(node.id); return; }
      const del = (ev.key === "Delete" || ev.key === "Backspace") && !ev.repeat && !ev.metaKey && !ev.ctrlKey && !ev.altKey && ev.target === g;
      if (onDelete && del) { ev.preventDefault(); on.onDelete(node.id, node.title); return; }
      const d = ev.shiftKey ? { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[ev.key] : null;
      if (!d) return; // Umschalt + Pfeiltasten verschieben den Knoten
      ev.preventDefault();
      node.x = inX(node.x + d[0]); node.y = inY(node.y + d[1]);
      g.setAttribute("transform", `translate(${node.x} ${node.y})`);
      for (const { n, l } of lineEls) {
        if (l.from === node.id) { n.setAttribute("x1", node.x + MAP.nodeW / 2); n.setAttribute("y1", node.y + MAP.nodeH / 2); }
        if (l.to === node.id) { n.setAttribute("x2", node.x + MAP.nodeW / 2); n.setAttribute("y2", node.y + MAP.nodeH / 2); }
      }
      mine.key = null; on.onMove(node.id, { x: node.x, y: node.y }); // verschoben: das nächste Zeichnen baut neu
    });
    svg.appendChild(g);
  }
  return true;
}
