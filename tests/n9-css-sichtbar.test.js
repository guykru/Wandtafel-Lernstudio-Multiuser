// Neunte Prüfung (8.12.2026), sichtbare Vorschläge mit Guys Ja (F1, F6, F8, F9). Die Test-DOM rechnet keine Stile aus:
// geprüft wird, dass die Regeln im CSS stehen; die Werte wurden im echten Chrome gemessen (siehe Bericht).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
// Der Teil der Neunten Prüfung steht am Ende der Datei
const nine = css.slice(css.indexOf("/* Neunte Prüfung (8.12.2026), sichtbare Vorschläge"));
assert.ok(nine.length > 100, "Abschnitt der neunten Prüfung fehlt");
const block = (head) => { const i = nine.indexOf(head); assert.ok(i >= 0, "fehlt: " + head); let d = 0, j = nine.indexOf("{", i); const start = j; for (; j < nine.length; j++) { if (nine[j] === "{") d++; else if (nine[j] === "}" && --d === 0) break; } return nine.slice(start, j + 1); };
const rule = (sel) => { const i = nine.indexOf(sel + " {"); assert.ok(i >= 0, "Regel fehlt: " + sel); return nine.slice(i, nine.indexOf("}", i) + 1); };

test("F1 schmale Handys: Werkzeuggruppe bricht um, Kopfzeile schrumpft, nichts schiebt die Seite seitlich", () => {
  assert.match(block("@media (width <= 380px)"), /\.maptools \.tool-group \{[^}]*flex-wrap: wrap/);
  const small = block("@media (width <= 340px)");
  assert.match(small, /\.topbar h1[^{]*\{[^}]*font-size: 19px[^}]*min-width: 0[^}]*text-overflow: ellipsis/);
  assert.match(small, /\.topbar \.purpose button \{[^}]*padding: 4px 6px/);
  // die 44-px-Ziele der Werkzeugleiste bleiben (Regel aus Prüfung 7)
  assert.match(css, /@media \(pointer: coarse\) \{ \.maptools \.zoom-group \{ height: auto; \}[^\n]*min-width: 44px; min-height: 44px; height: 44px;/);
});

