// Wissenslandkarte: Lektionen als Netz. Gespeicherte Positionen haben Vorrang.
export const MAP = { w: 960, h: 560, nodeW: 180, nodeH: 46 };
const NS = "http://www.w3.org/2000/svg";
const clampX = (x) => Math.max(0, Math.min(MAP.w - MAP.nodeW, Math.round(x)));
const clampY = (y) => Math.max(0, Math.min(MAP.h - MAP.nodeH, Math.round(y)));

export function layoutMap(lessons, edges, positions = {}) {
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
    while (p) { if (seen.has(p)) { parentOf.delete(l.id); break; } seen.add(p); p = parentOf.get(p); }
  }
  const pos = new Map();
  const taken = new Set();
  const place = (id, x, y) => {
    let px = clampX(x), py = clampY(y), tries = 0;
    while (taken.has(px + ":" + py) && tries < 40) { py = clampY(py + MAP.nodeH + 14); if (taken.has(px + ":" + py)) px = clampX(px + 40); tries++; }
    taken.add(px + ":" + py); pos.set(id, { x: px, y: py });
  };
  for (const l of list) { const p = positions[l.id]; if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) { taken.add(clampX(p.x) + ":" + clampY(p.y)); pos.set(l.id, { x: clampX(p.x), y: clampY(p.y) }); } }
  const roots = list.filter((l) => !parentOf.has(l.id));
  const cols = Math.max(1, Math.min(3, roots.length));
  roots.forEach((l, i) => {
    if (pos.has(l.id)) return;
    const col = i % cols, row = Math.floor(i / cols);
    place(l.id, (MAP.w / cols) * (col + 0.5) - MAP.nodeW / 2, 60 + row * 230);
  });
  let pendingNodes = list.filter((l) => !pos.has(l.id)), guard = 0;
  while (pendingNodes.length && guard++ < 50) {
    for (const l of pendingNodes) {
      const parent = pos.get(parentOf.get(l.id));
      if (!parent) continue;
      const siblings = list.filter((s) => parentOf.get(s.id) === parentOf.get(l.id));
      const k = siblings.findIndex((s) => s.id === l.id), n = siblings.length;
      const angle = Math.PI * (0.15 + (0.7 * (k + 0.5)) / n);
      place(l.id, parent.x + Math.cos(angle) * 250, parent.y + Math.sin(angle) * 130);
    }
    pendingNodes = list.filter((l) => !pos.has(l.id));
  }
  for (const l of pendingNodes) place(l.id, 20, 20);
  const nodes = list.map((l) => ({ id: l.id, title: String(l.title ?? ""), status: l.status === "researched" ? "researched" : "quick", ...pos.get(l.id) }));
  const center = (id) => { const p = pos.get(id); return { x: p.x + MAP.nodeW / 2, y: p.y + MAP.nodeH / 2 }; };
  return { nodes, links: links.map((e) => { const a = center(e.from), b = center(e.to); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, from: e.from, to: e.to }; }) };
}

export function renderMap(svg, layout, { onOpen = () => {}, onMove = () => {} } = {}) {
  const doc = svg.ownerDocument;
  const mk = (name, attrs = {}) => { const n = doc.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  svg.setAttribute("viewBox", `0 0 ${MAP.w} ${MAP.h}`);
  const lineEls = layout.links.map((l) => { const n = mk("line", l); svg.appendChild(n); return { n, l }; });
  for (const node of layout.nodes) {
    const g = mk("g", { class: `node ${node.status}`, "data-id": node.id, tabindex: 0, role: "button", transform: `translate(${node.x} ${node.y})` });
    g.setAttribute("aria-label", `${node.title} – ${node.status === "researched" ? "recherchiert" : "Schnellversion"}`);
    g.appendChild(mk("rect", { width: MAP.nodeW, height: MAP.nodeH, rx: 10 }));
    const t = mk("text", { x: MAP.nodeW / 2, y: MAP.nodeH / 2 + 7, "text-anchor": "middle" });
    t.textContent = node.title.length > 22 ? node.title.slice(0, 21) + "…" : node.title;
    if (node.title.length > 22) { const tip = mk("title"); tip.textContent = node.title; g.appendChild(tip); }
    g.appendChild(t);
    let drag = null, moved = false;
    const toSvg = (ev) => { const r = svg.getBoundingClientRect(); const s = r.width ? MAP.w / r.width : 1; return { x: (ev.clientX - r.left) * s, y: (ev.clientY - r.top) * s }; };
    g.addEventListener("pointerdown", (ev) => { const p = toSvg(ev); drag = { dx: p.x - node.x, dy: p.y - node.y, sx: p.x, sy: p.y }; moved = false; g.setPointerCapture?.(ev.pointerId); });
    g.addEventListener("pointermove", (ev) => {
      if (!drag) return;
      const p = toSvg(ev);
      if (!moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 5) return;
      moved = true;
      node.x = clampX(p.x - drag.dx); node.y = clampY(p.y - drag.dy);
      g.setAttribute("transform", `translate(${node.x} ${node.y})`);
      for (const { n, l } of lineEls) {
        if (l.from === node.id) { n.setAttribute("x1", node.x + MAP.nodeW / 2); n.setAttribute("y1", node.y + MAP.nodeH / 2); }
        if (l.to === node.id) { n.setAttribute("x2", node.x + MAP.nodeW / 2); n.setAttribute("y2", node.y + MAP.nodeH / 2); }
      }
    });
    g.addEventListener("pointerup", () => { if (drag && moved) onMove(node.id, { x: node.x, y: node.y }); drag = null; });
    g.addEventListener("click", () => { if (moved) { moved = false; return; } onOpen(node.id); });
    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onOpen(node.id); return; }
      const d = ev.shiftKey ? { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[ev.key] : null;
      if (!d) return; // Umschalt + Pfeiltasten verschieben den Knoten
      ev.preventDefault();
      node.x = clampX(node.x + d[0]); node.y = clampY(node.y + d[1]);
      g.setAttribute("transform", `translate(${node.x} ${node.y})`);
      for (const { n, l } of lineEls) {
        if (l.from === node.id) { n.setAttribute("x1", node.x + MAP.nodeW / 2); n.setAttribute("y1", node.y + MAP.nodeH / 2); }
        if (l.to === node.id) { n.setAttribute("x2", node.x + MAP.nodeW / 2); n.setAttribute("y2", node.y + MAP.nodeH / 2); }
      }
      onMove(node.id, { x: node.x, y: node.y });
    });
    svg.appendChild(g);
  }
}
