// Prüfung 10 (1.12.2026), Paket C: Oberfläche und Look and Feel. Die Wirkung ist in Chrome (headless) an Bildschirmfotos geprüft; hier stehen die Regeln fest.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keepVisible } from "../src/scene.js";
import { MAX_SOURCE_CHARS } from "../src/sources.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");

test("keepVisible: auf schmalen Fenstern kommt das besprochene Element in die Mitte der Tafel", () => {
  const wrap = { scrollWidth: 640, clientWidth: 326, scrollLeft: 0, getBoundingClientRect: () => ({ left: 32, width: 326 }) };
  const svg = { parentNode: wrap };
  keepVisible(svg, { getBoundingClientRect: () => ({ left: 500, width: 90 }) });
  assert.equal(wrap.scrollLeft, 350);
  keepVisible(svg, { getBoundingClientRect: () => ({ left: 40, width: 90 }) });
  assert.equal(wrap.scrollLeft, 240, "zurück nach links, nie unter 0");
  const wide = { scrollWidth: 640, clientWidth: 640, scrollLeft: 0, getBoundingClientRect: () => ({ left: 0, width: 640 }) };
  keepVisible({ parentNode: wide }, { getBoundingClientRect: () => ({ left: 500, width: 90 }) });
  assert.equal(wide.scrollLeft, 0, "breites Fenster: nichts zu schieben");
  assert.doesNotThrow(() => { keepVisible(null, null); keepVisible({ parentNode: null }, {}); });
  assert.doesNotMatch(read("scene.js"), /behavior:\s*"smooth"/, "ohne Gleiten");
});
test("CSS: Liste «Nach Thema» bricht auf dem Handy nach Wörtern um; lange Wörter sprengen die Seite nicht", () => {
  const narrow = css.slice(css.lastIndexOf("@media (max-width: 600px) {"));
  assert.match(narrow, /\.topiclist \.topic-main > \.linklike \{ flex: 1 1 100%; overflow-wrap: break-word;/);
  assert.match(narrow, /\.lesson-info \{ flex-wrap: nowrap; overflow-x: auto;/);
  assert.match(css, /\.frame h2, \.frame h3, \.chip, \.lessonlist \.linklike, \.pill, \.badge \{ overflow-wrap: anywhere; \}/);
});
test("CSS: Platzhalter lesbar, Fokusrahmen auch an Links und «summary», Kästchen in der Akzentfarbe, Fehlerband abgesetzt", () => {
  assert.match(css, /::placeholder \{ color: var\(--chalk-dim\); opacity: \.85; \}/);
  assert.match(css, /a:focus-visible, summary:focus-visible \{ outline: 2px solid var\(--accent\);/);
  assert.match(css, /input\[type="checkbox"\], input\[type="radio"\] \{ accent-color: var\(--accent\);/);
  assert.match(css, /input\[type="checkbox"\]:not\(\.switch input\), input\[type="radio"\] \{ width: 18px !important; height: 18px !important;/);
  assert.match(css, /\.band\[role="alert"\] \{[^}]*var\(--warn\)/);
  assert.match(css, /@media \(pointer: coarse\) \{ button, \.pill, nav a, select, summary \{ min-height: 44px; \}/);
  assert.match(css, /\.lesson-info > \.pill, \.lesson-info > details > summary,[^{]*\.icon-btn,[^{]*\{ min-height: 44px; \}/);
});
test("Löschmodus: markierte Lektionen sind rot und durchgestrichen, nicht gelb wie «Recherchiert»; die Legende ruht", () => {
  assert.match(css, /svg\.map\.tidy \.node\.picked rect:first-of-type \{ stroke: var\(--warn\);/);
  assert.match(css, /svg\.map\.tidy \.node\.picked text \{[^}]*line-through/);
  assert.match(css, /\.frame:has\(svg\.map\.tidy\) \+ \.map-under \.legend \{ display: none; \}/); // seit «weitere Teile» 5 steht die Legende in .map-under
});
test("Eigene Unterlage: Symbol sitzt auf der Ecke; Legende und Anleitung erklären es", () => {
  assert.match(read("map.js"), /class: "own-mark", transform: `translate\(2 \$\{MAP\.nodeH - 2\}\)`/);
  assert.match(css, /\.legend-item\.own::before \{ width: 14px; height: 14px; border: 0; border-radius: 50%;[^}]*mask:/);
  assert.match(css, /\.legend-item\.finished::before \{ content: "✓";/);
  assert.match(read("intro.js"), /Blatt-Symbol unten links: aus einer eigenen Unterlage/);
});
test("Unterlagen: höchstens 12 Textteile, wie der Task sie liest", () => { assert.equal(MAX_SOURCE_CHARS, 240000); });
