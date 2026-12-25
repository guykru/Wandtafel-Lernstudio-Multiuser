// Quellen und Aktualität (30.11.2026, Wunsch Guy): nur vertrauenswürdige Quellen, immer der neueste Stand; der Task beurteilt selbst.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson } from "../src/schema.js";
import { sourcesPart, sourceMeta } from "../src/lesson-links.js";
import { makeDom } from "./dom.js";
import { sampleLesson } from "./helpers.js";
import { EN } from "../src/i18n-en.js";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");

test("Task-Text: Regeln für Quellen – Hersteller, Wissenschaft, renommierte Fachblogs (selbst beurteilt), keine Foren", () => {
  assert.match(prompt, /Quellen und Aktualität/);
  assert.match(prompt, /Hersteller/);
  assert.match(prompt, /wissenschaftlich/);
  assert.match(prompt, /begutachtet/);
  assert.match(prompt, /renommierte Fachblogs/);
  assert.match(prompt, /beurteilst du selbst/);
  assert.match(prompt, /Foren/);
});
test("Task-Text: neuester Stand – Datum prüfen, neuere Quelle gilt, Widersprüche nennen, veraltete nicht verwenden", () => {
  assert.match(prompt, /neueste/);
  assert.match(prompt, /Widerspr/);
  assert.match(prompt, /12 Monate/);
});
test("Task-Text: jede Quelle mit Datum und Art (vendor, science, expert), auch im Prüfergebnis", () => {
  assert.match(prompt, /"sources": Liste aus \{ "title", "url", "date", "kind", "supports" \}/); // "supports" seit «Mehr Quellen» (4.12.2026)
  assert.match(prompt, /"sources": \[ \{ "title", "url", "date", "kind", "supports" \} \]/);
  assert.match(prompt, /"vendor"/); assert.match(prompt, /"science"/); assert.match(prompt, /"expert"/);
});

test("Lektion: Datum und Art einer Quelle bleiben erhalten, Unsinn fällt weg", () => {
  const l = sampleLesson(); l.status = "researched";
  l.sources = [
    { title: "A", url: "https://learn.microsoft.com/a", date: "2026-10-14", kind: "vendor" },
    { title: "B", url: "https://example.org/b", date: "2026-03", kind: "science" },
    { title: "C", url: "https://example.org/c", date: "gestern", kind: "blog" }
  ];
  const v = validateLesson(l).lesson;
  assert.deepEqual(v.sources.map((s) => [s.date, s.kind]), [["2026-10-14", "vendor"], ["2026-03", "science"], ["", ""]]);
});

const h = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else el.setAttribute(k, v); }
  for (const c of kids) if (c) el.appendChild(c); return el; };

test("Quellenliste zeigt Art und Datum; bei einem Cloud-Thema ist eine Quelle älter als 12 Monate als «älter als 12 Monate» markiert", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-24T09:00:00Z") }); // sonst rot, sobald die Quelle vom 14.10.2026 selbst älter ist
  const w = makeDom(); const box = sourcesPart(h(w.document), [
    { title: "Learn", url: "https://learn.microsoft.com/x", date: "2026-10-14", kind: "vendor" },
    { title: "Alt", url: "https://blog.example/y", date: "2024-05-02", kind: "expert" }
  ], { cloud: true, asOf: "2026-11-30" });
  const items = [...box.querySelectorAll("li")].map((li) => li.textContent);
  assert.match(items[0], /Hersteller · 14\.10\.2026/);
  assert.doesNotMatch(items[0], /älter als 12 Monate/);
  assert.match(items[1], /Fachblog · 02\.05\.2024 · älter als 12 Monate/);
});
test("sourceMeta: ohne Datum und Art kein Zusatz; ohne Cloud-Thema keine Markierung", () => {
  assert.equal(sourceMeta({}, {}), "");
  assert.equal(sourceMeta({ kind: "science", date: "2020-01" }, { cloud: false, asOf: "2026-11-30" }), "Wissenschaft · 01/2020");
});
test("neue Texte sind übersetzt", () => {
  for (const t of ["Hersteller", "Wissenschaft", "Fachblog", "evtl. veraltet"]) assert.ok(EN.has(t), t);
});

