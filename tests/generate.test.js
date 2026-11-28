import test from "node:test";
import assert from "node:assert/strict";
import { buildLessonPrompt, generateQuick, buildAnswerPrompt, generateTips } from "../src/generate.js";
import { fakeSample } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const args = { topic: "Azure Virtual Desktop", profile: "Citrix-/FSLogix-Admin", today: "2026-11-28" };
const good = () => JSON.stringify(sampleLesson());

test("ein Aufruf bei gültigem JSON; Metadaten werden gesetzt", async () => {
  const sample = fakeSample([good()]);
  const { lesson, problems } = await generateQuick(sample, args);
  assert.equal(sample.calls.length, 1);
  assert.equal(problems.length, 0);
  assert.equal(lesson.status, "quick"); assert.equal(lesson.sourceType, "claude");
  assert.equal(lesson.asOf, "2026-11-28"); assert.equal(lesson.usedProfile, true);
  assert.equal(lesson.id, ""); assert.deepEqual(lesson.sources, []);
  assert.equal(sample.calls[0].opts.cache, false);
});
test("mit sourceText ist sourceType 'document'; ohne Profil usedProfile false", async () => {
  const { lesson } = await generateQuick(fakeSample([good()]), { topic: "Handbuch", sourceText: "Inhalt", today: "2026-11-28" });
  assert.equal(lesson.sourceType, "document"); assert.equal(lesson.usedProfile, false);
});
test("truncated → genau 3 Aufrufe, Ergebnis hat alle Schritte", async () => {
  const full = sampleLesson();
  const part1 = JSON.stringify({ title: full.title, topic: full.topic, cloud: true, outline: ["1", "2", "3", "4", "5"], steps: full.steps.slice(0, 4) });
  const part2 = JSON.stringify({ steps: full.steps.slice(4), terms: full.terms, cards: full.cards });
  const sample = fakeSample([{ text: good().slice(0, 300), truncated: true }, part1, part2]);
  const { lesson } = await generateQuick(sample, args);
  assert.equal(sample.calls.length, 3);
  assert.equal(lesson.steps.length, 5);
  assert.equal(lesson.terms.length, 1); assert.equal(lesson.cards.length, 1);
  assert.equal(lesson.title, "Azure Virtual Desktop");
});
test("dreimal Müll → 3 Aufrufe, dann Fehler 'failed' statt einer leeren Lektion", async () => {
  const sample = fakeSample(["Müll", "noch mehr Müll", "{", "nie"]);
  await assert.rejects(generateQuick(sample, args), { code: "failed" });
  assert.equal(sample.calls.length, 3);
});
test("zweiter Teil kaputt → Schritte aus Teil 1 bleiben erhalten", async () => {
  const full = sampleLesson();
  const part1 = JSON.stringify({ title: full.title, steps: full.steps.slice(0, 4) });
  const { lesson } = await generateQuick(fakeSample(["Müll", part1, "Müll"]), args);
  assert.equal(lesson.steps.length, 4);
});
test("sample null → Fehler code 'no_sample'", async () => {
  await assert.rejects(generateQuick(null, args), { code: "no_sample" });
});
test("rate_limited und not_granted werden durchgereicht, kein Wiederholen", async () => {
  const s1 = fakeSample([{ throw: "rate_limited" }, good()]);
  await assert.rejects(generateQuick(s1, args), { code: "rate_limited" });
  assert.equal(s1.calls.length, 1);
  await assert.rejects(generateQuick(fakeSample([{ throw: "not_granted" }]), args), { code: "not_granted" });
});
test("unbekannter Fehler wird 'failed'", async () => {
  await assert.rejects(generateQuick(fakeSample([{ throw: "weird" }]), args), { code: "failed" });
});
test("leeres Thema → Fehler 'empty'", async () => {
  await assert.rejects(generateQuick(fakeSample([good()]), { topic: "  ", today: "2026-11-28" }), { code: "empty" });
});
test("Prompt ohne Profil enthält keinen Citrix-Vergleich; mit Profil schon", () => {
  assert.doesNotMatch(buildLessonPrompt({ topic: "Italienisch", today: "2026-11-28" }), /Citrix/);
  const p = buildLessonPrompt(args);
  assert.match(p, /Citrix-\/FSLogix-Admin/); assert.match(p, /Vergleich/);
});
test("Prompt nennt Thema, Datum, Format und Regeln; kein ß", () => {
  const p = buildLessonPrompt({ ...args, parentTitle: "AVD Überblick", sourceText: "Quelle <b>" });
  for (const needle of ["Azure Virtual Desktop", "2026-11-28", "schemaVersion", "toggle", "window", "5 bis 8", "AVD Überblick", "Quelle <b>", "\"language\""]) assert.ok(p.includes(needle), needle);
  assert.equal(p.replace("Quelle <b>", "").includes("ß"), false);
});
test("Antwort-Prompt enthält Frage, Schritt und Begrenzung", () => {
  const p = buildAnswerPrompt({ lesson: sampleLesson(), stepIndex: 1, question: "Was ist ein Host Pool?", profile: "" });
  assert.ok(p.includes("Was ist ein Host Pool?")); assert.ok(p.includes("Schritt 2")); assert.match(p, /höchstens 4 Sätze/);
});
test("title-Vorgabe gewinnt gegen den Titel aus der Antwort", async () => {
  const { lesson } = await generateQuick(fakeSample([good()]), { ...args, topic: "Scaling Plan", title: "Scaling Plan" });
  assert.equal(lesson.title, "Scaling Plan");
});
test("Prompt erklärt die Symbole und nennt die erlaubten Namen", () => {
  const p = buildLessonPrompt(args);
  for (const needle of ['"icon"', "server", "cloud", "database", '"type": "icon"']) assert.ok(p.includes(needle), needle);
});
test("Prompt verlangt Tipps zum Weiterlernen", () => {
  assert.ok(buildLessonPrompt(args).includes('"next"'));
});
test("geteilte Erzeugung übernimmt next aus dem zweiten Teil", async () => {
  const full = sampleLesson();
  const part1 = JSON.stringify({ title: full.title, steps: full.steps.slice(0, 4) });
  const part2 = JSON.stringify({ steps: full.steps.slice(4), terms: full.terms, cards: full.cards, next: [{ topic: "Windows 365", why: "w" }] });
  const { lesson } = await generateQuick(fakeSample(["Müll", part1, part2]), args);
  assert.deepEqual(lesson.next, [{ topic: "Windows 365", why: "w" }]);
});
test("generateTips liefert Tipps ohne bereits vorhandene Themen", async () => {
  const sample = fakeSample([JSON.stringify({ tips: [{ topic: "Windows 365", why: "Cloud-PC statt Host Pool" }, { topic: "azure virtual desktop", why: "x" }, { topic: "", why: "y" }, { topic: "Intune", why: "z" }] })]);
  const tips = await generateTips(sample, { titles: ["Azure Virtual Desktop", "Scaling Plan"], profile: "Citrix-/FSLogix-Admin" });
  assert.deepEqual(tips.map((t) => t.topic), ["Windows 365", "Intune"]);
  assert.ok(sample.calls[0].input.includes("Scaling Plan"));
  assert.ok(sample.calls[0].input.includes("Citrix-/FSLogix-Admin"));
});
test("generateTips: ohne sample 'no_sample', unbrauchbare Antwort 'failed'", async () => {
  await assert.rejects(generateTips(null, { titles: [] }), { code: "no_sample" });
  await assert.rejects(generateTips(fakeSample(["kein json"]), { titles: ["A"] }), { code: "failed" });
});
