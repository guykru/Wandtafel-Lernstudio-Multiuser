// Bausteine der Bedienung (30.11.2026): Wischen, Schnellsuche, Einführung, Löschen mit «Rückgängig».
import test from "node:test";
import assert from "node:assert/strict";
import { makeDom } from "./dom.js";
import { onSwipe } from "../src/swipe.js";
import { createQuickOpen } from "../src/quick-open.js";
import { introBox } from "../src/intro.js";
import { createUndoDelete } from "../src/undo-delete.js";

const tick = () => new Promise((r) => setTimeout(r, 0));
function dom() {
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } el.append(...kids.filter((x) => x !== null && x !== undefined)); return el; };
  return { win, doc, h };
}
const touch = (win, el, type, x, y) => { const ev = new win.Event(type, { bubbles: true }); ev.changedTouches = [{ clientX: x, clientY: y }]; ev.touches = type === "touchend" ? [] : ev.changedTouches; el.dispatchEvent(ev); };

// ---------- Wischen ----------
test("Wischen: nach links ruft left, nach rechts right; zu kurz, zu schräg oder mit zwei Fingern nichts", () => {
  const { win, doc } = dom(); const el = doc.createElement("div"); doc.body.appendChild(el); const got = [];
  onSwipe(el, { left: () => got.push("L"), right: () => got.push("R") });
  touch(win, el, "touchstart", 200, 100); touch(win, el, "touchend", 110, 110);
  touch(win, el, "touchstart", 100, 100); touch(win, el, "touchend", 190, 95);
  touch(win, el, "touchstart", 100, 100); touch(win, el, "touchend", 140, 100); // zu kurz
  touch(win, el, "touchstart", 100, 100); touch(win, el, "touchend", 200, 180); // zu schräg
  const two = new win.Event("touchstart", { bubbles: true }); two.touches = [{ clientX: 1, clientY: 1 }, { clientX: 2, clientY: 2 }]; two.changedTouches = two.touches; el.dispatchEvent(two);
  touch(win, el, "touchend", 300, 1);
  assert.deepEqual(got, ["L", "R"]);
});
test("Wischen beginnt nicht auf einem Feld, Regler oder Knopf", () => {
  const { win, doc } = dom(); const el = doc.createElement("div"); const input = doc.createElement("input"); el.appendChild(input); doc.body.appendChild(el); const got = [];
  onSwipe(el, { left: () => got.push("L"), right: () => got.push("R") });
  touch(win, input, "touchstart", 200, 100); touch(win, input, "touchend", 100, 100);
  assert.deepEqual(got, []);
});

