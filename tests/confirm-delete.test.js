import test from "node:test";
import assert from "node:assert/strict";
import { makeDom } from "./dom.js";
import { createConfirmDelete } from "../src/confirm-delete.js";

const tick = () => new Promise((r) => setTimeout(r, 0));
function setup({ remove = async () => {}, t = { now: 1000 } } = {}) {
  const doc = makeDom().document; const box = doc.createElement("div"); const back = doc.createElement("button"); doc.body.append(box, back);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  const said = []; let afters = 0;
  const confirmDelete = createConfirmDelete({ h, now: () => new Date(t.now), removeLesson: remove, messageOf: (e) => `Fehler ${e.code}.` });
  confirmDelete(box, { id: "l1", title: "Host Pool", say: (m) => said.push(m), after: () => { afters++; }, returnFocus: back });
  return { doc, box, back, said, t, afters: () => afters, $: (s) => box.querySelector(s) };
}
test("Rückfrage: nennt den Titel, «Abbrechen» zuerst und im Fokus; Bestätigen löscht und räumt auf", async () => {
  const removed = []; const s = setup({ remove: async (id) => { removed.push(id); } });
  assert.match(s.box.textContent, /«Host Pool» wirklich löschen\?/);
  assert.deepEqual([...s.box.querySelectorAll("button")].map((b) => b.getAttribute("data-act")), ["delete-cancel", "delete-confirm"]);
  assert.equal(s.doc.activeElement, s.$('[data-act="delete-cancel"]'));
  s.$('[data-act="delete-confirm"]').click(); await tick();
  assert.deepEqual(removed, ["l1"]); assert.equal(s.box.children.length, 0); assert.equal(s.afters(), 1);
});
test("Abbrechen schliesst und gibt den Fokus zurück; ein Fehler bleibt stehen und lässt einen zweiten Versuch zu", async () => {
  const a = setup(); a.$('[data-act="delete-cancel"]').click();
  assert.equal(a.box.children.length, 0); assert.equal(a.doc.activeElement, a.back);
  let fail = true; const b = setup({ remove: async () => { if (fail) throw { code: "x" }; } });
  b.$('[data-act="delete-confirm"]').click(); await tick();
  assert.deepEqual(b.said, ["Fehler x."]); assert.equal(b.$('[data-act="delete-confirm"]').disabled, false);
  fail = false; b.$('[data-act="delete-confirm"]').click(); await tick();
  assert.equal(b.afters(), 1);
});
test("der zweite Klick eines Doppelklicks zählt in den ersten 0,7 Sekunden nicht – danach schon", async () => {
  const removed = []; const s = setup({ remove: async (id) => { removed.push(id); } });
  const dbl = (sel) => s.$(sel).dispatchEvent(new (s.doc.defaultView.MouseEvent)("click", { detail: 2, bubbles: true }));
  dbl('[data-act="delete-cancel"]'); assert.ok(s.$('[data-act="delete-confirm"]'));
  dbl('[data-act="delete-confirm"]'); await tick(); assert.deepEqual(removed, []);
  s.t.now += 800; dbl('[data-act="delete-confirm"]'); await tick(); assert.deepEqual(removed, ["l1"]);
});
