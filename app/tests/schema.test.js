import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson, parseLessonText, normalizeTitle, GRID, ICON_NAMES, hasImages, imageAssetIds, sceneOf } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";

test("gültige Lektion bleibt unverändert", () => {
  const { lesson, problems } = validateLesson(sampleLesson());
  assert.equal(problems.length, 0);
  assert.equal(lesson.steps.length, 5);
  assert.equal(lesson.steps[0].scene.elements.length, 3);
});
test("Schritt mit kaputter Szene wird Textschritt", () => {
  const raw = sampleLesson(); raw.steps[1].scene = "kaputt";
  const { lesson, problems } = validateLesson(raw);
  assert.deepEqual(lesson.steps[1].scene.elements, []);
  assert.ok(lesson.steps[1].lines.length >= 1);
  assert.equal(problems.length, 1);
});
test("Element ausserhalb des Rasters wird entfernt, Pfeil ohne Ziel auch", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements.push({ type: "box", id: "z", col: 9, row: 0, label: "x" });
  raw.steps[0].scene.elements.push({ type: "arrow", id: "ax", from: "a", to: "x" });
  const { lesson, problems } = validateLesson(raw);
  assert.deepEqual(lesson.steps[0].scene.elements.map((e) => e.id), ["a", "b", "ab"]);
  assert.equal(problems.length, 2);
});
test("Spans über den Rasterrand werden entfernt", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements.push({ type: "group", id: "g", col: 4, row: 3, colSpan: 3, rowSpan: 2, label: "g" });
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps[0].scene.elements.find((e) => e.id === "g"), undefined);
  assert.equal(GRID.cols, 6); assert.equal(GRID.rows, 4);
});
test("reveal-Ids, die es nicht gibt, werden gestrichen", () => {
  const raw = sampleLesson(); raw.steps[0].lines[0].reveal = ["a", "gibtsnicht"];
  const { lesson } = validateLesson(raw);
  assert.deepEqual(lesson.steps[0].lines[0].reveal, ["a"]);
});
test("fehlende language wird 'de'", () => {
  const raw = sampleLesson(); delete raw.steps[0].lines[0].language; delete raw.cards[0].front.language;
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps[0].lines[0].language, "de");
  assert.equal(lesson.cards[0].front.language, "de");
});
test("völlig unbrauchbare Eingabe ergibt 1 Textschritt mit Hinweis", () => {
  const { lesson } = validateLesson(null);
  assert.equal(lesson.steps.length, 1);
  assert.match(lesson.steps[0].lines[0].text, /konnte nicht dargestellt werden/);
  assert.equal(lesson.schemaVersion, 1);
});
test("abgeschnittenes JSON: parseLessonText gibt null", () => {
  assert.equal(parseLessonText('{"title":"AVD","steps":[{"ti'), null);
});
test("parseLessonText findet JSON in Zäunen und mit Vortext", () => {
  assert.deepEqual(parseLessonText('Hier:\n```json\n{"title":"A {x}"}\n```\nFertig'), { title: "A {x}" });
  assert.equal(parseLessonText("kein json"), null);
});
test("12 Schritte bleiben erhalten; mehr als 16 werden auf 16 gekürzt", () => {
  const raw = sampleLesson(); const five = raw.steps;
  raw.steps = [...five, ...five, ...five.slice(0, 2)];
  assert.equal(validateLesson(raw).lesson.steps.length, 12);
  raw.steps = [...five, ...five, ...five, ...five];
  assert.equal(validateLesson(raw).lesson.steps.length, 16);
});
test("unbekannter Demo-Typ wird null", () => {
  const raw = sampleLesson(); raw.steps[0].demo = { type: "quiz" };
  assert.equal(validateLesson(raw).lesson.steps[0].demo, null);
});
test("gültige toggle- und window-Demo bleiben erhalten", () => {
  const raw = sampleLesson();
  raw.steps[0].demo = { type: "toggle", prompt: "p", switches: [{ id: "s", label: "L", on: false }],
    outcomes: [{ when: { s: true }, text: "t", highlight: ["a", "nix"] }], fallback: "f" };
  raw.steps[1].demo = { type: "window", title: "Host Pool", start: "s1",
    screens: [{ id: "s1", heading: "h", fields: [{ label: "l", value: "v" }], buttons: [{ label: "Weiter", goto: null, note: "n" }] }] };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps[0].demo.type, "toggle");
  assert.deepEqual(lesson.steps[0].demo.outcomes[0].highlight, ["a"]);
  assert.equal(lesson.steps[1].demo.screens.length, 1);
});
test("weniger als 5 Schritte ist erlaubt, wird aber gemeldet", () => {
  const raw = sampleLesson(); raw.steps = raw.steps.slice(0, 2);
  const { lesson, problems } = validateLesson(raw);
  assert.equal(lesson.steps.length, 2); assert.equal(problems.length, 1);
});
test("Quellen ohne https werden entfernt, Titel bleibt Text", () => {
  const raw = sampleLesson();
  raw.sources = [{ title: "ok", url: "https://learn.microsoft.com/x" }, { title: "bad", url: "javascript:alert(1)" }];
  const { lesson } = validateLesson(raw);
  assert.deepEqual(lesson.sources.map(({ title, url }) => ({ title, url })), [{ title: "ok", url: "https://learn.microsoft.com/x" }, { title: "bad", url: "" }]);
});
test("normalizeTitle", () => {
  assert.equal(normalizeTitle("  Scaling   Plan "), "scaling plan");
  assert.equal(normalizeTitle("Übersicht"), "übersicht");
});
test("Symbol an einem Kasten bleibt erhalten; unbekanntes Symbol fällt weg, der Kasten bleibt", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements[0].icon = "user";
  raw.steps[0].scene.elements[1].icon = "raumschiff";
  const { lesson, problems } = validateLesson(raw);
  assert.equal(lesson.steps[0].scene.elements[0].icon, "user");
  assert.equal("icon" in lesson.steps[0].scene.elements[1], false);
  assert.equal(lesson.steps[0].scene.elements.length, 3);
  assert.equal(problems.length, 0);
});
test("freistehendes Symbol: gültig bleibt es, mit unbekanntem Namen wird es ein Kasten", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements.push({ type: "icon", id: "c", col: 4, row: 2, icon: "cloud", label: "Azure" });
  raw.steps[0].scene.elements.push({ type: "icon", id: "d", col: 5, row: 2, icon: "ufo", label: "Etwas" });
  raw.steps[0].scene.elements.push({ type: "arrow", id: "bc", from: "b", to: "c" });
  const els = validateLesson(raw).lesson.steps[0].scene.elements;
  const c = els.find((e) => e.id === "c"), d = els.find((e) => e.id === "d");
  assert.deepEqual([c.type, c.icon, c.label], ["icon", "cloud", "Azure"]);
  assert.deepEqual([d.type, d.label, d.icon], ["box", "Etwas", undefined]);
  assert.ok(els.find((e) => e.id === "bc"), "Pfeil auf ein Symbol ist erlaubt");
  assert.ok(ICON_NAMES.includes("server") && ICON_NAMES.length >= 20);
});
test("next: Tipps bleiben erhalten, höchstens 5, Leeres fällt weg", () => {
  const raw = sampleLesson();
  raw.next = [{ topic: " Windows 365 ", why: "Alternative zu AVD" }, { topic: "" }, "kaputt", ...Array.from({ length: 6 }, (_, i) => ({ topic: "T" + i }))];
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.next.length, 5);
  assert.deepEqual(lesson.next[0], { topic: "Windows 365", why: "Alternative zu AVD" });
  assert.deepEqual(lesson.next[1], { topic: "T0", why: "" });
  assert.deepEqual(validateLesson(sampleLesson()).lesson.next, []);
});
const imgStep = (over = {}) => ({ title: "Portal", image: { assetId: "abc123", alt: "Azure Portal", spots: [
  { id: "s1", x: 10, y: 20, w: 30, h: 10, label: "Host pools", text: "Liste der Host Pools", next: false },
  { id: "s2", x: 50, y: 50, w: 20, h: 10, label: "Create", text: "Legt einen an", next: true } ], ...over },
  lines: [{ text: "Hier siehst du die Host Pools.", language: "de", reveal: ["s1", "gibtsnicht"] }], scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "x" }] }, demo: { type: "toggle" } });
