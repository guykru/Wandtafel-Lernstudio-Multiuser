// Erzählmodus, ruhig (C mit A): Notiz am Element, Nummern, Klick spricht den Satz nochmals, keine Bewegung (Paket 3).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setupNarr, el, tick } from "./narr-helpers.js";
import { EN_PATTERNS } from "../src/i18n-en.js";

const num = (svg, id) => el(svg, id).querySelector(".narr-num")?.textContent ?? null;
const note = (svg) => svg.querySelector("g.narr-note");
const rectOf = (n) => ({ x: Number(n.getAttribute("x")), y: Number(n.getAttribute("y")), w: Number(n.getAttribute("width")), h: Number(n.getAttribute("height")) });
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test("calm: Nummern in der Reihenfolge des Erscheinens, ohne Pfeile; sie bleiben nach dem Schritt stehen", async () => {
  const { svg, player, timer, next } = setupNarr({ mode: "calm" });
  player.go(0); await tick();
  assert.equal(num(svg, "a"), null);
  timer.advance(250); assert.equal(num(svg, "a"), "1");
  assert.equal(el(svg, "a").querySelector(".narr-num").getAttribute("aria-hidden"), "true");
  await next(); timer.advance(900);
  assert.equal(num(svg, "b"), "2"); assert.equal(num(svg, "ab"), null);
  await next();
  assert.equal(num(svg, "a"), "1"); assert.equal(num(svg, "b"), "2");
});
test("calm: Notiz mit dem Satz beim Element, gestrichelte Linie, gesprochenes Wort fett, verknüpftes Wort farbig; für Vorleser verborgen", async () => {
  const { svg, player, timer, next } = setupNarr({ mode: "calm" });
  player.go(0); await tick();
  assert.equal(note(svg), null, "noch kein Element: keine Notiz");
  timer.advance(250);
  const n = note(svg);
  assert.ok(n); assert.equal(n.getAttribute("aria-hidden"), "true");
  assert.equal(n.querySelector("text").textContent.replace(/\s+/g, " ").trim(), "Der Benutzer meldet sich an.");
  assert.ok(n.querySelector("line.narr-tie"), "Linie zum Element");
  const w1 = n.querySelector('[data-w="1"]');
  assert.ok(w1.classList.contains("said")); assert.ok([...w1.classList].some((c) => /^tint-\d$/.test(c)));
  const paper = rectOf(n.querySelector("rect.narr-paper")), box = rectOf(el(svg, "a").querySelector("rect.stroke"));
  assert.ok(paper.y >= box.y + box.h, "unter dem Kasten"); assert.equal(overlap(paper, box), false);
  timer.advance(600);
  assert.equal(note(svg), n, "dieselbe Notiz, pro Wort nicht neu gebaut");
  assert.equal(w1.classList.contains("said"), false);
  await next(); timer.advance(900);
  assert.match(note(svg).querySelector("text").textContent, /Host Pool/);
  await next();
  assert.equal(note(svg), null, "am Schrittende keine Notiz mehr");
});
test("calm: kein Platz unter dem Element → nächster freier Rand der Tafel", async () => {
  const { svg, player, timer } = setupNarr({ mode: "calm", mutate: (raw) => { raw.steps[0].scene.elements[0].row = 3; raw.steps[0].scene.elements[0].rowSpan = 1; } });
  player.go(0); await tick(); timer.advance(250);
  const paper = rectOf(note(svg).querySelector("rect.narr-paper")), box = rectOf(el(svg, "a").querySelector("rect.stroke"));
  assert.equal(overlap(paper, box), false);
  assert.ok(paper.x >= 0 && paper.y >= 0 && paper.x + paper.w <= 960 && paper.y + paper.h <= 520, "auf der Tafel");
});
test("calm: Satz ohne Element → keine Notiz", async () => {
  const { svg, player, timer } = setupNarr({ mode: "calm", mutate: (raw) => { raw.steps[0].lines.unshift({ text: "Zuerst ein Überblick.", language: "de", reveal: [] }); } });
  player.go(0); await tick(); timer.advance(1500);
  assert.equal(note(svg), null);
});
test("calm: Klick oder Enter auf ein Element spricht seinen Satz nochmals (nur diesen); die Ansicht bekommt den Klick trotzdem («Mehr zu …»)", async () => {
  const { win, svg, player, voice, next } = setupNarr({ mode: "calm" });
  const spoken = []; const speak = voice.speak; voice.speak = (lines, o) => { spoken.push(lines.map((l) => l.text)); return speak(lines, o); };
  let bubbled = 0; svg.addEventListener("click", () => bubbled++); svg.addEventListener("keydown", () => bubbled++);
  player.go(0); await tick(); await next(); await next();
  spoken.length = 0;
  el(svg, "b").dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  assert.deepEqual(spoken, [["Er landet im Host Pool."]]);
  assert.equal(bubbled, 1); assert.equal(player.replaying(), true);
  assert.equal(player.state().playing, true);
  await tick(); await next();
  assert.equal(player.state().playing, false);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0, "die Tafel bleibt vollständig");
  el(svg, "a").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.deepEqual(spoken.at(-1), ["Der Benutzer meldet sich an."]);
  assert.equal(bubbled, 2);
});
test("calm: anklickbare Elemente sind mit der Tastatur erreichbar und beschriftet (englisch übersetzbar)", async () => {
  const { svg, player } = setupNarr({ mode: "calm" });
  player.show(0); await tick();
  const g = el(svg, "a");
  assert.equal(g.getAttribute("tabindex"), "0"); assert.equal(g.getAttribute("role"), "button");
  assert.equal(g.getAttribute("aria-label"), "Satz zu Benutzer nochmals anhören, mehr dazu");
  assert.equal(el(svg, "ab").hasAttribute("tabindex"), false, "Pfeile nicht");
  assert.ok(EN_PATTERNS.some(([re]) => re.test("Satz zu Benutzer nochmals anhören, mehr dazu")));
});
test("story: Nummern ja, Notiz nein; Klick spricht nicht nochmals", async () => {
  const { win, svg, player, timer, voice } = setupNarr({ mode: "story" });
  player.go(0); await tick(); timer.advance(250);
  assert.equal(num(svg, "a"), "1"); assert.equal(note(svg), null);
  let calls = 0; const speak = voice.speak; voice.speak = (...a) => { calls++; return speak(...a); };
  el(svg, "a").dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  assert.equal(calls, 0);
});
test("Spulen: Nummern der übersprungenen Sätze in ihrer Reihenfolge", async () => {
  const { svg, player } = setupNarr({ mode: "calm" });
  player.go(0, 1); await tick();
  assert.equal(num(svg, "a"), "1");
});
test("calm und «Bewegung reduzieren»: im CSS keine Übergänge und Animationen an Tafel und Text", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /svg\.board\[data-narr="calm"\][^{]*\*[^{]*\{[^}]*animation:\s*none !important;[^}]*transition:\s*none !important/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^\n]*svg\.board \*[^\n]*animation: none !important; transition: none !important/);
});
