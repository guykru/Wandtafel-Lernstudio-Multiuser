import test from "node:test";
import assert from "node:assert/strict";
import { layoutMap, renderMap, MAP, tidyPositions, topicTree } from "../src/map.js";
import { makeDom, makeSvg } from "./dom.js";

const lessons = [
  { id: "a", title: "Azure Virtual Desktop", status: "researched" },
  { id: "b", title: "Scaling Plan", status: "quick" },
  { id: "c", title: "Host Pool", status: "quick" },
  { id: "d", title: "Italienisch", status: "quick" },
];
const edges = [{ from: "a", to: "b", term: "Scaling Plan" }, { from: "a", to: "c", term: "Host Pool" }, { from: "c", to: "b", term: "Scaling Plan" }];

test("layoutMap ist deterministisch und unabhängig von der Eingabereihenfolge", () => {
  const one = layoutMap(lessons, edges, {});
  const two = layoutMap([...lessons].reverse(), [...edges].reverse(), {});
  const pos = (l) => Object.fromEntries(l.nodes.map((n) => [n.id, [n.x, n.y]]));
  assert.deepEqual(pos(one), pos(two));
  assert.equal(one.nodes.length, 4); assert.equal(one.links.length, 3);
});
test("gespeicherte Positionen haben Vorrang", () => {
  const l = layoutMap(lessons, edges, { b: { x: 700, y: 400 } });
  const b = l.nodes.find((n) => n.id === "b");
  assert.deepEqual([b.x, b.y], [700, 400]);
});
test("Knoten liegen in der Fläche und nicht aufeinander", () => {
  const l = layoutMap(lessons, edges, {});
  for (const n of l.nodes) { assert.ok(n.x >= 0 && n.x + MAP.nodeW <= MAP.w, n.id); assert.ok(n.y >= 0 && n.y + MAP.nodeH <= MAP.h, n.id); }
  const keys = new Set(l.nodes.map((n) => n.x + ":" + n.y));
  assert.equal(keys.size, 4);
});
test("Kanten zu unbekannten Lektionen werden ignoriert; leere Eingabe geht", () => {
  assert.equal(layoutMap(lessons, [{ from: "a", to: "zzz" }], {}).links.length, 0);
  assert.deepEqual(layoutMap([], [], {}), { nodes: [], links: [], w: 960, h: 320 });
});
test("renderMap: Klick und Enter öffnen, Titel wörtlich, Status als Klasse", () => {
  const win = makeDom(); const svg = makeSvg(win); const opened = [];
  renderMap(svg, layoutMap([{ id: "x", title: "<i>Titel</i>", status: "quick" }, ...lessons], edges, {}), { onOpen: (id) => opened.push(id) });
  const node = svg.querySelector('[data-id="x"]');
  assert.equal(svg.querySelector("i"), null);
  assert.equal(node.querySelector("text").textContent, "<i>Titel</i>");
  assert.ok(node.classList.contains("quick"));
  node.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  node.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.deepEqual(opened, ["x", "x"]);
  assert.equal(node.getAttribute("role"), "button");
});
test("Knoten lassen sich mit Umschalt+Pfeiltasten verschieben; die neue Position wird gemeldet", () => {
  const win = makeDom(); const svg = makeSvg(win); const moved = [];
  renderMap(svg, layoutMap(lessons, edges, { a: { x: 100, y: 100 } }), { onMove: (id, pos) => moved.push([id, pos]) });
  const node = svg.querySelector('[data-id="a"]');
  node.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowRight", shiftKey: true, bubbles: true }));
  node.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowDown", shiftKey: true, bubbles: true }));
  assert.deepEqual(moved.at(-1), ["a", { x: 120, y: 120 }]);
  assert.equal(node.getAttribute("transform"), "translate(120 120)");
});