test("Bildschritt bleibt erhalten: keine Szene, keine Demo, reveal nennt Markierungen", () => {
  const raw = sampleLesson(); raw.steps[0] = imgStep();
  const { lesson, problems } = validateLesson(raw);
  const st = lesson.steps[0];
  assert.equal(st.image.assetId, "abc123"); assert.equal(st.image.alt, "Azure Portal");
  assert.equal(st.image.spots.length, 2);
  assert.deepEqual(st.scene.elements, []); assert.equal(st.demo, null);
  assert.deepEqual(st.lines[0].reveal, ["s1"]);
  assert.equal(problems.length, 0);
  assert.equal(hasImages(lesson), true);
  assert.deepEqual(imageAssetIds(lesson), ["abc123"]);
  assert.equal(hasImages(validateLesson(sampleLesson()).lesson), false);
});
test("Markierungen: ausserhalb entfernt, über den Rand gekürzt, nur eine Hauptstelle, doppelte ids entfernt", () => {
  const raw = sampleLesson(); raw.steps[0] = imgStep({ spots: [
    { id: "a", x: 90, y: 90, w: 30, h: 30, label: "A", text: "", next: true },
    { id: "b", x: 120, y: 10, w: 10, h: 10, label: "B" },
    { id: "c", x: 10, y: 10, w: 0, h: 10, label: "C" },
    { id: "a", x: 1, y: 1, w: 5, h: 5, label: "Doppelt" },
    { id: "d", x: "5", y: 5, w: 5, h: 5, label: "D" },
    { id: "e", x: 5, y: 5, w: 5, h: 5, label: "E", next: true }, "kaputt" ] });
  const spots = validateLesson(raw).lesson.steps[0].image.spots;
  assert.deepEqual(spots.map((s) => s.id), ["a", "e"]);
  assert.deepEqual([spots[0].w, spots[0].h], [10, 10]);
  assert.deepEqual(spots.map((s) => s.next), [true, false]);
});
test("Bild ohne assetId ist kein Bildschritt; die Szene bleibt", () => {
  const raw = sampleLesson(); raw.steps[0].image = { alt: "x", spots: [] };
  const st = validateLesson(raw).lesson.steps[0];
  assert.equal("image" in st, false); assert.equal(st.scene.elements.length, 3);
});
test("assetId mit unerlaubten Zeichen wird abgelehnt", () => {
  const raw = sampleLesson(); raw.steps[0] = imgStep({ assetId: "../x?y" });
  assert.equal("image" in validateLesson(raw).lesson.steps[0], false);
});
test("winzige Markierung am Rand wird entfernt statt unsichtbar zu bleiben", () => {
  const raw = sampleLesson(); raw.steps[0] = imgStep({ spots: [{ id: "a", x: 99.96, y: 10, w: 5, h: 0.04, label: "A" }, { id: "b", x: 10, y: 10, w: 5, h: 5, label: "B" }] });
  assert.deepEqual(validateLesson(raw).lesson.steps[0].image.spots.map((sp) => sp.id), ["b"]);
});
test("focus einer Zeile bleibt, wenn es das Element gibt; sonst fällt es weg", () => {
  const raw = sampleLesson(); raw.steps[0].lines[0].focus = "b"; raw.steps[0].lines[1].focus = "gibtsnicht";
  const st = validateLesson(raw).lesson.steps[0];
  assert.equal(st.lines[0].focus, "b"); assert.equal("focus" in st.lines[1], false);
});
test("flow: Stationen in Reihenfolge, nur vorhandene Kästen, mindestens zwei", () => {
  const raw = sampleLesson(); raw.steps[0].flow = ["a", "ab", "x", "b", "a"]; raw.steps[1].flow = ["a"]; raw.steps[2].flow = "kaputt";
  const { lesson } = validateLesson(raw);
  assert.deepEqual(lesson.steps[0].flow, ["a", "b", "a"]);
  assert.equal("flow" in lesson.steps[1], false); assert.equal("flow" in lesson.steps[2], false);
});

