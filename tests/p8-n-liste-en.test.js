// Nachprüfung 8 (7.12.2026), n-3: englische Oberfläche: das Thema, das die Suche aufklappt, heisst für das Vorleseprogramm «Hide subtopics».
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

test("n-3: aria-label nach dem Aufklappen durch die Suche folgt der Sprache", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "FSLogix Profile Container" });
  db.data.set("edges/e1", { id: "e1", from: "l1", to: "l2" }); db.data.set("settings/main", { uiLanguage: "en", autoChosen: true, lastBackup: "2026-12-05" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(startApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-07T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), t = () => $('#lesson-list [data-act="topic-toggle"]');
  $('[data-act="list-view"]').click(); await waitFor(() => !$("#lesson-list").hidden && t());
  t().click(); await waitFor(() => t().getAttribute("aria-expanded") === "false");
  await waitFor(() => t().getAttribute("aria-label") === "Show subtopics");
  const s = $("#map-search"); s.value = "fslo"; s.dispatchEvent(new win.Event("input"));
  await waitFor(() => t().getAttribute("aria-expanded") === "true");
  await waitFor(() => t().getAttribute("aria-label") === "Hide subtopics");
  s.value = ""; s.dispatchEvent(new win.Event("input"));
  await waitFor(() => t().getAttribute("aria-expanded") === "false");
  await waitFor(() => t().getAttribute("aria-label") === "Show subtopics");
});
