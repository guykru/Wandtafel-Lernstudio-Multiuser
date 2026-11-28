import test from "node:test";
import assert from "node:assert/strict";
import { layoutMap, renderMap, MAP } from "../src/map.js";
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
  assert.deepEqual(layoutMap([], [], {}), { nodes: [], links: [] });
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
