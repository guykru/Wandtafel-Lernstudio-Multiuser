import test from "node:test";
import assert from "node:assert/strict";
import { createTabs } from "../src/tabs.js";
import { makeDom } from "./dom.js";

function setup() {
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined) n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const picked = [];
  const tabs = createTabs(h, [["text", "Erklärung"], ["commands", "Befehle"], ["demo", "Ausprobieren"]], { label: "Bereiche der Lektion", onPick: (id) => picked.push(id) });
  const panels = { text: tabs.panel("text", h("p", { text: "T" })), commands: tabs.panel("commands", h("p", { text: "C" })), demo: tabs.panel("demo") };
  doc.body.append(tabs.bar, ...Object.values(panels));
  const tab = (id) => doc.getElementById(`tab-${id}`);
  const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
  return { win, doc, tabs, panels, tab, key, picked };
}

test("Aufbau: Reiterleiste mit Rollen, der erste Reiter ist gewählt, nur sein Bereich ist sichtbar", () => {
  const { tabs, panels, tab } = setup();
  assert.equal(tabs.bar.getAttribute("role"), "tablist");
  assert.equal(tabs.bar.getAttribute("aria-label"), "Bereiche der Lektion");
  assert.equal(tab("text").getAttribute("aria-selected"), "true");
  assert.equal(tab("commands").getAttribute("aria-selected"), "false");
  assert.equal(panels.text.hidden, false); assert.equal(panels.commands.hidden, true);
  assert.equal(panels.commands.getAttribute("role"), "tabpanel");
  assert.equal(panels.commands.getAttribute("aria-labelledby"), "tab-commands");
  assert.equal(tab("commands").getAttribute("aria-controls"), panels.commands.id);
  assert.equal(tabs.current(), "text");
});
test("Klick wählt den Reiter; nur ein Bereich ist sichtbar; onPick meldet die Wahl", () => {
  const { panels, tab, tabs, picked } = setup();
  tab("commands").click();
  assert.equal(panels.text.hidden, true); assert.equal(panels.commands.hidden, false);
  assert.equal(tab("commands").tabIndex, 0); assert.equal(tab("text").tabIndex, -1);
  assert.equal(tabs.current(), "commands");
  assert.deepEqual(picked, ["commands"]);
});
test("Pfeiltasten, Pos1 und Ende wandern über die wählbaren Reiter und setzen den Fokus", () => {
  const { doc, tabs, tab, key } = setup();
  tabs.enable("demo", false);
  tab("text").focus();
  key(tab("text"), "ArrowRight");
  assert.equal(tabs.current(), "commands"); assert.equal(doc.activeElement, tab("commands"));
  key(tab("commands"), "ArrowRight");
  assert.equal(tabs.current(), "text", "der gesperrte Reiter wird übersprungen, am Ende geht es vorn weiter");
  key(tab("text"), "ArrowLeft");
  assert.equal(tabs.current(), "commands");
  key(tab("commands"), "Home"); assert.equal(tabs.current(), "text");
  key(tab("text"), "End"); assert.equal(tabs.current(), "commands");
});
test("enable(false) sperrt den Reiter; ist er gerade gewählt, springt die Ansicht auf den ersten", () => {
  const { tabs, tab, panels } = setup();
  tab("commands").click();
  tabs.enable("commands", false);
  assert.equal(tab("commands").disabled, true);
  assert.equal(tabs.current(), "text"); assert.equal(panels.text.hidden, false);
  tabs.pick("commands");
  assert.equal(tabs.current(), "text", "ein gesperrter Reiter lässt sich nicht wählen");
  tabs.enable("commands", true); tabs.pick("commands");
  assert.equal(tabs.current(), "commands");
});
test("dot() markiert einen Reiter mit Inhalt, sichtbar und für Vorleseprogramme", () => {
  const { tabs, tab } = setup();
  tabs.dot("commands", true);
  assert.ok(tab("commands").classList.contains("has"));
  assert.equal(tab("commands").getAttribute("aria-describedby"), "tabs-hint");
  tabs.dot("commands", false);
  assert.equal(tab("commands").classList.contains("has"), false);
  assert.equal(tab("commands").getAttribute("aria-describedby"), null);
});