// ---------- Volle Karte ----------
const overlap = (a, b) => Math.abs(a.x - b.x) < MAP.nodeW && Math.abs(a.y - b.y) < MAP.nodeH;
const pairs = (nodes) => nodes.flatMap((a, i) => nodes.slice(i + 1).map((b) => [a, b]));
const many = (n) => Array.from({ length: n }, (_, i) => ({ id: "l" + String(i).padStart(2, "0"), title: "Lektion " + i, status: "quick" }));
test("60 Lektionen: nichts überlappt, die Karte wächst statt zu stauchen", () => {
  const lessons = many(60);
  const edges = Array.from({ length: 30 }, (_, i) => ({ from: "l" + String(i % 6).padStart(2, "0"), to: "l" + String(i + 10).padStart(2, "0") }));
  const lay = layoutMap(lessons, edges, {});
  assert.equal(pairs(lay.nodes).filter(([a, b]) => overlap(a, b)).length, 0);
  assert.ok(lay.h > 560, String(lay.h));
  for (const n of lay.nodes) { assert.ok(n.x >= 0 && n.y >= 0); assert.ok(n.x + MAP.nodeW <= lay.w && n.y + MAP.nodeH <= lay.h); }
});
test("wenige Lektionen: die Karte ist so breit wie die Grundgrösse und nur so hoch wie nötig", () => {
  const lay = layoutMap(many(3), [], {});
  assert.equal(lay.w, 960); assert.equal(lay.h, 320);
  const bottom = Math.max(...lay.nodes.map((n) => n.y + 56));
  assert.ok(lay.h >= bottom + 100, "unter der letzten Reihe bleibt Platz zum Verschieben");
});
test("ein von Hand nach unten geschobener Punkt lässt die Karte mitwachsen", () => {
  const lay = layoutMap(many(2), [], { l00: { x: 100, y: 500 } });
  assert.equal(lay.h, 500 + 56 + 120);
});
test("ein neuer Punkt weicht einem von Hand platzierten aus, auch wenn er nur teilweise darüber läge", () => {
  const lessons = many(2);
  const auto = layoutMap(lessons, [], {}).nodes.find((n) => n.id === "l01");
  const lay = layoutMap(lessons, [], { l00: { x: auto.x + 40, y: auto.y + 10 } });
  assert.equal(overlap(lay.nodes[0], lay.nodes[1]), false);
});
test("tidyPositions: ordnet alle neu an, Kinder unter den Eltern, ohne Überlappung", () => {
  const lessons = many(25);
  const edges = [{ from: "l00", to: "l01" }, { from: "l00", to: "l02" }, { from: "l01", to: "l03" }, ...Array.from({ length: 8 }, (_, i) => ({ from: "l04", to: "l" + String(i + 10).padStart(2, "0") }))];
  const pos = tidyPositions(lessons, edges);
  assert.equal(Object.keys(pos).length, 25);
  const nodes = Object.entries(pos).map(([id, p]) => ({ id, ...p }));
  assert.equal(pairs(nodes).filter(([a, b]) => overlap(a, b)).length, 0);
  assert.ok(pos.l01.y > pos.l00.y && pos.l03.y > pos.l01.y);
  assert.deepEqual(tidyPositions(lessons, edges), pos, "deterministisch");
});
test("renderMap: lange Titel stehen auf zwei Zeilen, der volle Titel ist immer als Tooltip da; die Zeichenfläche folgt dem Layout", () => {
  const w = makeDom(); const svg = makeSvg(w);
  const lay = layoutMap([{ id: "a", title: "Azure Virtual Desktop Scaling Plan einrichten und überwachen", status: "quick" }, { id: "b", title: "FSLogix", status: "quick" }], [], {});
  renderMap(svg, { ...lay, w: 1400, h: 900 }, {});
  const a = svg.querySelector('[data-id="a"]');
  assert.equal(a.querySelectorAll("tspan").length, 2);
  assert.match(a.querySelectorAll("tspan")[1].textContent, /…$/);
  assert.equal(a.querySelector("title").textContent, "Azure Virtual Desktop Scaling Plan einrichten und überwachen");
  assert.equal(svg.querySelector('[data-id="b"] title').textContent, "FSLogix");
  assert.equal(svg.getAttribute("viewBox"), "0 0 1400 900");
});

test("Optimierung: das Häkchen heisst nur «fertig» – recherchiert zeigt der Rahmen, nicht ein Häkchen", () => {
  const w = makeDom(); const svg = makeSvg(w);
  const steps = [{}, {}];
  renderMap(svg, layoutMap([{ id: "a", title: "A", status: "researched", steps }, { id: "b", title: "B", status: "quick", steps }], [], {}, { a: { seen: [0] }, b: { seen: [0, 1] } }), {});
  assert.equal(svg.querySelector('[data-id="a"] .mark'), null);
  assert.ok(svg.querySelector('[data-id="b"] .mark'));
});

