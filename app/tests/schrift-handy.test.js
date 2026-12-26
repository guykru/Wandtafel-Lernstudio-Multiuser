// Vierzehnte Prüfung, C-2: Schrift im Lektionsbild und auf der Tafel bei 390 px mindestens 12 px, auch in den Designs mit serifenloser Schrift.
// Die Test-DOM rechnet keine Stile aus: geprüft wird die Rechnung «Breite des SVG ÷ Breite des Felds × Schriftgrösse» mit den Werten im CSS.
// Im echten Chromium nachgemessen mit tests/smoke/schrift_messen.cjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BOARD } from "../src/scene.js";
import { MAP } from "../src/map.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const MIN = 12, NOT_CHALK = ':root[data-theme]:not([data-theme="chalk"])';
const start = css.indexOf("/* Schrift auf dem Handy (C-2");
const part = start < 0 ? "" : css.slice(start, css.indexOf("\n}\n", start) + 2);
const num = (text, re) => { const m = re.exec(text); assert.ok(m, `fehlt: ${re}`); return Number(m[1]); };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const size = (text, sel) => num(text, new RegExp(`${esc(`${NOT_CHALK} ${sel}`)} \\{ font-size: (?:calc\\()?(\\d+)px`));

test("C-2 Lektionsbild: alle Textarten wirken bei schmalen Fenstern mindestens 12 px gross", () => {
  assert.match(part, /@media screen and \(max-width: 600px\)/);
  const scale = num(part, new RegExp(`${esc(`${NOT_CHALK} svg.board:not(.mini)`)} \\{ min-width: (\\d+)px`)) / BOARD.w;
  for (const sel of ["svg.board text.lbl", "svg.board text.lbl.small", "svg.board text.sub"]) assert.ok(size(css, sel) * scale >= MIN, `${sel}: ${size(css, sel) * scale}`);
  for (const sel of ["svg.board:not(.mini) text.sub.tight", "svg.board:not(.mini) text.sub.tiny"]) assert.ok(size(part, sel) * scale >= MIN, `${sel}: ${size(part, sel) * scale}`);
});

test("C-2 Tafel: Titel der Lektionen wirken bei schmalen Fenstern mindestens 12 px gross", () => {
  const width = num(part, new RegExp(`${esc(`${NOT_CHALK} svg.map`)} \\{ min-width: calc\\((\\d+)px \\* var\\(--zoom, 1\\)\\)`));
  const sizes = [...css.matchAll(/^:root[^\n{]*(?:chalk|modern)[^\n{]*svg\.map \.node text \{ font-size: (\d+)px/gm)].map((m) => Number(m[1]));
  assert.ok(sizes.length >= 2, "Regeln für die Titel gefunden");
  assert.ok(Math.min(...sizes) * width / MAP.w >= MIN);
});

test("C-2 Kreidetafel und kleine Tafeln bleiben, wie sie sind", () => {
  for (const line of part.split("\n").filter((l) => /svg\./.test(l) && l.includes("{") && !l.includes("/*"))) assert.match(line, /:not\(\[data-theme="chalk"\]\)/, line);
  assert.match(css, /@media \(max-width: 600px\) \{ svg\.board:not\(\.mini\) \{ min-width: 640px; \} svg\.board\.mini \{ min-width: 520px; \}/);
});
