// Neunte Prüfung (8.12.2026), Bereich Lektion: Reiter, Spielwiese, «Was wäre, wenn», «Zeig mir, wo», Klick-Demos, Englisch.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import * as F from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { renderQuiz } from "../src/quiz.js";
import { renderDemo } from "../src/demo.js";
import { createTabs } from "../src/tabs.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const SETTINGS = { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" };
async function open({ sample = F.fakeSample([]), settings = {}, synth = null } = {}) {
  const db = F.fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("settings/main", { ...SETTINGS, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  if (synth) { synth.voices = F.VOICES; win.speechSynthesis = synth; win.SpeechSynthesisUtterance = F.FakeUtterance; }
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: F.noWait, undoMs: 50 });
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  return { win, $, $$, db };
}
const got = async (fn) => { await waitFor(fn); return fn(); };
const click = (win, el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
const RULES = JSON.stringify({ title: "T", inputs: [{ id: "users", label: "Benutzer", min: 0, max: 100, step: 10, start: 50, unit: "" }], outputs: [{ id: "hosts", label: "Hosts", expr: "ceil(users / 10)", unit: "" }], notes: [], takeaway: "x" });

test("D1 Spielwiese wird fertig, während im Fragefeld getippt wird: Reiter und Fokus bleiben, es gibt Punkt und Meldung", async () => {
  let done; const gate = new Promise((r) => { done = r; });
  const { win, $ } = await open({ sample: async () => { await gate; return { text: RULES, truncated: false }; } });
  await waitFor(() => $('[data-act="playground"]'));
  click(win, $('[data-act="playground"]'));
  click(win, $("#tab-ask"));
  const input = $("#panel-ask textarea, #panel-ask input[type=text]"); input.focus(); input.value = "Meine halbe Fra";
  done();
  await waitFor(() => /Spielwiese steht/.test($("#lesson-msg").textContent));
  assert.equal($('[role="tab"][aria-selected="true"]').id, "tab-ask");
  assert.equal(win.document.activeElement, input);
  assert.equal(input.value, "Meine halbe Fra");
  assert.ok($("#tab-demo").classList.contains("has"), "Punkt am Reiter «Ausprobieren»");
  assert.equal($("#tab-demo").disabled, false);
});

test("D1 Spielwiese wird fertig und niemand tippt: der Reiter «Ausprobieren» öffnet sich wie bisher", async () => {
  const { win, $ } = await open({ sample: F.fakeSample([RULES]) });
  await waitFor(() => $('[data-act="playground"]'));
  click(win, $('[data-act="playground"]'));
  await waitFor(() => $('[role="tab"][aria-selected="true"]').id === "tab-demo");
  assert.equal(win.document.activeElement.id, "tab-demo");
});

test("D2 Was wäre, wenn: «Zurücksetzen» bringt die vorgelesene Auflösung zum Schweigen", async () => {
  const synth = F.fakeSynth(); synth.auto = false;
  const sample = F.fakeSample([JSON.stringify({ down: "a", affected: ["b", "ab"], effects: [{ id: "b", how: "direkt", why: "kein Benutzer" }], text: "Dann kommt niemand mehr in den Host Pool. Das ist ein langer Satz, der vorgelesen wird." })]);
  const { win, $, $$ } = await open({ synth, sample, settings: { voice: "system" } });
  const box = await got(() => $$("svg.board [data-el]").find((g) => g.getAttribute("data-el") === "a"));
  click(win, box);
  click(win, await got(() => $('[data-act="what-if"]')));
  click(win, await got(() => $('[data-act="what-if-skip"]')));
  await waitFor(() => $('[data-act="what-if-reset"]') && /niemand mehr/.test(synth.spoken.at(-1)?.text ?? ""));
  const c0 = synth.cancelled;
  click(win, $('[data-act="what-if-reset"]'));
  await waitFor(() => synth.cancelled > c0);
  assert.ok(!$(".what-if"));
});

test("D2 Was wäre, wenn: ein anderer Kasten ersetzt die Notiz – auch dann schweigt ihre Stimme", async () => {
  const synth = F.fakeSynth(); synth.auto = false;
  const sample = F.fakeSample([JSON.stringify({ down: "a", affected: ["b"], effects: [{ id: "b", how: "direkt", why: "x" }], text: "Dann kommt niemand mehr in den Host Pool, sagt die Stimme." })]);
  const { win, $, $$ } = await open({ synth, sample, settings: { voice: "system" } });
  const el = (id) => $$("svg.board [data-el]").find((g) => g.getAttribute("data-el") === id);
  click(win, await got(() => el("a")));
  click(win, await got(() => $('[data-act="what-if"]')));
  click(win, await got(() => $('[data-act="what-if-skip"]')));
  await waitFor(() => $('[data-act="what-if-reset"]') && /niemand mehr/.test(synth.spoken.at(-1)?.text ?? ""));
  const c0 = synth.cancelled;
  click(win, el("b")); // öffnet die Wahl zum anderen Kasten: die Notiz ist weg
  await waitFor(() => !$(".what-if"));
  await waitFor(() => synth.cancelled > c0);
});

const QUIZ = { steps: [{ title: "S", lines: [], image: { assetId: "a", alt: "", spots: [{ id: "s1", label: "Eins", x: 1, y: 1, w: 5, h: 5 }, { id: "s2", label: "Zwei", x: 20, y: 1, w: 5, h: 5 }] } }] };
test("D4 Zeig mir, wo: bei «Animationen aus» sagt der Text «markiert», nicht «blinkt»", () => {
  for (const [cls, want] of [["no-anim", /markiert/], ["calm", /markiert/], ["", /blinkt/]]) {
    const win = makeDom(); const el = win.document.createElement("div"); win.document.body.appendChild(el);
    if (cls) win.document.documentElement.classList.add(cls);
    renderQuiz(el, QUIZ, { imageUrl: () => "x.png" });
    const target = /«(.+)»/.exec(el.querySelector(".quiz-task").textContent)[1];
    el.querySelector(`[data-spot="${target === "Eins" ? "s2" : "s1"}"]`).click(); // die falsche Stelle
    assert.match(el.querySelector(".quiz-result").textContent, want, cls || "mit Bewegung");
  }
});

test("D5 Zeig mir, wo: der Aufgabentext ist ein Statusbereich, die neue Aufgabe wird angesagt", () => {
  const win = makeDom(); const el = win.document.createElement("div"); win.document.body.appendChild(el);
  renderQuiz(el, QUIZ, { imageUrl: () => "x.png" });
  const task = el.querySelector(".quiz-task");
  assert.equal(task.getAttribute("role"), "status");
  assert.notEqual(el.querySelector(".quiz-result"), task); // zwei getrennte Ansagen: Ergebnis und Aufgabe
});

const hFor = (doc) => (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
test("D6 Reiter: Alt-, Ctrl- und Meta-Pfeil gehören dem Browser; der blosse Pfeil wechselt weiter", () => {
  const win = makeDom(), doc = win.document;
  const tabs = createTabs(hFor(doc), [["a", "A"], ["b", "B"]]); doc.body.append(tabs.bar, tabs.panel("a"), tabs.panel("b"));
  const a = tabs.bar.querySelector("#tab-a"); a.focus();
  for (const mod of ["altKey", "ctrlKey", "metaKey"]) {
    const ev = new win.KeyboardEvent("keydown", { key: "ArrowLeft", [mod]: true, bubbles: true, cancelable: true });
    a.dispatchEvent(ev);
    assert.equal(ev.defaultPrevented, false, mod); assert.equal(tabs.current(), "a", mod);
  }
  const ev = new win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }); a.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true); assert.equal(tabs.current(), "b");
});

