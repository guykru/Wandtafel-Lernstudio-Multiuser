// Kopf einer geprüften Unterlage: «Keine veraltete Stelle gefunden» und «N Stellen veraltet» sehen aus wie die übrigen Abzeichen
// (Fehlerbild Guy 3.12.2026: dicker, eckiger, weiss gestrichelter Kasten). Ursache: Die Elemente stehen in .outdated-wrap,
// die Abzeichen-Regeln galten nur für direkte Kinder von .lesson-info.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bootDoc, docLesson } from "./verify-helpers.js";

const CSS = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const SRC = [{ title: "Hostpools", url: "https://learn.microsoft.com/avd/host-pool", kind: "vendor", check: true }];
const OUT = [{ step: 2, find: "Host Pool", now: "Hostpool", note: "Neu.", element: "b", url: SRC[0].url }];
const PILL = ["font-size", "line-height", "border-radius", "padding-top", "padding-right", "padding-bottom", "padding-left", "display", "align-items", "margin-top"];

async function styled(lesson) {
  const r = await bootDoc(lesson);
  const st = r.win.document.createElement("style"); st.textContent = CSS; r.win.document.head.appendChild(st);
  return { ...r, cs: (el) => r.win.getComputedStyle(el) };
}
const pillOf = ($) => $(".lesson-meta > .badge"); // seit «weitere Teile» 2 (7.12.2026): Stand und Umfang sind Text, Abzeichen sind die Etiketten der Angaben-Zeile

test("«Keine veraltete Stelle gefunden» hat den Stil der übrigen Abzeichen, mit dünnem durchgezogenem Rand und Häkchen", async () => {
  const { $, cs } = await styled(docLesson({ verifiedAt: "2026-12-03", verifyTerms: ["AVD"], outdated: [], sources: SRC }));
  const none = $("#outdated-none"), ref = pillOf($);
  assert.ok(ref, "ein anderes Abzeichen im Kopf");
  for (const p of PILL) assert.equal(cs(none).getPropertyValue(p), cs(ref).getPropertyValue(p), p);
  assert.equal(cs(none).getPropertyValue("color"), cs(ref).getPropertyValue("color"), "Farbe var(--chalk-dim)");
  // jsdom zerlegt «border» mit var() nicht; den Rand misst Chrome. Hier: keine Regel macht ihn gestrichelt oder dicker.
  for (const r of CSS.split("}").filter((r) => r.includes("#outdated-none"))) assert.doesNotMatch(r, /border/, r);
  assert.match(CSS, /\.lesson-info > \.outdated-wrap > \.pill[,\s]/, "die Abzeichen-Regel gilt auch in .outdated-wrap");
  const tick = none.querySelector('[aria-hidden="true"]');
  assert.equal(tick?.textContent, "✓");
  assert.equal(none.textContent.replace("✓", "").trim(), "Keine veraltete Stelle gefunden");
});

test("«N Stellen veraltet» ist geschlossen ein Abzeichen (Warnfarbe, gestrichelt wie im Mockup), kein eckiger Kasten", async () => {
  const { $, cs } = await styled(docLesson({ verifiedAt: "2026-12-03", verifyTerms: ["AVD"], outdated: OUT, sources: SRC }));
  const det = $("#outdated"), sum = det.querySelector("summary"), ref = pillOf($);
  for (const p of ["font-size", "line-height", "border-radius", "padding-top", "padding-left", "display"]) assert.equal(cs(sum).getPropertyValue(p), cs(ref).getPropertyValue(p), p);
  assert.equal(cs(sum).getPropertyValue("color"), "var(--outdated)");
  assert.match(CSS, /\.outdated-wrap > details\.outdated-list > summary[^{]*\{[^}]*border: 1px dashed var\(--outdated\)/);
  assert.equal(cs(det).getPropertyValue("border-top-style") || "none", "none", "kein Rahmen um die geschlossene Liste");
  det.open = true;
  assert.equal(cs(det).getPropertyValue("flex-basis"), "100%", "offen: ganze Breite wie die anderen Aufklapper");
});

test("Schmale Fenster: Abzeichen in .outdated-wrap schrumpfen nicht (Kopf in einer Zeile zum Schieben; gemessen 449 px hoch bei 390 px)", () => {
  assert.match(CSS, /\.lesson-info > \*, \.lesson-info > \.outdated-wrap > \* \{ flex: none; \}/);
});

test("Keine Bewegung an den Kopf-Abzeichen", () => {
  const rules = CSS.split("}").filter((r) => /outdated-none|outdated-list|outdated-wrap/.test(r));
  assert.ok(rules.length);
  for (const r of rules) assert.doesNotMatch(r, /animation|transition/, r);
});
