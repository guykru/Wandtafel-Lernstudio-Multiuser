// Linien und Beschriftungen im Tafelbild (Mockup von Guy freigegeben, 5.12.2026): Linien enden am Rand ihrer Kästen und führen im
// Bogen um fremde Kästen; Beschriftungen stehen neben ihrer eigenen Linie, mit Tafelgrund dahinter, und weichen aus; Linien vom
// selben Kastenrand starten an verschiedenen Punkten.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layoutScene, renderScene, revealAll, arrowPoint, estWidth } from "../src/scene.js";
import { playAnim } from "../src/anim.js";
import { arrowBoxes } from "../src/narrate-board.js";
import { createMotion } from "../src/narrate-motion.js";
import { makeDom, makeSvg } from "./dom.js";

const bx = (id, col, row, o = {}) => ({ type: "box", id, col, row, label: id, ...o });
const arr = (id, from, to, label) => ({ type: "arrow", id, from, to, label });
// Das Tafelbild aus Guys Screenshot (AVD mit Nerdio).
const avd = () => ({ elements: [
  bx("desk", 0, 1, { label: "Desktop-Image", icon: "image" }), bx("ent", 2, 1, { label: "Enterprise Defaults", sub: "Skript" }),
  bx("ah", 4, 0, { label: "Azure Hosts" }), bx("ner", 5, 1, { label: "Nerdio Manager" }), bx("al", 4, 2, { label: "Azure Local Hosts" }),
  arr("d-ah", "desk", "ah", "liefert"), arr("d-al", "desk", "al", "liefert"), arr("e-d", "ent", "desk", "ändert"),
  arr("n-ah", "ner", "ah", "verwaltet"), arr("n-al", "ner", "al", "verwaltet"),
] });
const solids = (l) => l.boxes.filter((b) => b.type !== "group");
const box = (l, id) => l.boxes.find((b) => b.id === id);
const arrow = (l, id) => l.arrows.find((a) => a.id === id);
const pts = (a, n = 40) => Array.from({ length: n + 1 }, (_, i) => arrowPoint(a, i / n));
const inside = (p, r, m = 0) => p.x > r.x - m && p.x < r.x + r.w + m && p.y > r.y - m && p.y < r.y + r.h + m;
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const labelBox = (a) => { const w = estWidth(a.label) * 0.75; return { x: a.anchor === "start" ? a.lx : a.anchor === "end" ? a.lx - w : a.lx - w / 2, y: a.ly - 18, w, h: 24 }; };
const onBorder = (p, r) => (Math.abs(p.x - r.x) < 0.01 || Math.abs(p.x - r.x - r.w) < 0.01) && p.y >= r.y - 0.01 && p.y <= r.y + r.h + 0.01
  || (Math.abs(p.y - r.y) < 0.01 || Math.abs(p.y - r.y - r.h) < 0.01) && p.x >= r.x - 0.01 && p.x <= r.x + r.w + 0.01;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

