import test from "node:test";
import assert from "node:assert/strict";
import { evaluateToggle, renderDemo } from "../src/demo.js";
import { makeDom } from "./dom.js";

const toggle = () => ({ type: "toggle", prompt: "Was passiert?", switches: [{ id: "s", label: "Container gesperrt", on: false }, { id: "t", label: "Cloud Cache", on: false }],
  outcomes: [{ when: { s: true, t: true }, text: "Login klappt über Cache", highlight: ["b"] }, { when: { s: true }, text: "Container gesperrt", highlight: ["a"] }], fallback: "Normal" });
const win = () => ({ type: "window", title: "Host Pool erstellen", start: "s1", screens: [
  { id: "s1", heading: "Basics", fields: [{ label: "Name", value: "hp-<prod>" }], buttons: [{ label: "Weiter", goto: "s2" }, { label: "Hilfe", goto: null, note: "Hier steht ein Hinweis." }, { label: "Kaputt", goto: "gibtsnicht" }] },
  { id: "s2", heading: "Virtual Machines", fields: [], buttons: [{ label: "Zurück", goto: "s1" }] } ] });

test("evaluateToggle: erste passende outcome, sonst fallback", () => {
  const d = toggle();
  assert.equal(evaluateToggle(d, { s: true, t: false }).text, "Container gesperrt");
  assert.deepEqual(evaluateToggle(d, { s: true, t: false }).highlight, ["a"]);
  assert.equal(evaluateToggle(d, { s: true, t: true }).text, "Login klappt über Cache");
  assert.equal(evaluateToggle(d, { s: false, t: false }).text, "Normal");
  assert.deepEqual(evaluateToggle(d, {}).highlight, []);
});
test("toggle-Demo: Schalter umlegen zeigt Folge und meldet Hervorhebung", () => {
  const w = makeDom(); const el = w.document.createElement("div"); const lit = [];
  renderDemo(el, toggle(), { onHighlight: (ids) => lit.push(ids) });
  assert.equal(el.querySelector(".outcome").textContent, "Normal");
  const box = el.querySelectorAll("input[type=checkbox]")[0];
  box.checked = true; box.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(el.querySelector(".outcome").textContent, "Container gesperrt");
  assert.deepEqual(lit.at(-1), ["a"]);
});
test("window-Demo: Button mit goto wechselt den Screen, goto null zeigt note", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderDemo(el, win(), {});
  assert.equal(el.querySelector(".heading").textContent, "Basics");
  assert.equal(el.querySelector("dd").textContent, "hp-<prod>");
  [...el.querySelectorAll("button")].find((b) => b.textContent === "Hilfe").click();
  assert.equal(el.querySelector(".outcome").textContent, "Hier steht ein Hinweis.");
  [...el.querySelectorAll("button")].find((b) => b.textContent === "Weiter").click();
  assert.equal(el.querySelector(".heading").textContent, "Virtual Machines");
});
test("window-Demo mit unbekanntem goto bleibt auf dem Screen", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderDemo(el, win(), {});
  [...el.querySelectorAll("button")].find((b) => b.textContent === "Kaputt").click();
  assert.equal(el.querySelector(".heading").textContent, "Basics");
});
test("renderDemo mit null leert das Element", () => {
  const w = makeDom(); const el = w.document.createElement("div"); el.textContent = "alt";
  renderDemo(el, null, {});
  assert.equal(el.childNodes.length, 0);
});
