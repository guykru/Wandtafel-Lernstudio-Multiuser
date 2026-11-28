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
