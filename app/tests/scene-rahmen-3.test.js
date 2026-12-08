// Rahmen, Teil 3: Reiter und Pfeilbeschriftung (Design 3.12.2026, docs/superpowers/specs/2026-12-03-rahmen-beschriftung-3-design.md).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layoutScene, renderScene, estWidth, BOARD } from "../src/scene.js";
import { makeDom, makeSvg } from "./dom.js";
import { arrowBoxes } from "../src/narrate-board.js";
import { playAnim } from "../src/anim.js";
import { revealAll } from "../src/scene.js";

const grp = (id, col, row, colSpan, rowSpan, label) => ({ type: "group", id, col, row, colSpan, rowSpan, label });
const bx = (id, col, row, o = {}) => ({ type: "box", id, col, row, colSpan: 1, rowSpan: 1, label: id, ...o });
const arr = (id, from, to, label) => ({ type: "arrow", id, from, to, label });
const byId = (l, id) => l.boxes.find((b) => b.id === id) ?? l.arrows.find((a) => a.id === id);
// Geschätzte Fläche einer Rahmenbeschriftung (wie Teil 2) und einer Pfeilbeschriftung (Unterzeile, 18 zu 24 px).
const titleBox = (b) => ({ x: b.title.x, y: b.title.y - 18, w: Math.min(b.title.room, estWidth(b.title.text) * 20 / 24), h: 24 });
const labelBox = (a) => { const w = estWidth(a.label) * 0.75; return { x: a.anchor === "start" ? a.lx : a.anchor === "end" ? a.lx - w : a.lx - w / 2, y: a.ly - 18, w, h: 24 }; }; // gemessen im Chrome (Kreide 18 px: 18 über, 6 unter der Grundlinie)
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const solids = (l) => l.boxes.filter((b) => b.type !== "group");
const titled = (l) => l.boxes.filter((b) => b.type === "group" && b.title.text);

function noOverlap(l) {
  for (const g of titled(l)) {
    for (const b of solids(l)) assert.ok(!hit(titleBox(g), b), `Beschriftung ${g.id} überlappt ${b.id}`);
    for (const o of titled(l)) if (o !== g) assert.ok(!hit(titleBox(g), titleBox(o)), `Beschriftungen ${g.id}/${o.id}`);
  }
}

// ---------- 1. Reiter statt zweiter Titelzeile ----------
const doppelt = () => ({ elements: [grp("a", 0, 0, 3, 3, "Azure Landing Zone"), grp("b", 0, 0, 2, 2, "Hub-Netz"),
  bx("r", 0, 0, { label: "VPN", sub: "IPsec", icon: "server" }), bx("s", 1, 0, { label: "Firewall" }), bx("q", 2, 0, { label: "DNS" })] });
