// Fünfte Prüfung (6.12.2026), Bereich Ansicht/Lernen: Befunde in einzelnen Teilen (ohne ganze App).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeDom } from "./dom.js";
import { waitFor } from "./helpers.js";
import { renderCommands } from "../src/lesson-commands.js";
import { findAt, searchContent } from "../src/search.js";
import { whatIfNote } from "../src/what-if.js";
import { renderExplainBoard } from "../src/explain-board.js";
import { validateLesson } from "../src/schema.js";
import { renderScene, revealAll } from "../src/scene.js";
import { createTabs } from "../src/tabs.js";
import { EN } from "../src/i18n-en.js";

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));
function page(html = '<!DOCTYPE html><body><div id="root"></div><input id="elsewhere"></body>') {
  const win = makeDom(html), doc = win.document;
  const h = (tag, props = {}, ...children) => { const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? "" : String(v)); }
    for (const c of children) if (c) n.appendChild(typeof c === "string" ? doc.createTextNode(c) : c); return n; };
  return { win, doc, h, root: doc.getElementById("root") };
}
const lost = (doc) => !doc.activeElement || doc.activeElement === doc.body || !doc.activeElement.isConnected;
const boardLesson = () => validateLesson({ title: "AVD", topic: "AVD", steps: [{ title: "Weg", scene: { elements: [
  { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 2, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 4, row: 0, label: "Session Host" },
  { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] }, lines: [{ text: "Der Benutzer kommt über das Gateway zum Session Host.", reveal: ["u", "g", "a1", "s", "a2"] }] }] }).lesson;

// ---------- A3 ----------
test("Befehle: ohne Quellen-Hinweis steht kein «null» im Kasten (replaceChildren schreibt null als Text)", () => {
  const { win, h, root } = page();
  const list = [{ shell: "PowerShell", code: "Get-Item x" }];
  assert.equal(renderCommands(root, list, { h, win, lesson: { sourceType: "claude" } }), true);
  assert.doesNotMatch(root.textContent, /null/);
  assert.equal([...root.childNodes].filter((n) => n.nodeType === 3).length, 0, "keine losen Textknoten");
  renderCommands(root, list, { h, win, lesson: { sourceType: "website" } });
  assert.ok(root.querySelector(".source-note"), "der Prüfhinweis bleibt bei Befehlen aus einer Quelle");
});

// ---------- Ln7 ----------
test("Suche: Begriffe mit führendem Punkt werden gefunden; zerlegte Umlaute markieren genau das Wort", () => {
  assert.equal(findAt("setup.msi", ".msi"), 5);
  assert.equal(findAt("Starte install.ps1 jetzt", ".ps1"), 14);
  assert.equal(findAt("Kapazität", "az"), -1, "mit Buchstabe am Anfang gilt weiter der Wortanfang");
  assert.equal(findAt("in Azure", "az"), 3);
  const lesson = { id: "l1", title: "Skripte", steps: [{ title: "Paket", lines: [{ text: "Starte install.ps1 und ASP.NET auf dem Host." }] }, { title: "Zwei", lines: [{ text: "Die Übung prüft die Datei." }] }], cards: [] };
  const hit = (q) => { const r = searchContent([lesson], {}, q); return r.length ? r[0].hits.map((x) => x.text.slice(x.at, x.at + x.len)) : []; };
  assert.deepEqual(hit(".ps1"), [".ps1"]);
  assert.deepEqual(hit(".net"), [".NET"]);
  assert.deepEqual(hit("übung"), ["Übung"], "zerlegter Umlaut: nicht ein Zeichen zu viel markiert");
});

// ---------- Ln4, Ln9 ----------
function whatIfSetup() {
  const p = page(), { doc, h, root } = p, lesson = boardLesson(), elements = lesson.steps[0].scene.elements;
  const main = doc.createElementNS("http://www.w3.org/2000/svg", "svg"); root.appendChild(main); renderScene(main, { elements }); revealAll(main);
  let answer; const sample = () => new Promise((r) => { answer = () => r({ text: JSON.stringify({ down: "g", affected: ["s"], effects: [{ id: "s", how: "direkt", why: "kein Weg" }], text: "Ohne Gateway keine Sitzung." }) }); });
  const ctx = { h, doc, sample, languageOf: () => "de", clearMode: () => false, messageOf: (e) => String(e?.message ?? e), onLesson: () => true, state: {} };
  const box = h("div", {}); root.appendChild(box);
  box.appendChild(whatIfNote(ctx, { cur: { id: "l1" }, lesson, stepIndex: 0, elements, id: "g", label: "Gateway", svg: main, close: () => box.replaceChildren() }));
  return { ...p, box, answer: () => answer() };
}
test("Was wäre, wenn: «Auflösen» lässt den Fokus auf der Wartemeldung; die Antwort nimmt ihn niemandem weg", async () => {
  const { doc, box, answer } = whatIfSetup();
  const solve = box.querySelector('[data-act="what-if-solve"]'); solve.focus(); solve.click(); await tick();
  assert.ok(!lost(doc), "Fokus nicht auf body");
  assert.equal(doc.activeElement.getAttribute("role"), "status");
  assert.match(doc.activeElement.textContent, /Claude denkt/);
  doc.getElementById("elsewhere").focus(); // die Person tippt inzwischen anderswo
  answer(); await waitFor(() => box.querySelector('[data-act="what-if-reset"]'));
  await tick();
  assert.equal(doc.activeElement.id, "elsewhere", "der Fokus bleibt, wo die Person arbeitet");
});
test("Was wäre, wenn: wartet die Person auf der Wartemeldung, geht der Fokus nach der Antwort auf «Zurücksetzen»", async () => {
  const { doc, box, answer } = whatIfSetup();
  const solve = box.querySelector('[data-act="what-if-solve"]'); solve.focus(); solve.click(); await tick();
  answer(); await waitFor(() => box.querySelector('[data-act="what-if-reset"]'));
  await tick();
  assert.equal(doc.activeElement.getAttribute("data-act"), "what-if-reset");
});
test("Was wäre, wenn: die kleine Tafel mit antippbaren Kästen ist eine Gruppe mit Namen, nach dem Auflösen ein Bild", async () => {
  const { box, answer } = whatIfSetup();
  const mini = () => box.querySelector("svg.board.mini");
  assert.equal(mini().getAttribute("role"), "group");
  assert.ok(mini().getAttribute("aria-label"));
  assert.ok(mini().querySelector('[role="button"]'));
  box.querySelector('[data-act="what-if-skip"]').click(); answer();
  await waitFor(() => box.querySelector('[data-act="what-if-reset"]'));
  assert.equal(mini().getAttribute("role"), "img");
  assert.equal(mini().querySelector('[role="button"]'), null);
});

// ---------- Ln3 ----------
function explainSetup() {
  const p = page(), { doc, h, root } = p, lesson = boardLesson();
  const dict = { available: true, listening: false, start() { dict.listening = true; dict.target.state("listening"); }, stop() { dict.listening = false; dict.stopped = true; } };
  let answer; const sample = async () => { sample.calls++; return new Promise((r) => { answer = () => r({ text: JSON.stringify({ relations: [{ id: "a1", ok: true, note: "gut" }, { id: "a2", ok: false, note: "Wozu?" }], tip: "Sag wozu." }) }); }); }; sample.calls = 0;
  const ctx = { h, doc, dictation: dict, setDictTarget: (t) => { dict.target = t; }, sample, languageOf: () => "de", clearMode: () => false };
  renderExplainBoard(root, ctx, lesson);
  return { ...p, dict, sample, answer: () => answer(), $: (q) => root.querySelector(q) };
}
const SAID = "Der Benutzer meldet sich am Gateway an, damit er rein darf.";
test("Tafel erklären: der Schlusstext des Diktats nach «Fertig» wirft Auswertung und Claudes Antwort nicht weg", async () => {
  const { doc, dict, sample, answer, $ } = explainSetup();
  $('[data-act="explain-board-mic"]').click();
  dict.target.text(SAID);
  const done = $('[data-act="explain-board-done"]'); done.focus(); done.click(); await tick();
  assert.equal(dict.stopped, true);
  assert.ok($(".explain-result").textContent, "Auswertung steht");
  dict.target.state("idle"); dict.target.text(SAID + " Ende"); await tick(); // Schlusstext nach dem Stoppen
  assert.ok($(".explain-result").textContent, "Auswertung bleibt");
  assert.equal($('[data-act="explain-board-done"]'), null, "«Fertig» kommt nicht zurück");
  assert.ok(!lost(doc), "Fokus bleibt");
  assert.equal($("textarea").value, SAID, "der ausgewertete Text bleibt stehen");
  answer(); await waitFor(() => /Rückmeldung/.test($(".msg").textContent));
  assert.match($(".explain-result").textContent, /Wozu\?/);
  assert.equal(sample.calls, 1);
});
test("Tafel erklären: läuft das Diktat weiter, bleibt der Fokus auf dem Knopf (die Leiste wird nicht neu gebaut)", () => {
  const { doc, dict, $ } = explainSetup();
  $('[data-act="explain-board-mic"]').click();
  dict.target.text("Der Benutzer");
  const neu = $('[data-act="explain-board-new"]'), fertig = $('[data-act="explain-board-done"]'); neu.focus();
  dict.target.text("Der Benutzer meldet sich");
  assert.equal(doc.activeElement, neu);
  assert.equal($('[data-act="explain-board-done"]'), fertig, "derselbe Knopf, nicht ersetzt");
  dict.target.text(""); // die Menge der Knöpfe ändert sich: der Fokus geht nicht verloren
  assert.ok(!lost(doc));
});
test("Tafel erklären: ein neues Diktat nach «Fertig» gilt wieder (wie Tippen)", async () => {
  const { dict, $ } = explainSetup();
  $('[data-act="explain-board-mic"]').click(); dict.target.text(SAID);
  $('[data-act="explain-board-done"]').click(); await tick();
  $('[data-act="explain-board-mic"]').click(); dict.target.text(SAID + " Und das Gateway reicht an den Session Host weiter, damit die Sitzung läuft.");
  assert.match($("textarea").value, /Session Host weiter/);
  assert.ok($('[data-act="explain-board-done"]'), "wieder offen");
});

// ---------- A1, A2 (Reiter) ----------
function tabsSetup() {
  const p = page(), { doc, h, root } = p;
  const tabs = createTabs(h, [["text", "Erklärung"], ["demo", "Ausprobieren"], ["ask", "Fragen"]]);
  const inDemo = h("button", { type: "button", id: "in-demo", text: "Demo" }), inText = h("button", { type: "button", id: "in-text", text: "Begriff" });
  root.append(tabs.bar, tabs.panel("text", inText), tabs.panel("demo", inDemo), tabs.panel("ask", h("p", { text: "Antwort" })));
  return { ...p, tabs, inDemo, inText };
}
test("Reiter: wird der Bereich mit dem Fokus versteckt, geht der Fokus auf den gewählten Reiterknopf", () => {
  const { doc, tabs, inText } = tabsSetup();
  inText.focus(); tabs.pick("ask");
  assert.equal(doc.activeElement.id, "tab-ask");
  doc.getElementById("panel-ask").focus(); tabs.pick("text", { silent: true }); // auch der Bereich selbst (per Tab erreichbar)
  assert.equal(doc.activeElement.id, "tab-text");
  doc.getElementById("elsewhere").focus(); tabs.pick("ask");
  assert.equal(doc.activeElement.id, "elsewhere", "ein Fokus ausserhalb bleibt");
});
test("Reiter: wird der offene Reiter gesperrt, während der Fokus in seinem Bereich liegt, geht er auf den neuen Reiterknopf", () => {
  const { doc, tabs, inDemo } = tabsSetup();
  tabs.pick("demo"); inDemo.focus(); tabs.enable("demo", false);
  assert.equal(tabs.current(), "text");
  assert.equal(doc.activeElement.id, "tab-text");
  tabs.enable("demo", true); tabs.pick("demo"); doc.getElementById("panel-demo").focus(); tabs.enable("demo", false);
  assert.equal(doc.activeElement.id, "tab-text");
});

// ---------- A4 ----------
test("Schmale Fenster: die Mindestbreite der Tafel gilt nicht für kleine Tafeln ohne Rollrahmen", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /@media \(max-width: 600px\) \{ svg\.board \{ min-width/, "die Regel trifft nicht mehr jede Tafel");
  assert.match(css, /@media \(max-width: 600px\) \{ svg\.board:not\(\.mini\) \{ min-width: 640px; \} svg\.board\.mini \{ min-width: 520px; \} :has\(> svg\.board\.mini\) \{ overflow-x: auto; \}/, "kleine Tafeln rollen in ihrem Kasten");
});

test("Neue Texte sind englisch vorhanden", () => {
  for (const t of ["Die Antwort steht im Reiter «Fragen und Notizen»."]) assert.ok(EN.has(t), t);
});
