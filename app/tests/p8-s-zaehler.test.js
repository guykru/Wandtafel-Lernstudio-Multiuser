// Prüfung 8, a-3: Eine vom Task zu lang abgelegte Lektion (18 Schritte) zeigt 16. Liste, Wandtafel, Woche und Lernpfade zählen gleich.
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson } from "../src/schema.js";
import { seenCount, share } from "../src/listview.js";
import { weekSummary } from "../src/week.js";
import { stepCount, allSeen } from "../src/step-count.js";
import { layoutMap } from "../src/map.js";
import { routePaths } from "../src/route.js";
import { sampleLesson } from "./helpers.js";

const base = sampleLesson();
const raw = { ...base, id: "l1", steps: Array.from({ length: 18 }, (_, i) => ({ ...base.steps[0], title: `Schritt ${i + 1}` })) };
const shown = validateLesson(raw).lesson;
const progress = { l1: { seen: shown.steps.map((_, i) => i), lastVisit: "2026-12-07T09:00:00.000Z", cards: {} } };

test("a-3: alle 16 gezeigten Schritte gesehen – Liste und Woche werten die Lektion als fertig", () => {
  assert.equal(shown.steps.length, 16);
  assert.equal(stepCount(raw), 16);
  assert.equal(seenCount(raw, progress), 16);
  assert.equal(share(raw, progress), 1);
  assert.equal(weekSummary([raw], progress, [], new Date("2026-12-07T10:00:00Z")).completed, 1);
});

test("a-3: ein unbrauchbarer Schritt in der Mitte zählt nicht mit (wie validateLesson)", () => {
  const broken = { ...base, id: "l2", steps: [base.steps[0], null, base.steps[0], "x", base.steps[0]] };
  const n = validateLesson(broken).lesson.steps.length;
  assert.equal(stepCount(broken), n);
  assert.equal(allSeen(broken, Array.from({ length: n }, (_, i) => i)), true);
  assert.equal(allSeen(broken, [0]), false);
  assert.equal(stepCount({ steps: "x" }), 0); assert.equal(allSeen({}, [0]), false);
});

test("a-3: Wandtafel und gespeicherte Route zählen wie die Lektion", () => {
  { const node = layoutMap([raw], [], {}, progress).nodes.find((n) => n.id === "l1"); assert.deepEqual([node.seen, node.steps], [16, 16]); }
  { const other = { ...raw, id: "l3" }; const p = routePaths([{ id: "r1", title: "Weg", ids: ["l1", "l3"], at: "" }], [raw, other], { ...progress, l3: progress.l1 }); assert.equal(p[0].done, 2); assert.equal(p[0].next, null); }
});
