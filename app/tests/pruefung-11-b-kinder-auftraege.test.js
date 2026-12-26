// Elfte Prüfung, B-2: Jeder Auftrag an die KI zu einer Lektion für Kinder trägt die feste Alters- und Inhaltsregel der App.
// Der Test erfasst JEDEN Prompt-Bauer und jeden sample()-Aufruf in src/: ein neuer fällt hier auf, bis er eingeordnet ist.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { sampleLesson } from "./helpers.js";
import { profileOf } from "../src/store.js";
import { AUDIENCE_PROFILE, kidsRule } from "../src/pico.js";

const SRC = new URL("../src/", import.meta.url);
const files = readdirSync(SRC).filter((f) => f.endsWith(".js"));
const read = (f) => readFileSync(new URL(f, SRC), "utf8");
const kidsLesson = () => ({ ...sampleLesson(), id: "k", title: "Planeten", audience: "kids" });
const els = (l) => l.steps[0].scene.elements;

// Bauer, die für eine Lektion für Kinder neuen Inhalt verlangen: Aufruf mit Lektion und Profil (profile === undefined: Aufrufer hat es vergessen).
// Dritter Wert "profile": ältere Bauer, die die Regel nur über das Profil bekommen (ihre Aufrufer prüft tests/sicherheit.test.js).
const KIDS = {
  buildPlayPrompt: ["playground.js", (lesson, profile) => ({ lesson, profile })],
  buildQuizPrompt: ["mc.js", (lesson, profile) => ({ lesson, profile })],
  buildKidsPlayPrompt: ["kids-make.js", (lesson, profile) => ({ lesson, profile })],
  buildGuessPrompt: ["kids-make.js", (lesson, profile) => ({ topic: "Raupen", profile }), "profile"],
  buildIncidentPrompt: ["incident.js", (lesson, profile) => ({ lesson, profile })],
  buildWhatIfPrompt: ["what-if.js", (lesson, profile) => ({ lesson, stepIndex: 0, elements: els(lesson), id: "a", profile })],
  buildExplainPrompt: ["explain.js", (lesson, profile) => ({ lesson, text: "Mein Text dazu.", profile })],
  buildExplainBoardPrompt: ["explain-board.js", (lesson, profile) => ({ lesson, stepIndex: 0, text: "Mein Text dazu.", profile })],
  buildComparePrompt: ["compare.js", (lesson, profile) => ({ lesson, a: { title: lesson.title, text: "A" }, b: { title: "Monde", text: "" }, profile })],
  buildMnemonicPrompt: ["lernideen.js", (lesson, profile) => ({ lesson, front: "F", back: "A", title: lesson.title, profile })],
  buildOtherPrompt: ["explain-other.js", (lesson, profile) => ({ lesson, stepIndex: 0, kind: "simple", profile }), "profile"],
  buildBoardAnswerPrompt: ["board-answer.js", (lesson, profile) => ({ lesson, stepIndex: 0, question: "Warum?", profile }), "profile"],
  buildZoomPrompt: ["zoom-in.js", (lesson, profile) => ({ lesson, stepIndex: 0, label: "Kasten", profile }), "profile"],
  buildLessonPrompt: ["generate.js", (lesson, profile) => ({ topic: "Raupen", profile, today: "2026-12-15" }), "profile"],
  buildAnswerPrompt: ["generate.js", (lesson, profile) => ({ lesson, stepIndex: 0, question: "Warum?", profile }), "profile"],
  buildTipsPrompt: ["generate.js", (lesson, profile) => ({ titles: ["Raupen"], profile }), "profile"],
  buildGuidePrompt: ["generate.js", (lesson, profile) => ({ lesson, via: "portal", profile }), "profile"],
  buildRoutePrompt: ["route.js", (lesson, profile) => ({ lessons: [lesson, { ...lesson, id: "m", title: "Monde" }], from: lesson.id, to: "m", profile }), "profile"], // Nachprüfung 11, N-7: «Weg zeigen» im Kinder-Modus
  // Vierte Ideenrunde (16.12.2026): andere Fassungen der Karten und der Vorwissens-Check
  buildVariantsPrompt: ["ideen4.js", (lesson, profile) => ({ cards: lesson.cards ?? [], title: lesson.title, lesson, profile })],
  buildPriorPrompt: ["ideen4.js", (lesson, profile) => ({ lesson, profile })],
};
// Nicht exportiert (nur über den Quelltext prüfbar): sie setzen das Profil über profileBlock ein, das für Kinder die feste Regel liefert.
const INNER = { buildImagesPrompt: "generate.js", buildImageStepPrompt: "generate.js" };
// Bewusst ohne Regel, mit Grund.
const EXEMPT = {
  buildTranslatePrompt: "übersetzt nur vorhandenen Text, es entsteht kein neuer Inhalt",
  buildTermsPrompt: "Suchbegriffe für «Unterlage prüfen»; Lektionen für Kinder gehen nie in diese Prüfung (store.js, kidsItem), die Antwort wird nicht als Inhalt gezeigt",
  buildTopicsPrompt: "Prüfungsziel (Modus Erwachsene), keine Lektion beteiligt",
  buildMapPrompt: "Prüfungsziel: liefert nur Kennungen, keinen Text",
};

