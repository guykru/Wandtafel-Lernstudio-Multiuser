// Prüfung 6: Übersetzen gegen Antworten, wie ein echtes Modell sie liefern kann (leer, halb, verrutscht, zu lang).
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson } from "../src/schema.js";
import { translateLesson, lessonTexts, buildTranslatePrompt } from "../src/translate.js";

const lesson = (extra = {}) => validateLesson({
  id: "l1", title: "Azure Virtual Desktop", topic: "AVD", language: "de",
  steps: [
    { title: "Der Weg zum Desktop", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "Benutzer", sub: "Anmeldung" }, { type: "box", id: "b", col: 2, row: 0, label: "Host Pool" }] },
      lines: [{ text: "Der Benutzer meldet sich zuerst am Gateway an.", reveal: ["a"] }, { text: "Danach verbindet ihn der Broker mit einem freien Session Host.", reveal: ["b"] }, { text: "Das Profil wird beim Anmelden aus dem Speicher geladen." }, ...(extra.lines ?? [])] },
  ],
  cards: [{ front: "Was ist ein Host Pool genau?", back: "Eine Gruppe gleicher Session Hosts." }],
}).lesson;
const inputOf = (p) => JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>")));
const en = (t) => `EN<${t}>`;
const model = (builder, log = []) => Object.assign(async (p) => { log.push(p); return { text: builder(inputOf(p), log.length) }; }, { log });
const full = (o) => JSON.stringify({ t: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, en(v)])) });
const failed = (e) => e?.code === "failed";

test("P6 D12: leere Werte sind keine Übersetzung – die Lektion bleibt, nach einem zweiten Versuch scheitert es", async () => {
  const m = model((o) => JSON.stringify({ t: Object.fromEntries(Object.keys(o).map((k) => [k, ""])) }));
  await assert.rejects(translateLesson(m, lesson(), "en"), failed);
  assert.equal(m.log.length, 2);
  // ein leerer Wert unter sonst guten: der Teil wird wiederholt und gelingt dann
  const m2 = model((o, n) => { const t = JSON.parse(full(o)).t; if (n === 1) t["2"] = "  "; return JSON.stringify({ t }); });
  const r = await translateLesson(m2, lesson(), "en");
  assert.equal(m2.log.length, 2);
  assert.ok(lessonTexts(r.lesson, "en").every((s) => s.get().startsWith("EN<")));
});

test("P6 D12: ein Satz übersetzt, der Rest unverändert zurück – das gilt nicht als übersetzt", async () => {
  const lazy = (o) => { const long = Object.keys(o).find((k) => o[k].length >= 25); return JSON.stringify({ t: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === long ? en(v) : v])) }); };
  const m = model(lazy);
  await assert.rejects(translateLesson(m, lesson(), "en"), failed);
  assert.equal(m.log.length, 2);
  // Namen dürfen gleich bleiben: höchstens ein Drittel der längeren Texte unverändert geht durch
  const names = model((o) => JSON.stringify({ t: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /Broker/.test(v) ? v : en(v)])) }));
  const r = await translateLesson(names, lesson(), "en");
  assert.equal(r.lesson.language, "en"); assert.equal(names.log.length, 1);
});

test("P6 D14: die Listenform wird nicht mehr angenommen (eine verrutschte Liste fiele nicht auf)", async () => {
  const shifted = model((o) => { const v = Object.values(o).map(en); return JSON.stringify({ t: [...v.slice(1), v[0]] }); });
  await assert.rejects(translateLesson(shifted, lesson(), "en"), failed);
  const plain = model((o) => JSON.stringify(Object.values(o).map(en)));
  await assert.rejects(translateLesson(plain, lesson(), "en"), failed);
  // nach Nummern, auch ohne Hülle, in Zäunen und mit Sätzen drumherum
  const ok = model((o) => "Here is the translation:\n```json\n" + JSON.stringify(JSON.parse(full(o)).t) + "\n```\nDone.");
  assert.equal((await translateLesson(ok, lesson(), "en")).lesson.title, "EN<Azure Virtual Desktop>");
});

