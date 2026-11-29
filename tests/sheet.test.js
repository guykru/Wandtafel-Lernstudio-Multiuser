import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDom } from "./dom.js";
import { sampleLesson } from "./helpers.js";
import { buildSheet, sheetHtml } from "../src/sheet.js";

const lesson = () => {
  const l = sampleLesson();
  l.steps[1].commands = [{ shell: "PowerShell", code: "Get-AzWvdHostPool", note: "Listet Host Pools" }];
  l.issues = [{ title: "Bekanntes Problem", text: "Anmeldung langsam" }];
  return l;
};
test("Spickzettel: Titel, Schritte, Begriffe, Befehle und aktuelle Probleme auf einer Seite", () => {
  const win = makeDom("<body></body>");
  const el = buildSheet(win.document, lesson());
  assert.equal(el.id, "sheet");
  assert.equal(el.querySelector("h2").textContent, "Azure Virtual Desktop");
  assert.equal(el.querySelectorAll(".sheet-steps li").length, 5);
  assert.match(el.querySelector(".sheet-terms").textContent, /Scaling Plan.*Automatisches Skalieren/s);
  assert.equal(el.querySelector(".sheet-commands code").textContent, "Get-AzWvdHostPool");
  assert.match(el.querySelector(".sheet-issues").textContent, /Anmeldung langsam/);
  assert.ok(el.querySelector("svg.board"), "Schlussbild fehlt");
});
test("Spickzettel ohne Befehle und Probleme lässt die Abschnitte weg", () => {
  const win = makeDom("<body></body>");
  const el = buildSheet(win.document, sampleLesson());
  assert.equal(el.querySelector(".sheet-commands"), null);
  assert.equal(el.querySelector(".sheet-issues"), null);
});
test("Spickzettel als Datei: eigenständiges HTML, Inhalte sind maskiert", () => {
  const l = lesson(); l.title = 'AVD <script>alert(1)</script> & "mehr"';
  const html = sheetHtml(l);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("AVD &lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;mehr&quot;"));
  assert.ok(html.includes("Get-AzWvdHostPool"));
});
test("Spickzettel zeigt das vollste Tafelbild, nicht einfach das letzte", () => {
  const win = makeDom("<body></body>");
  const l = sampleLesson();
  l.steps[4].scene = { elements: [{ type: "label", id: "z", col: 0, row: 0, text: "Fazit" }] };
  const el = buildSheet(win.document, l);
  assert.ok(el.querySelector('svg.board [data-el="b"]'));
  assert.equal(el.querySelector('svg.board [data-el="z"]'), null);
});
test("Dateiname: Umlaute bleiben lesbar, ohne Titel ein neutraler Name", async () => {
  const { sheetFilename } = await import("../src/sheet.js");
  assert.equal(sheetFilename("Über Größe"), "spickzettel-uber-grosse.html");
  assert.equal(sheetFilename(undefined), "spickzettel-lektion.html");
});
test("Spickzettel schützt Inhalte vor dem Übersetzen, die eigene Beschriftung nicht", () => {
  const win = makeDom("<body></body>");
  const el = buildSheet(win.document, lesson());
  assert.equal(el.querySelector("svg.board").getAttribute("translate"), "no");
  assert.equal(el.querySelector(".sheet-command pre").getAttribute("translate"), "no");
  const label = el.querySelector(".sheet-command .meta");
  assert.equal(label.closest('[translate="no"]'), null);
  assert.equal(label.textContent, "Schritt 2 · PowerShell");
  assert.equal(label.querySelector('[translate="no"]').textContent, "PowerShell");
});
test("Spickzettel als Datei trägt die Sprache der Oberfläche", () => {
  assert.match(sheetHtml(lesson(), {}, "en"), /<html lang="en">/);
});
test("Spickzettel enthält «In der Praxis»: Voraussetzungen, häufige Fehler und die Anleitung", () => {
  const win = makeDom("<body></body>");
  const l = lesson();
  l.practice = { requirements: ["Rolle Contributor"], pitfalls: [{ symptom: "Anmeldung hängt", cause: "Profil gesperrt", fix: "Sitzung abmelden" }], guideVia: "portal",
    guide: [{ title: "Pool anlegen", action: "Im Portal öffnen.", check: "Pool ist gelistet.", commands: [] }] };
  const el = buildSheet(win.document, l);
  assert.match(el.querySelector(".sheet-practice").textContent, /Rolle Contributor/);
  assert.match(el.querySelector(".sheet-practice").textContent, /Anmeldung hängt.*Profil gesperrt.*Sitzung abmelden/s);
  assert.match(el.querySelector(".sheet-practice").textContent, /Pool anlegen.*Pool ist gelistet/s);
  assert.match(sheetHtml(l), /Rolle Contributor/);
  assert.match(sheetHtml(l), /Pool ist gelistet/);
});

test("Notizen stehen auf dem Spickzettel, in der Ansicht und in der Datei, maskiert", async () => {
  const { sheetData, buildSheet, sheetHtml } = await import("../src/sheet.js");
  const { makeDom } = await import("./dom.js");
  const { sampleLesson } = await import("./helpers.js");
  const { validateLesson } = await import("../src/schema.js");
  const lesson = validateLesson(sampleLesson()).lesson;
  const extras = { notes: [{ id: "n1", step: 1, question: "Was ist <b>?", answer: "Ein & Zeichen." }] };
  assert.deepEqual(sheetData(lesson, extras).notes, [{ step: 2, question: "Was ist <b>?", answer: "Ein & Zeichen." }]);
  assert.deepEqual(sheetData(lesson).notes, []);
  const el = buildSheet(makeDom().document, lesson, extras);
  assert.match(el.querySelector(".sheet-notes").textContent, /Meine Notizen.*Was ist <b>\?.*Ein & Zeichen\./s);
  assert.equal(buildSheet(makeDom().document, lesson).querySelector(".sheet-notes"), null);
  const html = sheetHtml(lesson, {}, "de", extras);
  assert.match(html, /<h2>Meine Notizen<\/h2><p class="m">Was ist &lt;b&gt;\?<\/p><p>Ein &amp; Zeichen\.<\/p>/);
});
test("Spickzettel: das Tafelbild zeigt den Endzustand der Animationen", async () => {
  const { validateLesson } = await import("../src/schema.js");
  const raw = sampleLesson();
  raw.steps = [{ title: "S", scene: { elements: [{ type: "box", id: "a", col: 0, row: 1, label: "A" }, { type: "box", id: "b", col: 2, row: 1, label: "B" }] }, lines: [{ text: "Eins.", reveal: ["a", "b"], anim: { type: "swap", hide: ["a"], show: [] } }] }];
  const win = makeDom("<body></body>");
  const root = buildSheet(win.document, validateLesson(raw).lesson);
  assert.ok(root.querySelector('svg [data-el="a"]').classList.contains("gone"));
});