test("B-2: jeder Prompt-Bauer in src/ ist eingeordnet (Regel für Kinder oder begründete Ausnahme)", () => {
  const found = new Map();
  for (const f of files) for (const m of read(f).matchAll(/(?:function|const|let|var)\s+(\w*Prompt\w*)\s*[=(]/g)) found.set(m[1], f);
  const known = { ...Object.fromEntries(Object.entries(KIDS).map(([k, v]) => [k, v[0]])), ...INNER, ...Object.fromEntries(Object.keys(EXEMPT).map((k) => [k, found.get(k)])) };
  assert.deepEqual(Object.fromEntries([...found].sort()), Object.fromEntries(Object.entries(known).sort()), "neuer oder umbenannter Prompt-Bauer: in KIDS, INNER oder EXEMPT einordnen");
  for (const [name, f] of Object.entries(INNER)) {
    const src = read(f), at = src.indexOf(`function ${name}(`), body = src.slice(at, src.indexOf("\n}\n", at));
    assert.match(body, /profileBlock\(profile[,)]/, name);
  }
});

test("B-2: jeder sample()-Aufruf in src/ bekommt seinen Auftrag von einem eingeordneten Prompt-Bauer", () => {
  // Durchreicher: der Auftrag kommt vom Aufrufer, der selbst einen Bauer verwendet
  const PASS = { "generate.js": /return await sample\(prompt, /, "board-answer.js": /\(p, o\) => sample\(p, o\)/,
    // Stufenvergleich (Idee 8): die Aufträge kommen aus TASKS in tier-compare.js, jeder von einem Bauer aus KIDS (dort mit der Lektion aufgerufen)
    "tier-compare-view.js": /sample\(job\.prompt, /,
  };
  const names = new Set([...Object.keys(KIDS), ...Object.keys(INNER), ...Object.keys(EXEMPT)]);
  let calls = 0;
  for (const f of files) {
    for (const line of read(f).split("\n")) {
      if (/^\s*\/\//.test(line)) continue;
      for (const m of line.matchAll(/(?<![\w.])sample\(([^)]{0,40})/g)) {
        calls++;
        if (PASS[f]?.test(line)) continue;
        const b = /^(?:localize\()?(build\w+Prompt)\(/.exec(m[1].trim())?.[1];
        assert.ok(b && names.has(b), `${f}: sample(${m[1]}… ohne eingeordneten Prompt-Bauer`);
      }
    }
  }
  assert.ok(calls >= 20, `nur ${calls} Aufrufe gefunden: die Suche greift nicht mehr`);
  // Der Sammelaufruf in generate.js (ask) bekommt nur Aufträge aus buildLessonPrompt
  for (const m of read("generate.js").matchAll(/(?<!function )\bask\(sample, (\w+)/g)) assert.equal(m[1], "buildLessonPrompt");
});

test("B-2: alle Aufträge zu einer Lektion für Kinder tragen die feste Regel mit der Altersgruppe, nie das Profil der Erwachsenen", async () => {
  for (const age of ["6-8", "9-12", "12-18"]) {
    const lesson = kidsLesson();
    const profile = profileOf({ kidsOn: true, purpose: "explore", kidsAge: age, profile: "Citrix-Admin", profileOn: true, interests: "Whisky" }, lesson);
    for (const [name, [file, args]] of Object.entries(KIDS)) {
      const p = (await import(`../src/${file}`))[name](args(lesson, profile)), text = typeof p === "string" ? p : JSON.stringify(p);
      assert.match(text, /Feste Regel der App \(Zielgruppe/, `${name}, ${age}`);
      assert.ok(text.includes(AUDIENCE_PROFILE[age]), `${name}: Altersgruppe ${age}`);
      assert.match(text, /nichts Verstörendes/, `${name}: Inhaltsregel`);
      assert.doesNotMatch(text, /Zielgruppe-Kinder:|Citrix-Admin|Whisky/, name);
    }
  }
});

test("B-2: vergisst ein Aufrufer das Profil, bekommt eine Lektion für Kinder trotzdem die Regel (jüngste Altersgruppe); Erwachsene bleiben unverändert", async () => {
  for (const [name, [file, args, needs]] of Object.entries(KIDS)) {
    const build = (await import(`../src/${file}`))[name];
    if (!needs) assert.ok(build(args(kidsLesson(), undefined)).includes(AUDIENCE_PROFILE["6-8"]), name);
    const adult = { ...sampleLesson(), id: "a" };
    assert.doesNotMatch(String(build(args(adult, undefined))), /Feste Regel der App|Zielgruppe/, `${name}: Erwachsene ohne Regel`);
  }
  // Die acht Bauer aus B-2 geben das Vorwissen der Erwachsenen weiterhin nicht mit (wie vor der Behebung)
  for (const name of ["buildPlayPrompt", "buildQuizPrompt", "buildIncidentPrompt", "buildWhatIfPrompt", "buildExplainPrompt", "buildExplainBoardPrompt", "buildComparePrompt", "buildMnemonicPrompt"]) {
    const [file, args] = KIDS[name], adult = { ...sampleLesson(), id: "a" };
    assert.doesNotMatch((await import(`../src/${file}`))[name](args(adult, "Citrix-Admin")), /Citrix-Admin/, name);
  }
  assert.equal(kidsRule({ audience: "kids" }, "Zielgruppe-Kinder:12-18").includes(AUDIENCE_PROFILE["12-18"]), true);
  assert.equal(kidsRule({}, ""), "");
  assert.equal(kidsRule({}, "Citrix-Admin"), "");
});

test("B-2: die Aufrufer in den Ansichten geben das Profil der Lektion mit", () => {
  const CALLS = { "aids-view.js": ["explainFeedback(", "generateQuiz(", "generateIncident("], "lernideen-view.js": ["buildMnemonicPrompt("], "playground.js": ["await makeRules("], "what-if.js": ["cache.set(key, whatIf(sample,"], "compare.js": ["sample(buildComparePrompt("], "explain-board.js": ["sample(buildExplainBoardPrompt("] };
  for (const [f, calls] of Object.entries(CALLS)) for (const c of calls) {
    const src = read(f), at = src.indexOf(c);
    assert.ok(at >= 0, `${f}: ${c}`);
    assert.match(src.slice(at, src.indexOf("\n", at)).split("})")[0], /profile: (ctx\.)?profile\?\.\(lesson\)/, `${f}: ${c}`);
  }
  // Karteikasten (Merkbild) und Lektion: beide Umgebungen tragen «profile»
  for (const name of ["cardsCtx", "lessonCtx"]) assert.match(read("app.js").split("\n").find((l) => l.includes(`const ${name} = {`)), /[{,] profile: readerProfile,/, name); // Nachprüfung 11, N-8: im Kinder-Modus immer die Altersgruppe
  // … und die Funktionen dazwischen reichen es an den Bauer weiter
  for (const [f, re] of [["mc.js", /buildQuizPrompt\(\{[^}]*profile/], ["incident.js", /buildIncidentPrompt\(\{[^}]*profile/], ["explain.js", /buildExplainPrompt\(\{[^}]*profile/], ["playground.js", /buildPlayPrompt\(\{[^}]*profile/]]) assert.match(read(f), re, f);
});
