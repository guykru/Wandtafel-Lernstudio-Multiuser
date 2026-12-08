// Achte Prüfung (7.12.2026): Darstellung. Im Chrome gemessen (5 Designs, 320 bis 1280 px, Touch, ruhige Modi); diese Tests halten die Regeln im Stylesheet fest.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const tail = css.slice(css.indexOf("/* Achte Prüfung (7.12.2026)"));

test("P8 G-1: Fokusring der Modus-Knöpfe und der Zeitraum-Knöpfe liegt innen (der Rahmen schneidet sonst ab)", () => {
  assert.match(css, /\.purpose \{[^}]*overflow: hidden/); // Grund der Regel
  assert.match(css, /\.purpose button:focus-visible, #usage \.usage-range button:focus-visible \{ outline-offset: -2px; \}/);
});

test("P8 G-2 (seit der neunten Prüfung, F4): «Aktualisieren» ist im Kopf der Lektion durchsichtig, der Fokusring bleibt in der Akzentfarbe", () => {
  // Der Ring in der Schriftfarbe des Knopfs galt der gefüllten Akzentfläche; auf dem durchsichtigen Knopf war er auf dem Handy unsichtbar (1,0:1 in «Papier»).
  assert.doesNotMatch(css, /\.research-top:focus-visible \{ outline-color: var\(--accent-ink\)/);
  assert.match(css, /\.lesson-info\.head-acts > \.research-top, [^{]*\{[^}]*background: transparent/);
});

test("P8 G-3 (seit der Werkzeugleiste, PR 199): feste Beschriftungen «Tafel · Liste · Poster», nichts springt; Sortierung im Platz des Zooms", () => {
  assert.match(css, /\.maptools \.zoom-slot > #list-sort \{ width: 0; min-width: 100%;/);
});

test("P8 G-4: Vorschläge links am Feld verankert, im schmalen Fenster so breit wie das Feld", () => {
  assert.doesNotMatch(css, /\.compact-head \.suggest \{[^}]*right: 0/);
  assert.match(tail, /\.compact-head \.suggest \{ min-width: 0; \}/);
});

test("P8 G-5/E-6: die Trefferzahl hat im schmalen Fenster eine eigene Zeile fester Höhe (auch leer)", () => {
  assert.match(tail, /\.compact-head \.maptools #map-search-msg \{ flex: 1 0 100%; line-height: 20px; min-height: 20px; margin: 0; \}/);
});

test("P8 G-6: gedämpfte Zeilen der Listensuche: gedämpfte Schriftfarbe statt Deckkraft auf dem Text", () => {
  assert.doesNotMatch(css, /#lesson-list \.dim \{ opacity/);
  assert.match(css, /#lesson-list \.dim \.linklike:not\(:hover\):not\(:focus-visible\)[^{]*\{ color: var\(--chalk-dim\); \}/);
  assert.match(css, /#lesson-list \.dim \.topic-bar \{ opacity: \.45; \}/);
});

test("P8 G-7: in «Klar» keine Akzentschrift auf der dunkleren Fläche beim Überfahren", () => {
  assert.match(tail, /:is\(button\.topic-toggle, \.where-poster\):hover \{ background: none; \}/);
  assert.match(tail, /:is\(\.menu-tiles > button, \.menu-tiles > a, \.menu-claude > button\):hover \{ color: var\(--chalk\); \}/);
});

test("P8 G-8: bei Touch mindestens 44 px: Aufklappen, Löschen, Zeitraum, Poster −/+, Ankreuzzeilen der Animationen und des Erzählmodus", () => {
  const touch = tail.slice(tail.indexOf("@media (pointer: coarse)"));
  for (const re of [/button\.topic-toggle \{ flex-basis: 44px; width: 44px; min-height: 44px; \}/, /\.row-delete \{ width: 44px; min-height: 44px; \}/,
    /#usage \.usage-range button \{ min-height: 44px; \}/, /\[data-act="poster-smaller"\], \[data-act="poster-bigger"\] \{ min-width: 44px; \}/,
    /#settings-form #anim-set label\.check, #settings-form #set-narration label\.check \{ min-height: 44px; \}/]) assert.match(touch, re);
});

test("P8 Darstellung: die neuen Regeln bringen keine Bewegung", () => {
  assert.doesNotMatch(tail, /transition|animation|scroll-behavior/);
});
