// Erklärungsbereich der Lektion: ruhige Lesespalte (Variante A, Guys Wahl 7.12.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { createTabs } from "../src/tabs.js";

const NOW = new Date("2026-11-28T11:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function open() {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", asOf: "2026-10-01" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(20);
  return { win, $, $$ };
}

test("«Als Nächstes» steht als Knopf neben den Reitern, nicht mehr im Reiter «Erklärung»", async () => {
  const { $ } = await open();
  const next = $("#next-up");
  assert.equal(next.tagName, "BUTTON");
  assert.equal(next.parentElement, $(".tabrow")); assert.equal($(".tabrow").firstElementChild, $('[role="tablist"]'));
  assert.equal($("#panel-text").contains(next), false);
  assert.match(next.textContent, /Als Nächstes: Schritt 2/);
});

test("Klick auf «Als Nächstes» geht zum nächsten Schritt; im letzten Schritt ist er gesperrt und tut nichts", async () => {
  const { $, $$ } = await open();
  $("#next-up").click(); await waitFor(() => $$("#steps button")[1].getAttribute("aria-current") === "step");
  assert.match($("#next-up").textContent, /Als Nächstes: Schritt 3/);
  assert.equal($("#next-up").getAttribute("aria-disabled"), "false");
  $$("#steps button")[4].click(); await tick();
  assert.equal($("#next-up").getAttribute("aria-disabled"), "true");
  $("#next-up").click(); await tick();
  assert.equal($$("#steps button")[4].getAttribute("aria-current"), "step");
});

test("Reiter-Zähler: dot mit Zahl setzt data-count, ohne Zahl nur den Punkt; der Name bleibt", () => {
  const win = makeDom("<!DOCTYPE html><body></body>"), d = win.document;
  const h = (tag, attrs = {}, ...kids) => { const e = d.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } for (const c of kids) if (c) e.append(c); return e; };
  const tabs = createTabs(h, [["text", "Erklärung"], ["ask", "Fragen und Notizen"]]);
  const b = tabs.bar.querySelector("#tab-ask");
  tabs.dot("ask", 2); assert.equal(b.getAttribute("data-count"), "2"); assert.ok(b.classList.contains("has"));
  tabs.dot("ask", true); assert.equal(b.getAttribute("data-count"), "2", "eine Antwort lässt den Zähler stehen"); assert.ok(b.classList.contains("has"));
  tabs.dot("ask", 0); tabs.dot("ask", true); assert.equal(b.hasAttribute("data-count"), false); assert.ok(b.classList.contains("has"));
  tabs.dot("ask", 0); assert.equal(b.classList.contains("has"), false); assert.equal(b.hasAttribute("data-count"), false);
  assert.equal(b.textContent, "Fragen und Notizen");
});

test("CSS: Reiter als Schalter, leere nach hinten, Satznummern, aktueller Satz hinterlegt, begrenzte Lesebreite", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const part = css.slice(css.indexOf("/* Erklärungsbereich der Lektion"));
  assert.ok(part.length > 200);
  assert.match(part, /\.tabs \[role="tab"\]\[disabled\] \{[^}]*order: 1/);
  assert.match(part, /\.tabs \[role="tab"\]\[data-count\]::after \{[^}]*attr\(data-count\)/);
  assert.match(part, /\.spoken \{[^}]*counter-reset: satz/);
  assert.match(part, /\.spoken p::before \{[^}]*counter\(satz\)/);
  assert.match(part, /\.spoken p\.now \{[^}]*background/);
  assert.match(part, /\.spoken \{[^}]*max-width: 46rem/);
  assert.match(part, /\.next-up\[hidden\] \{ display: none; \}/);
});
