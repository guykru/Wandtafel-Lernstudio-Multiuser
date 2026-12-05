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

// ---------- Unabhängige Prüfung (5.12.2026): Befunde, je mit Test ----------
const css = () => readFileSync(new URL("../styles.css", import.meta.url), "utf8");
test("Prüfer 1: ein Bogen wird nie zur gefüllten Fläche (Störfall, Zustand)", () => {
  assert.match(css(), /svg\.board \.el-arrow \.stroke\s*\{[^}]*fill:\s*none\s*!important/);
});
test("Prüfer 2: Tafelgrund der Pfeilbeschriftung gewinnt gegen text.halo", () => {
  const s = css(), at = s.indexOf("svg.board .el-arrow-label text.halo"), halo = s.indexOf("svg.board text.halo {");
  assert.ok(at > 0, "eigene Regel mit .halo (höhere Spezifität)"); assert.ok(at > halo, "steht nach text.halo");
  assert.match(s.slice(at, s.indexOf("}", at)), /stroke:\s*var\(--surface\)[^}]*stroke-width:\s*6px/);
});
test("Prüfer 3: Paket wandert gleichmässig (linear), hält an den Zwischenpunkten nicht an", () => {
  assert.match(css(), /svg\.board \.packet \{[^}]*animation: packet \.9s linear both/);
});
test("Prüfer 4: Kreide folgt dem Bogen nach Weglänge, Dauer nach Bogenlänge, Winkel nach der Anfangsrichtung", async () => {
  const sc = { elements: [bx("a", 1, 0), bx("b", 1, 1), bx("c", 1, 2), bx("d", 1, 3), arr("ad", "a", "d")] };
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, sc); revealAll(svg);
  const ptr = win.document.createElementNS("http://www.w3.org/2000/svg", "g"); ptr.setAttribute("class", "pointer"); svg.appendChild(ptr);
  const a = arrow(layoutScene(sc), "ad"); assert.ok(a.qx !== undefined, "Voraussetzung: Bogen");
  const m = createMotion({ svg, textEl: win.document.createElement("div") });
  m.prepare({ lines: [], byId: new Map(), tints: new Map() }, "story", new Map());
  const seen = []; const watch = new win.MutationObserver(() => { const r = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(ptr.style.transform); if (r) seen.push(r.slice(1).map(Number)); });
  watch.observe(ptr, { attributes: true, attributeFilter: ["style"] });
  m.pointer("d", { arrow: "ad", rest: 5000 });
  const deg = Number(ptr.querySelector("rect.chalk").getAttribute("data-deg"));
  await new Promise((r) => setTimeout(r, 1400)); watch.disconnect(); m.stop();
  const path = seen.slice(seen.findIndex(([x, y]) => x === a.x1 && y === a.y1));
  const steps = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1])).filter((d) => d > 0.5);
  assert.ok(steps.length >= 6, `Teilstrecken: ${steps.length}`);
  assert.ok(Math.max(...steps) / Math.min(...steps) < 1.3, `gleich lange Teilstrecken: ${steps.map((d) => d.toFixed(0)).join(", ")}`);
  // Anfangsrichtung: Die Kreide liegt hinter der Spitze, gegen die Tangente am Anfang (nicht gegen die Sehne)
  const p = arrowPoint(a, 0.02), back = Math.atan2(a.y1 - p.y, a.x1 - p.x) * 180 / Math.PI;
  const norm = (x) => ((x % 360) + 360) % 360, diff = Math.abs(((norm(deg) - norm(back) + 540) % 360) - 180);
  assert.ok(Math.abs(diff - 35) < 2, `35° neben der Anfangsrichtung: ${deg} gegen ${back.toFixed(0)}`);
});
test("Prüfer 4: Dauer des Strichs nach Bogenlänge", () => {
  const sc = { elements: [bx("a", 1, 0), bx("b", 1, 1), bx("c", 1, 2), bx("d", 1, 3), arr("ad", "a", "d")] };
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, sc);
  const m = createMotion({ svg, textEl: win.document.createElement("div") });
  const plan = { lines: [{ links: [] }], byId: new Map([["ad", { type: "arrow" }]]), tints: new Map() };
  m.prepare(plan, "story", new Map());
  m.appeared(["ad"], { k: 0, w: -1, rest: 6000 });
  const g = svg.querySelector('[data-el="ad"]'), total = ["--draw-wait", "--draw-ms"].reduce((s, k) => s + Number.parseFloat(g.style.getPropertyValue(k)), 0);
  const a = arrow(layoutScene(sc), "ad"), L = pts(a, 200).slice(1).reduce((s, p, i, all) => s + dist(p, i ? all[i - 1] : { x: a.x1, y: a.y1 }), 0);
  assert.equal(total, Math.round(Math.min(900, Math.max(300, 220 + L * 1.1))));
});
test("Prüfer 5: auch um hohe Kästen herum ein Bogen; findet sich keiner, liegt die Beschriftung nicht auf einem Kasten", () => {
  const hoch = { elements: [bx("a", 0, 1, { colSpan: 2 }), bx("b", 4, 1, { colSpan: 2 }), bx("c", 2, 0, { rowSpan: 3 }), arr("ab", "a", "b", "repliziert")] };
  const l = layoutScene(hoch), a = arrow(l, "ab"), c = box(l, "c");
  for (const p of pts(a)) assert.ok(!inside(p, c), `durch c bei ${p.x.toFixed(0)}/${p.y.toFixed(0)}`);
  const voll = { elements: ["a", "b", "c", "d", "e", "f"].map((id, i) => bx(id, i, 0)).concat(["g", "h", "i", "j", "k", "l"].map((id, i) => bx(id, i, 1)), [arr("af", "a", "f", "liefert"), arr("gl", "g", "l", "meldet")]) };
  const v = layoutScene(voll);
  for (const x of v.arrows) for (const b of solids(v)) assert.ok(!hit(labelBox(x), b), `«${x.label}» auf ${b.id}`);
});
test("Prüfer 6: lange Linien werden dicht genug geprüft (eine Beschriftung liegt nie auf einer Ecke einer Linie)", () => {
  const sc = { elements: [bx("a", 0, 0), bx("b", 5, 3), bx("c", 0, 3), bx("d", 5, 0), arr("ab", "a", "b", "eins"), arr("cd", "c", "d", "zwei"), arr("ad", "a", "d", "drei"), arr("cb", "c", "b", "vier")] };
  const l = layoutScene(sc);
  for (const x of l.arrows) { const r = labelBox(x); for (const o of l.arrows) for (const p of pts(o, 600)) assert.ok(!inside(p, r), `${x.id} auf ${o.id}`); }
});

