// Paket B (30.11.2026, alle in Variante A): Abschluss der Lektion, «Heute», Tafel und Text, Karteikarten.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db, { hash = "" } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" + hash });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick();
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const lessonWith = (extra = {}) => ({ ...sampleLesson(), id: "l1", next: [{ topic: "Machine Catalogs", why: "Grundlage." }], ...extra });
async function finish(settings) {
  const db = fakeDb(); db.data.set("lessons/l1", lessonWith()); db.data.set("settings/main", { voice: "off", mode: "normal", pauseAtDemo: false, ...settings });
  const r = await boot(db);
  r.$('svg.map [data-id="l1"]').dispatchEvent(new r.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => r.$("#lesson-end") && !r.$("#lesson-end").hidden);
  return { ...r, db };
}

// ---------- 1A Abschlusskarte ----------
test("nach dem letzten Schritt: Abschlusskarte mit allen Schritten, Fragen und nächstem Thema", async () => {
  const { $, $$ } = await finish({ purpose: "learn" });
  const end = $("#lesson-end");
  assert.match(end.querySelector("h3").textContent, /^Lektion fertig: /);
  assert.equal(end.querySelectorAll("ol li").length, sampleLesson().steps.length);
  assert.ok(end.querySelector('[data-act="end-test"]'));
  assert.match(end.querySelector('[data-act="end-next"]').textContent, /Machine Catalogs/);
  assert.match(end.textContent, /Karten? dieser Lektion komm(t|en) ab morgen wieder/);
  end.querySelector('[data-act="end-test"]').click(); await tick();
  assert.equal($("#tab-test").getAttribute("aria-selected"), "true");
  assert.equal($$("#selftest[open]").length, 1);
});
test("Abschlusskarte im Modus Entdecken: einmaliges Angebot, die Karten wiederkommen zu lassen; «Ja» schaltet auf Lernen", async () => {
  const { $, db } = await finish({ purpose: "explore" });
  const end = $("#lesson-end");
  assert.match(end.textContent, /Soll(en)? die (\d+ )?Karten? dieser Lektion ab morgen wiederkommen\?/);
  end.querySelector('[data-act="end-learn-yes"]').click(); await tick(30);
  assert.equal(db.data.get("settings/main").purpose, "learn");
});
test("«Nicht mehr fragen» merkt sich die Wahl", async () => {
  const { $, db } = await finish({ purpose: "explore" });
  $('#lesson-end [data-act="end-learn-never"]').click(); await tick(30);
  assert.equal(db.data.get("settings/main").learnOffer, false);
  assert.doesNotMatch($("#lesson-end").textContent, /wiederkommen\?/);
});
test("ein Schritt zurück blendet die Abschlusskarte aus", async () => {
  const { $ } = await finish({});
  $('[data-act="prev"]').click(); await tick(30);
  assert.equal($("#lesson-end").hidden, true);
});

// ---------- 2A «Heute» als nummerierte Liste ----------
import { renderDue } from "../src/due-box.js";
test("fällige Karten: Kopfzeile mit Anzahl Lektionen und Zeit; die erste Aktion ist hervorgehoben", () => {
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k === "onclick") el.addEventListener("click", v); else el.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) el.append(c); return el; };
  const box = doc.createElement("section");
  renderDue(h, box, [{ id: "a", title: "A", due: 4 }, { id: "b", title: "B", due: 2 }], { reviewLesson: () => {}, reviewAll: () => {} });
  assert.equal(box.querySelector(".today-head").textContent, "6 Karten fällig aus 2 Lektionen · ca. 3 Min.");
  renderDue(h, box, [{ id: "a", title: "A", due: 1 }], { reviewLesson: () => {}, reviewAll: null });
  assert.equal(box.querySelector(".today-head").textContent, "1 Karte fällig · ca. 1 Min.");
  assert.ok(box.querySelector('[data-act="review"]').classList.contains("primary"));
});
test("Landkarte, Modus Lernen: «Heute» nummeriert – zuerst fällige Karten, dann Weiterlernen; nur der erste Knopf gefüllt", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lessonWith()); db.data.set("settings/main", { voice: "off", purpose: "learn" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-11-29T10:00:00Z", cards: {} });
  const { $ } = await boot(db);
  const today = $("#today");
  assert.equal(today.querySelector("h3").textContent, "Heute");
  const items = [...today.querySelectorAll(":scope > .today-item")].filter((e) => !e.hidden).map((e) => e.id);
  assert.deepEqual(items, ["due", "resume"]);
  assert.equal($('#resume [data-act="resume"]').classList.contains("primary"), false);
});

// ---------- 3A Tafel niedriger, Text darunter ----------
test("die Tafel ist auf breiten Fenstern höchstens rund 55 % der Fensterhöhe hoch (ausser im Vollbild)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /@media \(min-width: 601px\) \{ :root:not\(\.focus-mode\) \.boardwrap > svg\.board \{ width: min\(100%, calc\(55vh \* 960 \/ 520\)\); margin-inline: auto; \} \}/);
});
