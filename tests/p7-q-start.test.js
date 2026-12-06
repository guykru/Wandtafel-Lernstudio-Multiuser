// Siebte Prüfung, Nachprüfung (7.12.2026): Beim Start zählt die Verbrauchsanzeige die gelesene Warteschlange, bevor erledigte Aufträge aufgeräumt werden.
// (Der Aufruf usage.recordQueue(queue0) in app.js war versehentlich hinter einen Kommentar gerutscht.)
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { USAGE_KEY } from "../src/usage.js";
import { makeDom } from "./dom.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

test("Start: ein Task-Lauf, der fertig wurde, während die App zu war, zählt im Verbrauch, obwohl sein Auftrag beim Start verschwindet", async () => {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("queue/q2", { id: "q2", type: "research", topic: "T", status: "done", run: "dd12cd34", startedAt: "2026-12-07T08:00:00Z", finishedAt: "2026-12-07T08:05:00Z", tidied: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://wandtafel.example/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-07T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await waitFor(() => !db.data.has("queue/q2")); // der erledigte Auftrag ist aufgeräumt
  const saved = win.localStorage.getItem(USAGE_KEY);
  assert.ok(saved, "die Verbrauchsanzeige hat etwas gemerkt");
  assert.match(saved, /dd12cd34|q2/, "der Lauf ist gezählt");
  win.location.hash = "#profil"; win.dispatchEvent(new win.HashChangeEvent("hashchange"));
  await waitFor(() => win.document.querySelector("#settings-form"));
});