test("D7 Reiter: wird ein anderer Reiter gewählt, während der Fokus auf einem Reiter liegt, geht der Fokus mit", () => {
  const win = makeDom(), doc = win.document;
  const tabs = createTabs(hFor(doc), [["a", "A"], ["b", "B"]]); doc.body.append(tabs.bar, tabs.panel("a"), tabs.panel("b"));
  tabs.pick("b"); tabs.bar.querySelector("#tab-b").focus();
  tabs.pick("a", { silent: true });
  assert.equal(doc.activeElement.id, "tab-a"); assert.equal(doc.activeElement.tabIndex, 0);
});

test("D7 Lektion: Schrittwechsel lässt den Reiter stehen, den jemand gerade mit der Tastatur bedient", async () => {
  const { win, $ } = await open();
  const ask = $("#tab-ask"); click(win, ask); ask.focus();
  click(win, $('[data-act="next"]'));
  await waitFor(() => /Schritt 2 \//.test(win.document.body.textContent));
  const a = win.document.activeElement;
  assert.equal(a.getAttribute("role"), "tab");
  assert.equal(a.getAttribute("aria-selected"), "true"); assert.equal(a.tabIndex, 0);
});

const lost = (doc) => { const a = doc.activeElement; return !a || a === doc.body || !a.isConnected || !!a.closest("[hidden]"); };
const demoIn = (demo) => { const win = makeDom(); const el = win.document.createElement("div"); win.document.body.appendChild(el); renderDemo(el, demo); return { win, el, doc: win.document }; };
test("E4 Klick-Demos: «Zurücksetzen» und Fensterwechsel behalten den Fokus", () => {
  { const { el, doc, win } = demoIn({ type: "toggle", prompt: "x", switches: [{ id: "a", label: "A", on: false }, { id: "b", label: "B", on: false }], outcomes: [{ when: { a: true }, text: "an" }], fallback: "aus" });
    const box = el.querySelector("input"); box.checked = true; box.dispatchEvent(new win.Event("change", { bubbles: true }));
    const reset = [...el.querySelectorAll("button")].find((b) => b.textContent === "Zurücksetzen"); reset.focus(); reset.click();
    assert.equal(reset.hidden, true); assert.equal(lost(doc), false); assert.equal(doc.activeElement, box); }
  { const { el, doc, win } = demoIn({ type: "slider", prompt: "x", label: "L", min: 0, max: 10, step: 1, start: 5, ranges: [{ upTo: 5, text: "wenig" }, { upTo: 10, text: "viel" }] });
    const input = el.querySelector("input"); input.value = "9"; input.dispatchEvent(new win.Event("input", { bubbles: true }));
    const reset = [...el.querySelectorAll("button")].find((b) => b.textContent === "Zurücksetzen"); reset.focus(); reset.click();
    assert.equal(lost(doc), false); assert.equal(doc.activeElement, input); assert.equal(input.value, "5"); }
  { const { el, doc } = demoIn({ type: "window", title: "T", start: "a", screens: [{ id: "a", heading: "A", fields: [], buttons: [{ label: "Weiter", goto: "b" }, { label: "Ende", goto: "c" }] }, { id: "b", heading: "B", fields: [], buttons: [{ label: "Zurück", goto: "a" }] }, { id: "c", heading: "C", fields: [], buttons: [] }] });
    const btn = el.querySelector(".btns button"); btn.focus(); btn.click();
    assert.equal(el.querySelector(".heading").textContent, "B"); assert.equal(doc.activeElement.textContent, "Zurück");
    doc.activeElement.click(); [...el.querySelectorAll(".btns button")].at(-1).focus(); doc.activeElement.click(); // Bildschirm ohne Knopf
    assert.equal(el.querySelector(".heading").textContent, "C"); assert.equal(lost(doc), false); }
});

test("E4 Fenster-Demo: ohne Fokus im Fenster nimmt der Aufbau niemandem den Fokus weg", () => {
  const win = makeDom(), doc = win.document; const other = doc.createElement("input"); doc.body.appendChild(other); other.focus();
  const el = doc.createElement("div"); doc.body.appendChild(el);
  renderDemo(el, { type: "window", title: "T", start: "a", screens: [{ id: "a", heading: "A", fields: [], buttons: [{ label: "Weiter", goto: "a" }] }] });
  assert.equal(doc.activeElement, other);
});

test("G1/G2/G3 Englisch: «Erklärt: N von M Beziehungen» ohne Punkt, typografische Anführungszeichen, entfernte Altlasten", () => {
  const tr = (t) => EN.get(t) ?? EN_PATTERNS.map(([re, to]) => (re.test(t) ? t.replace(re, to) : null)).find(Boolean) ?? null;
  assert.equal(tr("Erklärt: 5 von 5 Beziehungen"), "Explained: 5 of 5 relations");
  assert.equal(tr("Erklärt: 2 von 5 Beziehungen."), "Explained: 2 of 5 relations.");
  assert.equal(tr("Was ist «Host Pool» und welche Rolle spielt es hier?"), "What is “Host Pool” and what role does it play here?");
  for (const k of ["Station im Ablauf", "Zeitregler: Ablauf selbst ziehen", "Bauplan", "Neue Tipps holen", "Länge neuer Lektionen"]) assert.equal(EN.has(k), false, k);
  for (const [k, v] of EN) assert.doesNotMatch(v, /[«»ß]/, k); // englische Texte ohne «» und ß
});
