// Vorschlag 2 (16.12.2026): Einstellung «Abstand» für Lesetexte (Buchstaben-, Wort-, Zeilenabstand), keine Spezialschrift.
// Belege: Zorzi et al. 2012 (PNAS 109); Wery & Diliberto 2017 (Annals of Dyslexia 67): Spezialschrift ohne Vorteil.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { cleanSettings, DEFAULT_SETTINGS } from "../src/store.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const startApp = (o) => startStepwise(startAppRaw, o);
async function boot(db = fakeDb()) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.location.hash = "#profil";
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-12-16T10:00:00Z"), wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#settings-form"));
  return { win, $, db };
}

test("Einstellung textSpacing: Standard «normal», nur bekannte Werte werden übernommen", () => {
  assert.equal(DEFAULT_SETTINGS.textSpacing, "normal");
  assert.equal(cleanSettings({ textSpacing: "wide" }).textSpacing, "wide");
  assert.equal(cleanSettings({ textSpacing: "xwide" }).textSpacing, "xwide");
  assert.equal(cleanSettings({ textSpacing: "\"><script>" }).textSpacing, "normal");
  assert.equal(cleanSettings({}).textSpacing, "normal");
});
test("Auswahl «Abstand» in den Einstellungen setzt data-spacing am Dokument und wird gespeichert", async () => {
  const { win, $, db } = await boot();
  assert.ok($("#set-textSpacing"), "Auswahl fehlt");
  assert.equal(win.document.documentElement.hasAttribute("data-spacing"), false);
  const sel = $("#set-textSpacing"); sel.value = "wide"; sel.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => db.data.get("settings/main")?.textSpacing === "wide");
  await waitFor(() => win.document.documentElement.getAttribute("data-spacing") === "wide");
  sel.value = "normal"; sel.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => !win.document.documentElement.hasAttribute("data-spacing"));
});
test("beim Start gilt der gespeicherte Abstand", async () => {
  const db = fakeDb(); db.data.set("settings/main", { textSpacing: "xwide", autoChosen: true, lastBackup: "2026-12-15" });
  const { win } = await boot(db);
  await waitFor(() => win.document.documentElement.getAttribute("data-spacing") === "xwide");
});
test("CSS: Abstand nur für Lesetext (Letter-, Word-Spacing, Zeilenhöhe), keine Schrift- und keine Bewegungsänderung, nichts an der Tafel", () => {
  const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const rules = css.split("\n").filter((l) => /data-spacing/.test(l));
  assert.ok(rules.length >= 2, "Regeln für wide und xwide");
  for (const r of rules) { assert.ok(!/font-family|transition|animation/.test(r), r); assert.ok(!/svg|\.scene|\.board/.test(r), "Tafel bleibt wie sie ist: " + r); }
  assert.ok(rules.some((r) => /letter-spacing/.test(r)) && rules.some((r) => /word-spacing/.test(r)) && rules.some((r) => /line-height/.test(r)));
});
test("englische Texte sind übersetzt", () => {
  for (const t of ["Abstand", "Buchstaben- und Wortabstand im Lesetext", "Weit", "Sehr weit"]) assert.ok(lookup(EN, EN_PATTERNS, t), t);
});
