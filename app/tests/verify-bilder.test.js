// Eigene Unterlagen mit Bildschritten oder Abzweigungen prüfen (Entscheid Guy, 3.12.2026):
// geprüft werden nur «prüfbare» Schritte (ohne "image", ohne "branch"); "step" bleibt der Index in lesson.steps ab 1.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanOutdated, canVerify, buildTermsPrompt } from "../src/verify.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { bootDoc, docLesson } from "./verify-helpers.js";

const doc = () => ({ ...sampleLesson(), sourceType: "document" });
const SRC = [{ title: "Entra", url: "https://learn.microsoft.com/entra" }];
const entry = (o = {}) => ({ step: 2, find: "Host Pool", now: "Hostpool", note: "Heisst heute anders.", url: "https://learn.microsoft.com/entra", ...o });
const IMG = { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen", next: false }] };
const imgStep = (t = "Bild") => ({ title: t, image: IMG, lines: [{ text: "Bildtext Geheimwort", language: "de", reveal: ["s1"] }] });
const brStep = (t = "Abzweigung") => ({ ...sampleLesson().steps[0], title: t, branch: { question: "Warum?" }, lines: [{ text: "Nebenbei Zweigwort Host Pool.", language: "de", reveal: ["a"] }] });

test("canVerify: Unterlage mit Bildschritt und Textschritten → true", () => {
  const l = doc(); l.steps[1] = imgStep();
  assert.equal(canVerify(l), true);
});
test("canVerify: Unterlage mit Abzweigung und Textschritten → true", () => {
  const l = doc(); l.steps.splice(2, 0, brStep());
  assert.equal(canVerify(l), true);
});
test("canVerify: nur Bildschritte → false; nur Bildschritte und Abzweigungen → false", () => {
  assert.equal(canVerify({ ...doc(), steps: [imgStep("A"), imgStep("B")] }), false);
  assert.equal(canVerify({ ...doc(), steps: [imgStep("A"), brStep()] }), false);
});
test("canVerify: prüfbarer Schritt ohne gesprochenen Text zählt nicht", () => {
  const l = { ...doc(), steps: [imgStep(), { ...sampleLesson().steps[0], lines: [{ text: "  ", language: "de", reveal: [] }] }] };
  assert.equal(canVerify(l), false);
});
test("canVerify: Themen-Lektion und Website unverändert", () => {
  assert.equal(canVerify(sampleLesson()), false);
  const w = { ...doc(), sourceType: "website" };
  assert.equal(canVerify(w), false);
  const img = sampleLesson(); img.steps[1] = imgStep();
  assert.equal(canVerify(img), false);
});

test("cleanOutdated: Eintrag auf Bildschritt oder Abzweigung fällt weg, Textschritt dahinter bleibt mit seinem Index", () => {
  const l = doc(); l.steps[1] = { ...imgStep(), lines: [{ text: "Er landet im Host Pool.", language: "de", reveal: ["s1"] }] };
  l.steps.splice(3, 0, brStep()); // Index 4 (ab 1) ist die Abzweigung, Index 5 ein Textschritt
  const out = cleanOutdated([entry({ step: 2 }), entry({ step: 4 }), entry({ step: 5 }), entry({ step: 3 })], l, SRC);
  assert.deepEqual(out.map((x) => x.step), [5, 3]);
});

test("Vorschläge für Suchbegriffe nur aus prüfbaren Schritten", () => {
  const l = doc(); l.steps[1] = imgStep("Bildtitel"); l.steps.splice(3, 0, brStep("Zweigtitel"));
  const p = buildTermsPrompt(l);
  assert.doesNotMatch(p, /Geheimwort|Bildtitel|Zweigwort|Zweigtitel/);
  assert.match(p, /Schritt 1: Der Benutzer meldet sich an\./);
  assert.match(p, /Schritt 5:/);
});

test("Task-Text: verify prüft nur Schritte ohne \"image\" und ohne \"branch\"; step ist der Index in \"steps\" ab 1", () => {
  for (const f of ["task/queue-prompt.md"]) {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    const v = s.slice(s.indexOf('- "verify":'), s.indexOf("4. Ausser bei"));
    assert.match(v, /nur die Schritte ohne "image" und ohne "branch"/);
    assert.match(v, /"step": Index des Schritts in "steps" ab 1 \(Bild- und Abzweigungsschritte mitgezählt; der erste Eintrag von "steps" ist 1\)/);
    assert.doesNotMatch(v, /Nummer des Schritts ab 1/);
  }
});

test("App: Unterlage mit Bildschritt zeigt «Gründlich recherchieren» und startet die Prüfung", async () => {
  const l = docLesson(); l.steps[1] = imgStep("Portal");
  const { db, $ } = await bootDoc(l);
  const b = $('[data-act="research"]');
  assert.equal(b.hidden, false); assert.equal(b.textContent, "Gründlich recherchieren");
  b.click(); await waitFor(() => [...db.data.keys()].some((k) => k.startsWith("queue/")));
});
test("App: geprüfte Unterlage mit Abzweigung zeigt «Aktualisieren»", async () => {
  const l = docLesson({ verifiedAt: "2026-12-01", verifyTerms: ["Host Pool"], outdated: [] }); l.steps.splice(2, 0, brStep());
  const { $ } = await bootDoc(l);
  assert.equal($('[data-act="research"]').hidden, false);
  assert.equal($('[data-act="research"]').textContent, "Aktualisieren");
});
test("App: Unterlage nur mit Bildschritten zeigt keinen Knopf", async () => {
  const { $ } = await bootDoc(docLesson({ steps: [imgStep("A"), imgStep("B")] }));
  assert.equal($('[data-act="research"]').hidden, true);
});
