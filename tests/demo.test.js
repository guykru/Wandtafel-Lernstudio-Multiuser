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

// ---------- Verständliche Demo ----------
test("toggle-Demo erklärt sich: Titel, Anleitung, Schalter mit Zustand, beschriftetes Ergebnis", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderDemo(el, toggle(), {});
  assert.equal(el.querySelector(".demo-tag").textContent, "Probier es aus");
  assert.match(el.querySelector(".demo-hint").textContent, /Schalte .* um/);
  const sw = el.querySelector("input");
  assert.equal(sw.getAttribute("role"), "switch");
  assert.equal(el.querySelector(".switch .state").textContent, "Aus");
  assert.equal(el.querySelector(".result-label").textContent, "Ausgangslage");
  sw.checked = true; sw.dispatchEvent(new w.Event("change"));
  assert.equal(el.querySelector(".switch .state").textContent, "Ein");
  assert.equal(el.querySelector(".result-label").textContent, "Das passiert jetzt");
  assert.ok(el.querySelector(".result").classList.contains("changed"));
});
test("toggle-Demo: «Zurücksetzen» stellt die Ausgangslage wieder her und löscht die Hervorhebung", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  const lit = [];
  renderDemo(el, toggle(), { onHighlight: (ids) => lit.push(ids) });
  const reset = [...el.querySelectorAll("button")].find((b) => b.textContent === "Zurücksetzen");
  assert.equal(reset.hidden, true);
  const sw = el.querySelector("input");
  sw.checked = true; sw.dispatchEvent(new w.Event("change"));
  assert.equal(reset.hidden, false);
  reset.click();
  assert.equal(sw.checked, false);
  assert.equal(el.querySelector(".result-label").textContent, "Ausgangslage");
  assert.deepEqual(lit.at(-1), []);
  assert.equal(reset.hidden, true);
});
test("window-Demo hat denselben Kopf und eine Anleitung", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderDemo(el, win(), {});
  assert.equal(el.querySelector(".demo-tag").textContent, "Probier es aus");
  assert.match(el.querySelector(".demo-hint").textContent, /Klick/);
});

// ---------- Regler ----------
const slider = () => ({ type: "slider", prompt: "Wie voll ist der Host?", label: "Sitzungen", min: 0, max: 20, step: 5, start: 5, unit: "Benutzer",
  ranges: [{ upTo: 10, text: "Der Host hat Reserve.", highlight: ["a"] }, { upTo: 20, text: "Der Host ist voll.", highlight: ["b"] }] });
test("evaluateSlider: der erste Bereich, dessen Grenze der Wert nicht überschreitet; darüber der letzte", async () => {
  const { evaluateSlider } = await import("../src/demo.js");
  assert.equal(evaluateSlider(slider(), 5).text, "Der Host hat Reserve.");
  assert.equal(evaluateSlider(slider(), 10).text, "Der Host hat Reserve.");
  assert.equal(evaluateSlider(slider(), 15).text, "Der Host ist voll.");
  assert.equal(evaluateSlider(slider(), 99).text, "Der Host ist voll.");
});
test("Regler: zeigt Wert und Folge, Ziehen ändert beides und hebt Elemente hervor, Zurücksetzen stellt den Start her", () => {
  const w = makeDom("<div id='d'></div>"); const el = w.document.getElementById("d");
  const seen = [];
  renderDemo(el, slider(), { onHighlight: (ids) => seen.push(ids) });
  const input = el.querySelector('input[type="range"]');
  assert.equal(input.value, "5");
  assert.equal(input.getAttribute("aria-label"), "Sitzungen");
  assert.match(el.querySelector(".slider-value").textContent, /5 Benutzer/);
  assert.equal(el.querySelector(".outcome").textContent, "Der Host hat Reserve.");
  input.value = "20"; input.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.equal(el.querySelector(".outcome").textContent, "Der Host ist voll.");
  assert.deepEqual(seen.at(-1), ["b"]);
  [...el.querySelectorAll("button")].find((b) => b.textContent === "Zurücksetzen").click();
  assert.equal(input.value, "5");
  assert.equal(el.querySelector(".outcome").textContent, "Der Host hat Reserve.");
});

test("Regler: die Beschriftung für Vorlesehilfen ist vor dem Übersetzen geschützt", () => {
  const w = makeDom("<div id='d'></div>"); const el = w.document.getElementById("d");
  renderDemo(el, slider(), {});
  assert.equal(el.querySelector('input[type="range"]').getAttribute("translate"), "no");
});
