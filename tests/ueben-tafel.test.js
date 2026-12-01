// Paket 1 der Mockups «Entdecken und Lernen» (1.12.2026): Idee 5 «Tafel wieder aufbauen» und Idee 7 «Erklär es mir».
import test from "node:test";
import assert from "node:assert/strict";
import { makeDom } from "./dom.js";
import { rebuildSteps, rebuildOrder, checkRebuild, renderRebuild } from "../src/rebuild.js";
import { mentioned, renderExplainBoard } from "../src/explain-board.js";
import { miniBoard } from "../src/board-mini.js";

const avd = () => ({
  id: "l1", title: "AVD", steps: [
    { title: "Weg", scene: { elements: [
      { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway", sub: "Eingang" },
      { type: "box", id: "s", col: 2, row: 0, label: "Session Host", icon: "server" }, { type: "box", id: "p", col: 3, row: 0, label: "Profil" },
      { type: "label", id: "n", col: 0, row: 2, colSpan: 3, text: "Benutzer zuerst" },
      { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }, { type: "arrow", id: "a3", from: "s", to: "p" }] },
      lines: [{ text: "Der Benutzer meldet sich an.", reveal: ["u"] }, { text: "Er kommt über das Gateway.", reveal: ["g", "a1"] },
        { text: "Er landet auf einem Session Host, der das Profil einhängt.", reveal: ["s", "a2", "p", "a3", "n"] }] },
    { title: "Zwei", scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "A" }, { type: "box", id: "y", col: 1, row: 0, label: "B" }] }, lines: [{ text: "Kurz.", reveal: ["x", "y"] }] },
    { title: "Bild", image: { assetId: "x" }, scene: { elements: [] }, lines: [{ text: "Bild." }] },
  ] });
function setup() {
  const win = makeDom('<!DOCTYPE html><body><div id="root"></div></body>');
  const doc = win.document;
  const h = (tag, props = {}, ...children) => { const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? "" : String(v)); }
    for (const c of children) if (c) n.appendChild(typeof c === "string" ? doc.createTextNode(c) : c); return n; };
  const root = doc.getElementById("root");
  return { win, doc, h, root, $: (s) => root.querySelector(s), $$: (s) => [...root.querySelectorAll(s)] };
}
const btn = (t, name) => t.$$("button").find((b) => b.textContent === name);

