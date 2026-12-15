// Nachprüfung der elften Prüfung, N-5 und N-6: die Meldung «Lektion konnte nicht geladen werden» ist auch unter der Eltern-Sperre
// und im Vollbild der Lektion sichtbar; das Lesen einer Lektion hat ein grosszügigeres Zeitlimit als die übrigen Lesezugriffe.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { startApp } from "../src/app.js";
import { makeLock } from "../src/kids-lock.js";
import { FOCUS_HIDDEN } from "../src/fullscreen.js";

const FAIL = "Die Lektion konnte nicht geladen werden. Versuch es nochmals.";
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
async function boot(settings, hash) {
  const db = fakeDb();
  db.data.set("settings/main", { autoPlay: false, voice: "off", ...settings });
  db.data.set("lessons/k", { ...sampleLesson(), id: "k", title: "Schmetterling", audience: "kids" });
  db.data.set("lessons/a", { ...sampleLesson(), id: "a", title: "FSLogix" });
  const dom = new JSDOM('<!DOCTYPE html><body><div id="app"></div></body>', { pretendToBeVisual: true, url: `https://app.test/${hash}` }), win = dom.window;
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-15T10:00:00"), wait: noWait, shrink: async (f) => f });
  return { db, win, $: (s) => win.document.querySelector(s) };
}
const breakRead = (db, id, how) => { const doc = db.doc.bind(db); db.doc = (p) => { const d = doc(p); return p === `lessons/${id}` ? { ...d, get: how } : d; }; };

test("N-5: Stilregeln verbergen unter der Eltern-Sperre und im Vollbild alle Meldungen ausser «nicht geladen»", () => {
  const rules = css.split("}").filter((r) => /#bands/.test(r.split("{")[0]));
  assert.ok(rules.length >= 2);
  for (const r of rules) for (const sel of r.split("{")[0].split(",").filter((x) => x.includes("#bands"))) assert.match(sel, /#bands > :not\(#lesson-failed\)\s*(\/\*.*)?$/s, sel.trim());
  assert.match(css, /:root\.kids-locked #bands > :not\(#lesson-failed\)[^{]*\{ display: none !important; \}/);
  assert.match(css, /:root\.focus-mode #bands > :not\(#lesson-failed\)/);
  // der Fokus-Wächter des Vollbilds nimmt die Meldung ebenfalls aus (ihr Knopf «Schliessen» darf den Fokus behalten)
  assert.ok(FOCUS_HIDDEN.split(",").map((x) => x.trim()).includes("#bands > :not(#lesson-failed)"));
  assert.equal(FOCUS_HIDDEN.split(",").map((x) => x.trim()).includes("#bands"), false);
});

test("N-5: gesperrter Kinder-Modus: scheitert das Lesen aus Pico, steht die Meldung als Status im Dokument und trifft keine Verbergen-Regel", async () => {
  const { db, win, $ } = await boot({ kidsOn: true, purpose: "kids", kidsAge: "6-8", ...(await makeLock("1234")) }, "#kinder");
  await waitFor(() => $('[data-act="pico-teach"][data-id="k"]'));
  assert.ok(win.document.documentElement.classList.contains("kids-locked"));
  breakRead(db, "k", async () => { throw new Error("db unavailable"); });
  $('[data-act="pico-teach"][data-id="k"]').click();
  await waitFor(() => $("#lesson-failed"));
  const band = $("#lesson-failed");
  assert.ok(band.textContent.includes(FAIL));
  assert.equal(band.getAttribute("role"), "status");
  assert.equal(band.parentElement.id, "bands");
  assert.equal(band.matches(":root.kids-locked #bands > :not(#lesson-failed)"), false);
  assert.equal(win.document.querySelector(":root.kids-locked #bands > :not(#lesson-failed)"), null, "sonst steht dort gesperrt nichts Sichtbares");
});

test("N-6: das Lesen einer Lektion bekommt 30 Sekunden, die übrigen Lesezugriffe behalten 10", async () => {
  const { db, win, $ } = await boot({ purpose: "explore" }, "#karte");
  await waitFor(() => $('svg.map .node[data-id="a"]'));
  breakRead(db, "a", () => new Promise(() => {})); // die Datenbank antwortet nicht
  const real = globalThis.setTimeout, asked = [];
  // Zeitlimits von 30 Sekunden laufen sofort ab, solche von 10 Sekunden nie: erscheint die Meldung, galt für dieses Lesen das längere Limit
  globalThis.setTimeout = (fn, ms, ...rest) => { if (ms === 30000 || ms === 10000) asked.push(ms); return ms === 10000 ? real(() => {}, 0) : real(fn, ms === 30000 ? 0 : ms, ...rest); };
  try {
    $('svg.map .node[data-id="a"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
    await waitFor(() => $("#lesson-failed"));
  } finally { globalThis.setTimeout = real; }
  assert.ok($("#lesson-failed").textContent.includes(FAIL));
  assert.ok(asked.includes(30000));
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.equal((app.match(/safe\(\(\) => loadLesson\(id\), undefined, 30000\)/g) ?? []).length, 2);
  assert.match(app, /async function safe\(fn, fallback, ms = 10000\)/);
  assert.ok(app.split("\n").length - 1 < 450);
});