// ---------- Nachprüfung (5.12.2026) ----------
test("Nachprüfung 1: auch bei Störfall (chk-bad, what-down) und chk-ok bleibt ein Bogen ungefüllt", () => {
  const s = css(), bad = s.indexOf("svg.board .el.what-down .stroke, svg.board .el.chk-bad .stroke"), fix = s.indexOf("svg.board .el.el-arrow.what-down .stroke");
  assert.ok(bad > 0 && fix > bad, "Regel für Pfeile nach der Störfall-Regel, mit höherer Spezifität");
  assert.match(s.slice(fix, s.indexOf("}", fix)), /\.el\.el-arrow\.chk-bad \.stroke[^{]*\.el\.el-arrow\.chk-ok \.stroke[^{]*\{\s*fill:\s*none\s*!important/);
});
test("Nachprüfung A: Umweg über die Querseite teilt sich den Rand mit anderen Linien (verschiedene Punkte)", () => {
  const sc = { elements: [bx("a", 0, 1, { colSpan: 2 }), bx("b", 4, 1, { colSpan: 2 }), bx("c", 2, 0, { rowSpan: 3 }), bx("d", 0, 3, { colSpan: 2 }), arr("ab", "a", "b", "liefert"), arr("ad", "a", "d", "meldet")] };
  const l = layoutScene(sc), ab = arrow(l, "ab"), ad = arrow(l, "ad");
  assert.ok(dist({ x: ab.x1, y: ab.y1 }, { x: ad.x1, y: ad.y1 }) >= 20, `ab ${ab.x1}/${ab.y1}, ad ${ad.x1}/${ad.y1}`);
  for (const x of l.arrows) { for (const b of solids(l)) if (b.id !== x.fromId && b.id !== x.toId) for (const p of pts(x)) assert.ok(!inside(p, b), `${x.id} durch ${b.id}`);
    assert.ok(onBorder({ x: x.x1, y: x.y1 }, box(l, x.fromId)) && onBorder({ x: x.x2, y: x.y2 }, box(l, x.toId)), `${x.id} am Rand`); }
});
test("Nachprüfung B: volles Raster mit blockierten Linien bleibt schnell", () => {
  const ids = Array.from({ length: 24 }, (_, i) => `k${i}`);
  const sc = { elements: [...ids.map((id, i) => bx(id, i % 6, Math.floor(i / 6))), ...Array.from({ length: 10 }, (_, i) => arr(`p${i}`, ids[i], ids[23 - i], `Linie ${i}`))] };
  for (let i = 0; i < 3; i++) layoutScene(sc); // aufwärmen
  const t = []; for (let i = 0; i < 9; i++) { const s = performance.now(); layoutScene(sc); t.push(performance.now() - s); }
  t.sort((p, q) => p - q);
  // allein gemessen etwa 10 ms (vor der Vorprüfung 45 ms); grosszügige Grenze, weil die Suite parallel läuft
  assert.ok(t[4] < 100, `Median ${t[4].toFixed(1)} ms`);
});
