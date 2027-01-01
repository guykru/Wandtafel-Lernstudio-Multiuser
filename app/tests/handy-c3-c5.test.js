// Drei sichtbare Verbesserungen am Handy (C-3, C-4, C-5 der fünfzehnten Prüfung, Entscheid Guy, 1.1.2027).
// Im Chromium gemessen (5 Designs, 390 und 1280 px); diese Tests halten Regeln und Verhalten fest.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSheet } from "../src/sheet.js";
import { lessonAction } from "../src/keys.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { startApp } from "../src/app.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
// Inhalt des @media-Blocks nach einem Kommentar
const block = (mark) => { const at = css.indexOf(mark); assert.ok(at > 0, mark); const from = css.indexOf("@media", at); return css.slice(from, css.indexOf("\n}", from)); };

// ---------- C-3 ----------
test("C-3: Regler, Chips und Felder sind am Handy mindestens 44 px hoch; der Computer bleibt, wie er ist", () => {
  const b = block("Tippflächen am Handy (C-3");
  assert.match(b, /^@media screen and \(pointer: coarse\), screen and \(max-width: 600px\) \{/);
  const rules = [...b.slice(b.indexOf("{") + 1).matchAll(/([^{}]+)\{([^}]*)\}/g)];
  for (const s of ['.demo .slider input[type="range"]', '.play-slider input[type="range"]']) assert.ok(rules.some(([, sel, r]) => sel.includes(s) && /(^|\s)height: 44px/.test(r)), s);
  for (const s of ["#new-form .sources .chip", "> #new-length", "#new-form #new-length", "#usage-price", "#review-answer", "#set-search", "#set-queue-task", "#set-cross-task"])
    assert.ok(rules.some(([, sel, r]) => sel.includes(s) && /min-height: 44px/.test(r)), s);
});

// ---------- C-4 ----------
const LONG = "Thema eingeben, z. B. Wie man die Weltherrschaft an sich reisst";
// Fenster mit umschaltbarer Breite; zählt die angemeldeten Beobachter der Handybreite
async function board({ narrow, settings = {} }) {
  const db = fakeDb(), media = { narrow, on: new Set(), made: 0 };
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { autoPlay: false, voice: "off", ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'), { document } = win;
  win.matchMedia = (q) => { const phone = /max-width: 600px/.test(q);
    return { media: q, get matches() { return phone && media.narrow; }, addListener() {}, removeListener() {},
      addEventListener: (_t, fn) => { if (phone) { media.on.add(fn); media.made++; } }, removeEventListener: (_t, fn) => media.on.delete(fn) }; };
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document, now: () => new Date("2027-01-01T10:00:00"), wait: noWait });
  await waitFor(() => document.querySelector("#new-topic"));
  return { win, document, media, hint: () => document.querySelector("#new-topic").placeholder, open: () => document.querySelector('[data-act="new-lesson"]').click() };
}
test("C-4: bis 600 px steht kurz «Thema eingeben» im Themenfeld, darüber der lange Text; Drehen wechselt", async () => {
  const wide = await board({ narrow: false }); wide.open(); assert.equal(wide.hint(), LONG);
  const b = await board({ narrow: true }); b.open(); assert.equal(b.hint(), "Thema eingeben");
  b.media.narrow = false; for (const fn of b.media.on) fn(); assert.equal(b.hint(), LONG);
  b.media.narrow = true; for (const fn of b.media.on) fn(); assert.equal(b.hint(), "Thema eingeben");
});
test("C-4: Englisch", async () => {
  assert.equal(lookup(EN, EN_PATTERNS, "Thema eingeben"), "Enter a topic");
  const b = await board({ narrow: true, settings: { uiLanguage: "en" } }); b.open(); await waitFor(() => b.hint() === "Enter a topic");
});
test("C-4: mit einer Quelle bleibt «Thema (freiwillig)»", async () => {
  const b = await board({ narrow: true }); b.open();
  const url = b.document.querySelector("#new-url"); url.value = "https://learn.microsoft.com/x"; url.dispatchEvent(new b.win.Event("input", { bubbles: true }));
  assert.equal(b.hint(), "Thema (freiwillig)");
});
test("C-4: mehrmals aufgebaute Tafel sammelt keine Beobachter an; die neue Tafel reagiert weiter", async () => {
  const b = await board({ narrow: true }), before = b.media.on.size; assert.ok(before > 0);
  for (let i = 0; i < 4; i++) {
    const was = b.document.querySelector("#new-topic");
    b.win.location.hash = "#karten"; await waitFor(() => !b.document.querySelector("#new-topic"));
    b.win.location.hash = "#karte"; await waitFor(() => b.document.querySelector("#new-topic"));
    assert.notEqual(b.document.querySelector("#new-topic"), was, "neu gebaut");
  }
  assert.equal(b.media.on.size, before);
  b.open(); b.media.narrow = false; for (const fn of b.media.on) fn(); assert.equal(b.hint(), LONG);
});

