import test from "node:test";
import assert from "node:assert/strict";
import { MESSAGES, messageOf, formatDate } from "../src/messages.js";

test("messageOf: bekannter Code hat einen festen Satz; Eingabefehler bringen ihren eigenen mit; alles andere ist allgemein", () => {
  assert.equal(messageOf({ code: "no_db" }), MESSAGES.no_db);
  assert.equal(messageOf({ code: "bad_pdf", message: "Dieses PDF konnte nicht gelesen werden." }), "Dieses PDF konnte nicht gelesen werden.");
  assert.equal(messageOf({ code: "no_pdfjs", message: "Bibliothek fehlt." }), "Bibliothek fehlt.");
  for (const e of [{ code: "geheim", message: "interner Text" }, { code: "bad_pdf" }, new Error("x"), null, undefined])
    assert.equal(messageOf(e), "Das hat nicht geklappt. Versuch es nochmals.");
});
test("formatDate: JJJJ-MM-TT wird TT.MM.JJJJ, alles andere «unbekannt»", () => {
  assert.equal(formatDate("2026-11-30"), "30.11.2026");
  for (const x of ["30.11.2026", "", null, undefined, "2026-11-30T10:00"]) assert.equal(formatDate(x), "unbekannt");
});