test("Fortschritt: ein Balken im Punkt zeigt den Anteil gesehener Schritte, ohne Fortschritt keiner", () => {
  const lessons = [{ id: "a", title: "A", steps: [{}, {}, {}, {}] }, { id: "b", title: "B", steps: [{}, {}] }]; // Schritte sind Objekte (Zahlen zählen wie in validateLesson nicht, Prüfung 8)
  const layout = layoutMap(lessons, [], {}, { a: { seen: [0, 1, 9] }, b: { seen: [] } });
  assert.equal(layout.nodes.find((n) => n.id === "a").progress, 0.5);
  assert.equal(layout.nodes.find((n) => n.id === "b").progress, 0);
  const win = makeDom("<svg></svg>"); const svg = win.document.querySelector("svg");
  renderMap(svg, layout);
  const bar = svg.querySelector('[data-id="a"] rect.bar');
  assert.equal(Number(bar.getAttribute("width")), Math.round((MAP.nodeW - 20) * 0.5));
  assert.equal(svg.querySelector('[data-id="b"] rect.bar'), null);
  assert.match(svg.querySelector('[data-id="a"]').getAttribute("aria-label"), /2 von 4 Schritten gesehen/);
});

// ---------- Baum für die Liste nach Thema ----------
const shape = (nodes) => nodes.map((n) => [n.lesson.id, shape(n.children), n.refs.map((r) => `${r.lesson.id}<${r.home?.id ?? "-"}`)]);
test("topicTree: Hauptthemen und Unterthemen wie auf der Karte, nach Titel sortiert; weitere Erwähnungen als Verweise", () => {
  // b hängt unter a (erste Verbindung); c erwähnt b auch -> Verweis unter c
  assert.deepEqual(shape(topicTree(lessons, edges)), [["a", [["c", [], ["b<a"]], ["b", [], []]], []], ["d", [], []]]);
});
test("topicTree: Kreise, Verbindungen auf Gelöschtes und leere Eingaben", () => {
  const two = [{ id: "x", title: "X" }, { id: "y", title: "Y" }];
  const t = topicTree(two, [{ from: "x", to: "y" }, { from: "y", to: "x" }, { from: "x", to: "weg" }, { from: "x", to: "x" }]);
  const ids = []; const walk = (ns) => ns.forEach((n) => { ids.push(n.lesson.id); walk(n.children); }); walk(t);
  assert.deepEqual(ids.sort(), ["x", "y"], "jede Lektion genau einmal");
  assert.deepEqual(topicTree([], []), []); assert.deepEqual(topicTree(null, null), []);
  assert.equal(topicTree([{ id: "o" }], [])[0].lesson.id, "o");
});
test("topicTree: doppelte Verbindungen ergeben einen Verweis; kein Verweis auf das eigene Elternthema oder einen Vorfahren", () => {
  const ls = [{ id: "a", title: "A" }, { id: "x", title: "X" }, { id: "y", title: "Y" }, { id: "z", title: "Z" }];
  // a->x, x->y; y->x und y->a zeigen auf Vorfahren; z->y doppelt
  const t = topicTree(ls, [{ from: "a", to: "x" }, { from: "x", to: "y" }, { from: "y", to: "x" }, { from: "y", to: "a" }, { from: "z", to: "y" }, { from: "z", to: "y", term: "nochmal" }]);
  // Seit 30.11.2026: a->x->y->a ist ein Kreis mit Zugang von aussen (z->y). Er wird bei y geschnitten und hängt unter z; jede Lektion steht genau einmal.
  assert.deepEqual(shape(t), [["z", [["y", [["a", [["x", [], []]], []]], ["x<a"]]], []]]);
});
test("renderMap: ein abgebrochenes Ziehen (pointercancel) lässt den Punkt nicht am Zeiger kleben", () => {
  const win = makeDom(); const svg = makeSvg(win);
  const layout = layoutMap(lessons, edges, {}, {}); const moves = [];
  renderMap(svg, layout, { onMove: (id, p) => moves.push([id, p]) });
  const g = svg.querySelector('.node[data-id="a"]'); const before = g.getAttribute("transform");
  const ev = (type, x, y) => { const e = new win.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }); g.dispatchEvent(e); };
  ev("pointerdown", 10, 10); ev("pointermove", 80, 80);
  ev("pointercancel", 80, 80);
  const mid = g.getAttribute("transform");
  ev("pointermove", 300, 300);
  assert.equal(g.getAttribute("transform"), mid, "nach dem Abbruch folgt der Punkt dem Zeiger nicht mehr");
  assert.equal(moves.length, 0);
  assert.ok(before);
});
test("Kreis mit Zugang von aussen: die Lektion hängt unter dem Thema ausserhalb des Kreises statt als eigenes Hauptthema", () => {
  const ls = [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "x", title: "X" }];
  const t = topicTree(ls, [{ from: "a", to: "b" }, { from: "b", to: "a" }, { from: "x", to: "a" }]);
  assert.deepEqual(t.map((n) => n.lesson.id), ["x"]);
  assert.deepEqual(t[0].children.map((n) => n.lesson.id), ["a"]);
  assert.deepEqual(t[0].children[0].children.map((n) => n.lesson.id), ["b"]);
});
test("Kreis mit Zugang von aussen an einer anderen Stelle: geschnitten wird dort, wo die Verbindung von aussen ankommt", () => {
  const ls = [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }, { id: "x", title: "X" }];
  const t = topicTree(ls, [{ from: "a", to: "b" }, { from: "b", to: "c" }, { from: "c", to: "a" }, { from: "x", to: "c" }]);
  assert.deepEqual(t.map((n) => n.lesson.id), ["x"]);
  const chain = []; for (let n = t[0]; n; n = n.children[0]) chain.push(n.lesson.id);
  assert.deepEqual(chain, ["x", "c", "a", "b"]);
});