// Nachprüfung
test("Task-Text: ohne vertrauenswürdige Quelle trotzdem eine Lektion, aber gekennzeichnet (Entscheid Guy); einzelne Aussagen ohne Beleg fallen weg", () => {
  assert.match(prompt, /"unverified": true/);
  assert.match(prompt, /"status": "quick"/);
  assert.match(prompt, /lass die Aussage weg/);
  assert.match(prompt, /Mindestzahlen .* gelten dann nicht/);
  assert.doesNotMatch(prompt, /schreibe keine Lektion und kein Ergebnis/);
});
test("Lektion: «unverified» bleibt nur als true erhalten", () => {
  const l = sampleLesson();
  assert.equal(validateLesson({ ...l, unverified: true }).lesson.unverified, true);
  assert.equal(validateLesson({ ...l, unverified: "ja" }).lesson.unverified, undefined);
  assert.equal("unverified" in validateLesson(l).lesson, false);
});
test("Task-Text: Hersteller im weiten Sinn (Open Source, Normen, Behörden), Medien nur für aktuelle Ereignisse, kein Wikipedia als Beleg", () => {
  assert.match(prompt, /Open-Source-Projekte/); assert.match(prompt, /Normungsgremien/); assert.match(prompt, /zuständige Behörde/);
  assert.match(prompt, /anerkannte Redaktionen/); assert.match(prompt, /Wikipedia/);
});
test("Task-Text: Herstellerseiten ohne Datum erlaubt, Datum nie schätzen, Hersteller-Foren nur als offizielle Auskunft, watch sind keine Belege, url ohne kind", () => {
  assert.match(prompt, /Herstellerseiten ohne sichtbares Datum sind erlaubt/);
  assert.match(prompt, /schätze nie/);
  assert.match(prompt, /auch dann nicht, wenn der Hersteller sie betreibt/);
  assert.match(prompt, /keine Belege/);
  assert.match(prompt, /"kind" leer/);
  assert.doesNotMatch(prompt, /Bevorzuge aktuelle Primärquellen/);
  assert.doesNotMatch(prompt, /Troubleshooting-Artikel/);
});
test("Schema: unmögliche und künftige Daten fallen weg, Zeitstempel und Jahreszahl werden angenommen", () => {
  const l = sampleLesson(); l.status = "researched"; l.asOf = "2026-11-30";
  l.sources = ["2026-13-45", "2026-00", "0000", "2031-05-01", 2026, "2026-11-30T10:00:00Z"].map((d, k) => ({ title: "t" + k, url: "https://e.org/" + k, date: d }));
  assert.deepEqual(validateLesson(l).lesson.sources.map((x) => x.date), ["", "", "", "", "2026", "2026-11-30"]);
});
test("«evtl. veraltet»: Grenzfälle festgehalten; nach einer Teil-Aktualisierung zählt deren Datum", () => {
  const o = { cloud: true, today: "2026-11-30" }; // seit Prüfung 10 gemessen an heute, nicht am Stand der Lektion
  assert.doesNotMatch(sourceMeta({ date: "2025-11-30" }, o), /älter als 12 Monate/); // genau 12 Monate: noch nicht (seit 5.12.2026 auf den Tag genau)
  assert.match(sourceMeta({ date: "2025-11-01" }, o), /älter als 12 Monate/);
  assert.match(sourceMeta({ date: "2025-10-31" }, o), /älter als 12 Monate/);
  assert.doesNotMatch(sourceMeta({ date: "2026" }, o), /älter als 12 Monate/);        // nur Jahr: zählt als Januar
  assert.match(sourceMeta({ date: "2025" }, o), /älter als 12 Monate/);
});
