// Lektionen aus eigenen Unterlagen sind auf der Wandtafel und in den Listen markiert (1.12.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { startApp } from "../src/app.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
async function app(lessons, progress = {}) {
  const db = fakeDb(); for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  for (const [id, p] of Object.entries(progress)) db.data.set(`progress/${id}`, { lessonId: id, ...p });
  db.data.set("settings/main", { voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("svg.map .node"));
  return { win, db, $ };
}
const L = (id, o = {}) => ({ ...sampleLesson(), id, title: `Lektion ${id}`, topic: `Thema ${id}`, ...o });

test("Wandtafel: eine Lektion aus eigener Unterlage trägt ein Dokument-Symbol, die Klasse own und sagt es Vorleseprogrammen", async () => {
  const a = await app([L("a", { sourceType: "document" }), L("b", { sourceType: "claude" }), L("c", { sourceType: "website" })]);
  const own = a.$('svg.map [data-id="a"]'), other = a.$('svg.map [data-id="b"]'), site = a.$('svg.map [data-id="c"]');
  assert.ok(own.classList.contains("own")); assert.ok(own.querySelector("g.own-mark path"));
  assert.equal(own.querySelector("g.own-mark").getAttribute("aria-hidden"), "true");
  assert.equal(own.getAttribute("aria-label"), "Lektion a – eigene Unterlage – Schnellversion");
  for (const n of [other, site]) { assert.equal(n.classList.contains("own"), false); assert.equal(n.querySelector(".own-mark"), null); assert.doesNotMatch(n.getAttribute("aria-label"), /eigene Unterlage/); }
});
test("Wandtafel: das Symbol sitzt unten links, der Fortschrittsbalken weicht ihm aus", async () => {
  const a = await app([L("a", { sourceType: "document" }), L("b")], { a: { seen: [0, 1] }, b: { seen: [0, 1] } });
  const bar = (id) => Number(a.$(`svg.map [data-id="${id}"] rect.bar`).getAttribute("x"));
  assert.ok(bar("a") > bar("b"));
  assert.match(a.$('svg.map [data-id="a"]').getAttribute("aria-label"), /^Lektion a – eigene Unterlage – Schnellversion – 2 von 5 Schritten gesehen$/);
});
test("Legende: «Eigene Unterlage (n)» erscheint nur, wenn es solche Lektionen gibt", async () => {
  const a = await app([L("a", { sourceType: "document" }), L("b", { sourceType: "document" }), L("c")]);
  const item = a.$("#map-legend .legend-item.own");
  assert.equal(item.hidden, false); assert.equal(item.textContent, "Eigene Unterlage (2)");
  const b = await app([L("c")]);
  assert.equal(b.$("#map-legend .legend-item.own").hidden, true);
});
test("Liste «Nach Thema» und flache Liste: Abzeichen bzw. Angabe «eigene Unterlage»", async () => {
  const { buildTopicList, buildList } = await import("../src/listview.js");
  const win = makeDom(); const lessons = [L("a", { sourceType: "document" }), L("b")];
  const list = buildTopicList(win.document, { lessons });
  const rows = [...list.querySelectorAll("li")];
  assert.equal(rows.filter((r) => r.querySelector(".badge.topic-own")).length, 1);
  assert.equal(list.querySelector(".badge.topic-own").textContent, "eigene Unterlage");
  const table = buildList(win.document, { lessons, progress: {} });
  const cells = [...table.querySelectorAll("tbody tr")].map((tr) => tr.children[1].textContent);
  assert.deepEqual(cells.sort(), ["Schnellversion", "Schnellversion · eigene Unterlage"]);
});
test("Stil und Englisch", () => {
  assert.match(css, /svg\.map \.node \.own-mark circle/); assert.match(css, /\.legend-item\.own::before/);
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]);
  for (const t of ["Eigene Unterlage (2)", "Lektion a – eigene Unterlage – Schnellversion", "Lektion a – eigene Unterlage – recherchiert – 2 von 5 Schritten gesehen", "Schnellversion · eigene Unterlage", "Recherchiert · eigene Unterlage", "eigene Unterlage"]) assert.ok(lookup(EN, pats, t), t);
  assert.equal(lookup(EN, pats, "Lektion a – eigene Unterlage – Schnellversion"), "Lektion a – own document – quick version");
});
