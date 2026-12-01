// Erzählmodus an der Tafel: Element beim Wort, Verknüpfung Text ↔ Tafel (Paket 2).
import test from "node:test";
import assert from "node:assert/strict";
import { createPlayer } from "../src/player.js";
import { createVoice } from "../src/voice.js";
import { validateLesson } from "../src/schema.js";
import { effectiveNarration, planStep } from "../src/narrate.js";
import { sampleLesson } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";
import { noWait, fakeTimer } from "./fakes.js";
import { setupNarr, el, hidden, tick } from "./narr-helpers.js";

test("wirksamer Modus: Standard story, unbekannt → story, ruhig oder «Bewegung reduzieren» → calm", () => {
  assert.equal(effectiveNarration(undefined), "story");
  assert.equal(effectiveNarration("wild"), "story");
  assert.equal(effectiveNarration("story", { calm: true }), "calm");
  assert.equal(effectiveNarration("story", { reduced: true }), "calm");
  assert.equal(effectiveNarration("classic", { calm: true }), "classic");
  assert.equal(effectiveNarration("calm"), "calm");
});
test("planStep: Element beim passenden Wort, sonst am Satzanfang; Pfeile ohne Wort folgen ihren Enden", () => {
  const { lesson } = validateLesson(sampleLesson());
  const plan = planStep(lesson.steps[0], lesson.steps[0].scene.elements);
  assert.deepEqual({ ...plan.lines[0].at }, { a: 1 });
  assert.deepEqual({ ...plan.lines[1].at }, { b: 3, ab: -1 });
  assert.deepEqual(plan.lines[1].links.map((l) => [l.id, l.at, l.len]), [["b", 3, 2]]);
  assert.deepEqual([...plan.tints.keys()], ["a", "b"]);
});
test("story: das Element erscheint, wenn sein Wort gesprochen wird, nicht am Satzanfang", async () => {
  const { svg, player, timer, next } = setupNarr();
  player.go(0); await tick();
  assert.equal(hidden(svg, "a"), true, "am Satzanfang noch nicht");
  timer.advance(100); assert.equal(hidden(svg, "a"), true);
  timer.advance(150); assert.equal(hidden(svg, "a"), false, "bei «Benutzer»");
  await next();
  assert.equal(hidden(svg, "b"), true); assert.equal(hidden(svg, "ab"), true);
  timer.advance(900);
  assert.equal(hidden(svg, "b"), false); assert.equal(hidden(svg, "ab"), false, "der Pfeil erscheint mit seinem Ziel");
});
test("Satz ohne passendes Wort: Element wie bisher am Satzanfang", async () => {
  const { svg, player } = setupNarr({ mutate: (raw) => { raw.steps[0].lines[0].text = "Jemand meldet sich an."; } });
  player.go(0); await tick();
  assert.equal(hidden(svg, "a"), false);
});
test("Schätzung zu langsam: beim nächsten Satz steht alles des vorigen Satzes", async () => {
  const { svg, player, next } = setupNarr({ mutate: (raw) => { raw.steps[0].lines[0].text = "Viele Wörter kommen hier vor dem Benutzer."; } });
  player.go(0); await tick();
  assert.equal(hidden(svg, "a"), true);
  await next();
  assert.equal(hidden(svg, "a"), false);
});
test("Verknüpfung: Wort und Element tragen denselben Farbton; gesprochenes Wort fett; Text wird pro Wort nicht neu aufgebaut", async () => {
  const { svg, textEl, player, timer } = setupNarr();
  player.go(0); await tick();
  const p = textEl.querySelector("p");
  const link = p.querySelector('[data-link="a"]');
  assert.equal(link.textContent, "Benutzer");
  const tint = [...link.classList].find((c) => /^tint-\d$/.test(c));
  assert.ok(tint, "Farbton am Wort");
  assert.ok(el(svg, "a").classList.contains(tint), "derselbe Farbton am Element");
  assert.ok(p.querySelector('[data-w="0"]').classList.contains("said"), "«Der» wird gesprochen");
  timer.advance(250);
  assert.equal(p.querySelector('[data-w="0"]').classList.contains("said"), false);
  assert.ok(link.classList.contains("said"));
  assert.equal(textEl.querySelector("p"), p, "derselbe Absatz"); assert.equal(p.querySelector('[data-link="a"]'), link, "dasselbe Wort");
  assert.equal(p.textContent, "Der Benutzer meldet sich an.", "der Text bleibt wörtlich");
});
test("Maus oder Fokus auf dem Wort hebt das Element hervor und umgekehrt", async () => {
  const { win, svg, textEl, player, timer } = setupNarr();
  player.go(0); await tick(); timer.advance(250);
  const link = textEl.querySelector('[data-link="a"]');
  link.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true }));
  assert.ok(el(svg, "a").classList.contains("linked"));
  link.dispatchEvent(new win.MouseEvent("mouseout", { bubbles: true }));
  assert.equal(el(svg, "a").classList.contains("linked"), false);
  el(svg, "a").dispatchEvent(new win.FocusEvent("focusin", { bubbles: true }));
  assert.ok(link.classList.contains("linked"));
  el(svg, "a").dispatchEvent(new win.FocusEvent("focusout", { bubbles: true }));
  assert.equal(link.classList.contains("linked"), false);
});
test("Begriff im Text bleibt ein Knopf; sein Wort wird trotzdem verknüpft", async () => {
  const win = makeDom();
  const raw = sampleLesson(); raw.steps[0].lines[0].text = "Der Benutzer meldet sich an.";
  const { lesson } = validateLesson(raw);
  const svg = makeSvg(win), textEl = win.document.createElement("div");
  const voice = createVoice({ mode: "off", wait: () => new Promise(() => {}), timer: fakeTimer() });
  const player = createPlayer({ lesson, svg, textEl, demoEl: win.document.createElement("div"), voice, wait: noWait, narration: () => "story", terms: ["Benutzer"] });
  player.go(0); await tick();
  const b = textEl.querySelector("button.term");
  assert.ok(b.querySelector('[data-link="a"]'), "Wort im Knopf verknüpft");
  assert.equal(b.textContent, "Benutzer");
});
test("Spulen, Sprung und show(): Endzustand wie bisher, ohne Wort-Takt", async () => {
  const { svg, textEl, player } = setupNarr();
  player.go(0, 1); await tick();
  assert.equal(hidden(svg, "a"), false, "Satz 1 steht beim Spulen");
  player.show(2); await tick();
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0);
  assert.equal(svg.querySelectorAll("[data-el].draw").length, 0, "nichts wird nochmals gezeichnet (keine Bewegung beim Sprung)");
  assert.equal(textEl.querySelectorAll(".said").length, 0);
  assert.ok(textEl.querySelector('[data-link="a"]'), "verknüpft auch ohne Abspielen");
});
test("am Schrittende steht alles, das gesprochene Wort ist nicht mehr fett", async () => {
  const { svg, textEl, player, next, seen } = setupNarr();
  player.go(0); await tick(); await next(); await next();
  assert.deepEqual(seen, [0]);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0);
  assert.equal(textEl.querySelectorAll(".said").length, 0);
});
test("Zeiger wandert mit: erst wenn das Element dasteht, dann dorthin", async () => {
  const { svg, player, timer } = setupNarr();
  player.go(0); await tick();
  const ptr = () => svg.querySelector("g.pointer");
  assert.ok(!ptr() || ptr().classList.contains("hidden"));
  timer.advance(250);
  assert.equal(ptr().classList.contains("hidden"), false);
  assert.ok(el(svg, "a").classList.contains("focus"));
});
test("classic: wie bisher, keine Wortteilung, Element am Satzanfang", async () => {
  const { svg, textEl, player } = setupNarr({ mode: "classic" });
  player.go(0); await tick();
  assert.equal(hidden(svg, "a"), false);
  assert.equal(textEl.querySelectorAll(".w").length, 0);
  assert.equal(svg.querySelectorAll("[class*='tint-']").length, 0);
});

