import test from "node:test";
import assert from "node:assert/strict";
import { open, waitFor, sleep, F, sampleLesson } from "./p8-l-helfer.js";

test("Zähler in der Bedienleiste: mit einer Abzweigung nie mehr «gesehen» als Schritte", async () => {
  const l = sampleLesson(); l.steps = l.steps.slice(0, 3);
  l.steps.splice(1, 0, { ...l.steps[0], title: "Antwort", branch: { question: "Wozu?", id: "abc123" } });
  const { $ } = await open({ lesson: l });
  for (let i = 0; i < 4; i++) { $('[data-act="play"]').click(); await waitFor(() => $('[data-act="play"]').textContent === "Wiedergabe"); if (i < 3) $('[data-act="next"]').click(), await waitFor(() => $('[data-act="play"]').textContent === "Wiedergabe"); }
  const t = $(".playbar .count").textContent;
  console.log("A Zähler:", t);
  const m = /\/ (\d+) · (\d+) gesehen/.exec(t);
  assert.ok(Number(m[2]) <= Number(m[1]), `mehr gesehen als Schritte: ${t}`);
});