// ---------- Wachsendes Tafelbild ----------
const growing = () => {
  const raw = sampleLesson();
  raw.steps[1] = { title: "Wächst", builds: true,
    scene: { elements: [
      { type: "box", id: "c", col: 4, row: 0, label: "Profil" },
      { type: "arrow", id: "bc", from: "b", to: "c" },
      { type: "box", id: "a", col: 0, row: 2, label: "doppelt" },
    ] },
    lines: [{ text: "Dazu kommt das Profil.", language: "de", reveal: ["c", "bc", "a", "b"], focus: "b" }],
    flow: ["a", "b", "c"], demo: null };
  return raw;
};
test("builds: Pfeile und focus dürfen auf frühere Elemente zeigen, doppelte ids fallen weg, reveal nennt nur Neues", () => {
  const { lesson } = validateLesson(growing());
  const st = lesson.steps[1];
  assert.equal(st.builds, true);
  assert.deepEqual(st.scene.elements.map((e) => e.id), ["c", "bc"]);
  assert.deepEqual(st.lines[0].reveal, ["c", "bc"]);
  assert.equal(st.lines[0].focus, "b");
  assert.deepEqual(st.flow, ["a", "b", "c"]);
});
test("sceneOf liefert das ganze Bild und nennt die übernommenen ids", () => {
  const { lesson } = validateLesson(growing());
  const full = sceneOf(lesson, 1);
  assert.deepEqual(full.elements.map((e) => e.id), ["a", "b", "ab", "c", "bc"]);
  assert.deepEqual(full.inherited, ["a", "b", "ab"]);
  assert.deepEqual(sceneOf(lesson, 0).inherited, []);
  assert.deepEqual(sceneOf(lesson, 2).elements.map((e) => e.id), ["a", "b", "ab"]);
});
test("builds im ersten Schritt wird ignoriert; über einen Bildschritt hinweg baut der Schritt auf der letzten Tafel auf", () => {
  const raw = growing(); raw.steps[0].builds = true;
  raw.steps.splice(1, 0, { title: "Bild", image: { assetId: "asset001", alt: "x", spots: [] }, lines: [{ text: "Bild", language: "de", reveal: [] }] });
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps[0].builds, undefined);
  assert.equal(lesson.steps[2].builds, true);
  assert.deepEqual(sceneOf(lesson, 2).inherited, ["a", "b", "ab"]);
  assert.deepEqual(sceneOf(lesson, 1).elements, []);
});
test("eine Kette über drei Schritte sammelt alles", () => {
  const raw = growing();
  raw.steps[2] = { title: "Noch mehr", builds: true, scene: { elements: [{ type: "box", id: "d", col: 4, row: 2, label: "Disk" }, { type: "arrow", id: "cd", from: "c", to: "d" }] },
    lines: [{ text: "Und die Disk.", language: "de", reveal: ["d", "cd"] }], demo: null };
  const { lesson } = validateLesson(raw);
  assert.deepEqual(sceneOf(lesson, 2).elements.map((e) => e.id), ["a", "b", "ab", "c", "bc", "d", "cd"]);
  assert.deepEqual(sceneOf(lesson, 2).inherited, ["a", "b", "ab", "c", "bc"]);
});