// Farbtöne: lesbar auf allen Designs (Kontrast ≥ 4.5:1 zu Tafel, Seite und Kastenfüllung).
import { readFileSync } from "node:fs";
test("Farbtöne der Verknüpfung haben auf jedem Design einen Kontrast von mindestens 4.5:1", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const block = (sel) => { const i = css.indexOf(`${sel} {`); assert.ok(i >= 0, sel); return css.slice(i, css.indexOf("}", i)); };
  const vars = (txt, re) => [...txt.matchAll(re)].map((m) => m[1]);
  const themes = { chalk: ":root", modern: ':root[data-theme="modern"]', slate: ':root[data-theme="slate"]', flexunite: ':root[data-theme="flexunite"]', paper: ':root[data-theme="paper"]' };
  const sec = css.slice(css.indexOf("/* ---------- Erzählmodus"));
  const inSec = (sel) => { const i = sec.indexOf(`${sel} {`); assert.ok(i >= 0, sel); return sec.slice(i, sec.indexOf("}", i)); };
  const tintsDark = vars(inSec(":root"), /--tint-\d:\s*(#[0-9A-Fa-f]{6})/g);
  const paperTints = vars(inSec(':root[data-theme="paper"]'), /--tint-\d:\s*(#[0-9A-Fa-f]{6})/g);
  assert.equal(tintsDark.length, 6); assert.equal(paperTints.length, 6);
  for (const [name, sel] of Object.entries(themes)) {
    const bgs = vars(block(sel), /--(?:board|board-dark|page|box-fill):\s*(#[0-9A-Fa-f]{6})/g);
    assert.ok(bgs.length >= 3, name);
    for (const t of name === "paper" ? paperTints : tintsDark) for (const b of bgs) assert.ok(ratio(t, b) >= 4.5, `${name}: ${t} auf ${b} = ${ratio(t, b).toFixed(2)}`);
  }
});
