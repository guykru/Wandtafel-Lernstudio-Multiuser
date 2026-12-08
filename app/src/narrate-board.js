// Erzählmodus an der Tafel: was zusätzlich zur Zeichnung entsteht.
// calm: der aktuelle Satz als Notiz beim Element (mit gestrichelter
// Linie), Klick oder Enter auf ein Element spricht seinen Satz nochmals. Alles ohne Bewegung; was sich in story bewegt,
// steht in narrate-motion.js.
import { BOARD, layoutScene, keepVisible, elIdOf, arrowPoint } from "./scene.js";
import { createMotion } from "./narrate-motion.js";

const NS = "http://www.w3.org/2000/svg";
const NOTE = { w: 380, size: 19, row: 25, pad: 14, gap: 26, margin: 8 };
// Passt die Notiz nirgends frei hin, wird sie schmaler und kleiner gesetzt (styles.css: .narr-text.s1, .s2).
const SIZES = [{ w: 380, size: 19, row: 25 }, { w: 300, size: 17, row: 22 }, { w: 240, size: 15, row: 20 }];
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
    return [b.id, { x: b.x, y: b.y, w: b.w, h: b.h, type: b.type, ...(b.title ? { title: b.title } : {}) }]; // Rahmen: wo seine Beschriftung steht (scene.js)
  }));
}

// Was die Notiz nicht verdecken soll: sichtbare Pfeile (als schmale Streifen) und ihre Beschriftungen.
export function arrowBoxes(elements) {
  const { arrows } = layoutScene({ elements });
  return new Map(arrows.map((a) => {
    // Gerade: ein Streifen; Bogen: kurze Streifen entlang der Kurve (ein grosser deckte den Kasten darunter mit ab)
    const strip = (p, q) => ({ x: Math.min(p.x, q.x) - 4, y: Math.min(p.y, q.y) - 4, w: Math.abs(q.x - p.x) + 8, h: Math.abs(q.y - p.y) + 8 });
    const n = a.qx === undefined ? 1 : 24, pts = Array.from({ length: n + 1 }, (_, i) => arrowPoint(a, i / n));
    const parts = pts.slice(1).map((q, i) => strip(pts[i], q));
    if (a.label) { const w = String(a.label).slice(0, 24).length * 9 + 12, x = a.anchor === "start" ? a.lx - 6 : a.anchor === "end" ? a.lx - w + 6 : a.lx - w / 2; parts.push({ x, y: a.ly - 22, w, h: 28 }); } // wo die Beschriftung wirklich steht (scene.js, Teil 3)
    return [a.id, parts];
  }));
}
const area = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
// Plätze für die Notiz: unter dem Element, sonst an den Rändern der Tafel (nächster zuerst). Immer auf der Tafel.
function spots(target, w, h) {
  const { margin: M, gap: G } = NOTE, W = BOARD.w, H = BOARD.h;
  const fit = (r) => ({ x: clamp(r.x, Math.min(M, Math.max(0, W - w)), Math.max(0, W - w - M)), y: clamp(r.y, Math.min(M, Math.max(0, H - h)), Math.max(0, H - h - M)), w, h });
  const cx = target.x + target.w / 2, cy = target.y + target.h / 2;
  const below = { x: cx - w / 2, y: target.y + target.h + G };
  const xs = [M, (W - w) / 2, W - w - M, cx - w / 2], ys = [M, H - h - M];
  const edges = [...xs.flatMap((x) => ys.map((y) => fit({ x, y }))), fit({ x: M, y: cy - h / 2 }), fit({ x: W - w - M, y: cy - h / 2 })]
    .sort((a, b) => Math.hypot(a.x + w / 2 - cx, a.y + h / 2 - cy) - Math.hypot(b.x + w / 2 - cx, b.y + h / 2 - cy));
  return [...(below.y + h <= H - M ? [fit(below)] : []), ...edges];
}
// Überdeckung eines Platzes: das Element selbst zählt am schwersten (die Notiz liegt nie darauf, solange es anders geht).
const cover = (r, target, others) => area(r, target) * 1000 + others.reduce((n, o) => n + area(r, o), 0);
// Platz für die Notiz: unter dem Element; ist dort kein Platz, der nächste freie Rand; ist keiner frei, der mit der kleinsten Überdeckung.
export function placeNote(target, others, w, h) {
  const list = spots(target, w, h);
  let best = list[0], least = Infinity;
  for (const r of list) { const c = cover(r, target, others); if (c === 0) return r; if (c < least) { least = c; best = r; } }
  return best;
}
// Zeilen der Notiz: Wörter nach Zeichenzahl umbrochen.
// Eine Zeile ist eine Liste von Stücken [Wort, von, bis]: ein Wort, das allein nicht auf eine Zeile passt (Pfad, Adresse), wird geteilt.
function rowsOf(words, max) {
  const rows = [[]]; let len = 0;
  words.forEach((w, k) => {
    const n = w.text.length;
    if (len && len + 1 + Math.min(n, max) > max) { rows.push([]); len = 0; }
    for (let a = 0; a < n || a === 0; a += max) {
      if (a) { rows.push([]); len = 0; }
      const b = Math.min(n, a + max);
      rows.at(-1).push([k, a, b]); len += (len ? 1 : 0) + (b - a);
      if (n === 0) break;
    }
  });
  return rows;
}

