// Dreizehnte Prüfung (25.12.2026), Teil C: Bedienung. Darstellung zusätzlich im echten Browser gemessen (pruefung-13/berichte/c).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crossBox } from "../src/crosscheck-settings.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { waitFor } from "./helpers.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8"), lines = css.split("\n");
const h = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); }
  for (const c of kids.flat()) if (c) el.append(c); return el; };

test("C-1: «Jetzt prüfen» behält den Fokus und startet beim zweiten Druck nicht doppelt", async () => {
  const doc = makeDom().document; let calls = 0, done;
  const el = crossBox(h(doc), { taskId: () => "trig_crossAAAA11", trusted: () => true, known: () => "", isOn: () => true, pending: () => 1, load: async () => "trig_crossAAAA11",
    retry: () => { calls++; return new Promise((r) => { done = r; }); } });
  doc.body.append(el); const btn = el.querySelector('[data-act="cross-start"]');
  btn.focus(); btn.click(); btn.click();
  assert.equal(calls, 1); assert.equal(btn.disabled, false, "ein gesperrter Knopf verliert im Browser den Fokus"); assert.equal(btn.getAttribute("aria-disabled"), "true");
  done("started"); await waitFor(() => btn.getAttribute("aria-disabled") !== "true");
  assert.match(el.querySelector("#set-cross-msg").textContent, /gestartet/); btn.click(); assert.equal(calls, 2);
});

test("C-2: Lesehilfe gilt auch für Knöpfe, Eingaben und Picos Wand", () => {
  assert.match(css, /\.read-help :is\(button, textarea, input\) \{ letter-spacing: inherit; word-spacing: inherit; \}/);
  assert.match(readFileSync(new URL("../src/pico-view.js", import.meta.url), "utf8"), /wallBox\.classList\.toggle\("read-help"/);
});

test("C-3: Punkte der Wandtafel mit gesehenen Schritten sind in jedem Zustand englisch", () => {
  const en = (t) => lookup(EN, EN_PATTERNS, t);
  for (const [de, to] of [["recherchiert", "researched"], ["Schnellversion", "quick version"], ["recherchiert · Gegenprüfung läuft", "researched · cross-check in progress"],
    ["recherchiert · nicht gegengeprüft", "researched · not cross-checked"], ["recherchiert · 4 von 5 geprüft", "researched · 4 of 5 checked"],
    ["recherchiert · 2 nicht belegt", "researched · 2 not supported"], ["recherchiert – Verblasst", "researched – Fading"]]) {
    assert.equal(en(`Koffein – ${de} – 1 von 3 Schritten gesehen`), `Koffein – ${to} – 1 of 3 steps seen`);
  }
});

test("C-4 bis C-7: lange Antwort bricht um, Auswahlzeilen für Finger, Kontraste", () => {
  assert.match(lines.find((l) => l.startsWith(".pico-bubble, .pico-choice")), /\.pico-solution.*overflow-wrap: anywhere/);
  assert.match(css, /\.pico-answer > \* \{ min-width: 0; \}/);
  const base = lines.findIndex((l) => l.startsWith(".claim-report .check {")), touch = lines.findIndex((l) => l.includes("(pointer: coarse)") && l.includes(".claim-report .check"));
  assert.ok(base > 0 && touch > base, "die Regel für Finger steht nach der allgemeinen, sonst gewinnt sie nie");
  assert.match(css, /\.pico-offer:hover > span \{ color: var\(--chalk\); \}/);
  assert.match(lines.find((l) => l.startsWith(".sources > summary > .src-contested")), /; color: color-mix\(in srgb, var\(--warn\) 60%, var\(--chalk\)\)/);
});
