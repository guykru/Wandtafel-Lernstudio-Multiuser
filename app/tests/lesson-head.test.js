// Kopf der Lektion: Angaben als Abzeichen, Schritte als Inhaltsverzeichnis (Variante B, 30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-30T09:00:00Z");
async function open(extra = {}, settings = { autoPlay: false, voice: "off", mode: "clear" }) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", ...extra }); db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $('svg.map [data-id="l1"]')); // unter Last dauert der Aufbau länger (Prüfung 11)
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="next"]')); await tick(10);
  return { $, $$, win };
}

test("Kopf: Stand, Umfang, Quellen, Praxis und Hinweis zum Stand als Abzeichen in einer Zeile", async () => {
  const { $ } = await open({ status: "researched", cloud: true, asOf: "2026-11-30", sourceType: "research",
    sources: [{ title: "A", url: "https://learn.microsoft.com/a" }, { title: "B", url: "https://learn.microsoft.com/b" }],
    practice: { requirements: ["Lizenz"], pitfalls: [], guide: null } });
  const info = $(".lesson-meta"), links = $(".lesson-links"); // seit «weitere Teile» 2: Angaben-Zeile und Reiter «Inhalt · Quellen · In der Praxis»
  assert.equal($("#lesson-date").textContent, "Stand 30.11.2026");
  assert.match($("#lesson-plan").textContent, /^5 Schritte · ~\d+ Min\.$/);
  assert.equal($("#sources > summary").textContent, "2 Quellen");
  assert.ok(links.contains($("#practice")) && links.contains($("#sources")), "«In der Praxis» und «Quellen» stehen bei den Reitern");
  assert.equal($("#practice > summary").textContent, "In der Praxis");
  assert.equal($("#lesson-age").textContent, "Cloud-Thema: ändert sich oft");
  assert.ok($(".lesson-meta .badge").textContent.includes("Recherchiert"), "«Recherchiert» steht als Etikett in der Angaben-Zeile");
  assert.doesNotMatch(info.textContent, /Quelle: Recherche|evtl\. veraltet/);
});
test("Kopf: Schnellversion nennt «evtl. veraltet»; Website als Quelle bleibt sichtbar; aktuelle Probleme als Abzeichen", async () => {
  const { $ } = await open({ status: "quick", issues: [{ title: "X", text: "Y" }, { title: "Z", text: "W" }] });
  assert.equal($("#lesson-age").textContent, "Schnellversion: evtl. veraltet");
  const web = await open({ status: "researched", sourceType: "website" }); // seit Prüfung 10: eigenes Abzeichen neben dem Titel
  assert.equal(web.$(".frame .lesson-meta .badge").textContent, "Aus Website (ungeprüft)"); assert.equal(web.$("#lesson-age"), null);
  assert.equal($("#issues > summary").textContent, "2 aktuelle Probleme");
  assert.ok($(".lesson-meta").contains($("#issues")));
});
test("Schritte als Inhaltsverzeichnis: drei Spalten von oben nach unten, volle Titel", async () => {
  const { $, $$ } = await open();
  const list = $("#steps");
  assert.ok(list.classList.contains("toc"));
  assert.equal(list.style.getPropertyValue("--rows"), "2", "5 Schritte → 2 Zeilen je Spalte");
  const b = $$("#steps button")[0];
  assert.equal(b.querySelector(".step-name").textContent, sampleLesson().steps[0].title);
});
test("«Inhalt» ist anfangs zugeklappt; aufgeklappt bleibt es beim nächsten Öffnen offen", async () => {
  const { $, win } = await open();
  const t = $('[data-act="toc"]');
  assert.equal(t.getAttribute("aria-controls"), "steps");
  assert.equal(t.getAttribute("aria-expanded"), "false");
  assert.equal($("#steps").hidden, true);
  t.click(); await tick();
  assert.equal($("#steps").hidden, false);
  assert.equal(t.getAttribute("aria-expanded"), "true");
  win.location.hash = "#karte"; await tick(30);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(40);
  assert.equal($("#steps").hidden, false, "bleibt offen");
  $('[data-act="toc"]').click(); await tick();
  assert.equal($("#steps").hidden, true);
});
test("Fokusmodus blendet den Kopf der Lektion aus (CSS-Regel intakt)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /:root\.focus-mode \.frame > \.lesson-info \{ display: none; \}/);
  assert.doesNotMatch(css, /> \n/, "keine abgeschnittene Selektorzeile");
});

test("Kopf: eine Lektion ohne vertrauenswürdige Quelle trägt den Warnhinweis statt «Schnellversion»", async () => {
  const { $ } = await open({ status: "quick", unverified: true, sources: [] });
  assert.equal($("#lesson-age").textContent, "Nicht belegt: keine vertrauenswürdige Quelle gefunden");
});
test("Kopf: «Gründlich recherchieren» steht sichtbar in der Kopfzeile der Lektion, nicht mehr im Menü «Mehr» (Wunsch Guy, 30.11.2026)", async () => {
  const { $ } = await open({ status: "quick" });
  const b = $('[data-act="research"]');
  assert.equal(b.textContent, "Gründlich recherchieren");
  assert.ok($(".lesson-info").contains(b));
  assert.equal(b.closest("#lesson-more"), null);
  assert.ok(b.classList.contains("research-top"));
});
