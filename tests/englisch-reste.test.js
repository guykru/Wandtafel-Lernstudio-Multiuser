// Englisch vollständig (6.12.2026): Tipps, Probehören und Ersatz-Lektion folgen der gewählten Sprache.
import test from "node:test";
import assert from "node:assert/strict";
import { makeDom } from "./dom.js";
import { sampleLesson } from "./helpers.js";
import { cleanTips, validateLesson } from "../src/schema.js";
import { generateTips } from "../src/generate.js";
import { probeLine } from "../src/settings-view.js";

function tipsSetup(language, { lessons, tips }) {
  const win = makeDom("<!DOCTYPE html><body></body>"); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v); } e.append(...kids.filter((x) => x != null && x !== "")); return e; };
  const p = { laterBox: h("div"), laterList: h("div"), moreTips: h("button"), tipsBox: h("div"), tipsList: h("div"), tipsMsg: h("p"), topic: h("input") };
  doc.body.append(...Object.values(p));
  const ctx = { INCOMPLETE: "", messageOf: (e) => e.message, allLessons: () => lessons, clearMode: () => false, contentLanguage: () => language, getLater: () => [], h, changeLater: async () => {},
    keepLesson: async () => "x", lessonLength: () => "normal", openLesson: async () => {}, profile: () => "", safe: async (f, d) => d, sample: async () => ({ text: "{}" }), state: { tips, lessons, local: new Map() }, store: { ready: false }, today: () => "2026-12-06" };
  return { p, ctx };
}
const names = (p) => [...p.tipsList.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"));

test("Tipps: nur in der Sprache neuer Lektionen; deutsche Vorschläge erscheinen in Englisch nicht", async () => {
  const { createMapTips } = await import("../src/map-tips.js");
  const lessons = [{ ...sampleLesson(), id: "de1", language: "de", next: [{ topic: "Azure Files für FSLogix", why: "weil" }] },
    { ...sampleLesson(), id: "en1", language: "en", title: "AVD basics", topic: "AVD basics", next: [{ topic: "Scaling plans", why: "because" }] }];
  const tips = [{ topic: "Windows 365", why: "Cloud-PC" }, { topic: "Entra ID join", why: "sign-in", language: "en" }];
  const en = tipsSetup("en", { lessons, tips });
  createMapTips(en.ctx, () => en.p).refreshTips();
  assert.deepEqual(names(en.p), ["Lektion erstellen: Scaling plans", "Lektion erstellen: Entra ID join"]);
  const de = tipsSetup("de", { lessons, tips });
  createMapTips(de.ctx, () => de.p).refreshTips();
  assert.deepEqual(names(de.p), ["Lektion erstellen: Azure Files für FSLogix", "Lektion erstellen: Windows 365"]);
});

test("Tipps: Sprache bleibt beim Speichern und kommt von der Erzeugung", async () => {
  assert.deepEqual(cleanTips([{ topic: "A", why: "x", language: "en" }, { topic: "B", why: "y", language: "xx" }, { topic: "C" }]),
    [{ topic: "A", why: "x", language: "en" }, { topic: "B", why: "y" }, { topic: "C", why: "" }]);
  const sample = async () => ({ text: JSON.stringify({ tips: [{ topic: "Scaling plans", why: "because" }] }) });
  assert.deepEqual(await generateTips(sample, { titles: [], language: "en" }), [{ topic: "Scaling plans", why: "because", language: "en" }]);
  assert.deepEqual(await generateTips(sample, { titles: [], language: "de" }), [{ topic: "Scaling plans", why: "because", language: "de" }]);
});

test("Probehören der natürlichen Stimme in der Sprache neuer Lektionen", () => {
  assert.deepEqual(probeLine("de"), { text: "Der Host Pool verteilt die Sitzungen auf die Session Hosts.", language: "de" });
  assert.deepEqual(probeLine("en"), { text: "The host pool distributes the sessions across the session hosts.", language: "en" });
});

test("Ersatz-Lektion einer unbrauchbaren englischen Lektion ist englisch", () => {
  const en = validateLesson({ language: "en", title: "X", steps: [] }).lesson;
  assert.equal(en.steps[0].lines[0].language, "en");
  assert.match(en.steps[0].lines[0].text, /^This lesson could not be shown/);
  assert.equal(en.steps[0].title, "Note");
  const de = validateLesson({ title: "X", steps: [] }).lesson;
  assert.equal(de.steps[0].lines[0].language, "de");
  assert.equal(de.steps[0].title, "Hinweis");
});
