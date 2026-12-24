// Meldung Guy, 24.12.2026 (Lektion «Fusionskraftwerk», 40 Aussagen, 19 Quellen): «Machen diese zahlen sinn?» Drei Anzeigen widersprachen sich:
// Die Gegenprüfung nannte 33 von 39 bestätigt (eine bestätigte Aussage ohne «noch nicht erwiesen» im Satz fehlte ganz), Schritte mit geprüften
// Aussagen hiessen «Ohne geprüfte Aussage», und das Abzeichen trug den grünen Haken trotz nicht belegter Aussagen.
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson, coverage } from "../src/schema.js";
import { sourcesPart, crossText } from "../src/lesson-links.js";
import { researchedText, badgeClass, checkMark } from "../src/cross-live.js";
import { shareHtml } from "../src/share.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { makeDom } from "./dom.js";
import { sampleLesson } from "./helpers.js";

const D = "2026-12-24", U = "https://www.bag.admin.ch/k", MAP = new Map(EN), en = (t) => lookup(MAP, EN_PATTERNS, t);
const SRC = { title: "Amt", url: U, kind: "vendor", grade: "primary", authority: true, supports: [1] };
const claim = (text, more) => ({ text, cites: [{ url: U, quote: "Bis zu 400 mg am Tag.", firm: true }], checked: D, ...more });
const OK = claim("Das Amt nennt 400 mg."), NOHINT = claim("Kaffee macht lebhafte Träume.", { tentative: true });
const WEAK = claim("Das Amt nennt 900 mg.", { checked: undefined, cross: "weak", crossAt: D });
const NOHINT_WEAK = { ...WEAK, tentative: true }, NOHINT_OPEN = claim("Kaffee macht wache Träume.", { tentative: true, checked: undefined });
// claims je Schritt; ohne Angabe hat der Schritt keine Aussage
const lesson = (...perStep) => { const l = sampleLesson(), line = l.steps[0];
  return validateLesson({ ...l, id: "l1", language: "de", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [SRC],
    crossCheck: { at: D, checked: 9, confirmed: 9, weakened: 0, removed: 0 },
    steps: perStep.map((claims, i) => ({ ...line, title: `S${i + 1}`, ...(claims ? { claims } : {}) })) }).lesson; };
const doc = makeDom("<!DOCTYPE html><body></body>").document;
const h = (tag, a = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(a)) if (k === "text") n.textContent = v; else n.setAttribute(k, v);
  n.append(...kids.filter(Boolean)); return n; };
const box = (l) => sourcesPart(h, l.sources, { steps: l.steps, sourceType: l.sourceType, lesson: l });

test("Gegenprüfungszeile: jede geprüfte Aussage zählt, auch die bestätigte ohne «noch nicht erwiesen» im Satz", () => {
  const cov = coverage(lesson([OK, NOHINT, WEAK]));
  assert.deepEqual([cov.claims.ok, cov.claims.open], [1, 2], "die Stufe bleibt streng: ohne Hinweis nicht belegt");
  assert.deepEqual(cov.cross, { at: D, checked: 3, confirmed: 2, weakened: 1, removed: 0, wait: 0, noHint: 1 });
  assert.equal(crossText(cov.cross), "2 von 3 Aussagen an der Quelle bestätigt. 1 Aussage nicht bestätigt (bei der Aussage vermerkt). "
    + "1 bestätigte Aussage zählt als nicht belegt, weil «noch nicht erwiesen» im Satz fehlt.");
  assert.match(en(crossText(cov.cross)), /1 confirmed claim\(s\) count as not supported because “not yet proven” is missing from the sentence\.$/);
});
test("ohne Hinweis und ohne gültiges Urteil: nie als bestätigt gezählt", () => {
  assert.deepEqual(coverage(lesson([OK, NOHINT_WEAK, NOHINT_OPEN])).cross, { at: D, checked: 2, confirmed: 1, weakened: 1, removed: 0, wait: 1 });
  const future = claim("Kaffee macht lebhafte Träume.", { tentative: true, checked: "2026-12-25" }); // Datum nach der Gegenprüfung gilt nicht
  assert.equal(coverage(lesson([OK, future])).cross.confirmed, 1);
});
test("Schritte: «Mit nicht belegter Aussage» und «Ohne Aussage» getrennt, auch Englisch", () => {
  const rows = [...box(lesson([OK], [OK, WEAK], null)).querySelectorAll(".src-level-list.src-open")].map((p) => p.textContent);
  assert.deepEqual(rows, ["Mit nicht belegter Aussage: Schritt 2", "Ohne Aussage: Schritt 3"]);
  assert.deepEqual(rows.map(en), ["With an unsupported claim: step 2", "Without a claim: step 3"]);
});
test("Abzeichen, Karte und geteilte Datei: kein Haken, solange eine Aussage nicht belegt ist", () => {
  const bad = lesson([OK, NOHINT, WEAK]), good = lesson([OK]);
  assert.equal(researchedText(bad), "Recherchiert · 2 nicht belegt"); assert.equal(badgeClass(false, bad), "badge researched pending");
  assert.equal(checkMark(bad), "2 nicht belegt");
  assert.equal(researchedText(good), "Recherchiert"); assert.equal(badgeClass(false, good), "badge researched"); assert.equal(checkMark(good), "");
  assert.match(shareHtml({ lesson: bad }), /Recherchiert · 2 nicht belegt/);
  assert.equal(en("Recherchiert · 2 nicht belegt"), "Researched · 2 not supported");
  assert.equal(en("Kaffee – recherchiert · 2 nicht belegt"), "Kaffee – researched · 2 not supported");
  assert.equal(en("Recherchiert · {n} nicht belegt"), "Researched · {n} not supported");
});
test("Abzeichen und Kasten nennen dieselbe Zahl, auch bei einer übersetzten Lektion; alte Regel und Unterlage bleiben", () => {
  const l = { ...lesson([OK, claim("Coffee dreams are not yet proven.", { tentative: true })]), claimsLang: "en" };
  assert.equal(researchedText(l), "Recherchiert"); assert.match(box(l).textContent, /0 nicht belegt/);
  const bad = lesson([OK, WEAK]);
  assert.equal(researchedText({ ...bad, trust: undefined }), "Recherchiert");
  assert.equal(researchedText({ ...bad, sourceType: "document" }), "Recherchiert");
});
