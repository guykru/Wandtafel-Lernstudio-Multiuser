// Elfte Prüfung, A-2 (auch B-5): Lektion für Kinder aus eigener Unterlage bietet «Gründlich recherchieren» nicht an.
import test from "node:test";
import assert from "node:assert/strict";
import { bootDoc, docLesson } from "./verify-helpers.js";

test("A-2: eigene Unterlage für Kinder: kein Knopf «Gründlich recherchieren» (der Auftrag würde immer abgelehnt)", async () => {
  const { $, db } = await bootDoc(docLesson({ audience: "kids" }), { settings: { kidsAge: "9-12" } });
  const b = $('[data-act="research"]');
  assert.ok(b, "Knopf ist im Dokument");
  assert.equal(b.hidden, true);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 0);
});
test("A-2: eigene Unterlage für Erwachsene: der Knopf bleibt", async () => {
  const { $ } = await bootDoc(docLesson());
  assert.equal($('[data-act="research"]').hidden, false);
});