// ---------- Schnellsuche ----------
const LESSONS = [
  { id: "a", title: "Host Pool", steps: [{ title: "Der Weg", lines: [{ text: "Der Benutzer öffnet den Workspace." }] }], terms: [], cards: [] },
  { id: "b", title: "FSLogix Profile", steps: [{ title: "Container", lines: [{ text: "Das Profil liegt auf einer Freigabe." }] }], terms: [], cards: [] },
  { id: "c", title: "Scaling Plan", steps: [{ title: "Zeiten", lines: [{ text: "Hosts starten am Morgen." }] }], terms: [], cards: [] },
];
function quick(extra = {}) {
  const d = dom(); const opened = [];
  const back = d.doc.createElement("button"); d.doc.body.appendChild(back); back.focus();
  const q = createQuickOpen({ h: d.h, doc: d.doc, lessons: () => LESSONS, extras: () => ({}), open: (id, step) => opened.push([id, step]), ...extra });
  d.doc.body.appendChild(q.node);
  const type = (v) => { const i = q.node.querySelector("input"); i.value = v; i.dispatchEvent(new d.win.Event("input", { bubbles: true })); };
  const key = (k) => q.node.querySelector("input").dispatchEvent(new d.win.KeyboardEvent("keydown", { key: k, bubbles: true }));
  return { ...d, q, opened, back, type, key, options: () => [...q.node.querySelectorAll('[role="option"]:not(.quick-new)')] }; // «Neue Lektion zu …» (Idee 9) steht immer zuletzt: eigener Test in ideen-paket-1
}
test("Schnellsuche: zu, bis sie geöffnet wird; dann Feld im Fokus und alle Lektionen als Vorschlag", () => {
  const s = quick();
  assert.equal(s.q.node.hidden, true);
  s.q.show();
  assert.equal(s.q.node.hidden, false);
  assert.equal(s.q.node.getAttribute("role"), "dialog"); assert.equal(s.q.node.getAttribute("aria-modal"), "true");
  assert.equal(s.doc.activeElement, s.q.node.querySelector("input"));
  assert.deepEqual(s.options().map((o) => o.querySelector(".quick-title").textContent), ["FSLogix Profile", "Host Pool", "Scaling Plan"]);
});
test("Schnellsuche: Titel-Treffer zuerst, dann Treffer im Inhalt mit Schritt; Enter öffnet den markierten", () => {
  const s = quick(); s.q.show();
  s.type("pro");
  assert.deepEqual(s.options().map((o) => o.querySelector(".quick-title").textContent), ["FSLogix Profile"]);
  s.type("freigabe");
  assert.equal(s.options().length, 1);
  assert.match(s.options()[0].textContent, /FSLogix Profile.*Schritt 1.*Freigabe/s);
  s.key("Enter");
  assert.deepEqual(s.opened, [["b", 0]]);
  assert.equal(s.q.node.hidden, true);
});
test("Schnellsuche: Pfeile wandern durch die Treffer und sagen es an; Escape schliesst und gibt den Fokus zurück", () => {
  const s = quick(); s.q.show();
  const input = s.q.node.querySelector("input");
  assert.equal(input.getAttribute("aria-activedescendant"), s.options()[0].id);
  s.key("ArrowDown"); s.key("ArrowDown");
  assert.equal(input.getAttribute("aria-activedescendant"), s.options()[2].id);
  assert.equal(s.options()[2].getAttribute("aria-selected"), "true");
  s.key("ArrowDown");
  assert.equal(input.getAttribute("aria-activedescendant"), s.options()[0].id, "am Ende wieder von vorn");
  s.key("ArrowUp"); s.key("Enter");
  assert.deepEqual(s.opened, [["c", null]]);
  assert.notEqual(s.doc.activeElement, s.q.node.querySelector("input"), "das verborgene Feld behält den Fokus nicht");
  s.back.focus(); s.q.show(); s.key("Escape");
  assert.equal(s.q.node.hidden, true); assert.equal(s.doc.activeElement, s.back);
});
test("Schnellsuche: kein Treffer sagt es in Worten; ein Klick auf einen Treffer öffnet ihn; Titel sind vor dem Übersetzen geschützt", () => {
  const s = quick(); s.q.show();
  s.type("gibtsnicht");
  assert.equal(s.options().length, 0);
  assert.match(s.q.node.querySelector('[role="status"]').textContent, /Nichts gefunden/);
  s.type("host");
  assert.equal(s.options()[0].querySelector(".quick-title").getAttribute("translate"), "no");
  s.options()[0].dispatchEvent(new s.win.MouseEvent("click", { bubbles: true }));
  assert.deepEqual(s.opened, [["a", null]]);
});

// ---------- Einführung ----------
test("Anleitung: gegliederte Abschnitte und «Verstanden», das den Kasten entfernt und es meldet", () => {
  const { doc, h } = dom(); let closed = 0;
  const box = introBox(h, { onClose: () => { closed++; } }); doc.body.appendChild(box);
  assert.equal(box.id, "intro"); assert.equal(box.querySelectorAll("details.intro-sec").length, 6);
  box.querySelector('[data-act="intro-close"]').click();
  assert.equal(closed, 1); assert.equal(doc.getElementById("intro"), null);
});

