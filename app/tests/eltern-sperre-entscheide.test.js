// Eltern-Sperre, drei Entscheide von Guy (9.12.2026) nach der unabhängigen Prüfung:
// 1 Antworten des Kindes in übrigen Lektionen werden nicht kopiert, die Einstellung sagt es. 2 Nach «Zur App für Erwachsene» beginnt der
// nächste Start wieder gesperrt. 3 Die Einstellung sagt, dass das Umschalten des Lernstands nichts zusammenführt.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeLock } from "../src/kids-lock.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const T0 = Date.parse("2026-12-09T09:00:00Z");
let LOCK = null;
const lockFields = async () => (LOCK ??= await makeLock("1234"));
const en = (t) => lookup(EN, EN_PATTERNS, t);

async function boot({ settings = {}, hash = "", lock = true } = {}) {
  const db = fakeDb();
  db.data.set("lessons/s", { ...sampleLesson(), id: "s", title: "Schmetterling", audience: "kids" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", kidsOn: true, purpose: "kids", kidsAge: "6-8", ...(lock ? await lockFields() : {}), ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" });
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date(T0), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#view")?.firstElementChild);
  const locked = () => win.document.documentElement.classList.contains("kids-locked");
  return { win, db, $, locked, settings: () => db.data.get("settings/main") };
}

test("Entscheid 2: mit Sperre beginnt der Start wieder im Kinder-Modus und gesperrt, auch wenn zuletzt «Entdecken» galt", async () => {
  const a = await boot({ settings: { purpose: "explore" }, hash: "#karte" });
  await waitFor(() => a.locked());
  await waitFor(() => a.settings().purpose === "kids");
  await waitFor(() => a.win.location.hash === "#kinder");
  assert.equal(a.$('#purpose [data-purpose="kids"]').getAttribute("aria-pressed"), "true");
});

test("Entscheid 2: ohne PIN, mit Altersgruppe 12–18 oder ohne Kinder-Modus bleibt der gewählte Modus", async () => {
  for (const [settings, lock] of [[{ purpose: "explore" }, false], [{ purpose: "explore", kidsAge: "12-18" }, true], [{ purpose: "learn", kidsOn: false }, true]]) {
    const a = await boot({ settings, lock, hash: "#karte" });
    await waitFor(() => a.$("#view svg, #view .frame, #view section"));
    assert.equal(a.settings().purpose, settings.purpose, JSON.stringify(settings));
    assert.equal(a.locked(), false, JSON.stringify(settings));
    assert.equal(a.win.location.hash, "#karte");
  }
});

test("Entscheid 2: «Für Eltern» sagt beim Knopf, dass der nächste Start wieder gesperrt beginnt", async () => {
  const a = await boot();
  await waitFor(() => a.$("#lock-parents") && !a.$("#lock-bar").hidden); a.$("#lock-parents").click();
  await waitFor(() => a.$("#lock-pin"));
  for (const d of "1234") { await waitFor(() => a.$(`#lock-pin [data-digit="${d}"]`)); a.$(`#lock-pin [data-digit="${d}"]`).click(); }
  await waitFor(() => a.$("#lock-parents-page"));
  const note = a.$("#lock-adult-note");
  assert.match(note.textContent, /Beim nächsten Start der App gilt wieder die Sperre\./);
  assert.equal(a.$('[data-act="lock-adult"]').getAttribute("aria-describedby"), "lock-adult-note");
  assert.notEqual(en(note.textContent), note.textContent);
});

test("Entscheide 1 und 3: Die Einstellungen sagen, was nicht kopiert und nicht zusammengeführt wird", async () => {
  const a = await boot({ lock: false, settings: { purpose: "explore" }, hash: "#profil" });
  await waitFor(() => a.$("#set-kids-all"));
  const all = a.$("#set-kids-all-note"), own = a.$("#set-kids-own-note");
  assert.match(all.textContent, /wird nicht in den Lernstand des Kindes kopiert/);
  assert.match(own.textContent, /Umschalten führt die beiden Stände nicht zusammen/);
  assert.equal(a.$("#set-kids-all").getAttribute("aria-describedby"), "set-kids-all-note");
  assert.equal(a.$("#set-kids-own-box").getAttribute("aria-describedby"), "set-kids-own-note");
  for (const n of [all, own]) assert.notEqual(en(n.textContent), n.textContent, n.textContent);
});
