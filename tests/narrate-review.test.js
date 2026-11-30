// Erzählmodus: Befunde der unabhängigen Prüfung (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setupNarr, el, hidden, tick } from "./narr-helpers.js";
import { waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { planStep, effectiveNarration } from "../src/narrate.js";
import { findWord, wordsOf } from "../src/word-sync.js";
import { placeNote, boxesOf } from "../src/narrate-board.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const cam = (svg) => svg.style.getPropertyValue("--cam-s");
const rect = (left, top, width, height) => () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const three = (raw) => { const s = raw.steps[0]; s.scene.elements.push({ type: "box", id: "c", col: 4, row: 0, label: "Gateway" }); s.lines.push({ text: "Zuletzt das Gateway hier.", language: "de", reveal: ["c"] }); };

// 1 Kamera klebt nicht: der Zoom selbst zählt nicht als «rollt seitlich»
test("Kamera: nach dem ersten Zoom folgt sie weiter (der eigene Zoom gilt nicht als seitliches Rollen)", async () => {
  const win = makeDom(); const wrap = win.document.createElement("div"); win.document.body.appendChild(wrap);
  const s = setupNarr({ win, wrap, mutate: three });
  // wie im Browser: ein vergrössertes Bild verbreitert den Rollbereich
  Object.defineProperty(wrap, "clientWidth", { get: () => 960 });
  Object.defineProperty(wrap, "scrollWidth", { get: () => (s.svg.classList.contains("cam") && cam(s.svg) !== "1" ? 1296 : 960) });
  s.player.go(0); await tick(); s.timer.advance(300);
  const first = s.svg.style.getPropertyValue("--cam-x");
  assert.equal(cam(s.svg), "1.35");
  await s.next(); s.timer.advance(900);
  assert.equal(cam(s.svg), "1.35"); assert.notEqual(s.svg.style.getPropertyValue("--cam-x"), first, "die Kamera ist zum nächsten Element gewandert");
});
test("eigene Animation zoom der Lektion läuft auch nach der Kamera", async () => {
  const win = makeDom(); const wrap = win.document.createElement("div"); win.document.body.appendChild(wrap);
  const s = setupNarr({ win, wrap, mutate: (raw) => { raw.steps[0].lines[1].anim = { type: "zoom", el: "b" }; } });
  Object.defineProperty(wrap, "clientWidth", { get: () => 960 });
  Object.defineProperty(wrap, "scrollWidth", { get: () => (s.svg.classList.contains("cam") ? 1296 : 960) });
  s.player.go(0); await tick(); s.timer.advance(300); await s.next(); s.timer.advance(900);
  assert.ok(s.svg.classList.contains("zoomed"));
});

// 2 flow
test("flow in story: wartet nur auf die Pfeile des Satzes; endet der Satz vor dem Wort, läuft er trotzdem kurz", async () => {
  const a = setupNarr({ mutate: (raw) => { raw.steps[0].lines[1].anim = { type: "flow", along: ["ab", "gibtsnicht"] }; } });
  a.player.go(0); await tick(); await a.next(); a.timer.advance(900);
  assert.equal(a.svg.querySelectorAll(".packet").length, 1, "ein fehlender Pfeil hält den Fluss nicht auf");
  const b = setupNarr({ mutate: (raw) => { three(raw); raw.steps[0].lines[1].anim = { type: "flow", along: ["ab"] }; } });
  b.player.go(0); await tick(); await b.next(); b.timer.advance(100);
  assert.equal(b.svg.querySelectorAll(".packet").length, 0);
  await b.next();
  assert.equal(b.svg.querySelectorAll(".packet").length, 1, "Satz endete vor dem Wort: der Fluss läuft beim Abschluss");
});

// 3 ein Wort gehört nur einem Element
test("Zuordnung: ein Wort gehört nur einem Element; ganze Treffer zuerst, genau vor Wortanfang, gleiche Beschriftung → nächstes Vorkommen", () => {
  const els = [{ type: "box", id: "s", label: "Citrix StoreFront" }, { type: "box", id: "d", label: "Citrix Delivery Controller" }];
  const p = planStep({ lines: [{ text: "Citrix StoreFront leitet die Anfrage weiter.", reveal: ["d", "s"] }] }, els);
  assert.deepEqual(p.lines[0].at, { d: -1, s: 0 }, "«Citrix» gehört zum ganzen Treffer, der Rückgriff aufs erste Wort findet kein freies Wort");
  assert.deepEqual(findWord("Server", wordsOf("Der Serverraum und der Server.")), { at: 4, len: 1 }, "genauer Treffer vor Wortanfang");
  const twins = [{ type: "box", id: "h1", label: "Host" }, { type: "box", id: "h2", label: "Host" }];
  const q = planStep({ lines: [{ text: "Ein Host und noch ein Host.", reveal: ["h1", "h2"] }] }, twins);
  assert.deepEqual(q.lines[0].at, { h1: 1, h2: 5 });
  const span = (l) => Array.from({ length: l.len }, (_, i) => l.at + i);
  for (const plan of [p, q]) { const used = plan.lines[0].links.flatMap(span); assert.equal(new Set(used).size, used.length); }
});

// 4 Notiz
test("Notiz auf voller Tafel: Rand mit der kleinsten Überdeckung, nie ausserhalb der Tafel", () => {
  const els = []; for (let c = 0; c < 6; c++) for (let r = 0; r < 4; r++) els.push({ type: "box", id: `b${c}${r}`, col: c, row: r, label: "Box" });
  const b = boxesOf(els), t = b.get("b11"), others = [...b].filter(([k]) => k !== "b11").map(([, v]) => v);
  for (const h of [72, 247, 560]) {
    const r = placeNote(t, others, 380, h);
    assert.ok(r.y >= 0 && r.x >= 0 && r.x + r.w <= 960, JSON.stringify(r));
    assert.equal(overlap(r, t), false, "nie auf dem Element selbst");
  }
  // ein freier Platz rechts unten wird gefunden, obwohl näher liegende Ränder belegt sind
  const few = [{ x: 0, y: 0, w: 960, h: 300 }, { x: 0, y: 300, w: 500, h: 220 }];
  const r = placeNote({ x: 12, y: 12, w: 136, h: 106 }, few, 380, 100);
  assert.equal(few.some((o) => overlap(o, r)), false);
});
test("Notiz meidet sichtbare Pfeile; ein sehr langer Satz bleibt auf der Tafel (gekürzt)", async () => {
  const long = "Der Benutzer " + "meldet sich mit sehr vielen weiteren Wörtern an ".repeat(14) + "und fertig.";
  const s = setupNarr({ mode: "calm", mutate: (raw) => { raw.steps[0].lines[0].text = long; } });
  s.player.go(0); await tick(); s.timer.advance(600);
  const p = s.svg.querySelector("rect.narr-paper");
  const y = Number(p.getAttribute("y")), h = Number(p.getAttribute("height"));
  assert.ok(y >= 0 && y + h <= 520, `y ${y} h ${h}`);
  assert.match(s.svg.querySelector(".narr-text").textContent, /…/);
  const t = setupNarr({ mode: "calm", mutate: (raw) => { raw.steps[0].scene.elements[1] = { type: "box", id: "b", col: 0, row: 2, label: "Host Pool" }; } }); // Pfeil a→b läuft senkrecht unter a
  t.player.go(0); await tick(); await t.next(); await t.next();
  el(t.svg, "a").dispatchEvent(new t.win.MouseEvent("click", { bubbles: true })); await tick();
  const paper = t.svg.querySelector("rect.narr-paper"), line = el(t.svg, "ab").querySelector("line");
  const r = { x: Number(paper.getAttribute("x")), y: Number(paper.getAttribute("y")), w: Number(paper.getAttribute("width")), h: Number(paper.getAttribute("height")) };
  const ax = Number(line.getAttribute("x1")), ay1 = Number(line.getAttribute("y1")), ay2 = Number(line.getAttribute("y2"));
  assert.equal(overlap(r, { x: ax - 2, y: Math.min(ay1, ay2), w: 4, h: Math.abs(ay2 - ay1) }), false, "die Notiz liegt nicht auf dem Pfeil");
});

// 5, 6 CSS
test("CSS: vorübergehende Zustände (lit, focus, state-on) haben Vorrang vor dem Farbton; Hervorhebung des Worts ohne Fläche", () => {
  assert.match(css, /svg\.board \.el\.tinted:not\(\.lit\):not\(\.focus\):not\(\.state-on\) \.stroke/);
  assert.match(css, /svg\.board \.el\.tinted:not\(\.lit\):not\(\.focus\):not\(\.state-on\) text\.lbl/);
  const linked = css.match(/\.spoken \.w\.linked \{([^}]*)\}/)[1];
  assert.doesNotMatch(linked, /background/, "keine Fläche hinter dem Wort: der Kontrast des Farbtons bleibt auf allen Designs wie geprüft");
  assert.match(linked, /outline/);
});