test("1: doppeltes B wird Reiter – innere Beschriftung auf der eigenen Linie, Kästen rücken einmal", () => {
  const l = layoutScene(doppelt()), a = byId(l, "a"), b = byId(l, "b");
  assert.equal(a.title.variant, "B", "der äusserste Rahmen behält B");
  assert.equal(b.title.variant, "T", "innerer Rahmen: Reiter");
  assert.equal(b.title.y, b.y + 6, "senkrecht auf der Linie zentriert");
  assert.equal(b.title.x, b.x + 16, "linksbündig 16 px vom linken Rand");
  assert.ok(b.title.y - 18 >= a.title.y + 6 + 2, "unter der äusseren Beschriftung");
  for (const id of ["r", "s"]) { const k = byId(l, id); assert.ok(k.y >= b.title.y + 6 + 2, `${id} unter dem Reiter`); assert.ok(k.h >= 54, `${id} höher als heute (48): ${k.h}`); }
  assert.deepEqual([byId(l, "q").y, byId(l, "q").h], [38, 80], "ausserhalb des inneren Rahmens: einmal 26 px");
  noOverlap(l);
  const r = byId(l, "r"); assert.ok(r.y >= b.y && r.y + r.h <= b.y + b.h, "Inhalt bleibt im inneren Rahmen");
});
test("1: drei Ebenen oben links – zwei Reiter, nichts überlappt, Kästen höher als heute (16 px)", () => {
  const l = layoutScene({ elements: [grp("a", 0, 0, 4, 4, "Tenant"), grp("b", 0, 0, 3, 3, "Abonnement"), grp("c", 0, 0, 2, 2, "Ressourcengruppe"),
    bx("k1", 0, 0), bx("k2", 1, 0), bx("k3", 2, 0), bx("k4", 3, 0)] });
  assert.deepEqual(["a", "b", "c"].map((id) => byId(l, id).title.variant), ["B", "T", "T"]);
  noOverlap(l);
  for (const id of ["k1", "k2"]) assert.ok(byId(l, id).h > 16, `${id}: ${byId(l, id).h}`);
  const b = byId(l, "b"), c = byId(l, "c");
  assert.ok(c.y - b.y >= 3, "Linien getrennt");
  assert.ok(c.title.y - 18 >= b.title.y + 6 + 2, "Reiter untereinander");
});
test("1: Reiter, wenn der äussere Rahmen A hat – nie über der äusseren Linie, Kästen frei", () => {
  const l = layoutScene({ elements: [grp("o", 0, 0, 6, 4, "Rechenzentrum Zürich"), grp("i", 0, 0, 3, 3, "Netzwerk-Zone DMZ"), bx("x", 0, 0), bx("y", 1, 0), bx("z", 2, 0)] });
  const o = byId(l, "o"), i = byId(l, "i");
  assert.equal(o.title.variant, "A");
  assert.equal(i.title.variant, "T");
  assert.ok(i.title.y - 18 >= o.y + 2, "Reiter unter der äusseren Linie");
  for (const id of ["x", "y", "z"]) assert.ok(byId(l, id).y >= i.title.y + 8, id);
  noOverlap(l);
});
test("1: Reiter zu lang – gekürzt mit «…», ganzer Text im Tooltip", () => {
  const s = { elements: [grp("o", 0, 0, 3, 2, "Aussen"), grp("i", 0, 0, 1, 2, "Ein sehr langer Name für einen schmalen Rahmen"), bx("k", 0, 0), bx("m", 1, 0), bx("n", 2, 0)] };
  const i = byId(layoutScene(s), "i");
  assert.equal(i.title.variant, "T");
  assert.match(i.title.text, /…$/);
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, s);
  const g = svg.querySelector('[data-el="i"]');
  assert.equal(g.querySelector("title").textContent, "Ein sehr langer Name für einen schmalen Rahmen");
  assert.ok(g.querySelector("text").classList.contains("tab"), "Reiter-Klasse");
});
test("1: Reiter-Halo breiter (8 px), damit die Linie hinter dem Text unterbrochen ist", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /svg\.board text\.halo\.tab\s*{[^}]*stroke-width:\s*8px/);
});
test("1: gleiche Szene, gleiches Ergebnis", () => { assert.deepEqual(layoutScene(doppelt()), layoutScene(doppelt())); });