test("C-4: auch im ausführlichen Kopf kurz am Handy; am Computer bleibt sein Beispiel", async () => {
  const settings = { mapHeader: "full" }, long = "Wie man die Weltherrschaft an sich reisst";
  assert.equal((await board({ narrow: false, settings })).hint(), long);
  const b = await board({ narrow: true, settings }); assert.equal(b.hint(), "Thema eingeben");
  b.media.narrow = false; for (const fn of b.media.on) fn(); assert.equal(b.hint(), long);
});

// ---------- C-5 ----------
test("C-5: das Tafelbild im Spickzettel steht in einem eigenen Rahmen, mit Tastatur erreichbar und benannt", () => {
  const box = buildSheet(makeDom().document, sampleLesson()).querySelector(".sheet-board");
  assert.ok(box); assert.equal(box.children.length, 1); assert.ok(box.firstElementChild.matches("svg.board.mini[role=img]"));
  assert.equal(box.getAttribute("tabindex"), "0"); assert.equal(box.getAttribute("role"), "group");
  const name = box.getAttribute("aria-label"); assert.equal(name, "Tafelbild, seitlich schiebbar");
  assert.equal(lookup(EN, EN_PATTERNS, name), "Board picture, scrolls sideways");
});
test("C-5: ragt das Bild nicht über den Rahmen (Computer), ist er kein Halt für die Tabulatortaste; mit Fokus bleibt er es", () => {
  const win = makeDom(); let fit = null, seen = null;
  win.ResizeObserver = class { constructor(fn) { fit = fn; } observe(n) { seen = n; } disconnect() {} };
  const box = buildSheet(win.document, sampleLesson()).querySelector(".sheet-board"); win.document.body.append(box);
  let wide = 520; Object.defineProperties(box, { scrollWidth: { get: () => wide }, clientWidth: { get: () => 520 } });
  assert.equal(seen, box);
  fit(); for (const a of ["tabindex", "role", "aria-label"]) assert.equal(box.hasAttribute(a), false, a);
  wide = 640; fit(); assert.equal(box.getAttribute("tabindex"), "0"); assert.equal(box.getAttribute("role"), "group");
  box.focus(); wide = 520; fit(); assert.equal(win.document.activeElement, box, "der Fokus geht nicht verloren"); assert.equal(box.getAttribute("tabindex"), "0");
});
test("C-5: Pfeiltasten im Rahmen schieben das Bild und wechseln nicht den Schritt", () => {
  const { document } = makeDom(), box = buildSheet(document, sampleLesson()).querySelector(".sheet-board"); document.body.append(box);
  for (const key of ["ArrowRight", "ArrowLeft"]) assert.equal(lessonAction({ key, target: box }), null);
  assert.equal(lessonAction({ key: "ArrowRight", target: document.body }), "next");
});
test("C-5: lesbare Breite und Schieben nur am Bildschirm bis 600 px, ohne sanftes Scrollen", () => {
  const b = block("Spickzettel am Handy (C-5");
  assert.match(b, /^@media screen and \(max-width: 600px\) \{/);
  assert.match(b, /\.sheet \.sheet-board \{ overflow-x: auto; \}/);
  assert.match(b, /\.sheet-board > svg\.board\.mini \{ width: 640px; max-width: none; \}/);
  assert.match(b, /:root\[data-theme\]:not\(\[data-theme="chalk"\]\) \.sheet \.sheet-board > svg\.board\.mini \{ width: 832px; \}/);
  // enge und dreizeilige Unterzeilen: Kreide zeichnet dann auch 832 px breit, die anderen Designs nehmen dort 14 px (im Chromium: schrift_messen.cjs)
  assert.match(b, /\.sheet-board > svg\.board\.mini:has\(text\.sub:is\(\.tight, \.tiny\)\) \{ width: 832px; \}/);
  assert.match(b, /\.sheet-board > svg\.board\.mini text\.sub:is\(\.tight, \.tiny\) \{ font-size: calc\(14px \* var\(--fit, 1\)\); \}/);
  assert.doesNotMatch(b, /smooth|transition|animation/);
  assert.match(css, /\[tabindex\]:focus-visible \{ outline: 2px solid var\(--accent\)/, "Fokusring");
  // wie vor dem Rahmen (:has(> svg.board.mini)): gilt auch im Druck auf schmalem Papier, sonst wandern die Abstände
  assert.match(css, /@media \(width <= 600px\) \{ \.sheet:has\(> \.sheet-board\) \{ overflow-x: auto; \} \}/);
  assert.match(css, /@media print \{ \.sheet-board \{ overflow: visible !important; \} \}/);
});