// ---------- Befehle und aktuelle Probleme ----------
test("commands pro Schritt: Code bleibt wörtlich, leere fallen weg, höchstens 6", () => {
  const raw = sampleLesson();
  raw.steps[0].commands = [{ code: "Get-MpComputerStatus | Select AMRunningMode", shell: "PowerShell", note: "Zeigt den Modus." }, { code: "  " }, "kaputt",
    { code: "sc query sense", shell: 5 }, ...Array.from({ length: 9 }, (_, i) => ({ code: "echo " + i }))];
  const st = validateLesson(raw).lesson.steps[0];
  assert.equal(st.commands.length, 6);
  assert.deepEqual(st.commands[0], { code: "Get-MpComputerStatus | Select AMRunningMode", shell: "PowerShell", note: "Zeigt den Modus." });
  assert.deepEqual(st.commands[1], { code: "sc query sense", shell: "", note: "" });
  assert.equal(validateLesson(sampleLesson()).lesson.steps[0].commands, undefined);
});
test("issues der Lektion: Titel nötig, höchstens 4", () => {
  const raw = sampleLesson();
  raw.issues = [{ title: "Anmeldung hängt nach Update", text: "Seit dem Update vom Oktober." }, { text: "ohne Titel" }, ...Array.from({ length: 6 }, (_, i) => ({ title: "P" + i }))];
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.issues.length, 4);
  assert.deepEqual(lesson.issues[0], { title: "Anmeldung hängt nach Update", text: "Seit dem Update vom Oktober." });
  assert.deepEqual(validateLesson(sampleLesson()).lesson.issues, []);
});

