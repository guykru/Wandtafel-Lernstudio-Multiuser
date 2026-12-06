// Fünfte Prüfung (6.12.2026): Wochenrückblick rund um die Zeitumstellung (eigene Datei wegen der Zeitzone).
process.env.TZ = "Europe/Zurich";
import test from "node:test";
import assert from "node:assert/strict";

test("Wochenrückblick: «Karten wiederholt» zählt auch, wenn zwischen Bewertung und Termin die Zeit umgestellt wird", async () => {
  const { rate, cardKey } = await import("../src/review.js");
  const { weekSummary } = await import("../src/week.js");
  const card = { front: { text: "F?" }, back: { text: "A" } };
  const lesson = { id: "l1", title: "L", steps: [{}], cards: [card] };
  assert.notEqual(new Date("2026-10-24T10:00:00").getTimezoneOffset(), new Date("2026-10-26T10:00:00").getTimezoneOffset(), "die Zeitzone des Tests stellt um");
  for (const iso of ["2026-10-24T10:00:00", "2026-10-10T10:00:00", "2026-03-28T10:00:00", "2026-12-06T10:00:00"]) {
    const now = new Date(iso);
    for (const box of [0, 1, 2, 3, 4]) {
      const st = rate({ box, due: now.toISOString() }, true, now); // eben «Gewusst»
      const progress = { l1: { lastVisit: now.toISOString(), seen: [0], cards: { [cardKey(card)]: st } } };
      assert.equal(weekSummary([lesson], progress, [], now).reviewed, 1, `${iso}, Fach ${st.box}: gleich danach`);
      assert.equal(weekSummary([lesson], progress, [], new Date(now.getTime() + 59 * 60000)).reviewed, 1, `${iso}, Fach ${st.box}: 59 Minuten später`);
    }
  }
});
