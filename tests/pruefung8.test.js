// Prüfung 8 (1.12.2026): Befunde der vier unabhängigen Prüfer.
import test from "node:test";
import assert from "node:assert/strict";
import { setupNarr, el, tick } from "./narr-helpers.js";
import { waitFor, sampleLesson } from "./helpers.js";
import { createNarrator } from "../src/narrate.js";
import { renderScene } from "../src/scene.js";
import { makeDom, makeSvg } from "./dom.js";

const ptr = (svg) => svg.querySelector("g.pointer");
const gone = (svg, id) => el(svg, id).classList.contains("gone");
const swapA = (raw) => { raw.steps[0].lines.push({ text: "Dann geht er wieder.", language: "de", reveal: [], anim: { type: "swap", hide: ["a"], show: [] } }, { text: "Schluss folgt jetzt.", language: "de", reveal: [] }); };
const swapB = (raw) => { raw.steps[0].lines.push({ text: "Dann wird er abgebaut.", language: "de", reveal: [], anim: { type: "swap", hide: ["b", "ab"], show: [] } }); };

// ---------- Erzählmodus ----------
for (const mode of ["classic", "story", "calm"]) {
  test(`${mode}: Spulen und «Schritt zeigen» hinter ein Vorher/Nachher lassen das Verblasste verblasst (K1)`, async () => {
    const s = setupNarr({ mode, mutate: swapA });
    s.player.seek(3); await tick();
    assert.equal(gone(s.svg, "a"), true, "nach seek");
    s.player.show(0); await tick();
    assert.equal(gone(s.svg, "a"), true, "nach show");
    s.player.stop();
  });
}
test("story: die Kreide bleibt nicht auf einem verblassten Element stehen (W1)", async () => {
  const s = setupNarr({ mutate: swapB });
  s.player.go(0); await tick(); s.timer.advance(1700); await s.next(); s.timer.advance(1500); await s.next(); s.timer.advance(600);
  assert.equal(gone(s.svg, "b"), true);
  const p = ptr(s.svg);
  assert.ok(!p || p.classList.contains("hidden"), "Zeiger versteckt");
  assert.equal(el(s.svg, "b").classList.contains("focus"), false);
  s.player.stop();
});
test("Erwähnung: ein von der Stimme übersprungenes Wort wird beim nächsten nachgeholt, aber nur einmal (W2)", () => {
  const raw = sampleLesson(); raw.steps[0].lines.push({ text: "Der Benutzer arbeitet nun.", language: "de", reveal: [] });
  const win = makeDom(), svg = makeSvg(win); win.document.body.appendChild(svg);
  const textEl = win.document.createElement("div"); win.document.body.appendChild(textEl);
  const st = raw.steps[0];
  for (const l of st.lines) { const p = win.document.createElement("p"); p.textContent = l.text; textEl.appendChild(p); }
  renderScene(svg, st.scene);
  const n = createNarrator({ svg, textEl, mode: () => "story" });
  n.prepare(st, st.scene.elements);
  n.line(0); n.word(0, 4, 100); n.line(1); n.word(1, 4, 100); n.line(2);
  n.word(2, 0, 900); n.word(2, 2, 500); // Wort 1 («Benutzer») wird nicht gemeldet
  assert.equal(el(svg, "a").classList.contains("tapped"), true);
  el(svg, "a").classList.remove("tapped");
  n.word(2, 3, 300);
  assert.equal(el(svg, "a").classList.contains("tapped"), false, "nicht nochmals");
  n.stop();
});
test("Pause während die Kreide einen Pfeil nachzieht: sie bleibt stehen und zieht nach «Wiedergabe» bis zum Pfeilende weiter (W3)", async () => {
  const s = setupNarr();
  s.player.go(0); await tick(); s.timer.advance(1700); await s.next(); s.timer.advance(900);
  const line = el(s.svg, "ab").querySelector("line");
  const end = `translate(${line.getAttribute("x2")}px, ${line.getAttribute("y2")}px)`;
  s.player.pause();
  assert.ok(s.svg.classList.contains("narr-paused"), "Strich und Paket halten an");
  const stood = ptr(s.svg).style.transform;
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(ptr(s.svg).style.transform, stood, "in der Pause bewegt sich die Kreide nicht");
  assert.notEqual(stood, end);
  s.player.play();
  assert.equal(s.svg.classList.contains("narr-paused"), false);
  await waitFor(() => ptr(s.svg).style.transform === end);
  s.player.stop();
  assert.equal(s.svg.classList.contains("narr-paused"), false);
});
test("Stil: in der Pause stehen Strich, Paket und Kreide (animation-play-state)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /svg\.board\.narr-paused[^{]*\{[^}]*animation-play-state: paused/);
});