test("lange Befehle bleiben ganz; überlange fallen weg, statt abgeschnitten zu werden", () => {
  const raw = sampleLesson();
  const long = "Get-Thing " + "-Param value ".repeat(150);
  raw.steps[0].commands = [{ code: long }, { code: "x".repeat(5000) }, { code: "ok" }];
  const st = validateLesson(raw).lesson.steps[0];
  assert.deepEqual(st.commands.map((c) => c.code), [long.trim(), "ok"]);
});

// ---------- In der Praxis ----------
test("practice: Voraussetzungen, häufige Fehler und Anleitung werden bereinigt und begrenzt", () => {
  const raw = sampleLesson();
  raw.practice = {
    requirements: ["Rolle «Desktop Virtualization Contributor»", "", 7, ...Array(10).fill("x")],
    pitfalls: [{ symptom: "Anmeldung hängt", cause: "Profil gesperrt", fix: "Sitzung abmelden" }, { symptom: "", cause: "x", fix: "y" }, "kaputt"],
    guideVia: "portal",
    guide: [{ title: "Host Pool anlegen", action: "Im Portal «Host pools» öffnen.", check: "Der Pool erscheint in der Liste.", commands: [{ shell: "PowerShell", code: "Get-AzWvdHostPool", note: "" }] }, { title: "", action: "" }],
  };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.practice.requirements.length, 8);
  assert.equal(lesson.practice.requirements[0], "Rolle «Desktop Virtualization Contributor»");
  assert.deepEqual(lesson.practice.pitfalls, [{ symptom: "Anmeldung hängt", cause: "Profil gesperrt", fix: "Sitzung abmelden" }]);
  assert.equal(lesson.practice.guideVia, "portal");
  assert.equal(lesson.practice.guide.length, 1);
  assert.equal(lesson.practice.guide[0].commands[0].code, "Get-AzWvdHostPool");
  assert.equal(lesson.practice.guide[0].check, "Der Pool erscheint in der Liste.");
});
test("practice fehlt, wenn nichts Brauchbares drin steht", () => {
  assert.equal("practice" in validateLesson(sampleLesson()).lesson, false);
  assert.equal("practice" in validateLesson({ ...sampleLesson(), practice: { requirements: [], pitfalls: "x" } }).lesson, false);
});
test("Demo «slider»: Bereiche werden sortiert, Grenzen bereinigt; ohne Bereiche keine Demo", () => {
  const raw = sampleLesson();
  raw.steps[0].demo = { type: "slider", prompt: "Wie voll ist der Host?", label: "Sitzungen", min: 0, max: 20, step: 5, start: 99, unit: "Benutzer",
    ranges: [{ upTo: 20, text: "Der Host ist voll.", highlight: ["b", "gibtsnicht"] }, { upTo: 10, text: "Der Host hat Reserve.", highlight: ["a"] }] };
  raw.steps[1].demo = { type: "slider", label: "x", min: 0, max: 10, ranges: [] };
  const { lesson } = validateLesson(raw);
  const d = lesson.steps[0].demo;
  assert.equal(d.type, "slider");
  assert.deepEqual(d.ranges.map((r) => r.upTo), [10, 20]);
  assert.deepEqual(d.ranges[1].highlight, ["b"]);
  assert.equal(d.start, 20);
  assert.equal(lesson.steps[1].demo, null);
});