test("F6 «Zeig mir, wo»: dunkle Aussenlinie und helle Innenlinie, unabhängig vom Design; die Bewegung bleibt wie sie war", () => {
  const target = rule(".shot.reveal .spot.target");
  assert.match(target, /outline: 3px solid #111/);
  assert.match(target, /inset 0 0 0 2px #fff/);
  assert.doesNotMatch(target, /var\(--chalk\)/, "keine Farbe des Designs: auf hellen Bildern war sie kaum zu sehen");
  const picked = rule(".shot.reveal .spot.picked");
  assert.match(picked, /border: 2px dashed #111/);
  assert.doesNotMatch(picked, /var\(--/);
  // Ruhe-Regel: Blinken nur über die bestehende Animation, die in Ruhe-Modi aus ist; die neuen Linien bewegen nichts
  assert.doesNotMatch(target + picked, /animation|transition/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.shot\.reveal \.spot\.target[^}]*animation: none/);
});

test("F8 Finger: Ziele 44 px bei den genannten Elementen", () => {
  const coarse = block("@media (pointer: coarse) {\n  #settings-form .seg > button");
  for (const re of [
    /#settings-form \.seg > button \{ min-height: 44px; \}/,
    /\.playbar\.player \.seekbar input\[type="range"\] \{ height: 44px; margin: -11px 0; \}/,
    /label\.check\.tutor, #renew-stand label\.check \{[^}]*min-height: 44px/,
    /\.card-say\.icon-btn \{ width: 44px; min-width: 44px; height: 44px; min-height: 44px; \}/,
    /\[data-act="later-remove"\] \{ width: 44px; height: 44px; min-width: 44px; min-height: 44px; \}/,
    /\[data-act="more-tips"\] \{ min-width: 44px; \}/,
    /\.topbar-more \{ height: 44px; min-height: 44px; \}/,
  ]) assert.match(coarse, re, String(re));
  // später im Blatt als die alten Regeln, sonst gewinnen die alten mit gleicher Gewichtung
  for (const old of ["#settings-form .seg > button { border: 0;", ".card-say.icon-btn { background: transparent;", "[data-act=\"later-remove\"] { width: 36px"]) {
    assert.ok(css.indexOf(old) >= 0 && css.indexOf(old) < css.indexOf("@media (pointer: coarse) {\n  #settings-form .seg > button"), "alte Regel steht nach der neuen: " + old);
  }
});

test("F9 Lesbarkeit: kommende Sätze, Platzhalter in Papier, Quellen-Abzeichen, gesperrter Hinweis «letzter Schritt»", () => {
  assert.match(rule(".spoken p.now ~ p"), /opacity: \.92/);
  assert.match(nine, /:root\[data-theme="paper"\] ::placeholder \{ opacity: 1; \}/);
  // nicht für «deine Vertrauensliste»: sie bleibt in allen Designs grün (Nachprüfung: die Regel ohne :not überschrieb das Grün mit gleicher Gewichtung)
  assert.match(rule(".sources .src-meta > .src-tag:not(.src-trust)"), /color: color-mix\(in srgb, var\(--chalk-dim\) 75%, var\(--chalk\)\)/);
  assert.doesNotMatch(nine, /\.src-meta > \.src-tag \{/);
  assert.match(rule(':root[data-theme="paper"] .sources .src-meta > .src-trust'), /color: #0F5A25/);
  assert.match(rule('.next-up[aria-disabled="true"]'), /opacity: 1/, "die allgemeine Regel für gesperrte Knöpfe (.55) gilt hier nicht");
  const hover = rule('.next-up[aria-disabled="true"]:hover');
  assert.match(hover, /background: transparent/, "beim Überfahren hellt der Grund eines gesperrten Hinweises nicht auf");
});

test("F9 Zahlen: die gewählten Farben erreichen 4,5:1 (Papier)", () => {
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, "0")).join("");
  const dim = "#5F636A", ink = "#16181D", white = "#FFFFFF";
  assert.ok(ratio(mix(dim, white, 0.92), white) >= 4.5, "kommende Sätze auf Weiss");
  assert.ok(ratio(mix(dim, white, 1), "#F0F0F3") >= 4.5, "Platzhalter ohne Deckkraft auf dem Feld");
  // Quellen-Abzeichen: Text zwischen chalk-dim und chalk, Grund 9 % Tinte auf Weiss
  const tagBg = mix(ink, white, 0.09), tagFg = mix(dim, ink, 0.75);
  assert.ok(ratio(tagFg, tagBg) >= 4.5, "src-tag " + ratio(tagFg, tagBg).toFixed(2));
  const trustBg = mix("#1E7B34", white, 0.16);
  assert.ok(ratio("#0F5A25", trustBg) >= 4.5, "src-trust " + ratio("#0F5A25", trustBg).toFixed(2));
});

// Nachprüfung der Darstellung (im Chromium gemessen, 5 Designs, 320–390 px mit Touch)
test("Nachprüfung F1: «…» der Wandtafel steht nie allein links (sein Menü lag sonst halb ausserhalb des Bildschirms)", () => {
  const b380 = block("@media (width <= 380px)");
  assert.match(b380, /\.maptools \.tool-group \{[^}]*justify-content: flex-end/, "bricht etwas um, steht es rechts: das Menü ist rechtsbündig");
  assert.match(b380, /\.tool-group > \.view-seg \{[^}]*margin-right: auto[^}]*padding: 1px/);
  assert.match(b380, /\.maptools \.zoom-group \{ padding: 0; gap: 0; \}/, "enger: eine Zeile bis 360 px auch mit 44-px-Zielen");
  const b359 = block("@media (width <= 359px) {\n  .maptools .tool-group");
  assert.match(b359, /\.maptools \.tool-group \{ display: grid; grid-template-columns: minmax\(0, 1fr\) auto; \}/);
  assert.match(b359, /\.tool-group > \.view-seg \{ grid-column: 1 \/ -1;/, "zwei volle Zeilen: oben die Ansicht, unten Zoom und «…» ganz rechts");
});

test("Nachprüfung Player-Leiste: die Seitenspalten sind mindestens so breit wie ihr Inhalt, «Stumm» liegt nie über «Weiter»", () => {
  assert.match(nine, /@media \(width <= 600px\) \{ \.frame > \.playbar\.player \{ grid-template-columns: minmax\(min-content, 1fr\) auto minmax\(min-content, 1fr\); \} \}/);
  const tiny = block("@media (width <= 339px)");
  assert.match(tiny, /width: 40px/); assert.doesNotMatch(tiny, /[^-]height: (?!48px)/, "die Höhe der Ziele bleibt 44 px");
  const mic = block("@media (width <= 420px) { /* mit «Hören»");
  assert.match(mic, /:has\(\.pb-right > \[data-act="listen"\]\) > \.pb-right \{ grid-column: 1 \/ -1; \}/, "mit «Hören» steht die rechte Gruppe in einer eigenen Zeile");
  assert.doesNotMatch(mic, /order:/, "die Reihenfolge für Tastatur und Vorleseprogramm bleibt die sichtbare");
  // steht nach der alten Regel mit gleich breiten Spalten
  assert.ok(css.indexOf("grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)") < css.indexOf("minmax(min-content, 1fr) auto minmax(min-content, 1fr)"));
});

test("Nachprüfung Einstellungen 320 px: ein zu breiter Umschalter bricht um", () => {
  assert.match(nine, /@media \(width <= 359px\) \{ #settings-form \.set-row > \.seg \{ flex-wrap: wrap; \} \}/);
  assert.ok(css.indexOf("#settings-form .set-row > .seg { flex-wrap: nowrap; }") < css.lastIndexOf("#settings-form .set-row > .seg { flex-wrap: wrap; }"));
});