// 7 Schalter
test("Schalter: Animationen aus → statt story gilt calm; «Hineinzoomen» aus → keine Kamera", async () => {
  assert.equal(effectiveNarration("story", { still: true }), "calm");
  const off = setupNarr();
  for (const k of ["flow", "state", "swap", "zoom", "count", "feedback"]) off.win.document.documentElement.classList.add(`no-anim-${k}`);
  off.player.go(0); await tick();
  assert.equal(off.svg.getAttribute("data-narr"), "calm");
  const noZoom = setupNarr();
  noZoom.win.document.documentElement.classList.add("no-anim-zoom");
  noZoom.player.go(0); await tick(); noZoom.timer.advance(300);
  assert.equal(noZoom.svg.getAttribute("data-narr"), "story");
  assert.equal(noZoom.svg.classList.contains("cam"), false);
  assert.match(css, /:root:not\(\.calm\):not\(\.no-anim-zoom\) svg\.board\[data-narr="story"\]\.cam/);
});

// 8 Flugziel nach der Kamera
test("Flug: das Ziel ist die Lage der Beschriftung nach der Kamerafahrt", async () => {
  const { win, svg, textEl, player, timer } = setupNarr({ mutate: three });
  player.go(0); await tick();
  textEl.querySelector('[data-link="a"]').getBoundingClientRect = rect(10, 400, 80, 20);
  svg.getBoundingClientRect = rect(0, 0, 960, 520);
  timer.advance(300);
  const fly = win.document.querySelector(".narr-fly");
  assert.ok(fly);
  await waitFor(() => /translate/.test(fly.style.transform));
  const [, dx, dy] = fly.style.transform.match(/translate\((-?\d+)px, (-?\d+)px\)/).map(Number);
  // Kasten a: Mitte (80, 65) der Tafel; Kamera 1.35 am linken oberen Rand → Bildschirm (108, 88); Start (50, 410)
  assert.ok(Math.abs(dx - 58) <= 2, `dx ${dx}`); assert.ok(Math.abs(dy - (88 - 410)) <= 12, `dy ${dy}`);
});

