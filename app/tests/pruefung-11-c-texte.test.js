// Elfte Prüfung, C-6 bis C-8: englische Reste bei «Aus dem Gedächtnis zeichnen», App-Name bleibt «Wandtafel Lernstudio»,
// keine sichtbaren Texte mit «Claude» (anbieter-neutral; Ausnahme: der Name des Connectors «Claude Code Remote»).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { startApp } from "../src/app.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup, createTranslator } from "../src/i18n.js";
import { overlay } from "../src/memory-draw.js";
import { runText as fireText } from "../src/queue-run.js";
import { scheduleText } from "../src/task-schedule.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-10T09:00:00Z");
const three = () => { const l = sampleLesson(); return { ...l, steps: l.steps.map((s) => ({ ...s, scene: { elements: [...s.scene.elements, { type: "box", id: "c", col: 4, row: 0, label: "Session Host" }, { type: "arrow", id: "bc", from: "b", to: "c" }] }, lines: [...s.lines, { text: "Dann der Session Host.", language: "de", reveal: ["c", "bc"] }] })) }; };
async function boot({ settings = {}, extras = null, lesson = three(), open = true } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...lesson, id: "l1", language: "de" });
  db.data.set("settings/main", { purpose: "learn", autoPlay: false, voice: "off", autoChosen: true, lastBackup: "2026-12-09", uiLanguage: "en", ...settings });
  if (extras) db.data.set("extras/l1", extras);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  if (open) { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]')); }
  return { win, db, $, $$ };
}
const toggle = (el, win) => { el.open = true; el.dispatchEvent(new win.Event("toggle")); };

// ---------- C-7 ----------
test("C-7: englische Oberfläche: der App-Name in der Kopfzeile bleibt «Wandtafel Lernstudio»", async () => {
  const { $ } = await boot({ open: false });
  await waitFor(() => $('.topbar a[href="#karte"]')?.textContent.trim() === "Map"); // der Reiter «Wandtafel» wird weiter übersetzt
  assert.equal($(".topbar h1").textContent, "Wandtafel Lernstudio");
});

// ---------- C-6 ----------
test("C-6: englische Oberfläche: «Aus dem Gedächtnis zeichnen» ist ganz englisch (Titel, Anleitung, Original, aria-label)", async () => {
  const { $, win } = await boot();
  await waitFor(() => $("#draw"));
  const box = $("#draw");
  await waitFor(() => /Draw from memory/.test(box.querySelector("summary").textContent));
  assert.doesNotMatch(box.querySelector("summary").textContent, /Gedächtnis/);
  toggle(box, win);
  await waitFor(() => box.querySelector('[data-act="mem-done"]'));
  await waitFor(() => /^Draw the whole picture of this step as well as you remember it, or write it down below\./.test(box.querySelector(".mem-stage p.meta").textContent));
  box.querySelector("#mem-text").value = "Benutzer, Gateway";
  box.querySelector('[data-act="mem-done"]').click();
  await waitFor(() => /^This is the original\. Mark yourself what you had in your text\.$/.test(box.querySelector(".mem-stage p.meta")?.textContent ?? ""));
  await waitFor(() => box.querySelector(".mem-stack svg[role=img]").getAttribute("aria-label") === "Original of the board");
});
test("C-6: das blasse Original unter der eigenen Zeichnung heisst für Vorleseprogramme englisch", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'), doc = win.document, v = doc.getElementById("v");
  const tr = createTranslator(v, EN, EN_PATTERNS); tr.enable();
  const ink = doc.createElementNS("http://www.w3.org/2000/svg", "g");
  v.append(overlay(doc, { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "Benutzer" }] }, "Original der Tafel, blass", ink));
  await waitFor(() => v.querySelector("svg[role=img]").getAttribute("aria-label") === "Original of the board, faint");
  assert.match(v.querySelector("svg[role=img]").textContent, /Benutzer/, "der Inhalt der Tafel bleibt unübersetzt");
});
test("C-6: englische Oberfläche: «Welche Antwort passt?» (aria-label im Verwechsler) ist übersetzt, die Antworten nicht", async () => {
  const quiz = [{ q: "Welcher Port ist HTTPS?", options: ["80", "443", "21", "25"], correct: 1, why: "443 ist verschlüsselt." }, { q: "Was ist DNS?", options: ["Namen", "Mail", "Datei", "Druck"], correct: 0, why: "" }, { q: "Was ist TCP?", options: ["a", "b", "c", "d"], correct: 2, why: "" }];
  const a = await boot({ extras: { quiz, quizSig: "x" }, lesson: sampleLesson() });
  a.$("#tab-test").click();
  toggle(a.$("#mc"), a.win); await waitFor(() => a.$(".mc-option"));
  a.$$(".mc-option").find((b) => b.textContent === "80").click();
  await waitFor(() => a.db.data.get("extras/l1")?.learn2?.confusions?.length === 1);
  toggle(a.$("#confuse"), a.win);
  await waitFor(() => a.$("#confuse .confuse-pair"));
  await waitFor(() => a.$("#confuse .confuse-pair").getAttribute("aria-label") === "Which answer fits?");
  assert.deepEqual(a.$$("#confuse .confuse-pair button").map((b) => b.textContent).sort(), ["443", "80"]);
});

