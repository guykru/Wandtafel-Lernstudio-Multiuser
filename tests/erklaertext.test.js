// Erklärtext ruhiger (Variante A, Entscheid Guy 1.12.2026): Satzzeichen nicht mitmarkiert, eine Markierung pro Begriff,
// Text in Kreidefarbe mit farbigem Unterstrich, enger gesetzt, aktueller Satz mit Strich links.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setupNarr, tick } from "./narr-helpers.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("Satzzeichen gehören nicht zum markierten Wort; der Text bleibt wörtlich", async () => {
  const { textEl, player, timer } = setupNarr();
  player.go(0); await tick(); timer.advance(250);
  const p = textEl.querySelectorAll("p")[1];
  const link = [...p.querySelectorAll('[data-link="b"]')].map((s) => s.textContent).join(" ");
  assert.equal(link, "Host Pool");
  assert.equal(p.textContent, "Er landet im Host Pool.");
});
test("Anführungszeichen und Klammern bleiben ausserhalb, ein Wort nur aus Zeichen bleibt ein Wort", async () => {
  const { textEl, player, timer } = setupNarr({ mutate: (raw) => { raw.steps[0].lines[0].text = "Der «Benutzer» (meldet) sich – an!"; } });
  player.go(0); await tick(); timer.advance(250);
  const p = textEl.querySelector("p");
  assert.equal(p.querySelector('[data-link="a"]').textContent, "Benutzer");
  assert.equal(p.textContent, "Der «Benutzer» (meldet) sich – an!");
  assert.deepEqual([...p.querySelectorAll(".w")].map((s) => s.textContent), ["Der", "Benutzer", "meldet", "sich", "–", "an"]);
});
test("Stil Variante A: Kreidefarbe mit Unterstrich in der Kastenfarbe, eine Markierung für Begriffe, enger Satzabstand, Strich beim aktuellen Satz", () => {
  const link = css.match(/\.spoken \.w\.link \{([^}]*)\}/)?.[1] ?? "";
  assert.match(link, /color:\s*inherit/);
  assert.match(link, /text-decoration-color:\s*var\(--tint\)/);
  assert.match(css, /\.spoken button\.term:has\(\.w\.link\)\s*\{[^}]*border-bottom:\s*0/);
  assert.match(css, /\.spoken button\.term \.w\.link\s*\{[^}]*text-decoration-style:\s*dotted/);
  assert.match(css, /\.spoken p\s*\{[^}]*margin:\s*6px 0/);
  assert.match(css, /\.spoken p\.now\s*\{[^}]*border-left-color:\s*var\(--accent\)/);
});