test("1: keine Linie läuft durch einen fremden Kasten (Bogen darum herum)", () => {
  const l = layoutScene(avd());
  for (const a of l.arrows) {
    for (const b of solids(l)) if (b.id !== a.fromId && b.id !== a.toId) for (const p of pts(a)) assert.ok(!inside(p, b), `${a.id} läuft durch ${b.id} bei ${p.x.toFixed(0)}/${p.y.toFixed(0)}`);
  }
  assert.equal(arrow(l, "e-d").qx, undefined, "freie Linie bleibt gerade");
});
// Drei Kästen in einer Reihe, Pfeil vom ersten zum dritten: gerade liefe er durch den mittleren.
const reihe = () => ({ elements: [bx("a", 0, 1), bx("b", 2, 1, { sub: "Skript" }), bx("c", 4, 1), arr("ac", "a", "c", "liefert"), arr("ab", "a", "b", "ändert")] });
test("1: Bogen um den Kasten dazwischen, Beschriftung auf der Aussenseite", () => {
  const l = layoutScene(reihe()), a = arrow(l, "ac"), b = box(l, "b");
  assert.ok(a.qx !== undefined, "biegt ab");
  for (const p of pts(a)) assert.ok(!inside(p, b), `durch b bei ${p.x.toFixed(0)}/${p.y.toFixed(0)}`);
  const top = arrowPoint(a, 0.5), r = labelBox(a);
  assert.ok(Math.abs(top.y - (b.y + b.h / 2)) > b.h / 2, "Scheitel ausserhalb von b");
  assert.ok(top.y < b.y ? r.y + r.h <= top.y : r.y >= top.y, "Beschriftung aussen am Bogen");
  for (const p of pts(arrow(l, "ab"), 80)) assert.ok(!inside(p, r), "nicht auf der anderen Linie");
});
test("1: jede Linie beginnt und endet am Rand ihrer Kästen", () => {
  const l = layoutScene(avd());
  for (const a of l.arrows) {
    assert.ok(onBorder({ x: a.x1, y: a.y1 }, box(l, a.fromId)), `${a.id}: Anfang am Rand`);
    assert.ok(onBorder({ x: a.x2, y: a.y2 }, box(l, a.toId)), `${a.id}: Ende am Rand`);
  }
});
test("4: Linien vom selben Kastenrand starten an verschiedenen Punkten, ohne sich zu kreuzen", () => {
  const l = layoutScene(avd());
  const at = (id, end) => { const a = arrow(l, id); return end ? { x: a.x2, y: a.y2 } : { x: a.x1, y: a.y1 }; };
  const desk = [at("d-ah"), at("e-d", true), at("d-al")];
  assert.ok(desk[0].y < desk[1].y && desk[1].y < desk[2].y, `Desktop-Image rechts: ${desk.map((p) => p.y).join(", ")}`);
  const ner = [at("n-ah"), at("n-al")];
  assert.ok(dist(ner[0], ner[1]) >= 20, "Nerdio: zwei Startpunkte");
  assert.ok(ner[0].y < ner[1].y, "die obere Linie startet oben");
});
test("4: eine einzelne Linie startet wie bisher in der Mitte des Rands", () => {
  const l = layoutScene({ elements: [bx("a", 0, 1), bx("c", 3, 1), arr("ac", "a", "c", "HTTPS")] }), a = arrow(l, "ac"), A = box(l, "a");
  assert.deepEqual([a.x1, a.y1], [A.x + A.w, A.y + A.h / 2]);
});
test("2/3: Beschriftungen berühren keinen Kasten, keine andere Beschriftung und keine Linie", () => {
  const l = layoutScene(avd());
  const lab = l.arrows.filter((a) => a.label);
  for (const a of lab) {
    const r = labelBox(a);
    for (const b of solids(l)) assert.ok(!hit(r, b), `«${a.label}» (${a.id}) berührt ${b.id}`);
    for (const o of lab) if (o !== a) assert.ok(!hit(r, labelBox(o)), `${a.id} berührt Beschriftung ${o.id}`);
    for (const o of l.arrows) for (const p of pts(o, 80)) assert.ok(!inside(p, r), `${a.id} liegt auf der Linie ${o.id}`);
  }
});
test("2: jede Beschriftung steht nahe ihrer eigenen Linie, näher als an jeder anderen", () => {
  const l = layoutScene(avd());
  for (const a of l.arrows) {
    const r = labelBox(a), gap = (p) => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));
    const near = (o) => Math.min(...pts(o, 200).map(gap));
    assert.ok(near(a) <= 16, `${a.id}: ${near(a).toFixed(0)} px von der eigenen Linie`);
    for (const o of l.arrows) if (o !== a) assert.ok(near(a) < near(o), `${a.id} steht näher an ${o.id}`);
  }
});
test("2: Untertitel eines Kastens («Skript») bleibt frei", () => {
  const l = layoutScene(avd()), e = box(l, "ent");
  const sub = { x: e.x + 8, y: e.y + e.h - 26, w: e.w - 16, h: 22 };
  for (const a of l.arrows) { assert.ok(!hit(labelBox(a), sub), a.id); for (const p of pts(a)) assert.ok(!inside(p, sub), `${a.id} kreuzt «Skript»`); }
});

