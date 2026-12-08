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
  assert.match(said.at(-1).join(" "), /^1 von 3 gelöscht\. Der Rest hat nicht geklappt\. Versuch es nochmals\./);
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

// ---------- Befunde aus der Prüfung ----------
test("während des Löschens gibt es keine Knöpfe; Aufheben, Vergessen und Markieren greifen erst danach wieder", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } n.append(...kids); return n; };
  const removed = []; let release; let changes = 0;
  const bulk = createBulkDelete({ h, box, titleOf: (id) => id, onChange: () => changes++, remove: async (id) => { if (id === "a") await new Promise((r) => { release = r; }); removed.push(id); } });
  bulk.toggle("a"); bulk.toggle("b");
  box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick();
  assert.equal(bulk.busy(), true);
  bulk.keep(new Set(["b"])); // die Karte zeichnet neu, während gelöscht wird
  assert.equal(box.querySelectorAll("button").length, 0);
  assert.match(box.textContent, /werden gelöscht/);
  bulk.clear(); bulk.toggle("c");
  assert.equal(bulk.count(), 2, "die bestätigte Auswahl bleibt, bis der Lauf fertig ist");
  release(); await tick(); await tick();
  assert.deepEqual(removed, ["a", "b"]);
  assert.equal(bulk.busy(), false); assert.equal(bulk.count(), 0);
  assert.ok(changes >= 3, "jede Änderung der Auswahl wird gemeldet");
});
test("ein Fehler nennt auch den Grund; danach liegt der Fokus auf dem Knopf für den Rest", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } n.append(...kids); return n; };
  const said = []; const back = doc.createElement("button"); doc.body.appendChild(back);
  const bulk = createBulkDelete({ h, box, remove: async (id) => { if (id === "b") throw { code: "x" }; }, say: (t) => said.push(t), messageOf: () => "Keine Verbindung.", returnFocus: back });
  bulk.toggle("a"); bulk.toggle("b");
  box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.deepEqual(said.at(-1), ["1 von 2 gelöscht.", "Keine Verbindung."]); // je Satz ein Stück (Prüfung 6)
  assert.equal(doc.activeElement, box.querySelector('[data-act="delete-picked"]'));
  box.querySelector('[data-act="pick-clear"]').click();
  bulk.toggle("a"); box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.equal(doc.activeElement, back, "nach vollständigem Löschen zurück zum auslösenden Knopf");
});

