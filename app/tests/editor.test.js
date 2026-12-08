import test from "node:test";
import assert from "node:assert/strict";
import { moveSpot, resizeSpot, renderSpotEditor } from "../src/editor.js";
import { makeDom } from "./dom.js";

const image = () => ({ assetId: "abc123", alt: "Portal", spots: [
  { id: "s1", x: 10, y: 20, w: 30, h: 10, label: "Host pools", text: "Liste", next: false },
  { id: "s2", x: 50, y: 50, w: 20, h: 10, label: "Create", text: "Anlegen", next: true } ] });
const btn = (el, t) => [...el.querySelectorAll("button")].find((b) => b.textContent === t);

test("moveSpot verschiebt und bleibt im Bild", () => {
  assert.deepEqual(moveSpot({ x: 10, y: 20, w: 30, h: 10 }, 5, -5), { x: 15, y: 15, w: 30, h: 10 });
  assert.deepEqual(moveSpot({ x: 10, y: 20, w: 30, h: 10 }, 500, -500), { x: 70, y: 0, w: 30, h: 10 });
});
test("resizeSpot ändert die Grösse, mindestens 2 Prozent, höchstens bis zum Rand", () => {
  assert.deepEqual(resizeSpot({ x: 10, y: 20, w: 30, h: 10 }, 10, 5), { x: 10, y: 20, w: 40, h: 15 });
  assert.deepEqual(resizeSpot({ x: 10, y: 20, w: 30, h: 10 }, -100, 500), { x: 10, y: 20, w: 2, h: 80 });
});
test("Editor zeigt Markierungen mit Feldern; Änderungen landen im Ergebnis", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  const ed = renderSpotEditor(el, image(), { url: "/_blob/abc123" });
  const labels = el.querySelectorAll("input.spot-label");
  assert.equal(labels.length, 2); assert.equal(labels[0].value, "Host pools");
  labels[0].value = "Pools"; labels[0].dispatchEvent(new w.Event("input", { bubbles: true }));
  const texts = el.querySelectorAll("textarea.spot-text");
  texts[1].value = "Neu"; texts[1].dispatchEvent(new w.Event("input", { bubbles: true }));
  const out = ed.getImage();
  assert.equal(out.spots[0].label, "Pools"); assert.equal(out.spots[1].text, "Neu");
  assert.equal(out.assetId, "abc123");
});
test("P14-C2: wird die letzte Markierung gelöscht, liegt der Fokus auf «Neue Markierung»", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  renderSpotEditor(el, { ...image(), spots: [image().spots[0]] }, { url: "/_blob/abc123" });
  const del = el.querySelector("button.spot-delete"); del.focus(); del.click();
  assert.equal(w.document.activeElement, btn(el, "Neue Markierung"));
});
test("Neue Markierung, Löschen und Hauptstelle wählen (nur eine)", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  const ed = renderSpotEditor(el, image(), { url: "/_blob/abc123" });
  btn(el, "Neue Markierung").click();
  assert.equal(ed.getImage().spots.length, 3);
  assert.equal(new Set(ed.getImage().spots.map((s) => s.id)).size, 3);
  const radios = el.querySelectorAll("input.spot-next");
  radios[0].checked = true; radios[0].dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.deepEqual(ed.getImage().spots.map((s) => s.next), [true, false, false]);
  el.querySelectorAll("button.spot-delete")[1].click();
  assert.deepEqual(ed.getImage().spots.map((s) => s.label), ["Host pools", "Neue Markierung"]);
});
test("Pfeiltasten verschieben die gewählte Markierung", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  const ed = renderSpotEditor(el, image(), { url: "/_blob/abc123" });
  const box = el.querySelector(".spot-edit");
  box.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  box.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  assert.deepEqual([ed.getImage().spots[0].x, ed.getImage().spots[0].y], [11, 21]);
  assert.equal(box.style.left, "11%");
});
test("getImage ändert das übergebene Bild nicht", () => {
  const w = makeDom(); const el = w.document.createElement("div"); const src = image();
  const ed = renderSpotEditor(el, src, { url: "" });
  btn(el, "Neue Markierung").click();
  assert.equal(src.spots.length, 2); assert.equal(ed.getImage().spots.length, 3);
});
test("Alt+Pfeiltasten ändern die Grösse der gewählten Markierung", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  const ed = renderSpotEditor(el, image(), { url: "" });
  const box = el.querySelector(".spot-edit");
  box.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
  box.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowUp", altKey: true, bubbles: true }));
  assert.deepEqual([ed.getImage().spots[0].w, ed.getImage().spots[0].h, ed.getImage().spots[0].x], [31, 9, 10]);
});
test("nach dem Löschen einer Markierung liegt der Fokus auf der nächsten gewählten", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  renderSpotEditor(el, image(), { url: "" });
  el.querySelectorAll("button.spot-delete")[0].click();
  assert.equal(w.document.activeElement, el.querySelector(".spot-edit.selected"));
});
