// Bereich «Sicherung» (Wunsch Guy, 6.12.2026): «Sicherung einlesen» als Knopf wie «Sicherung herunterladen», statt des nackten Dateifelds des Browsers.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { waitFor } from "./helpers.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("Sicherung: «Sicherung einlesen» ist ein Knopf neben «Sicherung herunterladen», das Dateifeld liegt unsichtbar darin", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.location.hash = "#profil";
  const caps = { db: fakeDb() };
  await startApp({ claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => new Date("2026-11-28T11:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#backup-file"));
  const input = $("#backup-file");
  const pick = input.closest("label");
  assert.ok(pick?.classList.contains("filebtn"), "Knopf-Beschriftung um das Dateifeld");
  assert.equal(pick.textContent.trim(), "Sicherung einlesen");
  assert.ok(input.classList.contains("sr-only"), "das Dateifeld selbst ist nicht zu sehen, bleibt aber per Tastatur erreichbar");
  assert.notEqual(input.getAttribute("tabindex"), "-1");
  assert.equal(pick.parentElement, $('[data-act="backup-save"]').parentElement, "beide Knöpfe in einer Reihe");
});

test("Sicherung: der Dateiknopf sieht in allen Designs aus wie ein Knopf (Rahmen, Fokusring, Klar-Stil)", () => {
  assert.match(css, /label\.filebtn \{[^}]*font-size: inherit[^}]*border: 1px solid var\(--line\)[^}]*border-radius: 8px/);
  assert.match(css, /\.filebtn:has\(input:focus-visible\) \{[^}]*outline: 2px solid var\(--accent\)/);
  assert.match(css, /:is\(:root\[data-theme="modern"\], :root\[data-theme="paper"\][^)]*\) label\.filebtn \{[^}]*border-radius: 999px; padding: 7px 16px/);
});
