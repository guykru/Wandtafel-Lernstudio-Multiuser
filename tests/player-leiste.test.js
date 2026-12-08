// Player-Leiste der Lektion (Mockup von Guy freigegeben, 7.12.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { placeForWidth } from "../src/player-bar.js";
import { lessonAction } from "../src/keys.js";

const NOW = new Date("2026-11-28T11:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function open({ narrow = false } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", asOf: "2026-10-01" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.matchMedia = (q) => ({ matches: narrow && /max-width: 600px/.test(q), addEventListener() {}, removeEventListener() {} });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(20);
  return { win, $, $$ };
}

test("Player-Leiste: Status und Regler oben, ⏮ ▶ ⏭ in der Mitte, «Anders erklären» links, Symbole und ⋯ rechts", async () => {
  const { $ } = await open();
  const bar = $(".playbar.player");
  assert.ok(bar);
  assert.equal(bar.firstElementChild, $(".seekbar"));
  assert.ok($(".seekbar .pb-status").contains($(".count")) && $(".seekbar .pb-status").contains($("#seek-label")));
  assert.ok($(".seekbar").contains($("#seek")));
  assert.deepEqual([...$(".pb-mid").children].map((b) => b.dataset.act), ["prev", "play", "next"]);
  assert.ok($(".pb-left").contains($('[data-act="other"]')));
  for (const a of ["mute", "moment", "focus"]) assert.ok($(".pb-right").contains($(`[data-act="${a}"]`)), a);
  assert.ok($(".pb-right").contains($("#lesson-more")));
  // Die Namen bleiben für Vorleseprogramme: Text im Knopf, sichtbar ist das Symbol
  assert.equal($('[data-act="prev"]').textContent, "Zurück"); assert.equal($('[data-act="next"]').textContent, "Weiter"); assert.equal($('[data-act="focus"]').textContent, "Vollbild");
  assert.equal($("#lesson-more > summary").textContent, "Mehr");
  for (const a of ["prev", "next", "play", "focus", "mute"]) assert.ok($(`[data-act="${a}"]`).title, `Tooltip ${a}`);
});

test("Player-Leiste: «Schritt wiederholen» und «Markierungen bearbeiten» liegen im Menü ⋯, Taste R wirkt weiter", async () => {
  const { $, win } = await open();
  const items = $("#lesson-more .moremenu-items");
  assert.ok(items.contains($('[data-act="replay"]'))); assert.ok(items.contains($('[data-act="edit-spots"]')));
  assert.equal(items.firstElementChild, $(".menu-step"));
  $('[data-act="next"]').click(); await tick();
  const at = $(".count").textContent;
  win.document.dispatchEvent(new win.KeyboardEvent("keydown", { key: "r", bubbles: true })); await tick();
  assert.equal($(".count").textContent, at, "R bleibt im Schritt");
});

test("Player-Leiste: der runde Play-Knopf zeigt Wiedergabe oder Pause über data-state", async () => {
  const { $ } = await open();
  const p = $('[data-act="play"]');
  assert.equal(p.textContent, p.dataset.state === "pause" ? "Pause" : "Wiedergabe");
  for (let k = 0; k < 2; k++) { p.click(); await tick(); assert.equal(p.textContent, p.dataset.state === "pause" ? "Pause" : "Wiedergabe"); assert.match(p.title, p.dataset.state === "pause" ? /^Pause/ : /^Wiedergabe/); }
});

test("Player-Leiste: ein Strich je Schritt, gesehen markiert, Klick springt hin", async () => {
  const { $, $$ } = await open();
  const segs = $$(".pb-steps .pb-seg");
  assert.equal(segs.length, sampleLesson().steps.length);
  assert.equal($(".pb-steps").getAttribute("aria-hidden"), "true");
  assert.ok(segs[0].classList.contains("now"));
  segs[1].click(); await waitFor(() => /^Schritt 2 \//.test($(".count").textContent));
  assert.ok($$(".pb-steps .pb-seg")[1].classList.contains("now"));
  assert.ok($$(".pb-steps .pb-seg")[0].classList.contains("seen") || !$$(".pb-steps .pb-seg")[0].classList.contains("now"));
  assert.match(segs[1].title, /^2 /);
});

test("Player-Leiste Handy: Merken und Vollbild stehen im Menü ⋯, breit wieder in der Leiste", async () => {
  const { $ } = await open({ narrow: true });
  const menu = $("#lesson-more .menu-step");
  assert.ok(menu.contains($('[data-act="moment"]'))); assert.ok(menu.contains($('[data-act="focus"]')));
  assert.ok($(".pb-right").contains($('[data-act="mute"]')));
});

test("placeForWidth: verschiebt hin und zurück, Fokus bleibt auf dem Knopf, Reihenfolge vor dem Trenner", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="r"><button id="a"></button><span class="pb-sep"></span><details><summary>Mehr</summary></details></div><div id="m"></div></body>');
  const doc = win.document; let small = true;
  win.matchMedia = () => ({ matches: small });
  const a = doc.getElementById("a"), right = doc.getElementById("r"), menu = doc.getElementById("m");
  const place = placeForWidth({ win, doc, right, menuBox: menu, buttons: [a, null] });
  a.focus(); place();
  assert.equal(a.parentNode, menu); assert.equal(doc.activeElement, a);
  small = false; place();
  assert.equal(a.nextElementSibling, right.querySelector(".pb-sep")); assert.equal(doc.activeElement, a);
});

