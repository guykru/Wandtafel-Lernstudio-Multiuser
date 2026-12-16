// Vorschlag 10 (16.12.2026): Die Schnellsuche lädt das englische Wörterbuch (243 KB) erst beim ersten Öffnen, nicht beim Start.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("quick-open.js importiert i18n-en.js nicht statisch (sonst lädt es bei jedem Start)", () => {
  const src = fs.readFileSync(new URL("../src/quick-open.js", import.meta.url), "utf8");
  assert.ok(!/^\s*import[^;]*from\s*"\.\/i18n-en\.js"/m.test(src), "statischer Import von i18n-en.js");
  assert.ok(/import\("\.\/i18n-en\.js"\)/.test(src), "geladen wird erst bei Bedarf");
});
test("englische Aktionsnamen finden nach dem Laden weiterhin (Cmd+K auf Englisch)", async () => {
  const { findActions, loadEnglishNames } = await import("../src/quick-open.js");
  await loadEnglishNames();
  const { JSDOM } = await import("jsdom");
  const doc = new JSDOM('<!DOCTYPE html><body><button data-act="play"></button></body>').window.document;
  assert.ok(findActions(doc, "play").some((a) => a.action === '[data-act="play"]'));
});