// ---------- 2. Pfeilbeschriftung zwischen nahen Kästen ----------
const free = (l, a) => { for (const b of solids(l)) assert.ok(!hit(labelBox(a), b), `${a.id} berührt ${b.id}`); for (const g of titled(l)) assert.ok(!hit(labelBox(a), titleBox(g)), `${a.id} berührt Beschriftung ${g.id}`); };
const inBoard = (a) => { const r = labelBox(a); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= BOARD.w && r.y + r.h <= BOARD.h, "innerhalb der Tafel"); };
test("2: mittig, wenn dort Platz ist (wie bisher)", () => {
  const l = layoutScene({ elements: [bx("a", 0, 1), bx("c", 3, 1), arr("ac", "a", "c", "HTTPS")] }), a = byId(l, "ac");
  assert.deepEqual([a.lx, a.ly, a.anchor], [(a.x1 + a.x2) / 2, (a.y1 + a.y2) / 2 - 8, "middle"]);
});
test("2: waagrecht zwischen nahen Kästen – über der Lücke, 8 px über dem höheren Kasten", () => {
  const l = layoutScene({ elements: [bx("a", 1, 1), bx("b", 2, 1), arr("ab", "a", "b", "HTTPS, Port 443")] }), a = byId(l, "ab");
  assert.equal(a.anchor, "middle");
  assert.equal(a.lx, (a.x1 + a.x2) / 2, "mittig über der Lücke");
  assert.equal(a.ly + 6, 142 - 8, "Unterkante 8 px über den Kästen");
  free(l, a); inBoard(a);
});
test("2: waagrecht, oben kein Platz (Tafelrand) – unter den Kästen", () => {
  const l = layoutScene({ elements: [bx("a", 1, 0), bx("b", 2, 0), arr("ab", "a", "b", "HTTPS, Port 443")] }), a = byId(l, "ab");
  assert.equal(a.ly - 18, 118 + 8);
  free(l, a); inBoard(a);
});
test("2: senkrecht zwischen nahen Kästen – rechts daneben, auf Höhe der Lücke", () => {
  const l = layoutScene({ elements: [bx("a", 1, 1), bx("b", 1, 2), arr("ab", "a", "b", "TCP 5432")] }), a = byId(l, "ab");
  assert.equal(a.anchor, "start");
  assert.equal(a.lx, 308 + 8, "rechts der Kästen");
  assert.equal(a.ly - 6, (a.y1 + a.y2) / 2, "Mitte der Lücke");
  free(l, a); inBoard(a);
});
test("2: senkrecht, rechts belegt – links daneben", () => {
  const l = layoutScene({ elements: [bx("a", 5, 1), bx("b", 5, 2), arr("ab", "a", "b", "TCP 5432")] }), a = byId(l, "ab");
  assert.equal(a.anchor, "end");
  assert.equal(a.lx, 812 - 8);
  free(l, a); inBoard(a);
});
test("2: nie über eine andere Pfeilbeschriftung oder eine Rahmenbeschriftung", () => {
  const l = layoutScene({ elements: [grp("g", 0, 1, 4, 2, "Zone"), bx("a", 1, 1), bx("b", 2, 1), bx("c", 1, 2), bx("d", 2, 2), arr("ab", "a", "b", "HTTPS, Port 443"), arr("cd", "c", "d", "HTTPS, Port 443")] });
  const ab = byId(l, "ab"), cd = byId(l, "cd");
  free(l, ab); free(l, cd);
  assert.ok(!hit(labelBox(ab), labelBox(cd)));
});
test("2: Rendern nutzt die berechnete Stelle", () => {
  const s = { elements: [bx("a", 1, 1), bx("b", 1, 2), arr("ab", "a", "b", "TCP 5432")] };
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, s);
  const t = svg.querySelector('[data-of="ab"] text'), a = byId(layoutScene(s), "ab");
  assert.deepEqual([Number(t.getAttribute("x")), Number(t.getAttribute("y")), t.getAttribute("text-anchor")], [a.lx, a.ly, "start"]);
});

// ---------- Chrome: Inhalt niedriger Kästen ----------
const iconBox = (svg, id) => { const ico = svg.querySelector(`[data-el="${id}"] .icon`); if (!ico) return null;
  const [, x, y, k] = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/.exec(ico.getAttribute("transform")).map(Number); return { y, h: 24 * k }; };
