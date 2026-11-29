import test from "node:test";
import assert from "node:assert/strict";
import { createBulkDelete } from "../src/bulk-delete.js";
import { makeDom } from "./dom.js";

const tick = () => new Promise((r) => setTimeout(r, 5));
function setup({ failOn = null } = {}) {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } n.append(...kids); return n; };
  const titles = { a: "Azure Virtual Desktop", b: "Host Pool", c: "FSLogix" }; const removed = [], said = []; let after = 0;
  const bulk = createBulkDelete({ h, box, titleOf: (id) => titles[id], remove: async (id) => { if (id === failOn) throw { code: "unavailable" }; removed.push(id); }, say: (t) => said.push(t), after: () => after++ });
  return { doc, box, bulk, removed, said, after: () => after, $: (s) => box.querySelector(s) };
}
test("ohne Auswahl ist der Kasten leer; markieren zeigt die Zahl und den Knopf zum Löschen", () => {
  const { bulk, box, $ } = setup();
  assert.equal(box.children.length, 0);
  bulk.toggle("a");
  assert.equal(bulk.has("a"), true);
  assert.equal($('[data-act="delete-picked"]').textContent, "1 Lektion löschen");
  bulk.toggle("b");
  assert.equal($('[data-act="delete-picked"]').textContent, "2 Lektionen löschen");
  assert.match(box.textContent, /2 Lektionen markiert/);
  bulk.toggle("a");
  assert.equal(bulk.has("a"), false);
  assert.equal($('[data-act="delete-picked"]').textContent, "1 Lektion löschen");
  $('[data-act="pick-clear"]').click();
  assert.equal(box.children.length, 0); assert.equal(bulk.count(), 0);
});
test("Löschen fragt einmal nach und nennt die Titel; «Abbrechen» behält die Auswahl", async () => {
  const { bulk, box, $, removed } = setup();
  bulk.toggle("a"); bulk.toggle("c");
  $('[data-act="delete-picked"]').click();
  assert.match(box.textContent, /2 Lektionen wirklich löschen\? Das lässt sich nicht rückgängig machen\. Unterlektionen bleiben erhalten\./);
  const items = [...box.querySelectorAll("li")];
  assert.deepEqual(items.map((li) => li.textContent), ["Azure Virtual Desktop", "FSLogix"]);
  assert.equal(items[0].getAttribute("translate"), "no");
  assert.equal(removed.length, 0);
  $('[data-act="delete-cancel"]').click();
  assert.equal(bulk.count(), 2); assert.ok($('[data-act="delete-picked"]'));
});
test("Bestätigen löscht alle markierten, meldet die Zahl und leert die Auswahl", async () => {
  const { bulk, box, $, removed, said, after } = setup();
  bulk.toggle("a"); bulk.toggle("b"); bulk.toggle("c");
  $('[data-act="delete-picked"]').click(); $('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.deepEqual(removed, ["a", "b", "c"]);
  assert.equal(said.at(-1), "3 Lektionen gelöscht.");
  assert.equal(bulk.count(), 0); assert.equal(box.children.length, 0); assert.equal(after(), 1);
});
test("eine einzelne Lektion: die Rückfrage nennt den Titel wie bisher", () => {
  const { bulk, box, $ } = setup();
  bulk.toggle("b"); $('[data-act="delete-picked"]').click();
  assert.match(box.textContent, /«Host Pool» wirklich löschen\? Das lässt sich nicht rückgängig machen\. Unterlektionen bleiben erhalten\./);
});
test("scheitert eine mittendrin: die Meldung sagt, wie viele gelöscht sind; der Rest bleibt markiert", async () => {
  const { bulk, $, removed, said, after } = setup({ failOn: "b" });
  bulk.toggle("a"); bulk.toggle("b"); bulk.toggle("c");
  $('[data-act="delete-picked"]').click(); $('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.deepEqual(removed, ["a"]);
  assert.match(said.at(-1), /^1 von 3 gelöscht\. Der Rest hat nicht geklappt\./);
  assert.equal(bulk.has("a"), false); assert.equal(bulk.has("b"), true); assert.equal(bulk.has("c"), true);
  assert.equal(after(), 1, "die Karte zeigt den neuen Stand");
});
test("keep() vergisst Lektionen, die es nicht mehr gibt; mark() zeichnet die Auswahl auf der Karte nach", () => {
  const { bulk, doc, $ } = setup();
  bulk.toggle("a"); bulk.toggle("b");
  bulk.keep(new Set(["b", "c"]));
  assert.equal(bulk.count(), 1); assert.equal($('[data-act="delete-picked"]').textContent, "1 Lektion löschen");
  const svg = doc.createElement("div");
  for (const id of ["b", "c"]) { const g = doc.createElement("g"); g.className = "node"; g.setAttribute("data-id", id); svg.appendChild(g); }
  bulk.mark(svg, true);
  assert.equal(svg.querySelector('[data-id="b"]').getAttribute("aria-pressed"), "true"); assert.ok(svg.querySelector('[data-id="b"]').classList.contains("picked"));
  assert.equal(svg.querySelector('[data-id="c"]').getAttribute("aria-pressed"), "false");
  bulk.mark(svg, false);
  assert.equal(svg.querySelector('[data-id="b"]').hasAttribute("aria-pressed"), false);
});
