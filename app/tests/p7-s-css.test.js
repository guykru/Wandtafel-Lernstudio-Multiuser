// Siebte Prüfung (6.12.2026): Darstellung. Im Chrome gemessen (5 Designs, 1280 und 390 px mit Touch, ruhige Modi); diese Tests halten die Regeln im Stylesheet fest.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("P7 Quellenliste: lange Hostnamen, Adressen und Wörter brechen um, die Seite wird bei 390 px nicht breiter", () => {
  assert.match(css, /\.lesson-info > details\.sources ul \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /\.lesson-info > details\.sources \{[^}]*min-width: 0[^}]*overflow-wrap: anywhere/);
  assert.match(css, /\.sources li \{ min-width: 0; \}/);
  assert.match(css, /\.sources li, \.sources a, \.sources \.host, \.sources \.src-supports, \.sources \.src-excluded p \{ overflow-wrap: anywhere; \}/);
});

test("P7 «Wo bin ich?»: der Weg hält rechts Platz für das «×» frei, bei Touch mehr", () => {
  assert.match(css, /\.where-path \{[^}]*padding-right: 30px/);
  assert.match(css, /@media \(pointer: coarse\) \{ \.where-path \{ padding-right: 42px; \} \}/);
});

test("P7 «Wo bin ich?»: der Fokusring am «×» liegt innen und wird von der Karte nicht abgeschnitten", () => {
  assert.match(css, /\.where-close:focus-visible \{ outline-offset: -2px; \}/);
});

test("P7 «Sicherung einlesen»: bei Touch 44 px hoch wie der Knopf daneben", () => {
  assert.match(css, /@media \(pointer: coarse\) \{ label\.filebtn \{ min-height: 44px; \} \}/);
});

test("P7 Einstellungen: Abschnitts-Knöpfe behalten beim Überfahren in «Klar» die Textfarbe (Kontrast)", () => {
  assert.match(css, /:is\(:root\[data-theme="modern"\], :root\[data-theme="paper"\][^)]*\) \.settings-nav button:hover \{ color: var\(--chalk\); \}/);
});

test("P7 Zielgrössen: Poster-Link und Aufklapp-Zeilen mindestens 24 px, bei Touch 44 px", () => {
  assert.match(css, /\.where-poster \{[^}]*min-height: 24px/);
  assert.match(css, /\.sources \.src-excluded > summary \{[^}]*min-height: 24px/);
  assert.match(css, /#settings-form \.set-more > summary \{[^}]*min-height: 24px/);
  assert.match(css, /@media \(pointer: coarse\) \{ \.sources \.src-excluded > summary, #settings-form \.set-more > summary \{ min-height: 44px; \} \}/);
  assert.match(css, /\.where-near button, \.where-poster \{ min-height: 44px; \}/);
});

test("P7 Darstellung: die neuen Regeln bringen keine Bewegung", () => {
  const added = css.split("\n").filter((l) => l.includes("Prüfung 7"));
  assert.ok(added.length >= 5);
  for (const l of added) assert.doesNotMatch(l, /transition|animation/);
});

test("P7 Quellenlisten: Hinweis «Übernehmen» hat Rahmen und Fokusring, ist leer unsichtbar, lange Adressen brechen um", () => {
  assert.match(css, /#settings-form #set-lists-pending \{[^}]*border: 1px dashed var\(--accent\)[^}]*overflow-wrap: anywhere/);
  assert.match(css, /#set-lists-pending\[hidden\], #settings-form #set-lists-pending:empty, #settings-form #set-sources p\[role="status"\]:empty \{ display: none; \}/);
  assert.match(css, /#settings-form #set-lists-pending:focus \{ outline: 2px solid var\(--accent\); outline-offset: 2px; \}/);
  assert.match(css, /@media \(pointer: coarse\) \{ #settings-form #set-lists-pending button \{ min-height: 44px; \} \}/);
  const rules = css.split("\n").filter((l) => l.includes("#set-lists-pending")).join("\n");
  assert.doesNotMatch(rules, /transition|animation/);
});