export function createBoard({ svg, textEl, tr = (t) => t, onReplay = () => {}, lineOf = () => -1, chalk, now }) {
  const doc = svg.ownerDocument;
  const make = (name, attrs = {}) => { const n = doc.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
  let plan = null, mode = "classic", boxes = new Map(), arrows = new Map();
  let note = null, noteFor = null, noteLine = -1, noteWords = [], said = [], last = null, latest = null; // last: laufender Satz; latest: sein zuletzt erschienenes Element
  const motion = createMotion({ svg, textEl, ...(chalk ? { chalk } : {}), ...(now ? { now } : {}) });

  const clickable = (id) => mode === "calm" && !!plan && plan.byId.get(id)?.type !== "arrow" && lineOf(id) >= 0 && visible(byId(svg, id));
  const idOf = (ev) => elIdOf(ev.target);
  // Vor den Lauschern der Ansicht: im ruhigen Modus spricht ein Element seinen Satz nochmals. Das Angebot «Mehr zu …»
  // der Ansicht kommt danach trotzdem (sie hält die Wiedergabe dafür nicht an), sonst wäre es im ruhigen Modus nicht mehr erreichbar.
  svg.addEventListener("click", (ev) => { const id = idOf(ev); if (clickable(id)) onReplay(lineOf(id)); }, true);
  svg.addEventListener("keydown", (ev) => { if (ev.key !== "Enter" && ev.key !== " ") return; const id = idOf(ev); if (clickable(id)) { ev.preventDefault(); onReplay(lineOf(id)); } }, true); // Leertaste: nicht rollen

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
    const target = boxes.get(id);
    const seen = (x) => visible(byId(svg, x));
    // dazu Flächen, die ein Zusatz an der Tafel meldet (data-avoid="x y w h", z. B. «heute: …» einer veralteten Stelle), solange ihr Element sichtbar ist
    const extra = [...svg.querySelectorAll("[data-avoid]")].filter((n) => visible(n.closest("[data-el]"))).map((n) => { const [x, y, w, h] = n.getAttribute("data-avoid").split(" ").map(Number); return { x, y, w, h }; }).filter((r) => [r.x, r.y, r.w, r.h].every(Number.isFinite));
    const others = [...[...boxes].filter(([x, b]) => x !== id && b.type !== "group" && seen(x)).map(([, b]) => b), ...[...arrows].filter(([x]) => seen(x)).flatMap(([, parts]) => parts), ...extra];
    // Grösse wählen: die erste, die frei Platz findet; sonst die mit der kleinsten Überdeckung. Zu viele Zeilen werden mit «…» gekürzt.
    let pick = null;
    for (const [i, S] of SIZES.entries()) {
      let rows = rowsOf(L.words, Math.floor((S.w - 2 * NOTE.pad) / (S.size * 0.52)));
      const most = Math.max(1, Math.floor((BOARD.h - 2 * NOTE.margin - 2 * NOTE.pad + 6) / S.row));
      const cut = rows.length > most; if (cut) rows = rows.slice(0, most);
      const h = rows.length * S.row + 2 * NOTE.pad - 6;
      const r = placeNote(target, others, S.w, h), c = cover(r, target, others);
      if (!pick || c < pick.c) pick = { i, S, rows, cut, r, c };
      if (c === 0) break;
    }
    const { S, rows, r } = pick;
    const g = make("g", { class: "narr-note", "aria-hidden": "true" });
    // Linie vom Element zum nächsten Punkt der Notiz
    const tcx = target.x + target.w / 2, tcy = target.y + target.h / 2;
    const nx = clamp(tcx, r.x, r.x + r.w), ny = clamp(tcy, r.y, r.y + r.h);
    g.appendChild(make("line", { class: "narr-tie", x1: clamp(nx, target.x, target.x + target.w), y1: clamp(ny, target.y, target.y + target.h), x2: nx, y2: ny }));
    g.appendChild(make("rect", { class: "narr-paper", x: r.x, y: r.y, width: r.w, height: r.h, rx: 10 }));
    const text = make("text", { class: `narr-text s${pick.i}`, x: r.x + NOTE.pad, y: r.y + NOTE.pad + S.size - 4 });
    noteWords = L.words.map(() => null);
    rows.forEach((row, i) => {
      const line = make("tspan", { x: r.x + NOTE.pad, dy: i ? S.row : 0 });
      row.forEach(([k2, a, b], j) => {
        const s = make("tspan", { "data-w": k2, class: tint.has(k2) ? `link tint-${tint.get(k2)}` : "" });
        s.textContent = L.words[k2].text.slice(a, b) + (j < row.length - 1 ? " " : pick.cut && i === rows.length - 1 ? " …" : "");
        noteWords[k2] ??= s; line.appendChild(s);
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
    reset() { dropNote(); motion.reset(); plan = null; mode = "classic"; boxes = new Map(); last = null; latest = null; },
    prepare(p, m) { plan = p; mode = m; boxes = boxesOf([...p.byId.values()]); arrows = arrowBoxes([...p.byId.values()]); motion.prepare(p, m, boxes); },
    // Elemente sind erschienen; live: im Takt der Stimme (sonst Spulen oder Satzende).
    appeared(ids, info) {
      if (info.k !== last) return;
      latest = ids.filter((id) => plan.byId.get(id)?.type !== "arrow").at(-1) ?? latest;
      const shown = ids.at(-1) ? [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === ids.at(-1)) : null; if (shown && !(mode === "story" && info.live)) keepVisible(svg, shown); // schmale Fenster: das Neue liegt im Bild (mit Bewegung folgt der Rahmen der Kreide dorthin, narrate.js)
      if (mode === "story" && info.live) motion.appeared(ids, info);
      showNote(last);
    },
    pointer(id, how) { if (mode === "story") motion.pointer(id, how); },
    rest() { motion.rest(); },
    settle() { motion.settle(); },
    resume() { motion.resume(); },
    line(k, L, replay = false) {
      last = k; latest = null;
      // Nochmals sprechen: alles steht schon; die Notiz gehört zum letzten Element des Satzes.
      if (replay) latest = Object.keys(L.at).filter((id) => plan.byId.get(id)?.type !== "arrow").sort((a, b) => L.at[a] - L.at[b]).at(-1) ?? null;
      dropNote();
      showNote(k); sayInNote(-1);
    },
    word(k, w) { if (k !== last) return; showNote(k); sayInNote(w); },
    end() { dropNote(); last = null; latest = null; if (mode === "story") motion.end(); },
    // calm: Elemente, deren Satz sich nochmals anhören lässt, sind echte Ziele für Maus und Tastatur.
    // story: verknüpfte Texte und Gruppen sind fokussierbar (der Fokus hebt ihr Wort hervor), aber keine Knöpfe.
    label() {
      if (!plan) return;
      if (mode === "story") {
        for (const id of plan.tints.keys()) {
          const g = byId(svg, id), name = String((plan.byId.get(id)?.type === "label" ? plan.byId.get(id).text : plan.byId.get(id)?.label) ?? "").trim();
          if (!g || g.hasAttribute("tabindex") || plan.byId.get(id)?.type === "arrow" || !name) continue;
          g.setAttribute("tabindex", "0"); g.setAttribute("role", "img"); g.setAttribute("aria-label", name);
        }
      }
      if (mode !== "calm") return;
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
