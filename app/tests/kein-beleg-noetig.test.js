// «braucht keinen Beleg» (Entscheid Guy, 14.12.2026): Schritte einer eigenen Unterlage ohne prüfbare Sachaussage
// (Überblick, Zusammenfassung, eigene Entscheide der Firma) meldet der Task in "noClaim"; sie zählen nicht als «nicht geprüft».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson, coverage } from "../src/schema.js";
import { cleanNoClaim, moveSteps } from "../src/verify.js";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { bootDoc, docLesson } from "./verify-helpers.js";

const SRC = (supports) => [{ title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", check: true, supports }];
const doc = (o = {}) => validateLesson({ ...sampleLesson(), id: "l1", sourceType: "document", verifiedAt: "2026-12-04", ...o }).lesson;

test("Schema: noClaim bleibt als Liste gültiger Schrittnummern, leer fällt weg; wandert mit weggefallenen Schritten", () => {
  const n = sampleLesson().steps.length;
  assert.deepEqual(doc({ noClaim: [n, 1, 1, 0, 99, "2"] }).noClaim, [1, n]);
  assert.equal("noClaim" in doc({ noClaim: [] }), false);
  assert.equal("noClaim" in doc(), false);
  const steps = sampleLesson().steps; const broken = [steps[0], null, ...steps.slice(1)]; // ein kaputter Schritt fällt beim Einlesen weg
  assert.deepEqual(doc({ steps: broken, noClaim: [3] }).noClaim, [2]);
  assert.deepEqual(moveSteps([1, 3], (i) => (i === 0 ? 0 : i === 2 ? 3 : null)), [1, 4]);
});

test("Abdeckung: Schritte ohne Sachaussage zählen bei einer Unterlage nicht mit und stehen in free; belegt eine Quelle sie doch, zählen sie normal", () => {
  const l = doc({ sources: SRC([1, 2, 3]), noClaim: [4, 5] });
  const c = coverage(l);
  assert.deepEqual(c.open, []); assert.deepEqual(c.free, [3, 4]); assert.equal(c.n, 3); assert.equal(c.m, 3);
  const both = coverage(doc({ sources: SRC([1, 2, 3, 4]), noClaim: [4, 5] }));
  assert.deepEqual(both.free, [4]); assert.equal(both.m, 4);
  const research = coverage(validateLesson({ ...sampleLesson(), sourceType: "research", status: "researched", sources: [{ title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] }], noClaim: [2] }).lesson);
  assert.equal(research.free, undefined, "nur bei eigenen Unterlagen");
});

test("cleanNoClaim: nur prüfbare Schritte ohne veraltete Stelle", () => {
  const l = { steps: [{ title: "a" }, { title: "b", image: { assetId: "x" } }, { title: "c", branch: { question: "q" } }, { title: "d" }] };
  assert.deepEqual(cleanNoClaim([4, 2, 3, 1, 1, 9, "1"], l, [{ step: 1 }]), [4]);
  assert.deepEqual(cleanNoClaim("x", l), []);
});

test("Übernahme: verify schreibt noClaim an die Lektion (bereinigt) und ersetzt eine frühere Liste", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-12-14T11:00:00Z") });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "document", noClaim: [2] });
  db.data.set("queue/q1", { id: "q1", type: "verify", lessonId: "l1", terms: [], status: "done",
    result: { checkedAt: "2026-12-14", outdated: [], issues: [], requirements: [], pitfalls: [], noClaim: [1, 5, 77], sources: [{ title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [2] }] } });
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  assert.deepEqual(db.data.get("lessons/l1").noClaim, [1, 5]);
});

test("Anzeige: «braucht keinen Beleg» statt «nicht geprüft», einzeln mit Sprung; Englisch übersetzt", async () => {
  const lesson = docLesson({ verifiedAt: "2026-12-04", outdated: [], sources: SRC([1, 2, 3]), noClaim: [5] });
  lesson.steps = lesson.steps.map((s, i) => ({ ...s, title: `Teil ${i + 1}` }));
  const { $, $$ } = await bootDoc(lesson);
  assert.equal($("#unchecked summary").textContent, "Keine veraltete Stelle gefunden · 1 Schritt nicht geprüft · 1 Schritt braucht keinen Beleg");
  assert.deepEqual($$('#unchecked [data-act="unchecked-go"]').map((b) => b.textContent), ["Schritt 4 (Teil 4): nicht geprüft", "Schritt 5 (Teil 5): braucht keinen Beleg"]);
  assert.ok($("#unchecked .unchecked-free"));
  for (const t of ["1 Schritt braucht keinen Beleg", "3 Schritte brauchen keinen Beleg", ": braucht keinen Beleg", $("#unchecked .unchecked-free").textContent]) assert.ok(lookup(EN, EN_PATTERNS, t), t);
});

test("Anzeige: nur Schritte ohne Sachaussage offen → kein «nicht geprüft», keine Erklärung dazu", async () => {
  const { $ } = await bootDoc(docLesson({ verifiedAt: "2026-12-04", outdated: [], sources: SRC([1, 2, 3]), noClaim: [4, 5] }));
  assert.equal($("#unchecked summary").textContent, "Keine veraltete Stelle gefunden · 2 Schritte brauchen keinen Beleg");
  assert.equal($("#unchecked .unchecked-why"), null);
});

test("Task-Text: verify meldet Schritte ohne Sachaussage in noClaim, im Zweifel nicht; Grenze 64 KiB mit slug", () => {
  const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  const v = md.split("\n").find((l) => l.startsWith('- "verify":'));
  assert.match(v, /keine Sachaussage, die eine Quelle belegen könnte \(Überblick, Zusammenfassung, eigene Entscheide oder Pläne der Firma\), nenne ihn in "result" in "noClaim" \(Liste der Indizes ab 1 wie bei "step"\); im Zweifel nicht\./);
  assert.ok(Buffer.byteLength(md.replace("<SLUG-DEINER-APP>", "3f8ccbf5-6b8b-4b33-9ed9-f66226036b07")) < 65536);
});