// ---------- C-8 ----------
const CONNECTOR = /Claude Code Remote/g; // Eigenname des Connectors, so in claude.ai zu suchen
const bare = (t) => String(t).replace(CONNECTOR, "");
test("C-8: die Meldungen zur Freigabe nennen «Claude» nicht mehr und sind übersetzt", () => {
  for (const t of [fireText("needs_approval"), scheduleText("needs_approval")]) {
    assert.doesNotMatch(t, /Claude/, t);
    const en = lookup(EN, EN_PATTERNS, t);
    assert.ok(en, "englisch fehlt: " + t); assert.doesNotMatch(en, /Claude/, en);
  }
  // zusammengesetzte Meldungen (Wartetext + Meldung) bleiben übersetzbar
  for (const lead of ["Der Auftrag steht in der Warteschlange.", "In der Warteschlange."]) { const en = lookup(EN, EN_PATTERNS, `${lead} ${fireText("needs_approval")}`); assert.ok(en && !/Claude/.test(en), String(en)); }
});
// Kommentare weg (Block- und Zeilenkommentare); der Doppelstrich in Adressen (nach einem Doppelpunkt) und in Zeichenketten bleibt stehen
const BLOCK = new RegExp("/\\*[\\s\\S]*?\\*/", "g"), LINE = new RegExp("(^|[^:\"'`\\\\])//.*$", "gm");
const WORD = /(?<![A-Za-z])Claude(?![A-Za-z])/; // als Wort; Namen im Code wie speakClaude sind kein sichtbarer Text
const code = (src) => src.replace(BLOCK, "").replace(LINE, "$1");
test("C-8 Sperre: kein «Claude» in Texten unter src/ (ausser dem Connector-Namen «Claude Code Remote»)", () => {
  assert.equal(code("a(); // Claude\nb(); /* Claude */ c('https://x.test') // Claude"), "a(); \nb();  c('https://x.test') ", "die Sperre sieht Code, keine Kommentare");
  const hits = [];
  for (const f of readdirSync(new URL("../src/", import.meta.url)).filter((x) => x.endsWith(".js")).sort()) {
    code(readFileSync(new URL("../src/" + f, import.meta.url), "utf8")).split("\n").forEach((line, i) => { if (WORD.test(bare(line))) hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 160)}`); });
  }
  assert.deepEqual(hits, []);
});
test("C-8 Sperre: auch im englischen Wörterbuch steht «Claude» nur im Connector-Namen", () => {
  for (const [de, en] of EN) for (const t of [de, en]) assert.doesNotMatch(bare(t), /Claude/, String(t).slice(0, 120));
  for (const [re, to] of EN_PATTERNS) for (const t of [re, to]) assert.doesNotMatch(bare(t), /Claude/, String(t).slice(0, 120));
});
test("C-8 Sperre: index.html nennt «Claude» nicht", () => {
  assert.doesNotMatch(readFileSync(new URL("../index.html", import.meta.url), "utf8"), /Claude/);
});