test("P6 D13: ein deutscher Satz mit Angabe «en» wird mitübersetzt; eine dritte Sprache bleibt; zurück geht es ohne Aufruf", async () => {
  const src = lesson({ lines: [{ text: "Der Host Pool ist eine Gruppe von Session Hosts und wird über das Gateway erreicht.", language: "en" }, { text: "Ciao a tutti, benvenuti.", language: "it" }] });
  const m = model(full);
  const r = await translateLesson(m, src, "en");
  const lines = r.lesson.steps[0].lines;
  assert.equal(lines[3].text, "EN<Der Host Pool ist eine Gruppe von Session Hosts und wird über das Gateway erreicht.>");
  assert.equal(lines[4].text, "Ciao a tutti, benvenuti."); assert.equal(lines[4].language, "it");
  // eine echt englische Zeile in einer deutschen Lektion: der Rückweg stellt alles ohne Aufruf wieder her
  const mixed = lesson({ lines: [{ text: "The quick brown fox jumps over the lazy dog every day.", language: "en" }] });
  const fwd = await translateLesson(model(full), mixed, "en");
  let called = 0;
  const back = await translateLesson(async () => { called++; return { text: "{}" }; }, fwd.lesson, "de", { original: { language: fwd.from, texts: fwd.texts, of: fwd.of } });
  assert.equal(called, 0); assert.equal(back.restored, true);
  assert.deepEqual(lessonTexts(back.lesson, "de").map((s) => s.get()), lessonTexts(mixed, "de").map((s) => s.get()));
});

test("P6 D15: Höchstlängen stehen im Auftrag; ein zu langer Wert für ein begrenztes Feld wird nicht still gekürzt", async () => {
  const src = () => validateLesson({ id: "l2", title: "Skalierung", language: "en", steps: [{ title: "Scale", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "Host" }] }, lines: [{ text: "The host is drained before it is switched off for the night.", reveal: ["a"], anim: { type: "state", el: "a", sub: "draining" } }] }] }).lesson;
  const LONGER = "wird geleert, keine neuen Anmeldungen", de = (v) => `DE<${v}>`;
  const m = model((o, n) => JSON.stringify({ t: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === "draining" ? (n === 1 ? LONGER : "wird geleert") : de(v)])) }));
  const r = await translateLesson(m, src(), "de");
  assert.equal(m.log.length, 2, "ein zweiter Versuch");
  assert.equal(r.lesson.steps[0].lines[0].anim.sub, "wird geleert");
  const key = Object.entries(inputOf(m.log[0])).find(([, v]) => v === "draining")[0];
  assert.match(m.log[0], new RegExp(`Höchstlängen[^\\n]*\\b${key}: 30\\b`));
  // bleibt es auch im zweiten Versuch zu lang, wird an einer Wortgrenze gekürzt statt mitten im Wort (Nachprüfung 6: die Lektion scheitert daran nicht mehr)
  const always = model((o) => JSON.stringify({ t: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === "draining" ? LONGER : de(v)])) }));
  const cut = await translateLesson(always, src(), "de");
  assert.equal(always.log.length, 2); assert.equal(cut.lesson.steps[0].lines[0].anim.sub, "wird geleert, keine neuen…");
  assert.doesNotMatch(buildTranslatePrompt(["a", "b"], "de", "en"), /Höchstlängen/);
});

test("P6: eine abgeschnittene Antwort (truncated) wird nicht gelesen, sondern wiederholt", async () => {
  let n = 0;
  const m = async (p) => { n++; return n === 1 ? { text: full(inputOf(p)), truncated: true } : { text: full(inputOf(p)) }; };
  const r = await translateLesson(m, lesson(), "en");
  assert.equal(n, 2); assert.equal(r.lesson.language, "en");
});
