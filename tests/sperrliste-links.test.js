// Entscheid Guy (5.12.2026): «Echt ansehen», der Link im Änderungsgrund und der Link einer veralteten Stelle laufen durch die Sperrliste.
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson, cleanReason } from "../src/schema.js";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";
import { docLesson, NOW } from "./verify-helpers.js";

const W = "https://en.wikipedia.org/wiki/X", R = "https://www.reddit.com/r/x", OK = "https://learn.microsoft.com/a";

test("«Echt ansehen»: gesperrte Adressen fallen weg, erlaubte bleiben", () => {
  const l = { ...sampleLesson(), status: "researched", sourceType: "research", sources: [{ title: "S", url: OK, kind: "vendor" }],
    watch: [{ title: "Wiki", url: W, kind: "doc" }, { title: "Video", url: "https://www.youtube.com/watch?v=abc", kind: "video" }, { title: "Reddit", url: R, kind: "doc" }] };
  assert.deepEqual(validateLesson(l).lesson.watch.map((x) => x.title), ["Video"]);
});

test("Änderungsgrund: ein gesperrter Link wird entfernt, der Text bleibt", () => {
  const r = cleanReason({ at: "2026-12-05", asOf: "2026-12-05", changed: [{ url: W, claim: "A", finding: "B" }, { url: OK, claim: "C", finding: "D" }] }, "2026-12-05");
  assert.deepEqual(r.changed.map((c) => [c.url, c.claim]), [["", "A"], [OK, "C"]]);
});

test("Veraltete Stelle: ein Hinweis, den nur eine gesperrte Seite belegt, fällt weg; «Hinweis ausblenden» trifft weiter den angezeigten", async () => {
  const base = docLesson({ id: "d" });
  const w = (i) => base.steps[i].lines[0].text.split(" ").slice(0, 2).join(" ");
  const raw = { ...base, outdated: [{ step: 1, find: w(0), now: "Neu", note: "Laut Wiki.", url: W }, { step: 3, find: w(2), now: "Neu", note: "Laut Hersteller.", url: OK }] };
  assert.deepEqual(validateLesson(raw).lesson.outdated.map((x) => x.url), [OK]);
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  db.data.set("lessons/d", raw);
  assert.equal(await store.setOutdatedHidden("d", 0, true), true);
  assert.deepEqual(db.data.get("lessons/d").outdated.map((x) => !!x.hidden), [false, true]);
});
