import test from "node:test";
import assert from "node:assert/strict";
import { buildLessonPrompt, generateQuick, buildAnswerPrompt, generateTips, generateFromImages, generateImageStep, emptyImageStep } from "../src/generate.js";
import { validateLesson } from "../src/schema.js";
import { fakeSample } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const args = { topic: "Azure Virtual Desktop", profile: "Citrix-/FSLogix-Admin", today: "2026-11-28" };
const good = () => JSON.stringify(sampleLesson());
// Eigene Titel je Teil: wiederholte Schritte (gleicher Titel, gleicher erster Satz) fallen seit der achten Prüfung weg.
const distinct = (steps, tag) => steps.map((st, i) => ({ ...st, title: `${st.title} ${tag}.${i}` }));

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
test("zweimal Müll → 2 Aufrufe, dann Fehler 'failed' statt einer leeren Lektion (seit 5.12.2026: nach der zweiten Absage kein dritter Aufruf)", async () => {
  const sample = fakeSample(["Müll", "noch mehr Müll", "{", "nie"]);
  await assert.rejects(generateQuick(sample, args), { code: "failed" });
  assert.equal(sample.calls.length, 2);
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
  assert.ok(p.includes('"answer"')); assert.ok(p.includes('"scene"'));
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

const blob = (n) => ({ size: n, type: "image/png" });
const shotLesson = (extra = {}) => JSON.stringify({ title: "Azure Portal: Host pools", topic: "Host pools", cloud: true,
  steps: [{ title: "Was du siehst", image: { index: 0, alt: "Liste der Host Pools", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Legt einen Host Pool an", next: false }] },
    lines: [{ text: "Oben links legst du einen Host Pool an.", language: "de", reveal: ["s1"] }] }, ...sampleLesson().steps.slice(0, 3)],
  terms: [{ term: "Create", hint: "anlegen" }], cards: [], next: [], ...extra });

test("ein Screenshot ohne Thema: ein Aufruf mit dem Bild, Titel von Claude, Bildschritt mit assetId", async () => {
  const sample = fakeSample([shotLesson()]);
  const { lesson } = await generateFromImages(sample, { images: [{ assetId: "asset1", blob: blob(1), send: true }], profile: "", today: "2026-11-28" });
  assert.equal(sample.calls.length, 1);
  assert.equal(sample.calls[0].opts.images.length, 1);
  assert.equal(lesson.title, "Azure Portal: Host pools");
  assert.equal(lesson.steps[0].image.assetId, "asset1");
  assert.equal(lesson.steps[0].image.spots[0].label, "Create");
  assert.deepEqual(lesson.steps[0].lines[0].reveal, ["s1"]);
  assert.equal(lesson.sourceType, "document"); assert.equal(lesson.status, "quick");
  assert.match(sample.calls[0].input, /alles, was auf dem Bild zu sehen ist/);
});
test("Thema mit Bildern: gesendete Bilder gehen an Claude, nicht gesendete werden als leere Bildschritte angehängt", async () => {
  const sample = fakeSample([shotLesson({ title: "Egal" })]);
  const { lesson } = await generateFromImages(sample, { topic: "Host Pool anlegen", profile: "", today: "2026-11-28",
    images: [{ assetId: "asset1", blob: blob(1), send: true }, { assetId: "geheim", blob: blob(2), send: false }] });
  assert.equal(sample.calls[0].opts.images.length, 1);
  assert.equal(lesson.title, "Host Pool anlegen");
  const imgs = lesson.steps.filter((st) => st.image).map((st) => st.image.assetId);
  assert.deepEqual(imgs, ["asset1", "geheim"]);
  assert.equal(lesson.steps.at(-1).image.spots.length, 0);
  assert.ok(sample.calls[0].input.includes("Host Pool anlegen"));
});
test("von Claude vergessene Bilder werden angehängt; ein falscher Bild-Index macht den Schritt zum Textschritt", async () => {
  const bad = JSON.parse(shotLesson()); bad.steps[0].image.index = 7;
  const { lesson } = await generateFromImages(fakeSample([JSON.stringify(bad)]), { topic: "T", today: "2026-11-28",
    images: [{ assetId: "asset1", blob: blob(1), send: true }, { assetId: "asset2", blob: blob(2), send: true }] });
  assert.equal("image" in lesson.steps[0], false);
  assert.deepEqual(lesson.steps.filter((st) => st.image).map((st) => st.image.assetId), ["asset1", "asset2"]);
});
test("alle Bilder zurückgehalten: Lektion aus dem Thema ohne Bild-Aufruf, Bilder als leere Schritte", async () => {
  const sample = fakeSample([good()]);
  const { lesson } = await generateFromImages(sample, { topic: "AVD", today: "2026-11-28", images: [{ assetId: "geheim", blob: blob(1), send: false }] });
  assert.equal(sample.calls[0].opts.images, undefined);
  assert.equal(lesson.steps.at(-1).image.assetId, "geheim");
});
test("Screenshot ohne Thema muss gesendet werden; unbrauchbare Antwort ist 'failed'; ohne sample 'no_sample'", async () => {
  await assert.rejects(generateFromImages(fakeSample([]), { images: [{ assetId: "a", blob: blob(1), send: false }], today: "x" }), { code: "empty" });
  await assert.rejects(generateFromImages(fakeSample(["Müll"]), { images: [{ assetId: "a", blob: blob(1), send: true }], today: "x" }), { code: "failed" });
  await assert.rejects(generateFromImages(null, { images: [{ assetId: "a", blob: blob(1), send: true }], today: "x" }), { code: "no_sample" });
});
test("generateImageStep: Claude schlägt Erklärung und Markierungen vor", async () => {
  const reply = JSON.stringify({ title: "Scaling plan", image: { index: 0, alt: "Plan", spots: [{ id: "s1", x: 1, y: 1, w: 10, h: 10, label: "Schedule", text: "Zeitplan" }] }, lines: [{ text: "Hier der Zeitplan.", language: "de", reveal: ["s1"] }] });
  const sample = fakeSample([reply]);
  const step = await generateImageStep(sample, { lesson: sampleLesson(), stepIndex: 1, image: { assetId: "neu1", blob: blob(1), send: true }, profile: "" });
  assert.equal(step.image.assetId, "neu1"); assert.equal(step.title, "Scaling plan"); assert.equal(step.image.spots.length, 1);
  assert.ok(sample.calls[0].input.includes("Azure Virtual Desktop"));
});
test("generateImageStep ohne Senden, ohne sample oder bei unbrauchbarer Antwort: leerer Bildschritt", async () => {
  const img = { assetId: "neu1", blob: blob(1), send: false };
  const sample = fakeSample(["x"]);
  assert.equal((await generateImageStep(sample, { lesson: sampleLesson(), stepIndex: 0, image: img })).image.spots.length, 0);
  assert.equal(sample.calls.length, 0);
  assert.equal((await generateImageStep(null, { lesson: sampleLesson(), stepIndex: 0, image: { ...img, send: true } })).image.assetId, "neu1");
  assert.equal((await generateImageStep(fakeSample(["Müll"]), { lesson: sampleLesson(), stepIndex: 0, image: { ...img, send: true } })).image.assetId, "neu1");
  assert.match(emptyImageStep("abc12").lines[0].text, /Bearbeiten-Modus/);
});
test("generateImageStep reicht rate_limited durch", async () => {
  await assert.rejects(generateImageStep(fakeSample([{ throw: "rate_limited" }]), { lesson: sampleLesson(), stepIndex: 0, image: { assetId: "neu1", blob: blob(1), send: true } }), { code: "rate_limited" });
});

test("Bildschritte fallen der Schrittgrenze nie zum Opfer: Tafelschritte weichen zuerst", async () => {
  const five = sampleLesson().steps;
  const eight = JSON.parse(shotLesson()); eight.steps = [...five, ...five, ...five, ...five.slice(0, 2),
    { title: "Spät", image: { index: 1, alt: "", spots: [] }, lines: [{ text: "x", language: "de", reveal: [] }] }];
  const imgs = ["asset1", "asset2", "asset3"].map((assetId, i) => ({ assetId, blob: blob(i + 1), send: true }));
  const { lesson } = await generateFromImages(fakeSample([JSON.stringify(eight)]), { topic: "T", today: "2026-11-28", images: imgs });
  assert.equal(lesson.steps.length, 16);
  assert.deepEqual(lesson.steps.filter((st) => st.image).map((st) => st.image.assetId).sort(), ["asset1", "asset2", "asset3"]);
});
test("8 zurückgehaltene Bilder mit Thema: alle 8 bleiben", async () => {
  const imgs = Array.from({ length: 8 }, (_, i) => ({ assetId: "asset" + i, blob: blob(1), send: false }));
  const { lesson } = await generateFromImages(fakeSample([good()]), { topic: "AVD", today: "2026-11-28", images: imgs });
  assert.equal(lesson.steps.filter((st) => st.image).length, 8);
});
test("ein einzelnes Bild wird auch mit falschem Index zugeordnet, die Markierungen bleiben", async () => {
  const one = JSON.parse(shotLesson()); one.steps[0].image.index = 1;
  const { lesson } = await generateFromImages(fakeSample([JSON.stringify(one)]), { today: "2026-11-28", images: [{ assetId: "asset1", blob: blob(1), send: true }] });
  assert.equal(lesson.steps[0].image.assetId, "asset1"); assert.equal(lesson.steps[0].image.spots.length, 1);
});
test("mehrere Bilder ohne Thema: Fehler 'need_topic', kein Aufruf", async () => {
  const sample = fakeSample([shotLesson()]);
  await assert.rejects(generateFromImages(sample, { today: "x", images: [{ assetId: "asset1", blob: blob(1), send: true }, { assetId: "asset2", blob: blob(1), send: true }] }), { code: "need_topic" });
  assert.equal(sample.calls.length, 0);
});
test("ohne Thema ist das Thema der Lektion der Titel von Claude", async () => {
  const noTopic = JSON.parse(shotLesson()); delete noTopic.topic;
  const { lesson } = await generateFromImages(fakeSample([JSON.stringify(noTopic)]), { today: "2026-11-28", images: [{ assetId: "asset1", blob: blob(1), send: true }] });
  assert.equal(lesson.topic, "Azure Portal: Host pools");
});
test("image_rejected und images_unavailable werden durchgereicht; beim Anhängen entsteht ein leerer Bildschritt", async () => {
  const img = { assetId: "asset1", blob: blob(1), send: true };
  await assert.rejects(generateFromImages(fakeSample([{ throw: "image_rejected" }]), { today: "x", images: [img] }), { code: "image_rejected" });
  await assert.rejects(generateFromImages(fakeSample([{ throw: "images_unavailable" }]), { today: "x", images: [img] }), { code: "images_unavailable" });
  const step = await generateImageStep(fakeSample([{ throw: "image_rejected" }]), { lesson: sampleLesson(), stepIndex: 0, image: img });
  assert.equal(step.image.assetId, "asset1"); assert.equal(step.image.spots.length, 0);
});
test("generateQuick übernimmt kein Bild, das Claude von sich aus nennt", async () => {
  const sneaky = sampleLesson(); sneaky.steps[0].image = { assetId: "fremd1234", alt: "", spots: [] };
  const { lesson } = await generateQuick(fakeSample([JSON.stringify(sneaky)]), args);
  assert.equal(lesson.steps.some((st) => st.image), false);
  assert.equal(lesson.steps[0].scene.elements.length, 3);
});
test("Prompt erklärt focus und flow", () => {
  const p = buildLessonPrompt(args);
  assert.ok(p.includes('"focus"')); assert.ok(p.includes('"flow"'));
});

// ---------- Länge ----------
test("Prompt nennt die Schrittzahl passend zur Länge", () => {
  assert.match(buildLessonPrompt(args), /- 5 bis 8 Schritte\./);
  assert.match(buildLessonPrompt({ ...args, length: "normal" }), /- 5 bis 8 Schritte\./);
  assert.match(buildLessonPrompt({ ...args, length: "long" }), /- 10 bis 16 Schritte\./);
  assert.match(buildLessonPrompt({ ...args, length: "auto" }), /- 5 bis 16 Schritte, je nach Umfang/);
  assert.match(buildLessonPrompt({ ...args, length: "long", part: 1 }), /aller 10 bis 16 Schritt-Titel/);
});
test("lange Lektion: direkt in Teilen zu 4 Schritten, Begriffe und Karten aus dem letzten Teil", async () => {
  const full = sampleLesson(); const five = full.steps;
  const twelve = [...five, ...five, ...five.slice(0, 2)].map((st, i) => ({ ...st, title: "Schritt " + (i + 1) }));
  const outline = twelve.map((st) => st.title);
  const sample = fakeSample([
    JSON.stringify({ title: full.title, topic: full.topic, cloud: true, outline, steps: twelve.slice(0, 4) }),
    JSON.stringify({ steps: twelve.slice(4, 8) }),
    JSON.stringify({ steps: twelve.slice(8), terms: full.terms, cards: full.cards, next: [{ topic: "FSLogix", why: "Profile" }] }),
  ]);
  const { lesson, problems } = await generateQuick(sample, { ...args, length: "long" });
  assert.equal(sample.calls.length, 3);
  assert.deepEqual(lesson.steps.map((st) => st.title), outline);
  assert.equal(lesson.terms.length, 1); assert.equal(lesson.cards.length, 1); assert.equal(lesson.next.length, 1);
  assert.equal(problems.length, 0);
  assert.match(sample.calls[1].input, /nur \{"steps": \[die Schritte 5 bis 8\]\}/);
  assert.match(sample.calls[2].input, /die Schritte 9 bis 12\], "terms"/);
});
test("lange Lektion: ein leerer Zwischenteil beendet die Erzeugung, das Bisherige bleibt", async () => {
  const five = sampleLesson().steps;
  const outline = Array.from({ length: 12 }, (_, i) => "S" + i);
  const sample = fakeSample([JSON.stringify({ title: "T", outline, steps: five.slice(0, 4) }), "Müll", "nie"]);
  const r = await generateQuick(sample, { ...args, length: "long" });
  assert.equal(sample.calls.length, 4, "ein Abschluss-Aufruf holt Begriffe und Karten; scheitert er, folgt ein zweiter Versuch");
  assert.equal(r.lesson.steps.length, 4);
  assert.equal(r.incomplete, true);
});
test("lange Lektion: eine Gliederung mit mehr als 16 Titeln wird auf 16 begrenzt", async () => {
  const five = sampleLesson().steps; const four = five.slice(0, 4);
  const outline = Array.from({ length: 30 }, (_, i) => "S" + i);
  const sample = fakeSample([JSON.stringify({ title: "T", outline, steps: four }), ...[1, 2, 3, 4, 5, 6].map((n) => JSON.stringify({ steps: distinct(four, n) }))]);
  const { lesson } = await generateQuick(sample, { ...args, length: "long" });
  assert.equal(sample.calls.length, 6, "vier Teile und ein Abschluss-Aufruf; scheitert er, folgt ein zweiter Versuch");
  assert.equal(lesson.steps.length, 16);
  assert.match(sample.calls[3].input, /die Schritte 13 bis 16\], "terms"/);
});

// ---------- Wachsendes Tafelbild, Fortschritt ----------
test("Prompt erklärt builds; ein Teil beginnt immer mit leerer Tafel", () => {
  assert.match(buildLessonPrompt(args), /"builds": true/);
  assert.match(buildLessonPrompt({ ...args, part: { outline: ["1", "2", "3", "4", "5", "6"], done: 4, to: 6, last: true } }), /Schritt 5 beginnt mit leerer Tafel/);
});
test("onProgress meldet jeden Teil einer langen Lektion", async () => {
  const five = sampleLesson().steps; const four = five.slice(0, 4);
  const outline = Array.from({ length: 12 }, (_, i) => "S" + i);
  const sample = fakeSample([JSON.stringify({ title: "T", outline, steps: four }), JSON.stringify({ steps: four }), JSON.stringify({ steps: four, terms: [], cards: [] })]);
  const seen = [];
  await generateQuick(sample, { ...args, length: "long", onProgress: (p) => seen.push(p) });
  assert.deepEqual(seen, [{ part: 1, of: null }, { part: 2, of: 3, steps: 5 }, { part: 3, of: 3, steps: 9 }]);
});
test("onProgress bleibt still, wenn ein Aufruf reicht", async () => {
  const seen = [];
  await generateQuick(fakeSample([good()]), { ...args, onProgress: (p) => seen.push(p) });
  assert.deepEqual(seen, []);
});

// ---------- Review: Teile ----------
test("liefert ein Zwischenteil schon alle restlichen Schritte, holt ein Abschluss-Aufruf Begriffe, Karten und Tipps", async () => {
  const full = sampleLesson(); const five = full.steps;
  const twelve = [...five, ...distinct(five, "b"), ...distinct(five.slice(0, 2), "c")];
  const outline = twelve.map((_, i) => "S" + i);
  const sample = fakeSample([
    JSON.stringify({ title: "T", outline, steps: twelve.slice(0, 4) }),
    JSON.stringify({ steps: twelve.slice(4) }),
    JSON.stringify({ terms: full.terms, cards: full.cards, next: [{ topic: "FSLogix", why: "Profile" }] }),
  ]);
  const r = await generateQuick(sample, { ...args, length: "long" });
  assert.equal(sample.calls.length, 3);
  assert.equal(r.lesson.steps.length, 12);
  assert.equal(r.lesson.terms.length, 1); assert.equal(r.lesson.cards.length, 1); assert.equal(r.lesson.next.length, 1);
  assert.equal(r.incomplete, false);
  assert.match(sample.calls[2].input, /Liefere nur \{"terms"/);
});
test("höchstens 6 Aufrufe, auch wenn jeder Teil nur einen Schritt bringt", async () => {
  const one = sampleLesson().steps.slice(0, 1);
  const outline = Array.from({ length: 16 }, (_, i) => "S" + i);
  const sample = fakeSample([JSON.stringify({ title: "T", outline, steps: one }), ...Array.from({ length: 20 }, () => JSON.stringify({ steps: one }))]);
  const r = await generateQuick(sample, { ...args, length: "long" });
  assert.ok(sample.calls.length <= 6, String(sample.calls.length));
  assert.equal(r.incomplete, true);
});

test("Prompt verlangt Befehle getrennt und aktuelle Probleme ausdrücklich", () => {
  const p = buildLessonPrompt(args);
  assert.match(p, /"commands"/); assert.match(p, /"issues"/);
  assert.match(p, /nie in den gesprochenen Zeilen buchstabieren|nicht vorgelesen/);
});

// ---------- Review 2: Teile ----------
test("scheitert ein späterer Teil, bleibt das Bisherige als unvollständige Lektion erhalten", async () => {
  const five = sampleLesson().steps; const four = five.slice(0, 4);
  const outline = Array.from({ length: 12 }, (_, i) => "S" + i);
  const sample = fakeSample([JSON.stringify({ title: "T", outline, steps: four }), JSON.stringify({ steps: distinct(four, 2) }), { throw: "rate_limited" }, { throw: "rate_limited" }]);
  const r = await generateQuick(sample, { ...args, length: "long" });
  assert.equal(r.lesson.steps.length, 8);
  assert.equal(r.incomplete, true);
});
test("scheitert schon der erste Teil, wird der Fehler gemeldet", async () => {
  await assert.rejects(generateQuick(fakeSample([{ throw: "rate_limited" }]), { ...args, length: "long" }), { code: "rate_limited" });
});
test("bringt der letzte Teil Schritte, aber keine Begriffe und Karten, holt sie ein Abschluss-Aufruf", async () => {
  const full = sampleLesson(); const four = full.steps.slice(0, 4);
  const outline = Array.from({ length: 8 }, (_, i) => "S" + i);
  const sample = fakeSample([JSON.stringify({ title: "T", outline, steps: four }), JSON.stringify({ steps: four }), JSON.stringify({ terms: full.terms, cards: full.cards })]);
  const r = await generateQuick(sample, { ...args, length: "long" });
  assert.equal(sample.calls.length, 3);
  assert.equal(r.lesson.terms.length, 1); assert.equal(r.lesson.cards.length, 1);
});

// ---------- Sprache ----------
test("Sprache Englisch: Prompts verlangen englische Inhalte und language en", () => {
  const p = buildLessonPrompt({ ...args, language: "en" });
  assert.match(p, /auf Englisch/); assert.match(p, /in der Lektion und ist "en"/);
  assert.doesNotMatch(p, /auf Deutsch in Schweizer Schreibweise/);
  assert.match(buildLessonPrompt(args), /auf Deutsch in Schweizer Schreibweise/);
  const lesson = validateLesson(sampleLesson()).lesson;
  assert.match(buildAnswerPrompt({ lesson, stepIndex: 0, question: "x", language: "en" }), /auf Englisch/);
  assert.match(buildAnswerPrompt({ lesson, stepIndex: 0, question: "x" }), /auf Deutsch/);
});

test("Prompt verlangt eindeutige, wörtliche Sprache, das Gesamtbild zuerst und eine Zusammenfassung am Schluss", () => {
  const p = buildLessonPrompt({ ...args, clear: true });
  assert.match(p, /wörtlich/); assert.match(p, /keine Redewendungen/i);
  assert.match(p, /Gesamtbild/); assert.match(p, /Zusammenfassung/);
  assert.match(buildAnswerPrompt({ lesson: validateLesson(sampleLesson()).lesson, stepIndex: 0, question: "x", clear: true }), /wörtlich/);
  assert.doesNotMatch(buildLessonPrompt(args), /keine Redewendungen/i, "Standard-Version ohne die strengen Sprachregeln");
  assert.doesNotMatch(buildAnswerPrompt({ lesson: validateLesson(sampleLesson()).lesson, stepIndex: 0, question: "x" }), /wörtlich/);
});

test("Prompt: jeder Schritt hat ein Tafelbild, Interessen dienen als Anknüpfung", () => {
  assert.match(buildLessonPrompt(args), /Jeder Schritt hat ein Tafelbild/);
  assert.match(buildLessonPrompt({ ...args, profile: "Admin. Besondere Interessen: Züge" }), /Interessen.*anknüpf|knüpf.*Interessen/s);
});

// ---------- Review 3 ----------
test("klare Regeln passen zum Auftrag: Gesamtbild nur am Anfang, Zusammenfassung nur am Schluss, im Abschluss-Aufruf gar nicht", () => {
  const outline = Array.from({ length: 12 }, (_, i) => "S" + i);
  const first = buildLessonPrompt({ ...args, clear: true, part: 1 });
  const middle = buildLessonPrompt({ ...args, clear: true, part: { outline, done: 4, to: 8, last: false } });
  const last = buildLessonPrompt({ ...args, clear: true, part: { outline, done: 8, to: 12, last: true } });
  const tail = buildLessonPrompt({ ...args, clear: true, part: { outline, tail: true } });
  assert.match(first, /Schritt 1 zeigt das Gesamtbild/); assert.doesNotMatch(first, /ist eine Zusammenfassung/);
  assert.match(middle, /keine Redewendungen/i); assert.doesNotMatch(middle, /Schritt 1 zeigt das Gesamtbild|ist eine Zusammenfassung/);
  assert.match(last, /ist eine Zusammenfassung/); assert.doesNotMatch(last, /Schritt 1 zeigt das Gesamtbild/);
  assert.doesNotMatch(tail, /Schritt 1 zeigt das Gesamtbild|ist eine Zusammenfassung/);
  const lesson = validateLesson(sampleLesson()).lesson;
  const ans = buildAnswerPrompt({ lesson, stepIndex: 0, question: 'Was ist ein Bildschritt mit "steps"?', clear: true });
  assert.doesNotMatch(ans, /Schritt 1 zeigt das Gesamtbild/);
});

// ---------- In der Praxis ----------
test("der Auftrag verlangt «practice» mit Voraussetzungen und häufigen Fehlern und kennt den Regler", () => {
  const p = buildLessonPrompt(args);
  assert.match(p, /"practice"/);
  assert.match(p, /"requirements"/);
  assert.match(p, /"pitfalls"/);
  assert.match(p, /"type": "slider"/);
  assert.match(buildLessonPrompt({ ...args, part: 1, length: "long" }), /"issues" und "practice" weg/);
});
test("generateGuide: liefert die bereinigten Schritte der Anleitung; der Auftrag nennt Weg und Voraussetzungen", async () => {
  const { generateGuide } = await import("../src/generate.js");
  const l = { ...sampleLesson(), practice: { requirements: ["Rolle Contributor"], pitfalls: [] } };
  const sample = fakeSample([JSON.stringify({ guide: [{ title: "Pool anlegen", action: "New-AzWvdHostPool ausführen.", check: "Der Pool ist gelistet.", commands: [{ shell: "PowerShell", code: "New-AzWvdHostPool -Name hp1", note: "Legt den Pool an." }] }, { title: "", action: "" }] })]);
  const guide = await generateGuide(sample, { lesson: l, via: "cli", profile: "", language: "de", clear: true });
  assert.equal(guide.length, 1);
  assert.equal(guide[0].commands[0].shell, "PowerShell");
  assert.match(sample.calls[0].input, /Befehlszeile/);
  assert.match(sample.calls[0].input, /Rolle Contributor/);
  assert.match(sample.calls[0].input, /Azure Virtual Desktop/);
});
test("generateGuide: unbrauchbare Antwort ist ein Fehler", async () => {
  const { generateGuide } = await import("../src/generate.js");
  await assert.rejects(() => generateGuide(fakeSample(["kein json"]), { lesson: sampleLesson(), via: "portal" }), (e) => e.code === "failed");
});

test("Lernbegleiter: der Auftrag verlangt einen Denkanstoss und genau eine Rückfrage statt der fertigen Antwort", () => {
  const plain = buildAnswerPrompt({ lesson: sampleLesson(), stepIndex: 0, question: "Was ist ein Host Pool?", profile: "" });
  const tutor = buildAnswerPrompt({ lesson: sampleLesson(), stepIndex: 0, question: "Was ist ein Host Pool?", profile: "", tutor: true });
  assert.doesNotMatch(plain, /Rückfrage/);
  assert.match(tutor, /Lernbegleiter/);
  assert.match(tutor, /genau eine .*Rückfrage/);
});

// ---------- Befunde der Generalprobe ----------
test("Auftrag nach der Generalprobe: Pfeile zählen nicht zu den 8 Elementen, leeres reveal ist erlaubt, Wortgrenzen sind genau gesagt", () => {
  const p = buildLessonPrompt(args);
  assert.match(p, /Pfeile zählen nicht mit/);
  assert.match(p, /"reveal" darf leer sein/);
  assert.match(p, /"sub" höchstens 5 Wörter/);
  assert.match(p, /Begriffe aus dem genannten Vorwissen gelten als bekannt/);
  assert.doesNotMatch(p, /Keine Einleitung über die Lektion selbst\./);
});
test("Lernbegleiter widerspricht der Regel «zuerst die direkte Antwort» nicht mehr und kennt die vorige Rückfrage", () => {
  const base = { lesson: sampleLesson(), stepIndex: 0, question: "Weil die Sitzung noch offen ist?", profile: "", clear: true };
  const plain = buildAnswerPrompt(base);
  assert.match(plain, /zuerst die direkte Antwort/);
  const tutor = buildAnswerPrompt({ ...base, tutor: true, previous: { question: "Warum ist der Container gesperrt?", answer: "Überleg, wer die Datei offen hält. Welcher Vorgang gibt sie frei?" } });
  assert.doesNotMatch(tutor, /zuerst die direkte Antwort/);
  assert.match(tutor, /Welcher Vorgang gibt sie frei\?/);
  assert.match(tutor, /höchstens 4 Sätze insgesamt/);
  assert.match(tutor, /Tafelbild zeigt den Denkanstoss, nicht die Lösung/);
  assert.doesNotMatch(buildAnswerPrompt({ ...base, tutor: true }), /Vorige Frage/);
});
test("Anleitung: mehrere Befehle pro Schritt sind erlaubt, die Oberfläche braucht keine, und ein Thema ohne Technik bekommt ein praktisches Vorgehen", async () => {
  const { buildGuidePrompt } = await import("../src/generate.js");
  const cli = buildGuidePrompt({ lesson: sampleLesson(), via: "cli", profile: "" });
  const gui = buildGuidePrompt({ lesson: sampleLesson(), via: "portal", profile: "" });
  assert.match(cli, /eine zusammengehörige Handlung/);
  assert.match(gui, /"commands" bleibt leer/);
  assert.match(cli, /keine technische Umsetzung/);
});
test("lange Lektion: Teil 1 plant die Zusammenfassung als letzten Titel ein; spätere Teile kennen den Inhalt der bisherigen Schritte", async () => {
  const first = buildLessonPrompt({ ...args, part: 1, length: "long", clear: true });
  assert.match(first, /letzte Titel der "outline" ist die Zusammenfassung/);
  assert.doesNotMatch(buildLessonPrompt({ ...args, part: 1, length: "long", clear: false }), /letzte Titel der "outline"/);
  const base = sampleLesson();
  const outline = ["A", "B", "C", "D", "E", "F"];
  base.steps[0].lines[0].text = "Ein Host Pool ist eine Gruppe gleichartiger Session Hosts.";
  base.steps[1].demo = { type: "toggle", prompt: "x", switches: [{ id: "s", label: "S", on: false }], outcomes: [], fallback: "" };
  const part1 = JSON.stringify({ title: "T", topic: "T", cloud: true, outline, steps: base.steps.slice(0, 4) });
  const part2 = JSON.stringify({ steps: base.steps.slice(0, 2), terms: base.terms, cards: base.cards, next: [], issues: [] });
  const sample = fakeSample([part1, part2]);
  await generateQuick(sample, { ...args, length: "long" });
  const second = sample.calls[1].input;
  assert.match(second, /Bisher erklärt/);
  assert.match(second, /Ein Host Pool ist eine Gruppe gleichartiger Session Hosts\./);
  assert.match(second, /Demo: toggle/);
});
test("klar strukturiert: bis zu 5 Zeilen pro Schritt sind erlaubt, damit ein Satz bei einer Aussage bleibt", () => {
  assert.match(buildLessonPrompt({ ...args, clear: true }), /bis zu 5 Zeilen/);
});
test("später Teil: «wiederhole nichts» nimmt die Zusammenfassung aus; überlange Titel in der Kurzfassung sind gekürzt", async () => {
  const base = sampleLesson(); base.steps[0].title = "T".repeat(3000);
  const part1 = JSON.stringify({ title: "T", topic: "T", cloud: true, outline: ["A", "B", "C", "D", "E", "F"], steps: base.steps.slice(0, 4) });
  const sample = fakeSample([part1, JSON.stringify({ steps: base.steps.slice(0, 2), terms: base.terms, cards: base.cards })]);
  await generateQuick(sample, { ...args, length: "long", clear: true });
  assert.match(sample.calls[1].input, /ausser in der Zusammenfassung/);
  assert.ok(!sample.calls[1].input.includes("T".repeat(200)));
});

// ---------- Effizienz ----------
test("Auftrag verlangt kompakte Antworten: Standardwerte weglassen, Sprache einmal oben, JSON ohne Einrückung", () => {
  const p = buildLessonPrompt(args);
  assert.match(p, /Lass weg, was dem Standard entspricht/);
  assert.match(p, /ohne Einrückung/);
  assert.match(p, /"language": "de",\n  "steps"/);
  assert.doesNotMatch(p, /"colSpan": 1, "rowSpan": 1/);
  assert.match(p, /"cards": \[ \{ "front": "Frage", "back": "Antwort" \} \]/);
  assert.match(buildLessonPrompt({ ...args, language: "en" }), /"language": "en",\n  "steps"/);
});
test("Teile einer langen Lektion bekommen nur die Regeln, die sie brauchen", () => {
  const outline = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
  const whole = buildLessonPrompt({ ...args, length: "long" });
  const first = buildLessonPrompt({ ...args, length: "long", part: 1 });
  const mid = buildLessonPrompt({ ...args, length: "long", part: { outline, done: 4, to: 8, last: false } });
  const last = buildLessonPrompt({ ...args, length: "long", part: { outline, done: 8, to: 10, last: true } });
  const tail = buildLessonPrompt({ ...args, length: "long", part: { outline, tail: true } });
  for (const p of [first, mid]) { assert.doesNotMatch(p, /Karteikarten in "cards"/); assert.doesNotMatch(p, /"practice" beschreibt/); assert.doesNotMatch(p, /"pitfalls"/); assert.match(p, /Raster mit 6 Spalten/); assert.match(p, /"type": "slider"/); }
  assert.match(last, /Karteikarten in "cards"/); assert.match(last, /"practice" beschreibt/);
  assert.match(tail, /Karteikarten in "cards"/); assert.doesNotMatch(tail, /Raster mit 6 Spalten/); assert.doesNotMatch(tail, /"type": "slider"/);
  assert.ok(mid.length < whole.length * 0.85, `Teil ${mid.length} gegen ganz ${whole.length}`);
  assert.ok(tail.length < whole.length * 0.5, `Schluss ${tail.length} gegen ganz ${whole.length}`);
});
test("abgeschnittene Antwort: die fertigen Schritte bleiben, nur der Rest wird nachgeholt", async () => {
  const l = sampleLesson();
  const full = JSON.stringify({ title: "T", topic: "T", cloud: true, steps: l.steps, terms: l.terms, cards: l.cards });
  const cut = full.slice(0, full.indexOf('"title":"' + l.steps[3].title) + 30);
  const rest = JSON.stringify({ steps: l.steps.slice(3), terms: l.terms, cards: l.cards, next: [], issues: [] });
  const sample = fakeSample([{ text: cut, truncated: true }, rest]);
  const r = await generateQuick(sample, { ...args });
  assert.equal(sample.calls.length, 2);
  assert.equal(r.lesson.steps.length, 5);
  assert.equal(r.incomplete, false);
  assert.match(sample.calls[1].input, /Die Schritte 1 bis 3 gibt es schon/);
  assert.match(sample.calls[1].input, /Bisher erklärt/);
});
test("Antworten in der Lektionssprache: fehlt die Angabe pro Zeile, gilt die gewählte Sprache", async () => {
  const l = sampleLesson(); for (const s of l.steps) for (const x of s.lines) delete x.language;
  const r = await generateQuick(fakeSample([JSON.stringify(l)]), { ...args, language: "en" });
  assert.equal(r.lesson.language, "en");
  assert.equal(r.lesson.steps[0].lines[0].language, "en");
});
test("Fortschritt beim Schreiben: gemeldet wird, wie viele Schritte schon entstanden sind", async () => {
  const l = sampleLesson(); const text = JSON.stringify(l);
  const seen = [];
  const sample = async (input, opts) => { for (const cut of [0.2, 0.6, 1]) opts.onText?.({ text: text.slice(0, Math.floor(text.length * cut)) }); return { text, truncated: false }; };
  await generateQuick(sample, { ...args, onProgress: (p) => seen.push(p) });
  const steps = seen.filter((p) => typeof p.steps === "number").map((p) => p.steps);
  assert.ok(steps.length >= 2);
  assert.equal(Math.max(...steps), 5);
  assert.deepEqual([...steps].sort((a, b) => a - b), steps); // steigt nur
});
test("Tipps laufen auf der schnellen Stufe, Lektionen auf der gründlichen", async () => {
  const { generateTips } = await import("../src/generate.js");
  const s1 = fakeSample([JSON.stringify({ tips: [{ topic: "X", why: "y" }] })]);
  await generateTips(s1, { titles: ["A"], profile: "" });
  assert.equal(s1.calls[0].opts.modelTier, "quick");
  const s2 = fakeSample([JSON.stringify(sampleLesson())]);
  await generateQuick(s2, { ...args });
  assert.equal(s2.calls[0].opts.modelTier, "complex");
});

test("progressNote: sagt, welcher Schritt gerade entsteht, bei langen Lektionen mit dem Teil", async () => {
  const { progressNote } = await import("../src/generate.js");
  assert.equal(progressNote({ steps: 3 }), "Schritt 3 wird geschrieben");
  assert.equal(progressNote({ part: 2, of: 4, steps: 6 }), "Teil 2 von 4, Schritt 6 wird geschrieben");
  assert.equal(progressNote({ part: 1, of: null }), "Teil 1");
  assert.equal(progressNote({}), "");
});

// ---------- Befunde der Prüfung: abgeschnittene Antworten ----------
const cutAt = (obj, marker, extra = 30) => { const full = JSON.stringify(obj); return full.slice(0, full.indexOf(marker) + extra); };
test("abgeschnitten und der Rest kommt nicht: die Lektion gilt als unvollständig", async () => {
  const l = sampleLesson();
  const cut = cutAt({ title: "T", topic: "T", steps: l.steps }, '"title":"' + l.steps[2].title);
  const noRest = await generateQuick(fakeSample([{ text: cut, truncated: true }, "Entschuldigung."]), { ...args });
  assert.equal(noRest.lesson.steps.length, 2);
  assert.equal(noRest.incomplete, true);
  // Auch die Fortsetzung ist abgeschnitten und danach kommt nichts mehr
  const cut2 = cutAt({ steps: l.steps.slice(2) }, '"title":"' + l.steps[3].title);
  const again = await generateQuick(fakeSample([{ text: cut, truncated: true }, { text: cut2, truncated: true }, "nichts"]), { ...args });
  assert.equal(again.lesson.steps.length, 3);
  assert.equal(again.incomplete, true);
});
test("abgeschnittene Fortsetzung wird weiter fortgesetzt, bis die Lektion ganz ist", async () => {
  const l = sampleLesson();
  const cut = cutAt({ title: "T", topic: "T", steps: l.steps }, '"title":"' + l.steps[2].title);
  const cut2 = cutAt({ steps: l.steps.slice(2) }, '"title":"' + l.steps[3].title);
  const rest = JSON.stringify({ steps: l.steps.slice(3), terms: l.terms, cards: l.cards });
  const sample = fakeSample([{ text: cut, truncated: true }, { text: cut2, truncated: true }, rest]);
  const r = await generateQuick(sample, { ...args });
  assert.equal(r.lesson.steps.length, 5);
  assert.equal(r.incomplete, false);
  assert.equal(sample.calls.length, 3);
});
test("Schnitt erst in den Karten: die Schritte sind vollständig, nur der Schluss wird nachgeholt – keine erfundenen Zusatzschritte", async () => {
  const l = sampleLesson();
  const full = JSON.stringify({ title: "T", topic: "T", steps: l.steps, terms: l.terms, cards: l.cards });
  const cut = full.slice(0, full.indexOf('"cards"') + 12);
  const sample = fakeSample([{ text: cut, truncated: true }, JSON.stringify({ terms: l.terms, cards: l.cards, next: [], issues: [] })]);
  const r = await generateQuick(sample, { ...args });
  assert.equal(r.lesson.steps.length, 5);
  assert.equal(r.incomplete, false);
  assert.equal(sample.calls.length, 2);
  assert.match(sample.calls[1].input, /Alle Schritte gibt es schon/);
  assert.equal(sample.calls[1].opts.modelTier, "default");
});
test("eine Antwort, die die Lektion in ein weiteres Objekt packt, wird ausgepackt statt nachgefordert", async () => {
  const l = sampleLesson();
  const sample = fakeSample([JSON.stringify({ lesson: { ...l, title: "Eingepackt" } })]);
  const r = await generateQuick(sample, { ...args, title: "" });
  assert.equal(sample.calls.length, 1);
  assert.equal(r.lesson.title, "Eingepackt");
});
test("wiederholt die Fortsetzung schon geschriebene Schritte, kommen sie nicht doppelt in die Lektion", async () => {
  const l = sampleLesson();
  const cut = cutAt({ title: "T", topic: "T", steps: l.steps }, '"title":"' + l.steps[2].title);
  const sample = fakeSample([{ text: cut, truncated: true }, JSON.stringify({ steps: l.steps, terms: l.terms, cards: l.cards })]);
  const r = await generateQuick(sample, { ...args });
  assert.deepEqual(r.lesson.steps.map((s) => s.title), l.steps.map((s) => s.title));
});
test("Lektion aus Bildern in Englisch: Zeilen ohne eigene Angabe sind englisch", async () => {
  const { generateFromImages } = await import("../src/generate.js");
  const answer = JSON.stringify({ title: "Portal", topic: "Portal", steps: [{ title: "Overview", lines: [{ text: "This is the portal." }], spots: [] }], terms: [], cards: [] });
  const img = { blob: { size: 10, type: "image/png" }, assetId: "a1", width: 100, height: 80, send: true };
  let r;
  try { r = await generateFromImages(fakeSample([answer]), { topic: "Portal", images: [img], today: "2026-11-28", language: "en" }); } catch (e) { r = { error: e }; }
  if (r.lesson) assert.equal(r.lesson.steps[0].lines[0].language, "en");
  else assert.fail("generateFromImages: " + JSON.stringify(r.error));
});
test("Task-Text enthält die Regeln für «klar strukturiert» und verlangt keine einzeilige Antwort", async () => {
  const fs = await import("node:fs");
  const md = fs.readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(md, /"mode": "clear"/);
  assert.match(md, /Prüfe vor dem Speichern/);
  assert.doesNotMatch(md, /kompakt in einer Zeile/);
  assert.doesNotMatch(md, /Antworte nur mit dem JSON-Objekt/);
});

test("Produktnamen: jede neue Lektion soll Umbenennungen prüfen und den früheren und den aktuellen Namen nennen – auch die Schnellversion und der geplante Task", async () => {
  const whole = buildLessonPrompt({ topic: "Azure AD", today: "2026-11-30" });
  assert.match(whole, /umbenannt/); assert.match(whole, /früher/); assert.match(whole, /aktuellen Namen/);
  const first = buildLessonPrompt({ topic: "Azure AD", today: "2026-11-30", part: 1, length: "long" });
  assert.match(first, /umbenannt/);
  const closing = buildLessonPrompt({ topic: "Azure AD", today: "2026-11-30", part: { tail: true, outline: ["a"] } });
  assert.match(closing, /umbenannt/, "auch Begriffe und Karten nennen die aktuellen Namen");
  const mid = buildLessonPrompt({ topic: "Azure AD", today: "2026-11-30", length: "long", part: { outline: ["a", "b", "c", "d", "e", "f", "g", "h", "i"], done: 4, to: 8, last: false } });
  assert.doesNotMatch(mid, /Produktnamen/, "Folge-Teile: die Namen stehen schon im ersten Teil");
  assert.match(whole, /formerly/, "englische Lektionen bekommen ihr eigenes Beispiel");
  const doc = buildLessonPrompt({ topic: "Azure AD", today: "2026-11-30", sourceText: "Azure AD Connect" });
  assert.match(doc, /wie sie in der Unterlage stehen/); assert.doesNotMatch(doc, /Prüfe bei jedem Produkt/);
  const { LESSON_RULES } = await import("../src/generate.js");
  assert.match(LESSON_RULES, /umbenannt/);
});