// ---------- ganze Wandtafel löschen ----------
function setupAll({ backup = async () => ["Sicherung mit 3 Lektionen übergeben."], n = 3 } = {}) {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  const ids = Array.from({ length: n }, (_, i) => `l${i + 1}`); const removed = []; const said = [];
  const bulk = createBulkDelete({ h, box, titleOf: (id) => `Titel ${id}`, remove: async (id) => { removed.push(id); }, say: (t) => said.push(t), backup });
  const btn = bulk.allButton(() => [...ids]); doc.body.appendChild(btn);
  return { doc, box, bulk, btn, removed, said, ids, $: (s) => box.querySelector(s) };
}
const sure = ($) => { const c = $('[data-act="delete-all-sure"]'); c.checked = true; c.dispatchEvent(new (c.ownerDocument.defaultView.Event)("change", { bubbles: true })); };
test("«Alle Lektionen löschen» bietet zuerst die Sicherung an; gelöscht wird noch nichts", () => {
  const { btn, box, $, removed } = setupAll();
  assert.equal(btn.getAttribute("data-act"), "delete-all"); assert.equal(btn.textContent, "Alle Lektionen löschen");
  btn.click();
  assert.match(box.textContent, /Alle 3 Lektionen löschen\?/);
  assert.match(box.textContent, /Sichere die Wandtafel zuerst/);
  assert.ok($('[data-act="delete-all-backup"]')); assert.ok($('[data-act="delete-all-skip"]')); assert.ok($('[data-act="delete-cancel"]'));
  assert.equal($('[data-act="delete-confirm"]'), null, "die endgültige Rückfrage kommt erst danach");
  assert.equal(removed.length, 0);
  $('[data-act="delete-cancel"]').click();
  assert.equal(box.children.length, 0);
});
test("nach der Sicherung folgt die Rückfrage; erst «Endgültig löschen» löscht alle", async () => {
  let saved = 0;
  const { btn, box, $, removed, said } = setupAll({ backup: async () => { saved++; return ["Sicherung mit 3 Lektionen und 2 Bildern übergeben."]; } });
  btn.click(); $('[data-act="delete-all-backup"]').click(); await tick(); await tick();
  assert.equal(saved, 1);
  assert.match(box.textContent, /Sicherung mit 3 Lektionen und 2 Bildern übergeben\./);
  assert.match(box.textContent, /Alle 3 Lektionen endgültig löschen\?/);
  assert.equal(removed.length, 0);
  assert.equal($('[data-act="delete-confirm"]').disabled, true, "erst das Häkchen gibt den Knopf frei");
  $('[data-act="delete-confirm"]').click(); await tick();
  assert.equal(removed.length, 0);
  sure($);
  $('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.deepEqual(removed, ["l1", "l2", "l3"]);
  assert.equal(said.at(-1), "3 Lektionen gelöscht.");
});
test("scheitert die Sicherung, wird nicht weitergegangen; «Ohne Sicherung fortfahren» führt zur Rückfrage", async () => {
  const { btn, box, $, removed } = setupAll({ backup: async () => { throw new Error("x"); } });
  btn.click(); $('[data-act="delete-all-backup"]').click(); await tick(); await tick();
  assert.match(box.textContent, /Die Sicherung wurde nicht gespeichert/);
  assert.equal($('[data-act="delete-confirm"]'), null);
  $('[data-act="delete-all-skip"]').click();
  assert.match(box.textContent, /Alle 3 Lektionen endgültig löschen\?/);
  assert.match(box.textContent, /ohne Sicherung/i);
  $('[data-act="delete-cancel"]').click();
  assert.equal(removed.length, 0);
});
test("ohne Möglichkeit zur Sicherung sagt die Rückfrage das; viele Titel werden gekürzt aufgezählt", () => {
  const { btn, box, $ } = setupAll({ backup: null, n: 20 });
  btn.click();
  assert.equal($('[data-act="delete-all-backup"]'), null);
  assert.match(box.textContent, /In diesem Fenster lässt sich keine Sicherung herunterladen/);
  $('[data-act="delete-all-skip"]').click();
  assert.equal(box.querySelectorAll("li").length, 13);
  assert.match(box.querySelector("li:last-child").textContent, /und 8 weitere/);
});

// ---------- Befunde der zweiten Prüfung ----------
test("ein Doppelklick löst «Endgültig löschen» nicht aus; «Abbrechen» steht zuerst", async () => {
  const { doc, box, bulk, removed, $ } = setupAll();
  bulk.toggle("l1");
  $('[data-act="delete-picked"]').click();
  const btns = [...box.querySelectorAll(".controls button")].map((b) => b.getAttribute("data-act"));
  assert.deepEqual(btns, ["delete-cancel", "delete-confirm"]);
  $('[data-act="delete-confirm"]').dispatchEvent(new (doc.defaultView.MouseEvent)("click", { detail: 2, bubbles: true })); await tick(); await tick();
  assert.equal(removed.length, 0);
  $('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.deepEqual(removed, ["l1"]);
});
test("«Abbrechen» in der Rückfrage für alle hebt die Auswahl wieder auf", () => {
  const { btn, bulk, $ } = setupAll({ backup: null });
  btn.click(); $('[data-act="delete-all-skip"]').click();
  assert.equal(bulk.count(), 3);
  $('[data-act="delete-cancel"]').click();
  assert.equal(bulk.count(), 0);
});
test("während die Sicherung läuft, ist «Ohne Sicherung fortfahren» gesperrt; nach «Abbrechen» kommt keine Rückfrage mehr", async () => {
  let done; const { btn, box, bulk, $ } = setupAll({ backup: () => new Promise((r) => { done = r; }) });
  btn.click(); $('[data-act="delete-all-backup"]').click();
  assert.equal($('[data-act="delete-all-skip"]').getAttribute("aria-disabled"), "true"); // aria-disabled statt disabled (Prüfung 5.12. nachmittags, Klein 12)
  $('[data-act="delete-cancel"]').click();
  done(["Sicherung mit 3 Lektionen übergeben."]); await tick(); await tick();
  assert.equal($('[data-act="delete-confirm"]'), null);
  assert.equal(box.children.length, 0);
  assert.equal(bulk.count(), 0);
});
test("die Rückfrage für alle zählt die Lektionen neu: was inzwischen dazukam oder verschwand, stimmt", async () => {
  const { btn, box, ids, removed, $ } = setupAll({ backup: null });
  btn.click();
  ids.splice(0, 1); ids.push("l9");
  $('[data-act="delete-all-skip"]').click();
  assert.match(box.textContent, /Alle 3 Lektionen endgültig löschen\?/);
  sure($); $('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.deepEqual(removed, ["l2", "l3", "l9"]);
});
test("die Sicherung bekommt die Lektionen, die gelöscht werden sollen", async () => {
  let got; const { btn, $ } = setupAll({ backup: async (ids) => { got = ids; return []; } });
  btn.click(); $('[data-act="delete-all-backup"]').click(); await tick(); await tick();
  assert.deepEqual(got, ["l1", "l2", "l3"]);
});
test("«Abbrechen» nach «Alle löschen» stellt die Auswahl von vorher wieder her", () => {
  const { btn, bulk, $ } = setupAll({ backup: null });
  bulk.toggle("l2");
  btn.click(); $('[data-act="delete-all-skip"]').click();
  assert.equal(bulk.count(), 3);
  $('[data-act="delete-cancel"]').click();
  assert.equal(bulk.count(), 1); assert.equal(bulk.has("l2"), true);
});
test("ein zweiter Versuch nach einem Fehler wird nicht als Doppelklick verschluckt", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  let t = 0; const removed = [];
  const bulk = createBulkDelete({ h, box, clock: () => t, remove: async (id) => { removed.push(id); } });
  bulk.toggle("a"); box.querySelector('[data-act="delete-picked"]').click();
  t = 5000; // die Rückfrage steht schon lange da: ein schneller zweiter Klick an derselben Stelle ist gewollt
  box.querySelector('[data-act="delete-confirm"]').dispatchEvent(new (doc.defaultView.MouseEvent)("click", { detail: 2, bubbles: true })); await tick(); await tick();
  assert.deepEqual(removed, ["a"]);
});
test("hängt das Löschen, endet es mit einer Meldung statt für immer zu warten", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  const said = [];
  const bulk = createBulkDelete({ h, box, remove: () => new Promise(() => {}), say: (t) => said.push(t), messageOf: (e) => `Fehler ${e.code}.`, limit: () => Promise.resolve() });
  bulk.toggle("a"); box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.deepEqual(said.at(-1), ["0 von 1 gelöscht.", "Fehler timeout."]); // je Satz ein Stück (Prüfung 6)
  assert.equal(bulk.busy(), false);
});

test("wird ein hängendes Löschen später doch fertig, zieht die Anzeige nach; ein neuer Versuch startet es nicht doppelt", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  let finish, calls = 0, afters = 0;
  const bulk = createBulkDelete({ h, box, remove: () => { calls++; return new Promise((r) => { finish = r; }); }, after: () => { afters++; }, limit: () => Promise.resolve() });
  bulk.toggle("a"); box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.equal(bulk.count(), 1);
  box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.equal(calls, 1, "derselbe Auftrag läuft weiter");
  const before = afters;
  finish(); await tick(); await tick();
  assert.equal(bulk.count(), 0);
  assert.ok(afters > before);
});
test("nach einem erfolgreichen Löschen bleibt kein Zeitlimit hängen", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  let cancelled = 0;
  const bulk = createBulkDelete({ h, box, remove: async () => {}, limit: () => Object.assign(new Promise(() => {}), { cancel: () => { cancelled++; } }) });
  bulk.toggle("a"); box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.equal(cancelled, 1);
});
test("auch nach einem gescheiterten Löschen wird das Zeitlimit aufgeräumt", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  let cancelled = 0;
  const bulk = createBulkDelete({ h, box, remove: async () => { throw { code: "x" }; }, limit: () => Object.assign(new Promise(() => {}), { cancel: () => { cancelled++; } }) });
  bulk.toggle("a"); box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  assert.equal(cancelled, 1);
});
test("verschwindet während der Rückfrage für alle eine Lektion anderswo, gilt wieder die Auswahl von vorher – nicht «alle» ohne Häkchen", () => {
  const { btn, bulk, $ } = setupAll({ backup: null });
  bulk.toggle("l2");
  btn.click(); $('[data-act="delete-all-skip"]').click();
  assert.equal(bulk.count(), 3);
  bulk.keep(new Set(["l1", "l2"]));
  assert.equal(bulk.count(), 1); assert.equal(bulk.has("l2"), true);
  assert.equal($('[data-act="delete-all-sure"]'), null);
});
test("der zweite Klick eines Doppelklicks schliesst die Rückfrage nicht gleich wieder", () => {
  const { doc, bulk, $ } = setupAll();
  bulk.toggle("l1"); $('[data-act="delete-picked"]').click();
  $('[data-act="delete-cancel"]').dispatchEvent(new (doc.defaultView.MouseEvent)("click", { detail: 2, bubbles: true }));
  assert.ok($('[data-act="delete-confirm"]'));
});

