// Erzählmodus mit Bewegung (D): Kamera, Kreidestrich, Zeiger, fliegendes Wort, Datenfluss im Satztakt (Paket 4).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setupNarr, el, tick } from "./narr-helpers.js";
import { waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";

const cam = (svg) => svg.style.getPropertyValue("--cam-s");
const rect = (left, top, width, height) => () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });

test("Kamera: sanfter Zoom auf das erschienene Element, im letzten Satz und am Schrittende zurück aufs Gesamtbild", async () => {
  const { svg, player, timer, next } = setupNarr();
  player.go(0); await tick();
  assert.equal(svg.classList.contains("cam"), false, "noch nichts erschienen");
  timer.advance(250);
  assert.ok(svg.classList.contains("cam")); assert.equal(cam(svg), "1.35");
  assert.match(svg.style.getPropertyValue("--cam-x"), /%$/);
  assert.ok(svg.parentElement.classList.contains("narr-cam"));
  await next(); timer.advance(900);
  assert.equal(cam(svg), "1", "letzter Satz: Gesamtbild");
  await next();
  assert.equal(cam(svg), "1");
});
test("Kamera: Satz ohne Element → Gesamtbild; keine Kamera bei eigener Animation zoom", async () => {
  const a = setupNarr({ mutate: (raw) => { raw.steps[0].lines.splice(1, 0, { text: "Dazwischen ein Gedanke.", language: "de", reveal: [] }); } });
  a.player.go(0); await tick(); a.timer.advance(250);
  assert.equal(cam(a.svg), "1.35");
  await a.next();
  assert.equal(cam(a.svg), "1");
  // zoom ist nur im letzten Satz erlaubt (schema.js): dort zoomt die Tafel selbst, die Kamera bleibt auf dem Gesamtbild
  const b = setupNarr({ mutate: (raw) => { raw.steps[0].lines[1].anim = { type: "zoom", el: "b" }; } });
  b.player.go(0); await tick(); b.timer.advance(250);
  assert.equal(cam(b.svg), "1.35");
  await b.next(); b.timer.advance(900);
  assert.ok(b.svg.classList.contains("zoomed")); assert.equal(cam(b.svg), "1");
});
test("Kamera: keine, wenn die Tafel seitlich rollt (schmales Fenster)", async () => {
  const win = makeDom();
  const wrap = win.document.createElement("div"); win.document.body.appendChild(wrap);
  Object.defineProperty(wrap, "scrollWidth", { value: 900 }); Object.defineProperty(wrap, "clientWidth", { value: 400 });
  const { svg, player, timer } = setupNarr({ win, wrap });
  player.go(0); await tick(); timer.advance(250);
  assert.equal(svg.classList.contains("cam"), false);
});
test("Pfeil wird vom Erscheinen bis zum Satzende gezogen; Kästen als Kreidestrich", async () => {
  const { svg, player, timer, next } = setupNarr();
  player.go(0); await tick(); timer.advance(250);
  assert.ok(el(svg, "a").classList.contains("draw"));
  await next(); timer.advance(900);
  const ms = parseInt(el(svg, "ab").style.getPropertyValue("--draw-ms"), 10);
  assert.ok(ms >= 500 && ms <= 800, `Rest des Satzes: ${ms}`);
});
test("Zeiger ist ein Kreidestück", async () => {
  const { svg, player, timer } = setupNarr();
  player.go(0); await tick(); timer.advance(250);
  assert.ok(svg.querySelector("g.pointer rect.chalk"));
});
test("Wort fliegt aus dem Text zur Beschriftung; im Text ist es währenddessen blass; ohne sichtbaren Text kein Flug", async () => {
  const { win, svg, textEl, player, timer } = setupNarr();
  player.go(0); await tick();
  const link = textEl.querySelector('[data-link="a"]');
  link.getBoundingClientRect = rect(10, 400, 80, 20);
  el(svg, "a").querySelector("text.lbl").getBoundingClientRect = rect(100, 50, 90, 24);
  timer.advance(250);
  const fly = win.document.querySelector(".narr-fly");
  assert.ok(fly); assert.equal(fly.getAttribute("aria-hidden"), "true"); assert.equal(fly.textContent, "Benutzer");
  assert.ok(link.classList.contains("flying"));
  await waitFor(() => !win.document.querySelector(".narr-fly") && !link.classList.contains("flying"));
  const hiddenText = setupNarr();
  hiddenText.player.go(0); await tick(); hiddenText.timer.advance(250);
  assert.equal(hiddenText.win.document.querySelector(".narr-fly"), null);
});
test("Datenfluss (flow) läuft über den Satzteil ab dem Wort, nicht fix", async () => {
  const { svg, player, timer, next } = setupNarr({ mutate: (raw) => { raw.steps[0].lines[1].anim = { type: "flow", along: ["ab"] }; } });
  player.go(0); await tick(); await next();
  assert.equal(svg.querySelector(".packet"), null, "der Pfeil steht noch nicht");
  timer.advance(900);
  const p = svg.querySelector(".packet");
  assert.ok(p);
  const ms = parseInt(p.style.animationDuration, 10);
  assert.ok(ms >= 300 && ms <= 800, `Dauer ${p.style.animationDuration}`);
});
test("calm: keine Kamera, kein Flug, kein Kreidestück", async () => {
  const { win, svg, textEl, player, timer } = setupNarr({ mode: "calm" });
  player.go(0); await tick();
  textEl.querySelector('[data-link="a"]').getBoundingClientRect = rect(10, 400, 80, 20);
  timer.advance(250);
  assert.equal(svg.classList.contains("cam"), false);
  assert.equal(win.document.querySelector(".narr-fly"), null);
  assert.equal(svg.querySelector("g.pointer rect.chalk"), null);
});
test("Stop und neuer Schritt räumen Flug und Kamera weg", async () => {
  const { win, svg, textEl, player, timer } = setupNarr();
  player.go(0); await tick();
  textEl.querySelector('[data-link="a"]').getBoundingClientRect = rect(10, 400, 80, 20);
  el(svg, "a").querySelector("text.lbl").getBoundingClientRect = rect(100, 50, 90, 24);
  timer.advance(250);
  player.go(1); await tick();
  assert.equal(win.document.querySelector(".narr-fly"), null);
  assert.equal(svg.classList.contains("cam"), false);
  assert.equal(textEl.querySelectorAll(".flying").length, 0);
});
test("Bewegung im CSS nur mit «prefers-reduced-motion: no-preference» und ohne «Ruhige Darstellung»", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const lines = css.split("\n").filter((l) => /data-narr="story"|narr-fly|\.w\.flying|narr-cam/.test(l) && /transition|animation|transform/.test(l) && !/none !important/.test(l)); // Abschalt-Regeln zählen nicht
  assert.ok(lines.length >= 4);
  for (const l of lines) assert.match(l, /^@media \(prefers-reduced-motion: no-preference\) \{ :root:not\(\.calm\)/, l);
});