test("Regler: der Startwert liegt auf einer Stufe; Dezimalschritte bleiben erhalten", () => {
  const raw = sampleLesson();
  raw.steps[0].demo = { type: "slider", label: "Last", min: 0, max: 1, step: 0.1, start: 0.25, ranges: [{ upTo: 0.5, text: "wenig" }, { upTo: 1, text: "viel" }] };
  raw.steps[1].demo = { type: "slider", label: "Benutzer", min: 0, max: 20, step: 5, start: 7, ranges: [{ upTo: 10, text: "a" }, { upTo: 20, text: "b" }] };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps[0].demo.step, 0.1);
  assert.ok(Math.abs(lesson.steps[0].demo.start - 0.3) < 1e-9 || Math.abs(lesson.steps[0].demo.start - 0.2) < 1e-9);
  assert.equal(lesson.steps[1].demo.start, 5);
});

test("practice: überlange Texte werden gekürzt", () => {
  const raw = sampleLesson(); const big = "x".repeat(5000);
  raw.practice = { requirements: [big], pitfalls: [{ symptom: big, cause: big, fix: big }], guide: [{ title: big, action: big, check: big, commands: [] }] };
  const p = validateLesson(raw).lesson.practice;
  assert.ok(p.requirements[0].length <= 400);
  assert.ok(p.pitfalls[0].symptom.length <= 300 && p.pitfalls[0].cause.length <= 400 && p.pitfalls[0].fix.length <= 400);
  assert.ok(p.guide[0].title.length <= 120 && p.guide[0].action.length <= 800 && p.guide[0].check.length <= 300);
});

// ---------- Effizienz: kompakte Antworten ----------
test("Sprache der Lektion gilt für Zeilen und Karten ohne eigene Angabe; Karten dürfen blosser Text sein", () => {
  const raw = sampleLesson(); raw.language = "en";
  for (const s of raw.steps) for (const l of s.lines) delete l.language;
  raw.steps[0].lines[0].language = "it";
  raw.cards = [{ front: "Question?", back: "Answer" }, { front: { text: "Domanda?", language: "it" }, back: "Answer" }];
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.language, "en");
  assert.equal(lesson.steps[0].lines[0].language, "it");
  assert.equal(lesson.steps[0].lines[1].language, "en");
  assert.equal(lesson.steps[2].lines[0].language, "en");
  assert.deepEqual(lesson.cards[0], { front: { text: "Question?", language: "en" }, back: { text: "Answer", language: "en" } });
  assert.equal(lesson.cards[1].front.language, "it");
  assert.equal(validateLesson(sampleLesson()).lesson.language, "de");
});
test("parsePartial: rettet aus einer abgeschnittenen Antwort die vollständigen Schritte und die Felder davor", async () => {
  const { parsePartial } = await import("../src/schema.js");
  const l = sampleLesson();
  const full = JSON.stringify({ title: "T", topic: "X", cloud: true, outline: ["a", "b"], steps: l.steps, terms: l.terms });
  const cut = full.slice(0, full.indexOf('"title":"' + l.steps[3].title) + 40);
  const p = parsePartial(cut);
  assert.equal(p.title, "T");
  assert.deepEqual(p.outline, ["a", "b"]);
  assert.equal(p.steps.length, 3);
  assert.equal(p.steps[2].title, l.steps[2].title);
  assert.equal(parsePartial("Entschuldigung, das geht nicht."), null);
  assert.equal(parsePartial('{"title":"T","steps":[{"title":"halb'), null);
  assert.equal(parsePartial("```json\n" + cut).steps.length, 3);
  // Eine geschweifte Klammer in einem Text bringt die Zählung nicht durcheinander
  const tricky = JSON.stringify({ steps: [{ title: "A } { \\" }, { title: "B" }] });
  assert.equal(parsePartial(tricky.slice(0, tricky.length - 12)).steps.length, 1);
});
