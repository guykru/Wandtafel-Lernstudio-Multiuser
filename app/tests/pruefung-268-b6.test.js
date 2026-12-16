// Fable-Prüfung PR 268, B-6: Schnellsuche – das Nachzeichnen nach dem Laden des Wörterbuchs setzt die Auswahl zurück.
import test from "node:test";
import assert from "node:assert/strict";

const { JSDOM } = await import("jsdom");
const { createQuickOpen, loadEnglishNames } = await import("../src/quick-open.js");
const win = new JSDOM("<!DOCTYPE html><body></body>", { url: "https://x.test/" }).window, doc = win.document;
const h = (tag, props = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === "text") n.textContent = v; else if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
const lessons = ["Alpha eins", "Alpha zwei", "Alpha drei"].map((title, i) => ({ id: `l${i}`, title, steps: [] }));
const key = (q, k) => q.node.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true }));
const sel = (q) => [...q.node.querySelectorAll('[role="option"]')].findIndex((li) => li.getAttribute("aria-selected") === "true");

test("Q-1: erstes Öffnen, tippen, Pfeil ab; dann ist das Wörterbuch da: Auswahl springt auf den ersten Treffer, Enter öffnet die falsche Lektion", async () => {
  const opened = [];
  const q = createQuickOpen({ h, doc, lessons: () => lessons, open: (id) => opened.push(id) }); doc.body.append(q.node);
  q.show();
  const input = q.node.querySelector("#quick-input"); input.value = "alpha"; input.dispatchEvent(new win.Event("input", { bubbles: true }));
  key(q, "ArrowDown"); key(q, "ArrowDown");
  const before = sel(q);
  await loadEnglishNames(); await new Promise((r) => setImmediate(r));
  const after = sel(q);
  key(q, "Enter");
  assert.equal(after, before);
});
test("Q-2: Cmd+K bei offener Suche (Wörterbuch längst geladen) setzt die Auswahl ebenfalls zurück", async () => {
  const q = createQuickOpen({ h, doc, lessons: () => lessons, open() {} }); doc.body.append(q.node);
  q.show(); await new Promise((r) => setImmediate(r));
  const input = q.node.querySelector("#quick-input"); input.value = "alpha"; input.dispatchEvent(new win.Event("input", { bubbles: true }));
  key(q, "ArrowDown"); const before = sel(q);
  q.show(); await new Promise((r) => setImmediate(r));
  assert.equal(sel(q), before);
});
