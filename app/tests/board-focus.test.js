// Ein Klick auf die Tafel darf keinen blauen Fokusrahmen zeigen (1.12.2026).
// Ursache: Chromium macht ein SVG-Element fokussierbar, sobald es Lauscher für focus, blur, focusin oder
// focusout trägt. Der Erzählmodus hängte focusin/focusout an das <svg>; ein Mausklick fokussierte darum die
// ganze Tafel, und Safari bzw. die Desktop-App zeichneten den blauen Systemrahmen darum.
import test from "node:test";
import assert from "node:assert/strict";
import { setupNarr, tick, el } from "./narr-helpers.js";
import { makeDom, makeSvg } from "./dom.js";
import { createNarrator } from "../src/narrate.js";

const FOCUS_TYPES = ["focus", "blur", "focusin", "focusout"];

test("Der Erzählmodus hängt keine Fokus-Lauscher an die Tafel selbst", () => {
  const win = makeDom(); const svg = makeSvg(win); win.document.body.appendChild(svg);
  const types = []; const orig = svg.addEventListener.bind(svg);
  svg.addEventListener = (type, ...rest) => { types.push(type); return orig(type, ...rest); };
  createNarrator({ svg, textEl: win.document.createElement("div") });
  assert.deepEqual(types.filter((t) => FOCUS_TYPES.includes(t)), []);
});

test("Fokus auf einem Tafel-Element hebt das Wort weiterhin hervor", async () => {
  const { win, svg, textEl, player, timer } = setupNarr();
  player.go(0); await tick(); timer.advance(250);
  const link = textEl.querySelector('[data-link="a"]');
  el(svg, "a").dispatchEvent(new win.FocusEvent("focusin", { bubbles: true }));
  assert.ok(link.classList.contains("linked"));
  el(svg, "a").dispatchEvent(new win.FocusEvent("focusout", { bubbles: true }));
  assert.equal(link.classList.contains("linked"), false);
});

test("Fokus ausserhalb der Tafel lässt die Hervorhebung in Ruhe", async () => {
  const { win, svg, textEl, player, timer } = setupNarr();
  player.go(0); await tick(); timer.advance(250);
  const other = win.document.createElement("button"); win.document.body.appendChild(other);
  el(svg, "a").dispatchEvent(new win.FocusEvent("focusin", { bubbles: true }));
  other.dispatchEvent(new win.FocusEvent("focusout", { bubbles: true }));
  assert.ok(textEl.querySelector('[data-link="a"]').classList.contains("linked"), "fremder focusout löscht nichts");
});
