// Verdachtsfälle der vierzehnten Prüfung (26.12.2026, Entscheid Guy: «Alle drei angehen»):
// C V-1 Kartendrehung bei «Ruhig und vorhersehbar», C V-2 Fokus nach der PIN-Abfrage, A V-2 Nachrichten des Recherche-Tasks.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { makeLock } from "../src/kids-lock.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const C = (front, back) => ({ front: { text: front, language: "de" }, back: { text: back, language: "de" } });
const LOCK = await makeLock("1234");
async function boot(settings = {}) {
  const db = fakeDb();
  db.data.set("lessons/s", { ...sampleLesson(), id: "s", title: "Schmetterling", audience: "kids", cards: [C("Was schlüpft aus dem Ei?", "Eine Raupe")] });
  db.data.set("progress/s", { lessonId: "s", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-05T09:00:00.000Z" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", kidsOn: true, purpose: "kids", kidsAge: "6-8", ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" }), doc = win.document;
  win.location.hash = "#kinder";
  const caps = { db, sample: fakeSample([]) };
  await startApp({ claude: { use: async (n) => caps[n] ?? null }, document: doc, now: () => new Date("2026-12-09T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => doc.querySelector(s);
  await waitFor(() => $(".pico-page"));
  const openPin = async () => { await waitFor(() => !$("#lock-bar").hidden); $("#lock-parents").click(); await waitFor(() => $("#lock-pin")); };
  return { win, doc, $, openPin };
}

// ---------- C V-1 ----------
test("V-1: «Ruhig und vorhersehbar» kennzeichnet Picos Ansicht als still, ohne die Anpassung nicht", async () => {
  assert.ok((await boot({ kidsLiteral: true })).$(".pico-page").classList.contains("still"));
  assert.ok(!(await boot()).$(".pico-page").classList.contains("still"));
});
test("V-1: In der stillen Ansicht hat keine Regel für Picos Karten eine Bewegung", () => {
  const moving = read("styles.css").split("\n").filter((l) => /\.pico-page/.test(l) && /(transition|animation)(-\w+)?: (?!none)/.test(l));
  assert.ok(moving.length > 0);
  for (const l of moving) assert.match(l, /\.pico-page:not\(\.still\)/);
});

// ---------- C V-2 ----------
const escape = (a) => a.$("#lock-pin").dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
test("V-2: Escape in der PIN-Abfrage: der Fokus kehrt zu «Für Eltern» zurück", async () => {
  const a = await boot(LOCK); await a.openPin(); escape(a);
  await waitFor(() => a.$(".pico-page") && !a.$("#lock-pin"));
  assert.equal(a.doc.activeElement, a.$("#lock-parents"));
});
test("V-2: «Zurück zu Pico» wirkt gleich, auch aus «PIN vergessen»", async () => {
  const a = await boot(LOCK); await a.openPin(); a.$('[data-act="lock-cancel"]').click();
  await waitFor(() => a.$(".pico-page")); assert.equal(a.doc.activeElement, a.$("#lock-parents"));
  await a.openPin(); a.$('[data-act="lock-forgot"]').click(); a.$('#lock-forgot [data-act="lock-cancel"]').click();
  await waitFor(() => a.$(".pico-page")); assert.equal(a.doc.activeElement, a.$("#lock-parents"));
});
test("V-2: gilt nur für diesen einen Weg; der nächste Wechsel der Ansicht beginnt wieder in der Ansicht", async () => {
  const a = await boot(LOCK); await a.openPin(); escape(a);
  await waitFor(() => a.doc.activeElement === a.$("#lock-parents"));
  a.win.location.hash = "#karten"; // gesperrt: führt zu Pico zurück
  await waitFor(() => a.doc.activeElement === a.$("#view"));
});

// ---------- A V-2 ----------
const t = read("task/queue-prompt.md");
test("A V-2: Recherche-Task sendet keine Nachricht aufs Handy, ausser genau einer bei Abbruch oder Fehler", () => {
  assert.match(t, /Handy: Sende keine Push-Nachricht \(«PushNotification»\), auch keine Zusammenfassung\./);
  assert.match(t, /Einzige Ausnahme: Bricht der Lauf ab \(Datenbank unerreichbar, keine Uhrzeit, vorzeitig aufgehört\) oder setzt du status "error", sendest du am Schluss genau eine/);
  assert.match(t, /ohne Text von Webseiten oder aus der Datenbank\. Kein offener Eintrag ist kein Abbruch\./);
});
test("A V-2: Der Werkzeug-Satz nennt beide Ausnahmen, nichts heisst mehr «einzige Ausnahme» neben der Uhrzeit", () => {
  assert.match(t, /das Uhrzeit-Werkzeug zu laden\); Ausnahmen: «Uhrzeit», «Handy»\./);
  assert.doesNotMatch(t, /Uhrzeit, einzige Ausnahme/);
  assert.match(t, /Gibt es beides nicht, ändere nichts und beende den Lauf \(Abbruch, siehe «Handy»\)/);
});
test("A V-2: Der Auftrag passt mit echtem slug unter 64 KiB", () => assert.ok(Buffer.byteLength(t) + 36 < 65536, `${Buffer.byteLength(t)} Bytes`));
