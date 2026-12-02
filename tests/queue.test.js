import test from "node:test";
import assert from "node:assert/strict";
import { effectiveStatus, queueLabel, STALE_MS } from "../src/queue.js";

const now = new Date("2026-11-28T11:00:00Z"); // 12:00 Zürich
const ago = (h) => new Date(now.getTime() - h * 3600000).toISOString();
test("working seit 1 h → open; seit 30 min → working", () => {
  assert.equal(STALE_MS, 45 * 60000); // 1.12.2026: ein abgebrochener Lauf (Nutzungslimit) blockierte den Eintrag sonst 6 Stunden
  assert.equal(effectiveStatus({ status: "working", startedAt: ago(1) }, now), "open");
  assert.equal(effectiveStatus({ status: "working", startedAt: ago(0.5) }, now), "working");
  assert.equal(effectiveStatus({ status: "working" }, now), "open");
});
test("done, error, open bleiben; Unbekanntes gilt als open", () => {
  assert.equal(effectiveStatus({ status: "done" }, now), "done");
  assert.equal(effectiveStatus({ status: "error" }, now), "error");
  assert.equal(effectiveStatus({ status: "open" }, now), "open");
  assert.equal(effectiveStatus({ status: "???" }, now), "open");
});
test("queueLabel für open nennt bei automatischen Läufen die nächste Laufzeit", () => {
  assert.equal(queueLabel({ status: "open", type: "url" }, now, true), "Wartet – nächster Lauf kurz nach 13:00");
});
test("queueLabel für working, done und error", () => {
  assert.equal(queueLabel({ status: "working", startedAt: ago(0.1) }, now), "In Arbeit");
  assert.equal(queueLabel({ status: "done" }, now), "Fertig");
  assert.equal(queueLabel({ status: "error", error: "Seite nicht erreichbar <404>" }, now), "Fehler: Seite nicht erreichbar <404>");
  assert.equal(queueLabel({ status: "error" }, now), "Fehler: unbekannt");
});

test("queueLabel: ein Auftrag aus der Lektion (first) wartet nicht auf den nächsten Lauf", () => {
  assert.equal(queueLabel({ status: "open", type: "research", first: true }, now), "Als Nächstes an der Reihe");
});

test("Englisch: Zeile der Warteschlange mit Vorrang ist übersetzt (Prüfer W1)", async () => {
  const { EN_PATTERNS } = await import("../src/i18n-en.js");
  const t = "FSLogix – Als Nächstes an der Reihe";
  const hit = EN_PATTERNS.map(([re, to]) => (re.test(t) ? t.replace(re, to) : null)).find(Boolean);
  assert.equal(hit, "FSLogix – Next in line");
});

test("startedAt in der Zukunft (falsche Uhr des Tasks) sperrt nicht: gilt als offen", () => {
  assert.equal(effectiveStatus({ status: "working", startedAt: ago(-2) }, now), "open");
  assert.equal(effectiveStatus({ status: "working", startedAt: ago(-0.05) }, now), "working", "wenige Minuten Abweichung sind normal");
});