test("rebuildSteps: Schritte mit mindestens drei Kästen oder Symbolen, keine Bilder", () => {
  assert.deepEqual(rebuildSteps(avd()), [0]);
  assert.deepEqual(rebuildSteps({ steps: [] }), []); assert.deepEqual(rebuildSteps(null), []);
});
test("rebuildOrder: Reihenfolge, in der die Erklärung die Kästen brachte; Notizen zählen nicht; höchstens 6; doppelte Namen nur einmal", () => {
  assert.deepEqual(rebuildOrder(avd(), 0).map((x) => x.label), ["Benutzer", "Gateway", "Session Host", "Profil"]);
  const many = { steps: [{ title: "x", scene: { elements: Array.from({ length: 8 }, (_, i) => ({ type: "box", id: `b${i}`, col: i % 6, row: Math.floor(i / 6), label: i === 7 ? "B0" : `B${i}` })) },
    lines: [{ text: "x", reveal: Array.from({ length: 8 }, (_, i) => `b${7 - i}`) }] }] };
  const order = rebuildOrder(many, 0).map((x) => x.label);
  assert.equal(order.length, 6); assert.equal(order[0], "B0"); assert.equal(new Set(order).size, 6);
});
test("checkRebuild: stimmt oder was an der Stelle stand", () => {
  const order = rebuildOrder(avd(), 0);
  assert.deepEqual(checkRebuild(order, ["Benutzer", "Session Host", "Gateway", "Profil"]), [{ ok: true, expected: "Benutzer" }, { ok: false, expected: "Gateway" }, { ok: false, expected: "Session Host" }, { ok: true, expected: "Profil" }]);
  // Lerntest 1.12.2026: Kästen aus demselben Satz dürfen in beliebiger Reihenfolge kommen
  assert.ok(checkRebuild(order, ["Benutzer", "Gateway", "Profil", "Session Host"]).every((r) => r.ok));
  assert.deepEqual(order.map((o) => o.group), [order[0].group, order[1].group, order[2].group, order[2].group]);
  assert.notEqual(order[0].group, order[1].group);
});
test("renderRebuild: leere Plätze, Stapel antippen, vergleichen, Erklärung nochmals, neu beginnen", () => {
  const t = setup(), went = [];
  renderRebuild(t.root, { h: t.h, doc: t.doc }, avd(), { goStep: (i) => went.push(i), rnd: () => 0.99 });
  const svg = t.$("svg.board.mini");
  assert.ok(svg); assert.equal(t.$$("svg .el.slot-empty, svg .el.slot-next").length, 4);
  assert.ok([...svg.querySelectorAll("text")].every((x) => !/Benutzer|Gateway|Session Host|Profil/.test(x.textContent)), "keine Namen auf der leeren Tafel, auch keine Notiz");
  assert.match(t.$('[role="status"]').textContent, /Platz 1 von 4/);
  for (const name of ["Benutzer", "Session Host", "Gateway", "Profil"]) btn(t, name).click();
  assert.equal(btn(t, "Benutzer"), undefined, "gesetzte Namen verschwinden vom Stapel");
  assert.equal(t.$$("svg .el.slot-empty").length, 0);
  btn(t, "Vergleichen").click();
  assert.match(t.$('[role="status"]').textContent, /2 von 4/);
  assert.equal(t.$$("svg .el.slot-bad").length, 2); assert.equal(t.$$("svg .el.slot-ok").length, 2);
  assert.ok([...t.$$("svg text.slot-note")].some((n) => n.textContent === "hier stand: Gateway"));
  btn(t, "Erklärung nochmals abspielen").click(); assert.deepEqual(went, [0]);
  btn(t, "Neu beginnen").click(); assert.equal(t.$$("svg .el.slot-empty, svg .el.slot-next").length, 4);
});
test("renderRebuild: ohne geeigneten Schritt ein Satz statt einer Tafel", () => {
  const t = setup();
  renderRebuild(t.root, { h: t.h, doc: t.doc }, { steps: [avd().steps[1]] }, {});
  assert.equal(t.$("svg"), null); assert.match(t.root.textContent, /mindestens drei Kästen/);
});
test("mentioned: Namen im eigenen Text, Wortanfang genügt; Notizen zählen nicht", () => {
  const els = avd().steps[0].scene.elements;
  assert.deepEqual([...mentioned("Der Benutzer meldet sich an und landet auf einem Session Host", els)].sort(), ["s", "u"]);
  assert.deepEqual([...mentioned("Die Profile werden eingehängt", els)], ["p"]);
  assert.deepEqual([...mentioned("", els)], []);
});
test("renderExplainBoard: die Tafel zeichnet mit; «Fertig» markiert Ausgelassenes und bietet den Schritt an", () => {
  const t = setup(), went = [];
  renderExplainBoard(t.root, { h: t.h, doc: t.doc, dictation: { available: false } }, avd(), { goStep: (i) => went.push(i) });
  assert.equal(t.$$("svg .el.unsaid").length, 4);
  const input = t.$("textarea");
  input.value = "Der Benutzer meldet sich an, landet auf einem Session Host, der das Profil einhängt.";
  input.dispatchEvent(new t.win.Event("input"));
  assert.deepEqual(t.$$("svg .el.said:not(.el-arrow)").map((n) => n.getAttribute("data-el")).sort(), ["p", "s", "u"]);
  assert.ok(t.$('svg [data-el="a3"]').classList.contains("said"), "Pfeil zwischen zwei genannten Kästen");
  assert.ok(!t.$('svg [data-el="a1"]').classList.contains("said"));
  btn(t, "Fertig").click();
  assert.equal(t.$$("svg .el.missed:not(.el-arrow)").map((n) => n.getAttribute("data-el")).join(), "g");
  assert.deepEqual(t.$$("svg .el.el-arrow.missed").map((n) => n.getAttribute("data-el")).sort(), ["a1", "a2"], "Beziehungen zum Gateway fehlen (Tafel erklären, 1.12.2026)");
  assert.match(t.$('[role="status"]').textContent, /Erklärt: 1 von 3 Beziehungen\./);
  btn(t, "Schritt nochmals ansehen").click(); assert.deepEqual(went, [0]);
  btn(t, "Neu").click(); assert.equal(t.$("textarea").value, ""); assert.equal(t.$$("svg .el.missed").length, 0);
});
test("renderExplainBoard: Mikrofon schreibt ins eigene Feld und gibt das Diktat danach zurück", () => {
  const t = setup(); let target = null, started = 0;
  const dictation = { available: true, listening: false, start: () => { started++; }, stop: () => {} };
  renderExplainBoard(t.root, { h: t.h, doc: t.doc, dictation, setDictTarget: (x) => { target = x; } }, avd(), {});
  btn(t, "Mikrofon").click();
  assert.equal(started, 1); target.text("Das Gateway");
  assert.equal(t.$("textarea").value, "Das Gateway"); assert.ok(t.$('svg [data-el="g"]').classList.contains("said"));
});
test("miniBoard: zeigt alles, Ausschnitt nur bis zur letzten belegten Zeile", () => {
  const t = setup(); const svg = miniBoard(t.doc, { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }] }, "Skizze");
  assert.equal(svg.getAttribute("viewBox"), "0 0 960 130"); assert.equal(svg.querySelectorAll(".hidden").length, 0); assert.equal(svg.getAttribute("aria-label"), "Skizze");
});

