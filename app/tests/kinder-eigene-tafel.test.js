// Kinder-Modus beginnt auf einer eigenen, leeren Tafel (Guy, 13.12.2026): die Lektionen der Eltern bleiben ausgeblendet und unverändert.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

async function boot(settings, hash = "#karte") {
  const db = fakeDb();
  db.data.set("lessons/e", { ...sampleLesson(), id: "e", title: "Elternlektion Citrix" });
  if (settings.kid) db.data.set("lessons/k", { ...sampleLesson(), id: "k", title: "Kinderlektion Schmetterling", audience: "kids" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", ...settings.s });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" });
  win.location.hash = hash;
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-13T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await waitFor(() => win.document.querySelector("#view")?.firstElementChild);
  const text = () => win.document.querySelector("#view").textContent;
  return { win, db, text };
}

test("Kinder-Modus: die Tafel zeigt Lektionen der Eltern nicht, nur die eigenen für Kinder", async () => {
  const a = await boot({ kid: true, s: { kidsOn: true, purpose: "kids", kidsAge: "6-8" } });
  await waitFor(() => a.text().includes("Kinderlektion Schmetterling"));
  assert.ok(!a.text().includes("Elternlektion Citrix"));
  assert.ok(a.db.data.has("lessons/e"), "die Lektion der Eltern bleibt unverändert in der Datenbank");
});

test("Kinder-Modus ohne eigene Lektion: leere Tafel", async () => {
  const a = await boot({ s: { kidsOn: true, purpose: "kids", kidsAge: "6-8" } });
  await waitFor(() => a.win.document.querySelector("#view")?.textContent.length > 0);
  assert.ok(!a.text().includes("Elternlektion Citrix"));
});

test("Ohne Kinder-Modus (Entdecken) sind alle Lektionen sichtbar", async () => {
  const a = await boot({ kid: true, s: { kidsOn: true, purpose: "explore" } });
  await waitFor(() => a.text().includes("Elternlektion Citrix"));
  assert.ok(a.text().includes("Kinderlektion Schmetterling"));
});
