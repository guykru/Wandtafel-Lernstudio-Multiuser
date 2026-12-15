// Elfte Prüfung, C-1 und C-5: Regeln in styles.css, die im echten Browser nachgemessen sind (Umbruch langer Wörter bei 390 und 1280 px,
// Kontrast in allen fünf Designs). Die Test-DOM rechnet keine Stile: hier ist festgehalten, dass die Regeln bleiben.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
// Alle Deklarationen, die für einen Selektor gelten (über alle Regeln mit genau diesem Selektor in einer Selektorliste)
function decls(selector) {
  const out = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1].split(",").map((s) => s.trim().replace(/^.*\*\/\s*/s, "")).includes(selector)) out.push(m[2].trim());
  return out.join(" ");
}

test("C-1: lange Wörter ohne Trennstelle brechen überall um (Grundregel am body)", () => {
  assert.match(decls("body"), /overflow-wrap:\s*break-word/);
});
test("C-1: Text aus Lektionen in Raster- und Flex-Behältern bricht um (anywhere und min-width: 0)", () => {
  for (const sel of ["#glossary dd", ".glossary dd", "#glossary dt", ".glossary dt", ".lesson-info > details", ".cards-foot #card-edit[open]"]) { assert.match(decls(sel), /overflow-wrap:\s*anywhere/, sel); assert.match(decls(sel), /min-width:\s*0/, sel); }
  for (const sel of [".card > span", ".pico-bubble", ".pico-choice", ".pico-wall", ".mc-option", ".spoken button.term"]) assert.match(decls(sel), /overflow-wrap:\s*anywhere/, sel);
  for (const sel of [".flashcard .card", ".pico-page > *", ".pico-talk > *", ".pico-choice-row > *", ".mc-options > *"]) assert.match(decls(sel), /min-width:\s*0/, sel);
});
test("C-1: der Begriff-Knopf im Erklärtext behält den Umbruch trotz «all: unset» (die Regel steht danach)", () => {
  assert.ok(css.indexOf(".spoken button.term { max-width: 100%; overflow-wrap: anywhere; }") > css.indexOf(".spoken button.term { all: unset;"));
});
test("C-1: Befehlsblöcke laufen weiter waagrecht im eigenen Block, statt umzubrechen", () => {
  const pre = decls(".command pre");
  assert.match(pre, /overflow-x:\s*auto/);
  assert.doesNotMatch(pre, /overflow-wrap|white-space|word-break/);
});

test("C-5: der markierte Suchtreffer hat eine eigene Textfarbe (nicht die geerbte gedämpfte)", () => {
  const mark = decls("#quick-list mark");
  assert.match(mark, /color:\s*#fff\b/); assert.doesNotMatch(mark, /color:\s*inherit/);
  assert.match(mark, /background:\s*var\(--accent-mid\)/, "die Markierung selbst bleibt, wie sie war");
  assert.ok(css.includes(':root[data-theme="paper"] :is(.search-hit, .suggest, #quick-list) mark { color: var(--chalk); }'), "«Hell»: dunkle Schrift");
});
test("C-5: der geöffnete «i»-Knopf ist unter der Maus kontrastreicher als die reine Akzentfarbe", () => {
  assert.match(decls('.info-btn[aria-expanded="true"]:hover'), /color:\s*color-mix\(in srgb, var\(--accent\) 70%, var\(--chalk\)\)/);
});
test("Ruhe: die neuen Regeln bringen keine Übergänge oder Animationen mit", () => {
  for (const sel of ["body", "#glossary dd", ".lesson-info > details", ".card > span", ".pico-bubble", ".mc-option", ".spoken button.term", "#quick-list mark", '.info-btn[aria-expanded="true"]:hover', ".rate-unsaved:empty"]) {
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (m[1].split(",").map((s) => s.trim()).includes(sel) && /overflow-wrap|color-mix\(in srgb, var\(--accent\) 70%|#fff|min-height: 0/.test(m[2])) assert.doesNotMatch(m[2], /transition|animation/, sel);
  }
});