// ---------- in der App ----------
import { readFileSync } from "node:fs";
import { DEFAULT_SETTINGS } from "../src/store.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { fakeDb, noWait } from "./fakes.js";
import { startApp } from "../src/app.js";

test("Im Modus «Lernen» stehen beide im Reiter «Üben»; einzeln abschaltbar; im Modus «Entdecken» nicht", async () => {
  assert.equal(DEFAULT_SETTINGS.aidRebuild, true); assert.equal(DEFAULT_SETTINGS.aidExplainBoard, true);
  for (const [settings, shown] of [[{ purpose: "learn" }, true], [{ purpose: "learn", aidRebuild: false }, false], [{ purpose: "explore" }, false]]) {
    const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), steps: [avd().steps[0], ...sampleLesson().steps.slice(1)] });
    db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings });
    const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
    await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T12:00:00Z"), wait: noWait, shrink: async (f) => f });
    const $ = (s) => win.document.querySelector(s);
    await waitFor(() => $('svg.map [data-id="l1"]'));
    $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
    await waitFor(() => $("#panel-test"));
    assert.equal(!!$("#rebuild") && !$("#rebuild").hidden, shown, JSON.stringify(settings));
    assert.equal(!!$("#explain-board") && !$("#explain-board").hidden, settings.purpose === "learn", JSON.stringify(settings));
    if (shown) { $("#rebuild").open = true; $("#rebuild").dispatchEvent(new win.Event("toggle")); await waitFor(() => $("#rebuild svg.board.mini")); }
  }
});
test("Englisch: die neuen Texte sind übersetzt; CSS ohne Bewegung", () => {
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re, "u"), to]);
  for (const t of ["Tafel aus dem Kopf aufbauen", "Tafel erklären", "Vergleichen", "Erklärung nochmals abspielen", "Neu beginnen", "Platz 2 von 4: Welcher Kasten kam als Nächstes?", "Alle 4 gesetzt. Vergleiche mit der Erklärung.",
    "2 von 4 stehen an der richtigen Stelle. Gelb markiert ist, was die Erklärung anders hatte.", "Genannt: 3 von 4. Ausgelassen: Gateway.", "Alles genannt. Die Tafel steht vollständig da.", "Schritt nochmals ansehen"]) assert.ok(lookup(EN, pats, t), t);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8"), part = css.slice(css.indexOf("/* Üben an der Tafel"));
  assert.doesNotMatch(part, /animation|transition/);
});

test("Nachschliff: «Erklär es mir» – Fokus bleibt nach «Fertig» und «Neu» bei der Aufgabe", () => {
  const t = setup();
  renderExplainBoard(t.root, { h: t.h, doc: t.doc, dictation: { available: false } }, avd(), {});
  const input = t.root.querySelector("#explain-board-input");
  input.value = "Der Benutzer"; input.dispatchEvent(new t.win.Event("input"));
  t.root.querySelector('[data-act="explain-board-done"]').click();
  assert.equal(t.doc.activeElement?.getAttribute("data-act"), "explain-board-more", "zuerst: Fehlendes ergänzen");
  t.root.querySelector('[data-act="explain-board-new"]').click();
  assert.equal(t.doc.activeElement?.id, "explain-board-input");
});

test("Aufbauen (Lerntest): keine verräterische Hervorhebung, nächstes Feld markiert, richtig ist nicht gelb", () => {
  const l = avd(); l.steps[0].scene.elements[2].accent = true;
  const t = setup();
  renderRebuild(t.root, { h: t.h, doc: t.doc }, l, { rnd: () => 0.99 });
  assert.equal(t.$$("svg .el.accent").length, 0, "Hervorhebung verrät den Platz nicht");
  assert.deepEqual(t.$$("svg .el.slot-next").map((n) => n.getAttribute("data-el")), ["u"]);
  for (const name of ["Benutzer", "Gateway"]) btn(t, name).click();
  assert.deepEqual(t.$$("svg .el.slot-next").map((n) => n.getAttribute("data-el")).sort(), ["p", "s"], "zwei Kästen aus demselben Satz: beide Felder möglich");
  btn(t, "Profil").click();
  assert.equal(t.$('svg [data-el="p"] text').textContent, "Profil", "landet auf seinem Feld");
  btn(t, "Session Host").click(); btn(t, "Vergleichen").click();
  assert.match(t.$('[role="status"]').textContent, /4 von 4/);
  assert.equal(t.$$("svg .el.slot-bad").length, 0);
  assert.ok([...t.$$("svg text.slot-note")].every((n) => n.classList.contains("ok")));
  assert.match(readFileSync(new URL("../styles.css", import.meta.url), "utf8"), /text\.slot-note\.ok\s*\{[^}]*fill:\s*var\(--chalk-dim\)/);
});
