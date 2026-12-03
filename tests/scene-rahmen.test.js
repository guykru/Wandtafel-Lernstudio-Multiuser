// Beschriftung von Rahmen auf der Tafel (Design 3.12.2026, docs/superpowers/specs/2026-12-03-rahmen-beschriftung-design.md).
import test from "node:test";
import assert from "node:assert/strict";
import { layoutScene, renderScene, estWidth } from "../src/scene.js";
import { boxesOf } from "../src/narrate-board.js";
import { makeDom, makeSvg } from "./dom.js";

const g = (o = {}) => ({ type: "group", id: "g", col: 1, row: 0, colSpan: 4, rowSpan: 2, label: "Header", ...o });
const bx = (id, col, row, o = {}) => ({ type: "box", id, col, row, colSpan: 1, rowSpan: 1, label: id, ...o });
// Beispiel aus dem Mockup: Kasten «x-api-key» oben links über zwei Spalten, «anthropic-version» unten rechts.
const header = () => ({ elements: [g(), bx("k", 1, 0, { colSpan: 2, label: "x-api-key", sub: "oder Authorization: Bearer", icon: "key" }), bx("v", 3, 1, { colSpan: 2, label: "anthropic-version" }), bx("body", 1, 2, { colSpan: 4, label: "Body (JSON)" })] });
const byId = (l, id) => l.boxes.find((b) => b.id === id);
// Ausdehnung der Beschriftung, eher zu gross geschätzt (Faktor 1, Oberlänge 18, Unterlänge 6).
const titleBox = (b) => ({ x: b.title.x, y: b.title.y - 18, w: Math.min(b.title.room, estWidth(b.title.text) * 20 / 24), h: 24 });
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test("Rahmen liegt 8 px ausserhalb seiner Zellen, Kästen behalten ihr Rechteck", () => {
  const l = layoutScene(header()), r = byId(l, "g"), k = byId(l, "k");
  assert.deepEqual([r.x, r.y, r.w, r.h], [164, 4, 632, 252]);
  assert.deepEqual([k.x, k.y, k.w, k.h], [172, 12, 296, 106]);
});
test("A: Beschriftung linksbündig 16 px rechts vom Kasten in der breitesten Lücke, ohne Überlappung", () => {
  const l = layoutScene(header()), r = byId(l, "g");
  assert.equal(r.title.variant, "A");
  assert.equal(r.title.x, 468 + 16);
  assert.equal(r.title.text, "Header");
  assert.equal(r.title.room, 796 - 468 - 32);
  for (const b of l.boxes) if (b.type !== "group") assert.ok(!hit(titleBox(r), b), `überlappt ${b.id}`);
  assert.deepEqual([byId(l, "k").y, byId(l, "k").h], [12, 106], "A verschiebt nichts");
});
test("A: zwei gleich breite Lücken – die linke gewinnt", () => {
  const l = layoutScene({ elements: [g({ colSpan: 3 }), bx("m", 2, 0)] }), r = byId(l, "g");
  assert.equal(r.title.variant, "A");
  assert.equal(r.title.x, 164 + 16);
});
test("A: Beschriftung oder Symbol in der obersten Reihe sind Hindernisse, andere Rahmen und Pfeile nicht", () => {
  const l = layoutScene({ elements: [g({ colSpan: 3 }), { type: "label", id: "t", col: 1, row: 0, colSpan: 1, rowSpan: 1, text: "Notiz" }, { type: "icon", id: "i", col: 2, row: 0, colSpan: 1, rowSpan: 1, icon: "key" }, bx("z", 3, 1), { type: "arrow", id: "a", from: "t", to: "z" }] });
  assert.equal(byId(l, "g").title.x, 468 + 16);
});
test("B: oberste Reihe ganz belegt – Beschriftung oben links, Kästen der obersten Reihe 26 px tiefer und niedriger", () => {
  const l = layoutScene({ elements: [g({ colSpan: 2 }), bx("a", 1, 0), bx("b", 2, 0), bx("c", 1, 1), { type: "arrow", id: "ac", from: "a", to: "c" }, { type: "arrow", id: "ab", from: "a", to: "b" }] });
  const r = byId(l, "g"), a = byId(l, "a"), c = byId(l, "c");
  assert.equal(r.title.variant, "B");
  assert.equal(r.title.x, 164 + 16);
  assert.equal(r.title.room, 312 - 32, "Rahmenbreite minus 32");
  assert.deepEqual([a.x, a.y, a.w, a.h], [172, 12 + 26, 136, 106 - 26]);
  assert.deepEqual([c.y, c.h], [142, 106], "weiter unten unverändert");
  for (const b of l.boxes) if (b.type !== "group") assert.ok(!hit(titleBox(r), b), `überlappt ${b.id}`);
  const ac = l.arrows.find((x) => x.id === "ac"), ab = l.arrows.find((x) => x.id === "ab");
  assert.equal(ac.y1, a.y + a.h, "Pfeil beginnt an der neuen Unterkante");
  assert.equal(ab.y1, a.y + a.h / 2, "Pfeil beginnt auf der neuen Mitte");
});
// Teil 2 (3.12.2026): «Innen» liegt in «Aussen»; dessen B rückt den inneren Rahmen samt Inhalt, danach braucht «Innen» selbst Platz (B).
test("B: ein Kasten in zwei verschachtelten Rahmen rückt in einem Zug (Teil 3: innen Reiter)", () => {
  const l = layoutScene({ elements: [g({ id: "o", colSpan: 2, rowSpan: 2, label: "Aussen" }), g({ id: "i", colSpan: 2, rowSpan: 1, label: "Innen" }), bx("a", 1, 0), bx("b", 2, 0)] });
  assert.equal(byId(l, "i").title.variant, "T");
  assert.equal(byId(l, "a").y, 62, "Teil 3: unter den Reiter auf der inneren Linie (48 + 12 + 2); vorher 70");
});
test("Gleiche Szene, gleiches Ergebnis", () => {
  assert.deepEqual(layoutScene(header()), layoutScene(header()));
  const s = { elements: [g({ colSpan: 2 }), bx("a", 1, 0), bx("b", 2, 0)] };
  assert.deepEqual(layoutScene(s), layoutScene(s));
});
test("Verschachtelte Rahmen: die Beschriftungen überlappen sich nicht", () => {
  for (const inner of [{ col: 1 }, { col: 2 }, { col: 3 }]) {
    const l = layoutScene({ elements: [g({ id: "o", colSpan: 4, rowSpan: 3, label: "Rechenzentrum Zürich" }), g({ id: "i", colSpan: 2, rowSpan: 2, label: "Netzwerk-Zone", ...inner }), bx("a", inner.col, 1)] });
    const o = byId(l, "o"), i = byId(l, "i");
    assert.ok(!hit(titleBox(o), titleBox(i)), `innen ab Spalte ${inner.col}`);
  }
});
test("Zeichnen: Beschriftung linksbündig an der berechneten Stelle, ganzer Text in A", () => {
  const win = makeDom(), svg = makeSvg(win);
  renderScene(svg, header());
  const t = svg.querySelector('[data-el="g"] text');
  assert.equal(t.getAttribute("text-anchor"), "start");
  assert.equal(t.getAttribute("x"), "484");
  assert.equal(t.textContent, "Header");
  assert.equal(svg.querySelector('[data-el="g"] rect').getAttribute("width"), "632");
});
test("Zeichnen B: zu lange Beschriftung mit «…», ganzer Text im Tooltip", () => {
  const win = makeDom(), svg = makeSvg(win);
  const long = "Ein sehr langer Name für diesen schmalen Rahmen über eine einzige Spalte";
  renderScene(svg, { elements: [g({ colSpan: 1, label: long }), bx("a", 1, 0)] });
  const t = svg.querySelector('[data-el="g"] text');
  assert.match(t.textContent, /…$/);
  assert.equal(svg.querySelector('[data-el="g"] title').textContent, long);
});
test("Erzählmodus: Landeplatz eines Rahmens ist seine Beschriftung (boxesOf trägt title)", () => {
  const m = boxesOf(header().elements);
  assert.equal(m.get("g").title.x, 484);
});
// Befunde des unabhängigen Prüfers (3.12.2026)
test("P1: Rahmen ohne Beschriftung verschiebt nichts", () => {
  for (const label of ["", undefined, "   "]) {
    const l = layoutScene({ elements: [g({ colSpan: 3, label }), bx("a", 1, 0), bx("b", 2, 0), bx("c", 3, 0)] });
    assert.deepEqual(l.boxes.filter((b) => b.type === "box").map((b) => [b.y, b.h]), [[12, 106], [12, 106], [12, 106]]);
    assert.equal(byId(l, "g").title.text, "");
  }
  const win = makeDom(), svg = makeSvg(win);
  renderScene(svg, { elements: [g({ label: "" }), bx("a", 1, 0)] });
  assert.equal(svg.querySelector('[data-el="g"] text'), null);
});
test("P2: verschachtelt – die äussere Beschriftung in B nimmt die erste freie Stelle links, nicht den rechten Rand", () => {
  const l = layoutScene({ elements: [g({ id: "o", col: 0, colSpan: 6, rowSpan: 3, label: "Gesamtsystem" }), g({ id: "i", col: 4, colSpan: 2, rowSpan: 2, label: "Speicherschicht mit Replikation" }),
    bx("a", 0, 0), bx("b", 1, 0), bx("c", 2, 0), bx("d", 3, 0), bx("e", 4, 0)] });
  const o = byId(l, "o"), i = byId(l, "i");
  assert.equal(o.title.variant, "B");
  assert.equal(o.title.x, 4 + 16);
  assert.equal(o.title.text, "Gesamtsystem");
  assert.ok(o.title.room > 300);
  assert.ok(!hit(titleBox(o), titleBox(i)));
});
test("P3: Kasten, der von oben in den Rahmen ragt, rückt nicht und bleibt Hindernis", () => {
  const l = layoutScene({ elements: [g({ col: 0, row: 1, colSpan: 3, rowSpan: 2, label: "Netzwerk" }), bx("a", 0, 0, { rowSpan: 2 }), bx("b", 1, 1), bx("c", 2, 1)] });
  const r = byId(l, "g"), a = byId(l, "a");
  assert.deepEqual([a.y, a.h], [12, 236], "ragt von oben herein: unverändert");
  for (const b of l.boxes) if (b.type !== "group") assert.ok(!hit(titleBox(r), b), `überlappt ${b.id}`);
});