// «Tafel aufräumen» ordnet verwandte Hauptthemen nebeneinander an (30.11.2026).
const rootOrder = (pos, ids) => ids.slice().sort((a, b) => pos[a].y - pos[b].y || pos[a].x - pos[b].x);
test("tidyPositions: verwandte Hauptthemen stehen nebeneinander, nicht alphabetisch", () => {
  const L = (id, title, terms = []) => ({ id, title, topic: title, terms: terms.map((t) => ({ term: t, hint: "" })), next: [] });
  const lessons = [
    L("a", "Azure Virtual Desktop", ["Host Pool", "FSLogix"]),
    L("b", "Brot backen", ["Sauerteig"]),
    L("c", "Citrix DaaS", ["Delivery Group", "FSLogix"]),
    L("d", "Dinkelbrot", ["Sauerteig", "Brot"]),
    L("e", "Entra ID", ["Azure", "Conditional Access"]),
  ];
  const order = rootOrder(tidyPositions(lessons, []), ["a", "b", "c", "d", "e"]);
  const at = (id) => order.indexOf(id);
  assert.equal(Math.abs(at("b") - at("d")), 1, `Brot neben Dinkelbrot: ${order}`);
  assert.ok(Math.abs(at("a") - at("c")) === 1 || Math.abs(at("a") - at("e")) === 1, `AVD neben Citrix oder Entra: ${order}`);
  assert.ok(Math.abs(at("b") - at("a")) > 1 || Math.abs(at("d") - at("a")) > 1);
});
test("tidyPositions: eine Verbindung zwischen zwei Bäumen zählt als Verwandtschaft", () => {
  const L = (id, title) => ({ id, title, topic: title, terms: [], next: [] });
  const lessons = [L("a", "Alpha"), L("b", "Beta"), L("c", "Gamma"), L("c1", "Gamma Kind"), L("d", "Delta")];
  // c1 hängt unter c; zusätzlich erwähnt a das Kind c1 – a und c gehören zusammen, obwohl sie nichts im Titel teilen.
  const edges = [{ from: "c", to: "c1" }, { from: "a", to: "c1" }];
  const order = rootOrder(tidyPositions(lessons, edges), ["a", "b", "c", "d"]);
  assert.equal(Math.abs(order.indexOf("a") - order.indexOf("c")), 1, `${order}`);
});