test("Chrome: das Symbol eines niedrigen Kastens bleibt im Kasten (kleiner oder weggelassen); Name und Unterzeile ebenso", () => {
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, doppelt());
  const r = byId(layoutScene(doppelt()), "r"), ico = iconBox(svg, "r");
  if (ico) assert.ok(ico.y >= r.y + 2 && ico.y + ico.h <= r.y + r.h - 2, `Symbol ${ico.y}–${ico.y + ico.h} im Kasten ${r.y}–${r.y + r.h}`);
  const ys = [...svg.querySelectorAll('[data-el="r"] text')].map((t) => Number(t.getAttribute("y")));
  assert.ok(ys.every((y) => y - 18 >= r.y && y + 5 <= r.y + r.h), `Texte ${ys} im Kasten ${r.y}–${r.y + r.h}`);
});
test("Symbol bleibt 30 px, wo Platz ist (normaler Kasten mit Unterzeile)", () => {
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, { elements: [bx("v", 0, 0, { label: "VPN", sub: "IPsec", icon: "server" })] });
  assert.equal(iconBox(svg, "v").h, 30);
});

// ---------- Befunde des Prüfers ----------
test("Prüfer A1: Reiter überlappt die Beschriftung eines kreuzenden Rahmens nicht", () => {
  const l = layoutScene({ elements: [grp("a", 1, 0, 4, 2, "Identität und Zugriff"), grp("b", 3, 0, 2, 1, "Speicher"), grp("c", 3, 0, 1, 2, "Azure Landing Zone")] });
  noOverlap(l);
});
test("Prüfer A2: die Notiz im ruhigen Modus weicht der Pfeilbeschriftung an ihrer wirklichen Stelle aus", () => {
  const elements = [bx("a", 0, 0), bx("b", 1, 0), arr("ab", "a", "b", "sendet Daten")];
  const a = byId(layoutScene({ elements }), "ab"), parts = arrowBoxes(elements).get("ab");
  assert.notEqual(a.ly, (a.y1 + a.y2) / 2 - 8, "Beschriftung nicht in der Mitte (Voraussetzung)");
  assert.ok(parts.some((r) => hit(r, labelBox(a))), "Ausweichfläche deckt die Beschriftung");
});
// Seit dem Mockup vom 5.12.2026 steht die Beschriftung neben ihrer Linie: Der steile Pfeil (rechter Rand von a zum linken von b)
// bekommt sie seitlich daneben, nie auf der Linie und nie auf einem Kasten.
test("Prüfer B4: diagonal zwischen (0,0) und (1,1) – Beschriftung neben der Linie, nicht darauf", () => {
  const l = layoutScene({ elements: [bx("a", 0, 0), bx("b", 1, 1), bx("c", 0, 1), arr("ab", "a", "b", "repliziert nach")] }), a = byId(l, "ab");
  const r = labelBox(a);
  for (let i = 0; i <= 80; i++) { const t = i / 80, x = a.x1 + (a.x2 - a.x1) * t, y = a.y1 + (a.y2 - a.y1) * t; assert.ok(!(x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h), "nicht auf der Linie"); }
  free(l, a); inBoard(a);
});
test("Prüfer C3: Zustands-Unterzeile rechnet mit der wirklichen Symbolgrösse", () => {
  const sc = doppelt(); sc.elements[3] = bx("s", 1, 0, { label: "Firewall", icon: "server" }); // niedriger Kasten (56 px): Symbol 24 px
  const win = makeDom(), svg = makeSvg(win); renderScene(svg, sc); revealAll(svg);
  const g = svg.querySelector('[data-el="s"]'), ico = g.querySelector(".icon");
  const k = Number(/scale\(([\d.]+)\)/.exec(ico.getAttribute("transform"))[1]), cy = Number(g.getAttribute("data-cy"));
  assert.ok(24 * k < 30, "Voraussetzung: verkleinertes Symbol");
  playAnim(svg, { type: "state", el: "s", sub: "aktiv" }, { quiet: true });
  assert.ok(ico.isConnected);
  assert.equal(Number(g.querySelector("text.lbl").getAttribute("y")), cy + 6 - 10 + (24 * k + 4) / 2);
});