// ---------- Löschen mit «Rückgängig» ----------
function undoSetup({ remove = async () => {} } = {}) {
  const d = dom(); const bands = d.doc.createElement("div"); d.doc.body.appendChild(bands);
  const timers = []; const changes = []; const said = [];
  const u = createUndoDelete({ h: d.h, bands, removeLesson: remove, messageOf: (e) => `Fehler ${e.code}.`, onChange: () => changes.push(1), say: (...t) => said.push(t.join(" ")),
    timers: { set: (fn, ms) => { timers.push({ fn, ms, off: false }); return timers.length - 1; }, clear: (i) => { if (timers[i]) timers[i].off = true; } } });
  const fire = async (i = timers.length - 1) => { if (!timers[i].off) await timers[i].fn(); await tick(); };
  return { ...d, u, bands, timers, changes, said, fire };
}
test("Löschen mit Rückgängig: die Lektion gilt sofort als weg, ein Hinweis mit «Rückgängig» steht 10 Sekunden, dann wird wirklich gelöscht", async () => {
  const removed = []; const s = undoSetup({ remove: async (id) => { removed.push(id); } });
  s.u.start("l1", "Host Pool");
  assert.equal(s.u.has("l1"), true); assert.equal(s.changes.length, 1);
  const band = s.bands.querySelector(".band");
  assert.equal(band.getAttribute("role"), "status");
  assert.match(band.textContent, /«Host Pool» gelöscht\./);
  assert.equal(band.querySelector(".undo-title").getAttribute("translate"), "no");
  assert.equal(s.timers[0].ms, 10000); assert.deepEqual(removed, []);
  await s.fire();
  assert.deepEqual(removed, ["l1"]); assert.equal(s.u.has("l1"), false); assert.equal(s.bands.querySelector(".band"), null);
});
test("«Rückgängig» holt die Lektion zurück: nichts wird gelöscht, der Hinweis verschwindet", async () => {
  const removed = []; const s = undoSetup({ remove: async (id) => { removed.push(id); } });
  s.u.start("l1", "Host Pool");
  s.bands.querySelector('[data-act="undo-delete"]').click();
  assert.equal(s.u.has("l1"), false); assert.equal(s.bands.querySelector(".band"), null); assert.equal(s.changes.length, 2);
  await s.fire();
  assert.deepEqual(removed, []);
});
test("scheitert das Löschen nach der Frist, ist die Lektion wieder da und eine Meldung sagt warum; zweimal starten zählt einmal", async () => {
  const s = undoSetup({ remove: async () => { throw { code: "x" }; } });
  s.u.start("l1", "Host Pool"); s.u.start("l1", "Host Pool");
  assert.equal(s.timers.length, 1);
  await s.fire();
  assert.equal(s.u.has("l1"), false);
  assert.deepEqual(s.said, ["«Host Pool» wurde nicht gelöscht. Fehler x."]);
});
test("zwei Lektionen kurz nacheinander: jede hat ihren eigenen Hinweis und ihre eigene Frist", async () => {
  const removed = []; const s = undoSetup({ remove: async (id) => { removed.push(id); } });
  s.u.start("l1", "A"); s.u.start("l2", "B");
  assert.equal(s.bands.querySelectorAll(".band").length, 2);
  s.bands.querySelectorAll('[data-act="undo-delete"]')[0].click();
  await s.fire(0); await s.fire(1);
  assert.deepEqual(removed, ["l2"]);
});

// ---------- Nachprüfung (30.11.2026) ----------
test("«Rückgängig» zählt nicht als zweiter Klick eines Doppelklicks auf «Lektion löschen»", async () => {
  const s = undoSetup();
  s.u.start("l1", "Host Pool");
  const btn = s.bands.querySelector('[data-act="undo-delete"]');
  btn.dispatchEvent(new s.win.MouseEvent("click", { bubbles: true, detail: 2 }));
  assert.equal(s.u.has("l1"), true);
  btn.dispatchEvent(new s.win.MouseEvent("click", { bubbles: true, detail: 1 }));
  assert.equal(s.u.has("l1"), false);
});
test("cancelAll holt alle vorgemerkten Lektionen zurück (vor dem Einspielen einer Sicherung)", async () => {
  const removed = []; const s = undoSetup({ remove: async (id) => { removed.push(id); } });
  s.u.start("l1", "A"); s.u.start("l2", "B");
  s.u.cancelAll();
  assert.equal(s.u.has("l1"), false); assert.equal(s.u.has("l2"), false); assert.equal(s.bands.querySelector(".band"), null);
  await s.fire(0); await s.fire(1);
  assert.deepEqual(removed, []);
});
test("Wischen zählt nicht, wenn dabei Text markiert wurde", () => {
  const { win, doc } = dom(); const el = doc.createElement("div"); doc.body.appendChild(el); let n = 0;
  onSwipe(el, { left: () => n++, right: () => n++ });
  win.getSelection = () => ({ isCollapsed: false });
  touch(win, el, "touchstart", 200, 100); touch(win, el, "touchend", 100, 100);
  assert.equal(n, 0);
});
test("cancel(id) holt eine einzelne vorgemerkte Lektion zurück", async () => {
  const removed = []; const s = undoSetup({ remove: async (id) => { removed.push(id); } });
  s.u.start("l1", "A"); s.u.start("l2", "B");
  assert.equal(s.u.cancel("l1"), true); assert.equal(s.u.cancel("x"), false);
  assert.equal(s.u.has("l1"), false); assert.equal(s.u.has("l2"), true);
  await s.fire(0);
  assert.deepEqual(removed, []);
});
