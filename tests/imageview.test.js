import test from "node:test";
import assert from "node:assert/strict";
import { renderImageStep, pulseSpots } from "../src/imageview.js";
import { makeDom } from "./dom.js";

const image = () => ({ assetId: "abc123", alt: "Azure Portal", spots: [
  { id: "s1", x: 10, y: 20, w: 30, h: 10, label: "Host pools", text: "Liste der <Host Pools>", next: false },
  { id: "s2", x: 50, y: 50, w: 20, h: 10, label: "Create", text: "Legt einen an", next: true } ] });
const setup = (img = image(), opts = {}) => { const w = makeDom(); const el = w.document.createElement("div"); const nexts = [];
  renderImageStep(el, img, { url: "/_blob/abc123", onNext: () => nexts.push(1), canNext: true, ...opts }); return { w, el, nexts }; };

test("zeigt das Bild und pro Markierung einen beschrifteten Knopf an der richtigen Stelle", () => {
  const { el } = setup();
  const img = el.querySelector("img");
  assert.equal(img.getAttribute("src"), "/_blob/abc123"); assert.equal(img.alt, "Azure Portal");
  const spots = el.querySelectorAll("button.spot");
  assert.equal(spots.length, 2);
  assert.equal(spots[0].style.left, "10%"); assert.equal(spots[0].style.top, "20%");
  assert.equal(spots[0].style.width, "30%"); assert.equal(spots[0].style.height, "10%");
  assert.equal(spots[0].getAttribute("aria-label"), "Host pools");
  assert.ok(spots[1].classList.contains("next"));
});
test("Klick auf einen Info-Punkt zeigt Beschriftung und Erklärung wörtlich", () => {
  const { el, nexts } = setup();
  el.querySelectorAll("button.spot")[0].click();
  assert.equal(el.querySelector(".spotinfo .label").textContent, "Host pools");
  assert.equal(el.querySelector(".spotinfo .text").textContent, "Liste der <Host Pools>");
  assert.equal(nexts.length, 0);
});
test("Klick auf die Hauptstelle führt weiter; ohne Folgeschritt zeigt er nur die Erklärung", () => {
  const a = setup(); a.el.querySelectorAll("button.spot")[1].click();
  assert.equal(a.nexts.length, 1);
  const b = setup(image(), { canNext: false }); b.el.querySelectorAll("button.spot")[1].click();
  assert.equal(b.nexts.length, 0);
  assert.equal(b.el.querySelector(".spotinfo .label").textContent, "Create");
});
test("Klick neben die Markierungen nennt die Hauptstelle als Hinweis", () => {
  const { w, el } = setup();
  el.querySelector("img").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  assert.match(el.querySelector(".spotinfo").textContent, /«Create» führt weiter/);
});
test("ohne Hauptstelle gibt ein Klick daneben keinen Hinweis", () => {
  const img = image(); img.spots[1].next = false;
  const { w, el } = setup(img);
  el.querySelector("img").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  assert.equal(el.querySelector(".spotinfo").textContent, "");
});
test("pulseSpots hebt nur die genannten Markierungen hervor", () => {
  const { el } = setup();
  pulseSpots(el, ["s2"]);
  const spots = el.querySelectorAll("button.spot");
  assert.equal(spots[0].classList.contains("pulse"), false); assert.equal(spots[1].classList.contains("pulse"), true);
  pulseSpots(el, []);
  assert.equal(spots[1].classList.contains("pulse"), false);
});
test("Bild ohne Markierungen und fehlende url werfen nicht", () => {
  const { el } = setup({ assetId: "x", alt: "", spots: [] }, { url: "" });
  assert.equal(el.querySelectorAll("button.spot").length, 0);
  assert.match(el.textContent, /Bild ist hier nicht verfügbar/);
});
test("lädt das Bild nicht, steht ein Hinweis da und die Markierungen sind weg", () => {
  const { w, el } = setup();
  el.querySelector("img").dispatchEvent(new w.Event("error"));
  assert.match(el.textContent, /Bild ist hier nicht verfügbar/);
  assert.equal(el.querySelectorAll("button.spot").length, 0);
});