test("auch «Abbrechen» im ersten Schritt von «Alle löschen» ignoriert den zweiten Klick eines Doppelklicks", () => {
  const { doc, btn, $ } = setupAll({ backup: null });
  btn.dispatchEvent(new (doc.defaultView.MouseEvent)("click", { detail: 1, bubbles: true }));
  $('[data-act="delete-cancel"]').dispatchEvent(new (doc.defaultView.MouseEvent)("click", { detail: 2, bubbles: true }));
  assert.ok($('[data-act="delete-all-skip"]'));
});
test("wird ein hängender Auftrag doch fertig, während eine Rückfrage offen ist, sagt eine Meldung, was geschah, und der Fokus bleibt in der App", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box); const back = doc.createElement("button"); doc.body.appendChild(back);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  let finish; const said = [];
  const bulk = createBulkDelete({ h, box, remove: (id) => (id === "a" ? new Promise((r) => { finish = r; }) : Promise.resolve()), say: (t) => said.push(t), limit: () => Promise.resolve(), returnFocus: back, titleOf: (id) => `Lektion ${id}` });
  bulk.toggle("a"); bulk.toggle("b"); box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  box.querySelector('[data-act="delete-picked"]').click(); // Rückfrage ist wieder offen
  finish(); await tick(); await tick();
  assert.equal(said.at(-1), "Eine Lektion, deren Löschen hing, ist jetzt gelöscht.");
  assert.equal(doc.activeElement === back || box.contains(doc.activeElement), true);
});
test("ein spät fertiger Auftrag nimmt den Fokus nicht aus einem anderen Feld der App", async () => {
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box); const back = doc.createElement("button"); const field = doc.createElement("input"); doc.body.append(back, field);
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  let finish;
  const bulk = createBulkDelete({ h, box, remove: () => new Promise((r) => { finish = r; }), limit: () => Promise.resolve(), returnFocus: back });
  bulk.toggle("a"); box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click(); await tick(); await tick();
  field.focus();
  finish(); await tick(); await tick();
  assert.equal(doc.activeElement, field);
});
