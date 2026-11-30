// Optimierung (30.11.2026): schnellerer Start, Begriffe ohne Volllesen.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
// Zählt Lesezugriffe auf Sammlungen und wie viele gleichzeitig laufen.
function counted(db, delay = 5) {
  const reads = [], orig = db.collection.bind(db);
  let inFlight = 0; const stats = { reads, max: 0 };
  db.collection = (name) => {
    const c = orig(name);
    return { ...c, async get() { reads.push(name); inFlight++; stats.max = Math.max(stats.max, inFlight); await tick(delay); try { return await c.get(); } finally { inFlight--; } } };
  };
  return stats;
}
async function boot(db, extra = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f, ...extra });
  await tick();
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const seeded = (settings = { autoPlay: false, voice: "off" }) => { const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", settings); return db; };

test("Start: die Warteschlange wird höchstens zweimal gelesen (vorher dreimal) und Lektionen, Tipps, Merkliste und Extras laden gleichzeitig", async () => {
  const db = seeded();
  const stats = counted(db);
  await boot(db);
  assert.ok(stats.reads.filter((n) => n === "queue").length <= 2, stats.reads.join(","));
  assert.ok(stats.max >= 3, `höchstens ${stats.max} Abfragen gleichzeitig`);
});

test("Begriff nachschlagen mit bekannter Liste liest die Lektionen nicht aus der Datenbank", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", title: "FSLogix" });
  const stats = counted(db, 0);
  const store = createStore(db);
  assert.equal(await store.findByTitle("fslogix", [{ id: "l1", title: "FSLogix" }]), "l1");
  assert.equal(stats.reads.includes("lessons"), false);
  assert.equal(await store.findByTitle("Profilcontainer", [{ id: "l1", title: "FSLogix" }]), null);
  assert.equal(stats.reads.includes("lessons"), false);
});

test("Werkzeugzeile der Landkarte hat Abstand zur Zeile «Zuletzt»", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.compact-head \.maptools[^{]*\{[^}]*margin-bottom:\s*(?:[6-9]|1\d)px/);
});

// ---------- «Klar strukturiert»: kein automatisches Weiterlaufen ----------
async function playFirst(settings) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", settings);
  const r = await boot(db);
  r.$('svg.map [data-id="l1"]').dispatchEvent(new r.win.MouseEvent("click", { bubbles: true })); await tick(30);
  await tick(150);
  return r;
}
test("«Klar strukturiert» ohne eigene Wahl: die Lektion bleibt nach Schritt 1 stehen", async () => {
  const { $ } = await playFirst({ voice: "off" });
  assert.match($(".count").textContent, /Schritt 1 \//);
});
test("«Klar strukturiert» mit altem gespeichertem autoPlay true (nie selbst gewählt): bleibt ebenfalls stehen", async () => {
  const { $ } = await playFirst({ voice: "off", autoPlay: true, mode: "clear" });
  assert.match($(".count").textContent, /Schritt 1 \//);
});
test("«Standard» läuft weiter; selbst gewähltes Weiterlaufen gilt auch in «Klar strukturiert»", async () => {
  const a = await playFirst({ voice: "off", mode: "normal" });
  assert.doesNotMatch(a.$(".count").textContent, /Schritt 1 \//);
  const b = await playFirst({ voice: "off", mode: "clear", autoPlay: true, autoChosen: true });
  assert.doesNotMatch(b.$(".count").textContent, /Schritt 1 \//);
});
test("Einstellungen: der Schalter zeigt in «Klar strukturiert» standardmässig «aus»; Ändern merkt sich die Wahl", async () => {
  const db = fakeDb(); db.data.set("settings/main", { voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick();
  const box = win.document.querySelector("#set-autoplay");
  assert.equal(box.checked, false);
  box.checked = true; box.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(30);
  assert.equal(db.data.get("settings/main").autoPlay, true); assert.equal(db.data.get("settings/main").autoChosen, true);
});
test("«Klar strukturiert»: nach einem Schritt sagt die App, wie es weitergeht", async () => {
  const { $ } = await playFirst({ voice: "off" });
  assert.match($("#next-up").textContent, /^Schritt 1 fertig\. Weiter mit → oder «Weiter»\. Als Nächstes: Schritt 2/);
});
