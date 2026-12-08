import test from "node:test";
import assert from "node:assert/strict";
import { voiceLogLines } from "../src/voice-log.js";

const at = new Date(2026, 10, 29, 9, 5).getTime();
test("Protokoll der Stimme: neueste zuerst, mit Uhrzeit, Grund und Folge", () => {
  const lines = voiceLogLines([{ at, code: "stopped", reason: "hidden", outcome: "halted" }, { at: at + 60000, code: "rate_limited", reason: "", outcome: "halted" }, { at: at + 120000, code: "upstream_error", reason: "", outcome: "retried" }]);
  assert.deepEqual(lines, ["09:07 Uhr · Fehler des Sprachdienstes · neu versucht", "09:06 Uhr · Limit der natürlichen Stimme erreicht · Wiedergabe angehalten", "09:05 Uhr · Fenster oder Tab war verborgen · Wiedergabe angehalten"]);
});
test("unbekannter Grund wird genannt statt verschwiegen; leeres Protokoll gibt nichts", () => {
  assert.match(voiceLogLines([{ at, code: "neu_code", reason: "", outcome: "halted" }])[0], /unbekannter Grund \(neu_code\)/);
  assert.deepEqual(voiceLogLines([]), []);
  assert.deepEqual(voiceLogLines(null), []);
});
