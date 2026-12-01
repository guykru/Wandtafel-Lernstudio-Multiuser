// Beschriftungen passen in ihre Kästen (Rückmeldung 1.12.2026: «Energieverbrauch» ragte über den Rand).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeDom } from "./dom.js";
import { renderScene, estWidth, fitFactor, fitLabels } from "../src/scene.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
function board(elements) {
  const win = makeDom('<!DOCTYPE html><body><svg class="board"></svg></body>');
  const svg = win.document.querySelector("svg"); renderScene(svg, { elements });
  return { svg, text: (id, cls = "lbl") => [...svg.querySelectorAll(`[data-el="${id}"] text`)].find((t) => t.classList.contains(cls)) };
}
const fit = (t) => Number(t.style.getPropertyValue("--fit") || 1);

test("Ein langes Wort wird kleiner gesetzt, bis es in den Kasten passt; kurze bleiben, wie sie sind", () => {
  const b = board([{ type: "box", id: "a", col: 0, row: 0, label: "Energieverbrauch" }, { type: "box", id: "j", col: 1, row: 0, label: "Host" }]);
  const t = b.text("a");
  assert.ok(t.classList.contains("fit")); assert.ok(fit(t) < 1 && fit(t) >= 0.55, String(fit(t)));
  assert.ok(estWidth("Energieverbrauch") * fit(t) <= Number(t.getAttribute("data-room")) + 0.5);
  assert.equal(t.textContent, "Energieverbrauch", "ganz, nicht gekürzt");
  assert.equal(b.text("j").classList.contains("fit"), false); assert.equal(fit(b.text("j")), 1);
});
test("Gilt für alle Beschriftungen: Kasten mit Symbol, Symbol, Rahmen, Notiz, Unterzeile, zweizeilig", () => {
  const b = board([
    { type: "box", id: "c", col: 0, row: 0, label: "Profil-Container", icon: "disk", sub: "Verarbeitungsreihenfolge" },
    { type: "icon", id: "d", col: 1, row: 0, icon: "user", label: "Systemadministratorin" },
    { type: "group", id: "h", col: 2, row: 0, rowSpan: 2, label: "Rechenzentrumsverbund" },
    { type: "label", id: "i", col: 3, row: 0, text: "Wasserstoffwirtschaft" },
    { type: "box", id: "e", col: 4, row: 0, label: "Conditional Accesspolicies" }]);
  for (const [id, cls] of [["c", "lbl"], ["c", "sub"], ["d", "lbl"], ["h", "lbl"], ["i", "lbl"], ["e", "lbl"]]) {
    const t = b.text(id, cls), room = Number(t.getAttribute("data-room")), lines = t.children.length ? [...t.children].map((s) => s.textContent) : [t.textContent];
    const base = cls === "sub" ? (t.classList.contains("tight") ? 15 / 24 : 18 / 24) : t.classList.contains("small") ? 20 / 24 : 1;
    for (const line of lines) assert.ok(estWidth(line) * base * fit(t) <= room + 0.5, `${id} ${cls} «${line}»: ${Math.round(estWidth(line) * base * fit(t))} > ${room}`);
  }
});
test("fitFactor: Schätzung zuerst, Messung im Browser hat das letzte Wort; nie unter 0.55", () => {
  assert.equal(fitFactor(100, 120), 1);
  assert.equal(fitFactor(160, 120), 0.75);
  assert.equal(fitFactor(1000, 120), 0.55);
  assert.equal(fitFactor(160, 120, 180), 0.5 < 0.55 ? 0.55 : 0, "gemessen 180 bei Faktor 0.75 → 0.5, begrenzt auf 0.55");
  assert.equal(fitFactor(100, 120, 150), 0.8, "die Schätzung war zu klein: die Messung korrigiert");
  assert.equal(fitFactor(160, 120, 110), 0.75, "passt gemessen: nicht wieder vergrössern");
});
test("fitLabels: misst im Browser nach und staucht, was auch mit kleinster Schrift nicht passt", () => {
  const b = board([{ type: "box", id: "f", col: 0, row: 0, label: "MMMMMMMMMMMM" }]);
  const t = b.text("f"), room = Number(t.getAttribute("data-room"));
  fitLabels(b.svg, (el) => 400 * fit(el)); // gemessen: breiter als geschätzt
  assert.equal(fit(t), 0.55);
  assert.equal(t.getAttribute("textLength"), String(room)); assert.equal(t.getAttribute("lengthAdjust"), "spacingAndGlyphs");
  const c = board([{ type: "box", id: "a", col: 0, row: 0, label: "Energieverbrauch" }]), u = c.text("a");
  fitLabels(c.svg, (el) => 145 * fit(el)); // Kreideschrift ist schmaler als geschätzt: nicht kleiner als nötig
  assert.equal(fit(u), 0.827); assert.equal(u.getAttribute("textLength"), null);
  fitLabels(c.svg, (el) => 100 * fit(el)); assert.equal(fit(u), 1); assert.equal(u.classList.contains("fit"), false);
});
test("CSS: die Schriftgrösse folgt --fit in allen Designs", () => {
  assert.match(css, /svg\.board text\.lbl \{ font-size: calc\(24px \* var\(--fit, 1\)\); \}/);
  assert.match(css, /svg\.board text\.sub\.tight \{ font-size: calc\(15px \* var\(--fit, 1\)\); \}/);
  assert.match(css, /svg\.board text\.lbl\.small \{ font-size: calc\(20px \* var\(--fit, 1\)\);/);
  assert.match(css, /svg\.board text\.sub \{ font-size: calc\(18px \* var\(--fit, 1\)\);/);
  assert.match(css, /svg\.board text\.lbl \{ font-size: calc\(19px \* var\(--fit, 1\)\); font-weight: 500; \}/);
});

// Rückmeldung 1.12.2026: «Defender portal» mit Symbol – die Unterzeile stand nur als «Attack…» da.
test("Kasten mit Symbol, zweizeiliger Beschriftung und Unterzeile: Beschriftung rückt auf eine Zeile, die Unterzeile steht ganz", () => {
  const b = board([{ type: "box", id: "d", col: 0, row: 0, label: "Defender portal", icon: "shield", sub: "Attack surface reduction" }]);
  const lbl = b.text("d"), sub = b.text("d", "sub");
  assert.equal(lbl.textContent, "Defender portal"); assert.equal(lbl.querySelectorAll("tspan").length, 0, "eine Zeile");
  assert.ok(fit(lbl) >= 0.7, String(fit(lbl)));
  assert.equal([...sub.querySelectorAll("tspan")].map((s) => s.textContent).join(" ") || sub.textContent, "Attack surface reduction");
  assert.doesNotMatch(sub.textContent, /…/);
});
test("Was trotzdem gekürzt wird, steht ganz im Tooltip", () => {
  const b = board([{ type: "box", id: "d", col: 0, row: 0, label: "Defender portal", icon: "shield", sub: "Attack surface reduction rules und noch viel mehr Text, der auch in drei Zeilen nicht Platz hat" }]);
  const sub = b.text("d", "sub");
  assert.match(sub.textContent, /…/);
  assert.equal(sub.querySelectorAll("tspan").length, 2, "zwei Zeilen Unterzeile statt einer"); assert.equal(b.text("d").querySelectorAll("tspan").length, 0, "Beschriftung auf einer Zeile");
  assert.equal(b.svg.querySelector('[data-el="d"] title')?.textContent, "Defender portal – Attack surface reduction rules und noch viel mehr Text, der auch in drei Zeilen nicht Platz hat");
});
test("Lange Unterzeile: kleiner gesetzt und notfalls dreizeilig, aber ganz (Rückmeldung «Attack simulation training»)", () => {
  for (const sub of ["Attack simulation training", "Attack surface reduction rules", "Microsoft Secure Score Empfehlungen"]) {
    const b = board([{ type: "box", id: "d", col: 0, row: 0, label: "Defender portal", icon: "shield", sub }]);
    const t = b.text("d", "sub"), shown = ([...t.querySelectorAll("tspan")].map((s) => s.textContent).join(" ") || t.textContent);
    assert.equal(shown, sub, sub); assert.equal(b.svg.querySelector('[data-el="d"] title'), null, "nichts gekürzt");
    // alles innerhalb des Kastens (Höhe 106 px): unterste Zeile höchstens 8 px über dem Rand
    const y = Number(t.getAttribute("y")), n = Math.max(1, t.querySelectorAll("tspan").length), lh = Number(t.getAttribute("data-lh") || 0);
    assert.ok(y + (n - 1) * lh <= 12 + 106 - 8, `${sub}: ${y} + ${n - 1}×${lh}`);
  }
});
test("Gekürzte Beschriftung: der ganze Text steht im Tooltip", () => {
  const b = board([{ type: "box", id: "e", col: 0, row: 0, label: "Conditional Access Policies für Gastkonten" }]);
  assert.match(b.text("e").textContent, /…/);
  assert.equal(b.svg.querySelector('[data-el="e"] title')?.textContent, "Conditional Access Policies für Gastkonten");
});
test("Kompakte Darstellung nur, wenn alles im Kasten bleibt; sonst gekürzt mit Tooltip", () => {
  const b = board([{ type: "box", id: "c", col: 0, row: 0, label: "Conditional Access Policies", icon: "shield", sub: "Attack surface reduction rules apply" }]);
  const g = b.svg.querySelector('[data-el="c"]');
  for (const t of g.querySelectorAll("text")) { const n = Math.max(1, t.querySelectorAll("tspan").length), lh = Number(t.getAttribute("data-lh") || (t.classList.contains("sub") ? 18 : 24)); assert.ok(Number(t.getAttribute("y")) + (n - 1) * lh <= 12 + 106 - 4, t.textContent); }
  assert.ok(g.querySelector("title"), "Tooltip bei Kürzung");
});
