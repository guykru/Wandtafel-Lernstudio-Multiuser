// Prüfung 8, a-1: Ein Eintrag in «Immer vertrauen», den ein anderes Gerät eingetragen hat, verschwindet nicht still aus der Datenbank,
// wenn hier jemand das Feld ändert, ohne «Übernehmen». Er gilt hier aber weiter erst nach «Übernehmen».
import test from "node:test";
import assert from "node:assert/strict";
import { setOwnLists, setListStorage, pendingLists, trustedUrl, ownLists } from "../src/source-trust.js";
import { createStore } from "../src/store.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const fakeStorage = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };
const MEM = "wandtafel.sourceLists";
async function app(storage, db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const had = Object.getOwnPropertyDescriptor(globalThis, "window");
  globalThis.window = { localStorage: storage };
  try { await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-07T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 }); }
  finally { if (had) Object.defineProperty(globalThis, "window", had); else delete globalThis.window; }
  const $ = (s) => win.document.querySelector(s);
  win.location.hash = "#profil"; win.dispatchEvent(new win.HashChangeEvent("hashchange"));
  await waitFor(() => $("#set-trust-hosts"));
  return { win, $ };
}

test("a-1: Gerät B ändert «Immer vertrauen» ohne «Übernehmen» – die Adresse von Gerät A bleibt in der Datenbank und gilt auf A weiter", async () => {
  const db = fakeDb(), sa = fakeStorage();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", trustHosts: "citrix.com", blockHosts: "" }); // von Gerät A eingetragen
  const A = createStore(db, { storage: sa }); await A.getSettings(); // A hat citrix.com bestätigt
  assert.deepEqual(ownLists().trust, ["citrix.com"]);
  // Gerät B kennt eine eigene, leere Merkliste
  const sb = fakeStorage({ [MEM]: JSON.stringify({ trust: [], block: [], hold: [] }) });
  const { win, $ } = await app(sb, db);
  assert.equal($("#set-trust-hosts").value, "");
  const f = $("#set-trust-hosts"); f.value = "learn.microsoft.com"; f.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => /learn\.microsoft\.com/.test(db.data.get("settings/main").trustHosts));
  assert.deepEqual(db.data.get("settings/main").trustHosts.split("\n").sort(), ["citrix.com", "learn.microsoft.com"]);
  assert.equal(trustedUrl("https://citrix.com/x"), false, "auf B gilt citrix.com weiter erst nach «Übernehmen»");
  assert.equal(trustedUrl("https://learn.microsoft.com/x"), true);
  assert.deepEqual(pendingLists()?.trustNew, ["citrix.com"], "der Hinweis auf B bleibt");
  // Gerät A startet wieder: citrix.com gilt weiter
  const A2 = createStore(db, { storage: sa }); await A2.getSettings();
  assert.ok(ownLists().trust.includes("citrix.com"));
  setListStorage(null); setOwnLists({});
});