test("Player-Leiste: CSS zeigt Symbole statt Text und hält den Namen für Vorleseprogramme", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.playbar\.player \.ico \{[^}]*font-size: 0/);
  assert.match(css, /\.playbar\.player \[data-act="play"\]\[data-state="pause"\]::before/);
  assert.doesNotMatch(css.slice(css.indexOf("/* Player-Leiste der Lektion")), /transition|animation/, "Ruhe: keine Bewegung in der Player-Leiste");
});

test("placeForWidth: wandert der fokussierte Knopf ins zugeklappte Menü, bekommt das Menü den Fokus", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="r"><button id="a"></button><span class="pb-sep"></span><details><summary>Mehr</summary><div id="m"></div></details></div></body>');
  const doc = win.document; win.matchMedia = () => ({ matches: true });
  const a = doc.getElementById("a");
  a.focus(); placeForWidth({ win, doc, right: doc.getElementById("r"), menuBox: doc.getElementById("m"), buttons: [a] })();
  assert.equal(a.parentNode.id, "m"); assert.equal(doc.activeElement, doc.querySelector("summary"));
});

test("Tasten: nach einer Aktion im Menü ⋯ (Fokus auf dem zugeklappten Menü) wirken ←, →, R wieder; im offenen Menü nicht", () => {
  const win = makeDom('<!DOCTYPE html><body><details class="moremenu"><summary>Mehr</summary><div><button>x</button></div></details></body>');
  const doc = win.document, d = doc.querySelector("details"), s = doc.querySelector("summary");
  const ev = (key, target) => ({ key, target, repeat: false, shiftKey: false });
  assert.equal(lessonAction(ev("ArrowRight", s)), "next");
  assert.equal(lessonAction(ev("r", s)), "replay");
  assert.equal(lessonAction(ev(" ", s)), null, "Leertaste gehört dem Menü");
  d.open = true;
  assert.equal(lessonAction(ev("ArrowRight", doc.querySelector("details button"))), null);
});

test("Player-Leiste: Tooltip des Play-Knopfs bleibt deutsch gesetzt (die Übersetzung macht der Beobachter)", () => {
  const src = readFileSync(new URL("../src/lesson-view.js", import.meta.url), "utf8");
  assert.match(src, /playBtn\.title = on \? "Pause \(Leertaste\)" : "Wiedergabe \(Leertaste\)"/);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /100vh - 225px/); assert.match(css, /\.undo-stack \{ bottom: 165px; \}/);
});

test("Player-Leiste: Symbole genau mittig (eine Zelle, kein zweites Rasterfeld für den versteckten Namen), weicher Schatten, eigener Regler", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8"), part = css.slice(css.indexOf("/* Player-Leiste der Lektion"));
  // Rückmeldung Guy (7.12.2026): mit display:grid bekam der Text (font-size 0) eine eigene Zeile, das Symbol rutschte nach oben
  assert.doesNotMatch(part, /inline-grid/);
  assert.match(part, /\.playbar\.player \.ico \{[^}]*display: inline-flex; align-items: center; justify-content: center;/);
  assert.doesNotMatch(part, /box-shadow: 0 2px 0 /, "kein harter Rand unter dem Play-Knopf");
  assert.match(part, /\.playbar\.player \.seekbar input\[type="range"\]::-webkit-slider-thumb \{/);
  assert.match(part, /\.playbar\.player \.seekbar input\[type="range"\]::-moz-range-thumb \{/);
});

test("Player-Leiste bleibt auf der Tafel (Rückmeldung Guy 7.12.2026): lange Schrittnamen dürfen Regler und Striche nicht über den Rahmen schieben", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8"), part = css.slice(css.indexOf("/* Player-Leiste der Lektion"));
  // 1fr heisst minmax(auto, 1fr): die Namen (nowrap) machten die Spalte so breit wie alle Namen zusammen
  assert.match(part, /\.frame > \.playbar\.player \{[^}]*grid-template-columns: minmax\(0, 1fr\) auto minmax\(0, 1fr\);/);
  assert.match(part, /\.playbar\.player > \.seekbar \{[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*min-width: 0;/);
  assert.match(part, /\.playbar\.player \.pb-steps \{[^}]*min-width: 0;/);
  assert.match(part, /\.playbar\.player \.seekbar input\[type="range"\] \{[^}]*margin: 0;/);
});
