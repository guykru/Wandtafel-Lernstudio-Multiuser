// Englische Oberfläche: das heruntergeladene Poster trägt deutschen Text («2 Lektionen»).
import test from "node:test";
import assert from "node:assert/strict";
const T = "./";
const { boot, waitFor, box, lessonOf } = await import(T + "p6-c-helpers.js");
const l1 = lessonOf("l1", "Microsoft 365", [[box("a", 0, 1, "Alpha"), box("b", 1, 1, "Beta"), box("c", 2, 1, "Gamma")]], { language: "en" });
const l2 = lessonOf("l2", "Defender", [[box("a", 0, 1, "Alpha"), box("e", 1, 1, "Epsilon"), box("f", 2, 1, "Phi")]], { language: "en" });

test("P2: «Download as an image» in Englisch: Titel des Bildes ist englisch", async () => {
  const app = await boot({ lessons: [l1, l2], edges: [{ from: "l1", to: "l2" }], settings: { uiLanguage: "en", language: "en" } });
  await waitFor(() => app.$('svg.map [data-id="l2"]'));
  await waitFor(() => app.$('[data-act="poster"]')?.textContent === "As a poster");
  app.$('[data-act="poster"]').click();
  await waitFor(() => app.$("#poster svg title"));
  console.log("auf dem Bildschirm:", app.$("#poster svg text.poster-title").textContent);
  app.$('[data-act="poster-save"]').click();
  await waitFor(() => app.files.length);
  const svg = String(app.files[0].data);
  const title = svg.match(/class="poster-title"[^>]*>([^<]*)</)?.[1];
  console.log("in der Datei:", title, "| aria-label:", svg.match(/aria-label="([^"]*)"/)?.[1]);
  assert.equal(title, "Microsoft 365 · 2 lessons");
});
