// Siebte Prüfung, Nachprüfung: die gemeinsame Sperre zählt, damit eine ältere Frage die Sperre einer neueren nicht löst.
import test from "node:test";
import assert from "node:assert/strict";
import { claudeBusy } from "../src/claude-busy.js";

test("gemeinsame Sperre: endet die ältere von zwei Fragen, bleibt die Sperre der neueren", () => {
  claudeBusy.take("s1", "ask"); claudeBusy.take("s1", "ask");
  claudeBusy.free("s1", "ask");
  assert.equal(claudeBusy.other("s1", "other"), "ask", "die zweite Frage läuft noch");
  claudeBusy.free("s1", "ask");
  assert.equal(claudeBusy.other("s1", "other"), null);
  claudeBusy.free("s1", "ask"); claudeBusy.take("s1", "zoom");
  assert.equal(claudeBusy.other("s1", "ask"), "zoom", "ein überzähliges Freigeben bringt den Zähler nicht durcheinander");
  claudeBusy.free("s1", "other"); assert.equal(claudeBusy.other("s1", "ask"), "zoom", "eine fremde Art gibt nichts frei");
  claudeBusy.free("s1", "zoom"); assert.equal(claudeBusy.other("s1", "ask"), null);
});
