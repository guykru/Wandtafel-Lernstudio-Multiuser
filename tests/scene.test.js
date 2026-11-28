import test from "node:test";
import assert from "node:assert/strict";
import { layoutScene, renderScene, reveal, revealAll, highlight, BOARD } from "../src/scene.js";
import { makeDom, makeSvg } from "./dom.js";

const scene = () => ({ elements: [
  { type: "box", id: "a", col: 0, row: 0, colSpan: 1, rowSpan: 1, label: "Benutzer" },
  { type: "box", id: "b", col: 5, row: 0, colSpan: 1, rowSpan: 1, label: "Host Pool", sub: "≈ Delivery Group", accent: true },
  { type: "label", id: "t", col: 2, row: 3, colSpan: 2, rowSpan: 1, text: "Notiz" },
  { type: "arrow", id: "ab", from: "a", to: "b", label: "verbindet" },
] });

test("Layout: Box in col 0,row 0 liegt links oben, col 5 endet vor 960", () => {
  const l = layoutScene(scene());
  const a = l.boxes.find((b) => b.id === "a"), b = l.boxes.find((x) => x.id === "b");
  assert.equal(BOARD.w, 960); assert.equal(BOARD.h, 520);
  assert.ok(a.x >= 0 && a.x < 40 && a.y >= 0 && a.y < 40);
  assert.ok(b.x + b.w <= 960);
  assert.ok(a.w > 100);
});
test("Pfeil verbindet zwei Kästen von Rand zu Rand", () => {
  const l = layoutScene(scene());
  const a = l.boxes.find((b) => b.id === "a"), b = l.boxes.find((x) => x.id === "b");
  const ar = l.arrows[0];
  assert.ok(Math.abs(ar.x1 - (a.x + a.w)) < 1, "startet am rechten Rand von a");
  assert.ok(Math.abs(ar.x2 - b.x) < 1, "endet am linken Rand von b");
  assert.equal(ar.label, "verbindet");
});
test("senkrechter Pfeil nutzt Ober-/Unterkante", () => {
  const l = layoutScene({ elements: [
    { type: "box", id: "o", col: 1, row: 0, colSpan: 1, rowSpan: 1, label: "o" },
    { type: "box", id: "u", col: 1, row: 2, colSpan: 1, rowSpan: 1, label: "u" },
    { type: "arrow", id: "ou", from: "o", to: "u" } ] });
  const o = l.boxes.find((b) => b.id === "o"), u = l.boxes.find((b) => b.id === "u");
  assert.ok(Math.abs(l.arrows[0].y1 - (o.y + o.h)) < 1);
  assert.ok(Math.abs(l.arrows[0].y2 - u.y) < 1);
});
test("Text wird wörtlich gesetzt", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, colSpan: 3, rowSpan: 1, label: "<script>x</script> & Co" }] });
  assert.equal(svg.querySelector("script"), null);
  assert.equal(svg.querySelector('[data-el="a"] text').textContent, "<script>x</script> & Co");
});
test("nach renderScene ist alles hidden; reveal(['a']) zeigt nur a", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene());
  assert.equal(svg.querySelectorAll("[data-el]").length, 4);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 4);
  reveal(svg, ["a"]);
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("hidden"), false);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 3);
  revealAll(svg);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0);
});
test("renderScene leert vorherigen Inhalt", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); renderScene(svg, { elements: [] });
  assert.equal(svg.querySelectorAll("[data-el]").length, 0);
});
test("highlight setzt Akzent und entfernt den vorherigen", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); revealAll(svg);
  highlight(svg, ["a"]); highlight(svg, ["b"]);
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("lit"), false);
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("lit"), true);
});
test("lange Beschriftung: höchstens 2 Zeilen, dann …", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, colSpan: 1, rowSpan: 1,
    label: "Ein sehr langer Titel der niemals in einen einzigen kleinen Kasten passen kann weil er zu lang ist" }] });
  const spans = svg.querySelectorAll('[data-el="a"] text.lbl tspan');
  assert.equal(spans.length, 2);
  assert.ok(spans[1].textContent.endsWith("…"));
});
test("leere oder fehlende Szene zeichnet nichts und wirft nicht", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [] }); renderScene(svg, null);
  reveal(svg, ["x"]); highlight(svg, ["x"]);
  assert.equal(svg.querySelectorAll("[data-el]").length, 0);
});