// 9 narr-cam aufräumen
test("Kamera zurück auf dem Gesamtbild: nach dem Übergang sind Klasse und Abschneiden am Rahmen weg", async () => {
  const { win, svg, player, timer, next } = setupNarr();
  player.go(0); await tick(); timer.advance(300);
  assert.ok(svg.parentElement.classList.contains("narr-cam"));
  await next(); await next();
  assert.equal(cam(svg), "1");
  svg.dispatchEvent(new win.Event("transitionend"));
  assert.equal(svg.classList.contains("cam"), false); assert.equal(svg.parentElement.classList.contains("narr-cam"), false);
});

// 10 Animation erst, wenn ihr Ziel dasteht
test("Zustandswechsel wird erst ausgelöst, wenn sein Kasten erschienen ist", async () => {
  const { svg, player, timer } = setupNarr({ mutate: (raw) => { raw.steps[0].lines[0].anim = { type: "state", el: "a", sub: "angemeldet" }; } });
  player.go(0); await tick();
  assert.equal(el(svg, "a").classList.contains("state-on"), false);
  timer.advance(300);
  assert.equal(hidden(svg, "a"), false); assert.ok(el(svg, "a").classList.contains("state-pulse"));
});

// 11 Nochmals sprechen stört den Ablauf nicht
test("calm: Klick in der Pause zwischen zwei Schritten – «Wiedergabe» geht danach zum nächsten Schritt", async () => {
  let hold; const s = setupNarr({ mode: "calm", playerWait: () => new Promise((r) => { hold = r; }) });
  s.player.setAutoPlay(true);
  s.player.go(0); await tick(); await s.next(); await s.next();
  assert.deepEqual(s.seen, [0]); assert.ok(hold, "die Pause vor dem nächsten Schritt läuft");
  el(s.svg, "a").dispatchEvent(new s.win.MouseEvent("click", { bubbles: true })); await tick();
  await s.next();
  assert.equal(s.player.state().playing, false);
  s.player.play(); await tick();
  assert.equal(s.player.state().index, 1, "weiter zum nächsten Schritt, nicht nochmals durch diesen");
});
test("calm: wird das Nochmals-Sprechen von aussen angehalten, endet «Am Stück anhören»; der Zustand ist sauber", async () => {
  const s = setupNarr({ mode: "calm" });
  s.player.listenAll(); await tick(); s.timer.advance(300);
  el(s.svg, "a").dispatchEvent(new s.win.MouseEvent("click", { bubbles: true })); await tick();
  assert.equal(s.player.replaying(), true);
  s.voice.stop(); await tick();
  assert.equal(s.player.replaying(), false); assert.equal(s.player.state().playing, false); assert.equal(s.player.isThrough(), false);
});

// 13 story: verknüpfte Texte und Gruppen sind mit der Tastatur erreichbar
test("story: verknüpfte Elemente ohne eigenen Knopf sind fokussierbar und benannt; Fokus hebt das Wort hervor", async () => {
  const { win, svg, textEl, player } = setupNarr({ mutate: (raw) => { raw.steps[0].scene.elements.push({ type: "label", id: "t", col: 0, row: 2, text: "Anmeldung" }); raw.steps[0].lines[0] = { text: "Die Anmeldung beginnt.", language: "de", reveal: ["t"] }; } });
  player.show(0); await tick();
  const g = el(svg, "t");
  assert.equal(g.getAttribute("tabindex"), "0"); assert.equal(g.getAttribute("aria-label"), "Anmeldung"); assert.notEqual(g.getAttribute("role"), "button");
  g.dispatchEvent(new win.FocusEvent("focusin", { bubbles: true }));
  assert.ok(textEl.querySelector('[data-link="t"]').classList.contains("linked"));
});
