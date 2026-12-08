// Karten unter der Wandtafel ohne Lücken (Guy 7.12.2026: «besser positionieren», «Da hat es noch viel platz»)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cardColumns, spanFor, ROW, GAP } from "../src/card-columns.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const src = readFileSync(new URL("../src/map-view.js", import.meta.url), "utf8");

function fakeGrid(heights) {
  const children = heights.map((hgt) => ({ style: {}, getBoundingClientRect: () => ({ height: hgt }) }));
  const cls = new Set();
  return { children, classList: { add: (c) => cls.add(c), has: (c) => cls.has(c) } };
}
class FakeRO { constructor(cb) { this.cb = cb; this.seen = []; FakeRO.last = this; } observe(el) { this.seen.push(el); } disconnect() {} }

test("Karte belegt so viele Rasterzeilen, wie sie samt Abstand hoch ist", () => {
  assert.equal(ROW, 2); assert.equal(GAP, 14);
  assert.equal(spanFor(100), 57); // (100 + 14) / 2
  assert.equal(spanFor(101), 58);
});
test("cardColumns: setzt die Spannweite je Karte und rechnet bei Grössenänderung neu; versteckte Karten ohne Spannweite", () => {
  const grid = fakeGrid([300, 120, 0]);
  const cc = cardColumns(grid, { ResizeObserver: FakeRO });
  assert.ok(grid.classList.has("masonry"));
  assert.equal(FakeRO.last.seen.length, 3, "jede Karte wird beobachtet");
  FakeRO.last.cb();
  assert.deepEqual(grid.children.map((c) => c.style.gridRowEnd), ["span 157", "span 67", ""]);
  grid.children[1].getBoundingClientRect = () => ({ height: 200 });
  FakeRO.last.cb();
  assert.equal(grid.children[1].style.gridRowEnd, "span 107");
  assert.ok(cc);
});
test("cardColumns ohne ResizeObserver: gewöhnliches Raster, nichts gesetzt", () => {
  const grid = fakeGrid([300]);
  assert.equal(cardColumns(grid, {}), null);
  assert.ok(!grid.classList.has("masonry"));
  assert.equal(grid.children[0].style.gridRowEnd, undefined);
});
test("Wandtafel nutzt cardColumns für die Karten", () => {
  assert.match(src, /cardColumns\(cards, win\)/);
});
test("CSS: Masonry-Raster mit 2-px-Zeilen, Karten oben bündig (kein eigener Rand, auch nicht bei #paths)", () => {
  assert.match(css, /\.map-cards\.masonry \{[^}]*grid-auto-rows: 2px;[^}]*row-gap: 0;/);
  assert.match(css, /\.map-cards > #paths, \.map-cards > #moments[^{]*\{[^}]*margin: 0;/);
});
