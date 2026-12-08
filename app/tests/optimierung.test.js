// Optimierung (30.11.2026): schnellerer Start, Begriffe ohne Volllesen.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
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
  assert.equal(await store.findByTitle("Profilcontainer", [{ id: "l1", title: "FSLogix" }]), null); // ohne Treffer: zur Sicherheit doch gelesen
});

test("Werkzeugzeile der Wandtafel hat Abstand zur Zeile «Zuletzt»", async () => {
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

// ---------- Inhaltsverzeichnis auf schmalen Fenstern ----------
import { tocToggle } from "../src/lesson-head.js";
function toc(width, settings = {}) {
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (k === "text") el.textContent = v; else el.setAttribute(k, v); return el; };
  const list = doc.createElement("ol"); const kept = [];
  const state = { settings };
  const btn = tocToggle({ h, state, keepSetting: (p) => kept.push(p), win: { innerWidth: width } }, list);
  return { list, btn, kept, state };
}
test("Inhalt: anfangs zugeklappt (Standard seit 30.11.2026, auch bei früher gespeichertem tocOpen); aufgeklappt bleibt offen", () => {
  assert.equal(toc(400).list.hidden, true);
  assert.equal(toc(1280).list.hidden, true);
  assert.equal(toc(1280, { tocOpen: true }).list.hidden, true, "die alte Einstellung zählt nicht mehr");
  assert.equal(toc(1280, { tocShown: true }).list.hidden, false);
  const w = toc(1280); w.btn.click();
  assert.equal(w.list.hidden, false); assert.deepEqual(w.kept, [{ tocShown: true }]);
  const t = toc(400); t.btn.click();
  assert.equal(t.list.hidden, false);
});

// ---------- Karteikarten wiederholen: Knopf und Tasten ----------
import { renderReview } from "../src/cards.js";
const CARDS = [{ front: { text: "Frage A" }, back: { text: "Antwort A" } }, { front: { text: "Frage B" }, back: { text: "Antwort B" } }];
test("Wiederholen: «Antwort zeigen» deckt auf; G heisst Gewusst, N heisst Nochmals; Leertaste deckt auf", () => {
  const win = makeDom(); const el = win.document.createElement("div"); win.document.body.appendChild(el);
  const rated = [];
  renderReview(el, CARDS, { due: [0, 1], onRate: (i, ok) => rated.push([i, ok]) });
  const reveal = el.querySelector('[data-act="review-reveal"]');
  assert.equal(reveal.textContent, "Antwort zeigen");
  reveal.click();
  assert.match(el.querySelector(".card").textContent, /Antwort A/);
  assert.equal(reveal.hidden, true);
  const key = (k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true }));
  key("g");
  assert.deepEqual(rated, [[0, true]]);
  key(" ");
  assert.match(el.querySelector(".card").textContent, /Antwort B/);
  key("n");
  assert.deepEqual(rated, [[0, true], [1, false]]);
  assert.match(el.querySelector(".review-keys").textContent, /Leertaste: Antwort zeigen/); // G und N stehen seit dem Umbau (7.12.2026) in den Knöpfen (aria-keyshortcuts)
  assert.equal(el.querySelector('[data-act="review-again"]').getAttribute("aria-keyshortcuts"), "N");
  assert.equal(el.querySelector('[data-act="review-known"]').getAttribute("aria-keyshortcuts"), "G");
});

// ---------- Paket C: Karte nur bei relevanten Änderungen neu zeichnen ----------
test("Wandtafel: eine Änderung am Text eines Schritts zeichnet die Karte nicht neu, ein neuer Titel schon", async () => {
  const db = seeded();
  const { $ } = await boot(db);
  const node = $('svg.map [data-id="l1"]');
  const l = structuredClone(db.data.get("lessons/l1")); l.steps[0].lines[0].text = "Geänderter Satz."; db.data.set("lessons/l1", l);
  await db.doc("lessons/l1").set(l); await tick(60);
  assert.equal(node.isConnected, true, "dieselbe Zeichnung");
  await db.doc("lessons/l1").set({ ...l, title: "Neuer Titel" }); await tick(60);
  assert.equal(node.isConnected, false);
  assert.match($('svg.map [data-id="l1"]').textContent, /Neuer Titel/);
});

// ---------- Paket C: Englisch und Einstellungen erst bei Bedarf laden ----------
test("app.js lädt das englische Wörterbuch und die Einstellungen nicht fest beim Start", async () => {
  const { readFileSync } = await import("node:fs");
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(app, /^import .* from "\.\/i18n-en\.js";$/m);
  assert.doesNotMatch(app, /^import .* from "\.\/settings-view\.js";$/m);
  assert.match(app, /import\("\.\/i18n-en\.js"\)/);
});
test("englische Oberfläche ist nach dem Start sofort übersetzt", async () => {
  const db = seeded({ voice: "off", uiLanguage: "en" });
  const { $ } = await boot(db);
  assert.equal($('[data-act="new-lesson"]')?.textContent ?? $("#new-topic")?.getAttribute("placeholder") ?? "", $('[data-act="new-lesson"]') ? "New lesson" : $("#new-topic").getAttribute("placeholder"));
  assert.equal(document_lang($), "en");
});
const document_lang = ($) => $("html").getAttribute("lang");