test("Rendern: Bogen als path mit Q, gerade Linien bleiben line; Endpunkte als Attribute", () => {
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, reihe());
  const curved = svg.querySelector('[data-el="ac"] .stroke'), straight = svg.querySelector('[data-el="ab"] .stroke');
  assert.equal(curved.tagName, "path"); assert.match(curved.getAttribute("d"), /^M[\d.\s-]+Q/);
  for (const k of ["x1", "y1", "x2", "y2", "data-qx", "data-qy"]) assert.ok(curved.hasAttribute(k), k);
  assert.equal(curved.getAttribute("pathLength"), "100"); assert.ok(curved.getAttribute("marker-end"));
  assert.equal(straight.tagName, "line");
  const a = arrow(layoutScene(reihe()), "ac"), mid = arrowPoint(a, 0.5), g = svg.querySelector('[data-el="ac"]');
  assert.deepEqual([Number(g.getAttribute("data-cx")), Number(g.getAttribute("data-cy"))], [mid.x, mid.y], "Mitte auf dem Bogen");
});
test("2: Beschriftung mit Tafelgrund dahinter (Halo in Tafelfarbe)", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.el-arrow-label text[^{]*\{[^}]*paint-order:\s*stroke[^}]*stroke:\s*var\(--surface\)/);
});
test("Paket wandert auf dem Bogen (Zwischenpunkte), nicht auf der Sehne", () => {
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, reihe()); revealAll(svg);
  playAnim(svg, { type: "flow", along: ["ac"] });
  const dot = svg.querySelector(".packet"), a = arrow(layoutScene(reihe()), "ac"), mid = arrowPoint(a, 0.5);
  assert.equal(dot.style.getPropertyValue("--xm"), `${mid.x}px`); assert.equal(dot.style.getPropertyValue("--ym"), `${mid.y}px`);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /@keyframes packet[^@]*50%[^}]*var\(--xm\)/);
});
test("Notiz meidet den Bogen: Streifen folgen der Kurve", () => {
  const parts = arrowBoxes(reihe().elements).get("ac"), a = arrow(layoutScene(reihe()), "ac");
  for (const p of pts(a, 20)) assert.ok(parts.some((r) => inside(p, r, 0.5)), `${p.x.toFixed(0)}/${p.y.toFixed(0)} abgedeckt`);
  const e = box(layoutScene(reihe()), "b");
  for (const r of parts) assert.ok(!hit(r, { x: e.x + 4, y: e.y + 4, w: e.w - 8, h: e.h - 8 }), "kein Streifen über dem Kasten dazwischen");
});
function chalkBoard() {
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, reihe()); revealAll(svg);
  const ptr = win.document.createElementNS("http://www.w3.org/2000/svg", "g"); ptr.setAttribute("class", "pointer"); svg.appendChild(ptr);
  return { win, svg };
}
test("Kreide hält in der Pause auf dem Bogen an (nicht auf der Sehne)", async () => {
  const { win, svg } = chalkBoard();
  let t = 1000; const m = createMotion({ svg, textEl: win.document.createElement("div"), now: () => t });
  m.prepare({ lines: [], byId: new Map(), tints: new Map() }, "story", new Map());
  m.pointer("c", { arrow: "ac", rest: 900 });
  await new Promise((r) => setTimeout(r, 300)); // Anflug (220 ms) vorbei: der Strich läuft ab t
  t += 286; m.rest(); // etwa die Hälfte des Strichs
  const ptr = svg.querySelector("g.pointer"), [x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(ptr.style.transform).slice(1).map(Number);
  m.stop();
  const a = arrow(layoutScene(reihe()), "ac");
  assert.ok(Math.min(...pts(a, 400).map((p) => Math.hypot(p.x - x, p.y - y))) < 2, `Kreide auf dem Bogen: ${x}/${y}`);
  assert.ok(Math.hypot(x - (a.x1 + a.x2) / 2, y - (a.y1 + a.y2) / 2) > 10, "nicht auf der Sehne");
});
test("Kreide fährt den Bogen in Teilstrecken nach", async () => {
  const { win, svg } = chalkBoard();
  const m = createMotion({ svg, textEl: win.document.createElement("div") });
  m.prepare({ lines: [], byId: new Map(), tints: new Map() }, "story", new Map());
  const ptr = svg.querySelector("g.pointer"), seen = [];
  const watch = new win.MutationObserver(() => { const r = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(ptr.style.transform); if (r) seen.push(r.slice(1).map(Number)); });
  watch.observe(ptr, { attributes: true, attributeFilter: ["style"] });
  m.pointer("c", { arrow: "ac", rest: 600 });
  await new Promise((r) => setTimeout(r, 1200)); watch.disconnect(); m.stop();
  const a = arrow(layoutScene(reihe()), "ac"), mid = arrowPoint(a, 0.5);
  assert.ok(seen.some(([x, y]) => Math.hypot(x - mid.x, y - mid.y) < 40), "kommt an der Mitte des Bogens vorbei");
  assert.deepEqual(seen.at(-1), [a.x2, a.y2], "endet am Pfeilende");
});
