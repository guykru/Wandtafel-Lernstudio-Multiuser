// Prüfung 12, nach Guys Auswahl 22.12.2026: C-4 Kachel-Symbole, B-3 Wochenblick zählt alle Übungstage, C-13 Schrift mindestens 12 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TILE_IDS } from "../src/extras.js";
import { rate, histOf, cardKey } from "../src/review.js";
import { weekView } from "../src/ideen4.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("C-4: jede Kachel in «Üben» hat ein Symbol (--icon)", () => {
  const tiles = readFileSync(new URL("../src/practice-tiles.js", import.meta.url), "utf8").match(/GROUPS = [\s\S]*?\];/)[0];
  const ids = [...tiles.matchAll(/"([a-z-]+)"/g)].map((m) => m[1]).filter((x) => TILE_IDS.includes(x) || x === "errors");
  assert.ok(ids.length >= 10);
  for (const id of new Set(ids)) assert.match(css, new RegExp(`#${id} > summary\\.tile-sum \\{ --icon:`), `Symbol für ${id}`);
});

test("B-3: Wochenblick zählt Montag und Dienstag je mit", () => {
  const card = { front: { text: "Frage" }, back: { text: "Antwort" } };
  const l = { id: "l1", title: "T", cards: [card] };
  const mo = new Date(2026, 11, 21, 10), di = new Date(2026, 11, 22, 10);
  let st = rate(undefined, true, mo);
  st = rate(st, true, di); // am Dienstag wieder fällig, nochmals bewertet
  assert.equal(st.hist.length, 1);
  const w = weekView([l], { l1: { cards: { [cardKey(card)]: st } } }, new Date(2026, 11, 22, 18));
  assert.equal(w.days, 2);
  assert.equal(w.cards, 2);
});

test("B-3: hist bleibt auf acht Zeiten und ignoriert Müll", () => {
  let st;
  for (let i = 0; i < 12; i++) st = rate(st, false, new Date(2026, 10, 1 + i));
  assert.ok(histOf(st).length <= 8);
  assert.deepEqual(histOf({ hist: ["x", 5, null], rated: "2026-12-01T10:00:00Z" }), ["2026-12-01T10:00:00.000Z"]);
});

test("C-13: keine Schrift unter 12 px (ausser Zeichen in Pseudo-Elementen)", () => {
  for (const l of css.split("\n")) {
    if (/content:\s*"[▸▾✓]"/.test(l)) continue;
    for (const m of l.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(m[1]) >= 12, `${m[0]} in ${l.slice(0, 80)}`);
    for (const m of l.matchAll(/font-size:\s*(0?\.\d+)rem/g)) assert.ok(Number(m[1]) >= 0.75, `${m[0]} in ${l.slice(0, 80)}`);
  }
});
