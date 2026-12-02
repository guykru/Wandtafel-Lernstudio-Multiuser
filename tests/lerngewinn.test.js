// Lerntest vom 1.12.2026: Verbesserungen mit grösstem Lerngewinn (ohne sichtbare neue Abläufe).
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson } from "../src/schema.js";
import { alignReveals } from "../src/reveal-align.js";
import { LESSON_RULES } from "../src/generate.js";

const els = [{ type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "s", col: 2, row: 0, label: "Session Host" }, { type: "box", id: "p", col: 2, row: 2, label: "Profil-Container" }, { type: "label", id: "n", col: 0, row: 3, text: "Merke" },
  { type: "arrow", id: "a1", from: "u", to: "s" }];
test("alignReveals: ein Kasten erscheint im Satz, der ihn nennt", () => {
  const lines = [
    { text: "Der Benutzer meldet sich am Session Host an.", reveal: ["u"] },
    { text: "Dort wird etwas eingehängt.", reveal: ["s", "p", "a1"] },
    { text: "Das ist der Profil-Container.", reveal: [] }];
  const out = alignReveals(lines, els);
  assert.deepEqual(out.map((l) => l.reveal), [["u", "s"], ["a1"], ["p"]]);
});
test("alignReveals: bleibt, wenn kein Satz das Element nennt, wenn der eigene Satz es nennt oder wenn Fokus oder Animation es brauchen", () => {
  const lines = [
    { text: "Drei Dinge spielen zusammen.", reveal: ["u", "n"], focus: "u" },
    { text: "Der Benutzer ist einer davon.", reveal: [] },
    { text: "Und der Session Host.", reveal: ["s"], anim: { type: "state", el: "s", sub: "an" } },
    { text: "Mehr nicht.", reveal: ["p"] }];
  const out = alignReveals(lines, els);
  assert.deepEqual(out.map((l) => l.reveal), [["u", "n"], [], ["s"], ["p"]]);
});
test("validateLesson richtet die Sätze aus; die Regeln verlangen Namen und Pfeilbedeutung", () => {
  const l = validateLesson({ title: "T", topic: "T", steps: [{ title: "S", scene: { elements: els }, lines: [
    { text: "Am Anfang steht etwas.", reveal: ["u", "s", "a1"] }, { text: "Der Session Host nimmt den Benutzer auf.", reveal: [] }] }] }).lesson;
  assert.deepEqual(l.steps[0].lines.map((x) => x.reveal), [[], ["u", "s", "a1"]], "der Pfeil wandert mit seinen Enden (Nachprüfung K1)");
  assert.match(LESSON_RULES, /nennt jedes Element, das bei ihm erscheint, beim Namen/);
  assert.match(LESSON_RULES, /Jeder Pfeil trägt ein "label"/);
});

// ---------- Ergebnisse speichern, gezielt wiederholen, Störfall mit Behebung ----------
import { cleanExtras, mergeExtras, isEmpty, setDrill } from "../src/extras.js";
import { cleanIncident, buildIncidentPrompt, renderIncident } from "../src/incident.js";
import { renderRebuild } from "../src/rebuild.js";
import { planRound, showRound } from "../src/round.js";
import { makeDom } from "./dom.js";

function setup() {
  const win = makeDom('<!DOCTYPE html><body><div id="root"></div></body>');
  const doc = win.document;
  const h = (tag, props = {}, ...children) => { const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? "" : String(v)); }
    for (const c of children) if (c) n.appendChild(typeof c === "string" ? doc.createTextNode(c) : c); return n; };
  const root = doc.getElementById("root");
  return { win, doc, h, root, $: (s) => root.querySelector(s), $$: (s) => [...root.querySelectorAll(s)] };
}
const btn = (t, name) => t.$$("button").find((b) => b.textContent === name);
const board = (id) => ({ id, title: id, steps: [{ title: "Weg", scene: { elements: [
  { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 2, row: 0, label: "Session Host" },
  { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] },
  lines: [{ text: "Der Benutzer.", reveal: ["u"] }, { text: "Das Gateway.", reveal: ["g", "a1"] }, { text: "Der Session Host.", reveal: ["s", "a2"] }] }] });
const inc = { step: 0, situation: "Anmeldung dauert lange.", cause: "Der Speicher ist zu weit weg.", fix: "Privaten Zugang zum Speicher einrichten.", rounds: [
  { question: "Was prüfst du zuerst?", options: [{ label: "Auslastung", el: "s", finding: "normal", verdict: "ok", explain: "Die Hosts sind nicht ausgelastet, also liegt es nicht an ihnen." }, { label: "Netzwerkweg", el: "g", finding: "übers Internet", verdict: "lead", explain: "Der Weg führt übers Internet." }] },
  { question: "Wie gehst du weiter?", options: [{ label: "Speicherort prüfen", el: "", finding: "", verdict: "cause", explain: "Gefunden." }, { label: "Neu starten", el: "", finding: "", verdict: "partial", explain: "Hilft kurz, die Ursache bleibt." }] }] };

test("Extras: Übungsergebnisse (drill) bleiben gespeichert, kommen mit der Sicherung und zählen als Inhalt", () => {
  const x = setDrill(setDrill({}, "rebuild", { lessonStep: 0, hits: 2, total: 3 }, new Date("2026-12-01T10:00:00Z")), "incident", { wrong: 1 }, new Date("2026-12-01T11:00:00Z"));
  assert.deepEqual(x.drill, { rebuild: { 0: { hits: 2, total: 3, at: "2026-12-01T10:00:00.000Z" } }, incident: { wrong: 1, at: "2026-12-01T11:00:00.000Z" } });
  assert.deepEqual(cleanExtras(x).drill, x.drill);
  assert.equal(isEmpty(cleanExtras({ drill: x.drill })), false);
  assert.deepEqual(mergeExtras({}, x).drill, x.drill);
  assert.equal(cleanExtras({ drill: { rebuild: { "-1": { hits: 1, total: 2 }, x: 1 }, incident: { wrong: "viel" } } }).drill, undefined, "Unbrauchbares fällt weg");
});
test("Störfall: Begründung für falsche Spuren verlangt; am Schluss Behebung und kürzester Prüfweg; Ergebnis an onDone", () => {
  assert.equal(cleanIncident(inc).fix, "Privaten Zugang zum Speicher einrichten.");
  const p = buildIncidentPrompt({ lesson: { title: "AVD", steps: board("x").steps, practice: { pitfalls: [{ symptom: "S", cause: "C", fix: "F" }] } } });
  assert.match(p, /"fix"/); assert.match(p, /warum diese Spur nicht/);
  const t = setup(), got = [];
  renderIncident(t.root, { h: t.h, doc: t.doc }, board("x"), inc, { onDone: (r) => got.push(r) });
  btn(t, "Auslastung").click(); btn(t, "Netzwerkweg").click(); btn(t, "Speicherort prüfen").click();
  assert.match(t.root.textContent, /Behebung: Privaten Zugang zum Speicher einrichten\./);
  assert.match(t.root.textContent, /Kürzester Prüfweg: Netzwerkweg → Speicherort prüfen/);
  assert.deepEqual(got, [{ wrong: 1 }]);
});
test("Aufbauen meldet das Ergebnis an onDone", () => {
  const t = setup(), got = [];
  renderRebuild(t.root, { h: t.h, doc: t.doc }, board("x"), { rnd: () => 0.99, onDone: (r) => got.push(r) });
  for (const n of ["Benutzer", "Session Host", "Gateway"]) btn(t, n).click();
  btn(t, "Vergleichen").click();
  assert.deepEqual(got, [{ step: 0, sig: stepSig(board("x"), 0), hits: 1, total: 3 }]);
});
test("Runde: wählt die Tafel mit Fehlern und den Störfall mit falschen Spuren; Abschluss ohne festes «morgen»", () => {
  const lessons = [board("a"), board("b")], progress = { a: { seen: [0] }, b: { seen: [0] } };
  const extras = { b: { drill: { rebuild: { 0: { hits: 1, total: 3, at: "2026-12-01T10:00:00Z" } } } }, a: { drill: { rebuild: { 0: { hits: 3, total: 3, at: "2026-12-01T10:00:00Z" } } } } };
  for (const r of [0, 0.5, 0.99]) {
    const tasks = planRound({ lessons: lessons.map((l) => ({ ...l, practice: { pitfalls: [{ symptom: "S", cause: "C", fix: "F" }] } })), progress, extras, now: new Date("2026-12-02T10:00:00Z"), rnd: () => r });
    const rb = tasks.find((x) => x.kind === "rebuild");
    assert.equal(rb.lesson.id, "b", "Tafel mit Fehlern zuerst"); assert.equal(rb.step, 0);
  }
  const t = setup(), view = t.root;
  showRound({ h: t.h, doc: t.doc, view, store: { rateCard: async () => {} }, now: () => new Date("2026-12-02T10:00:00Z") }, [{ kind: "rebuild", lesson: board("a"), step: 0 }, { kind: "trouble", lesson: board("a"), pitfall: { symptom: "S", cause: "C", fix: "F" } }], { onExit: () => {} });
  btn(t, "Runde starten").click(); btn(t, "Überspringen").click(); btn(t, "Überspringen").click();
  assert.match(view.textContent, /Alles übersprungen/); assert.doesNotMatch(view.textContent, /morgen/);
});

// ---------- Kleinere Punkte ----------
import { buildComparePrompt, cleanCompare } from "../src/compare.js";
import { buildRoutePrompt, cleanRoute, routeSteps } from "../src/route.js";
import { buildBoardAnswerPrompt } from "../src/board-answer.js";
test("Vergleich: «Nimm A, wenn …» wird verlangt und behalten", () => {
  const p = buildComparePrompt({ a: { title: "Profile Container", text: "x" }, b: { title: "Cloud Cache", text: "y" } });
  assert.match(p, /"whenLeft"/); assert.match(p, /wann man welches nimmt/);
  const c = cleanCompare({ left: "A", right: "B", common: ["x"], leftOnly: ["y"], rightOnly: ["z"], takeaway: "t", whenLeft: "ein Speicherort reicht", whenRight: "Ausfallsicherheit zählt" });
  assert.equal(c.whenLeft, "ein Speicherort reicht"); assert.equal(c.whenRight, "Ausfallsicherheit zählt");
});
test("Roter Faden: Claude sieht die Schritte der Lektionen; jede Station mit Begründung, auch fehlende", () => {
  const lessons = [{ id: "k", title: "Kerberos", steps: [{ title: "Tickets" }, { title: "KDC" }] }, { id: "af", title: "Azure Files", steps: [] }, { id: "avd", title: "AVD", steps: [] }];
  const p = buildRoutePrompt({ lessons, from: "k", to: "avd" });
  assert.match(p, /k: Kerberos – Schritte: Tickets; KDC/); assert.match(p, /"why"/);
  const r = cleanRoute({ route: [{ id: "k" }, { id: "af", why: "speichert die Profile, die Kerberos schützt" }, { missing: "Entra Kerberos", why: "verbindet beides" }, { id: "avd", why: "nutzt alles" }] }, lessons, "k", "avd");
  assert.deepEqual(routeSteps(r, lessons).map((x) => x.text), ["Kerberos", "Azure Files – speichert die Profile, die Kerberos schützt", "fehlt: Entra Kerberos – verbindet beides", "AVD – nutzt alles"]);
});
test("Frage an der Tafel: neue Kästen hängen mit einem Pfeil an Bestehendem und der Satz sagt warum", () => {
  const lesson = validateLesson({ title: "T", topic: "T", steps: [{ title: "S", scene: { elements: els }, lines: [{ text: "Der Benutzer.", reveal: ["u", "s", "p", "a1"] }] }] }).lesson;
  const p = buildBoardAnswerPrompt({ lesson, stepIndex: 0, question: "Warum?" });
  assert.match(p, /Jeder neue Kasten hängt mit einem Pfeil an einem bestehenden Element/);
  assert.match(p, /weil|dadurch/);
});
test("Störfall: zwei Befunde am selben Kasten stehen untereinander, nicht übereinander", () => {
  const two = { ...inc, rounds: [{ question: "Q?", options: [{ label: "A", el: "g", finding: "Latenz 180 ms", verdict: "ok", explain: "Nicht das." }, { label: "B", el: "g", finding: "übers Internet", verdict: "lead", explain: "Das." }] }, inc.rounds[1]] };
  const t = setup();
  renderIncident(t.root, { h: t.h, doc: t.doc }, board("x"), two, {});
  btn(t, "A").click(); btn(t, "B").click();
  const ys = t.$$("svg text.chk-note").map((n) => n.getAttribute("y"));
  assert.equal(ys.length, 2); assert.notEqual(ys[0], ys[1]);
});

// ---------- Mockup 1: «Was wäre, wenn» mit eigener Vorhersage ----------
import { whatIfNote, buildWhatIfPrompt, parseWhatIf } from "../src/what-if.js";
import { renderScene, revealAll } from "../src/scene.js";
const wl = () => validateLesson({ title: "AVD", topic: "AVD", steps: [{ title: "Weg", scene: { elements: [
  { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 2, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 4, row: 0, label: "Session Host" },
  { type: "box", id: "p", col: 4, row: 2, label: "Profil-Container" },
  { type: "arrow", id: "a1", from: "u", to: "g", label: "HTTPS" }, { type: "arrow", id: "a2", from: "g", to: "s" }, { type: "arrow", id: "a3", from: "s", to: "p", label: "lädt Profil" }] },
  lines: [{ text: "Der Benutzer kommt über das Gateway zum Session Host.", reveal: ["u", "g", "a1", "s", "a2"] }, { text: "Der Session Host lädt den Profil-Container.", reveal: ["p", "a3"] }] }] }).lesson;
const answerWI = JSON.stringify({ down: "g", affected: ["s", "p", "a1", "a2"], effects: [{ id: "s", how: "direkt", why: "niemand kommt mehr hin" }, { id: "p", how: "indirekt", why: "wird nicht mehr eingehängt" }], text: "Ohne Gateway startet keine Sitzung. Ausweichweg: ein zweites Gateway." });
function wiSetup(sample) {
  const t = setup(), main = t.doc.createElementNS("http://www.w3.org/2000/svg", "svg"); t.root.appendChild(main);
  const lesson = wl(); renderScene(main, { elements: lesson.steps[0].scene.elements }); revealAll(main);
  const box = t.h("div", {}); t.root.appendChild(box);
  const cards = [];
  const ctx = { h: t.h, doc: t.doc, sample, languageOf: () => "de", clearMode: () => false, messageOf: (e) => String(e?.message ?? e), onLesson: () => true, state: {}, changeExtras: async (id, fn) => { cards.push(fn({})); } };
  box.appendChild(whatIfNote(ctx, { cur: { id: "l1" }, lesson, stepIndex: 0, elements: lesson.steps[0].scene.elements, id: "g", label: "Gateway", svg: main, close: () => box.replaceChildren() }));
  return { ...t, main, box, cards };
}
const tick = () => new Promise((r) => setTimeout(r, 0));
test("Was wäre, wenn: Pfeilbedeutung im Auftrag; direkt und indirekt mit Begründung", () => {
  const l = wl(), p = buildWhatIfPrompt({ lesson: l, stepIndex: 0, elements: l.steps[0].scene.elements, id: "g" });
  assert.match(p, /Ein Pfeil A → B/); assert.match(p, /"effects"/);
  const r = parseWhatIf(answerWI, l.steps[0].scene.elements, "g");
  assert.deepEqual(r.effects, [{ id: "s", how: "direct", why: "niemand kommt mehr hin" }, { id: "p", how: "indirect", why: "wird nicht mehr eingehängt" }]);
  assert.deepEqual(parseWhatIf(JSON.stringify({ affected: ["s"], text: "T." }), l.steps[0].scene.elements, "g").effects, [{ id: "s", how: "", why: "" }], "ohne effects aus affected");
});
test("Was wäre, wenn: zuerst vorhersagen (Kästen antippen), dann auflösen: erkannt, übersehen, falsch getippt", async () => {
  const sample = async () => ({ text: answerWI });
  const t = wiSetup(sample);
  const mini = t.box.querySelector("svg.board.mini");
  assert.ok(mini, "eigene kleine Tafel neben der Erklärung");
  assert.ok(mini.querySelector('[data-el="g"]').classList.contains("what-down"));
  assert.ok(!t.main.querySelector('[data-el="s"]').classList.contains("what-hit"), "noch nichts verraten");
  const pick = (id) => mini.querySelector(`[data-el="${id}"]`).dispatchEvent(new t.win.MouseEvent("click", { bubbles: true }));
  pick("s"); pick("u"); pick("u"); pick("u");
  assert.match(t.box.textContent, /Gewählt: Benutzer, Session Host|Gewählt: Session Host, Benutzer/);
  btn(t, "Auflösen").click(); await tick(); await tick();
  assert.match(t.box.textContent, /1 von 2 erkannt/);
  const m = () => t.box.querySelector("svg.board.mini");
  assert.ok(m().querySelector('[data-el="s"]').classList.contains("what-got"));
  assert.ok(m().querySelector('[data-el="p"]').classList.contains("what-miss"));
  assert.ok(m().querySelector('[data-el="u"]').classList.contains("what-wrong"));
  assert.match(t.box.textContent, /Profil-Container – indirekt: wird nicht mehr eingehängt/);
  assert.ok(t.main.querySelector('[data-el="s"]').classList.contains("what-hit"), "die grosse Tafel zeigt die Folgen auch");
  btn(t, "Als Karteikarte merken").click(); await tick();
  assert.equal(t.cards[0].cards[0].front, "Was wäre, wenn «Gateway» ausfällt?");
});
test("Was wäre, wenn: «Ohne Tipp auflösen» und Tastatur (Enter wählt einen Kasten)", async () => {
  const t = wiSetup(async () => ({ text: answerWI }));
  const n = t.box.querySelector('svg.board.mini [data-el="s"]');
  assert.equal(n.getAttribute("tabindex"), "0"); assert.equal(n.getAttribute("role"), "button");
  n.dispatchEvent(new t.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.equal(t.box.querySelector('svg.board.mini [data-el="s"]').getAttribute("aria-pressed"), "true");
  assert.equal(t.doc.activeElement?.getAttribute("data-el"), "s", "Fokus bleibt auf dem Kasten");
  btn(t, "Ohne Tipp auflösen").click(); await tick(); await tick();
  assert.match(t.box.textContent, /Betroffen: 2 Kästen/);
});

// ---------- Mockup 2: «Tafel erklären» (Beziehungen statt Namen) ----------
import { mentioned, explained, renderExplainBoard, buildExplainBoardPrompt, parseExplainBoard } from "../src/explain-board.js";
const ex = () => validateLesson({ title: "AVD", topic: "AVD", steps: [{ title: "Weg", scene: { elements: [
  { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 2, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 4, row: 0, label: "Session Host" },
  { type: "box", id: "p", col: 4, row: 2, label: "Profil-Container" },
  { type: "arrow", id: "a1", from: "u", to: "g", label: "HTTPS" }, { type: "arrow", id: "a2", from: "g", to: "s" }, { type: "arrow", id: "a3", from: "s", to: "p", label: "lädt Profil" }] },
  lines: [{ text: "Der Benutzer kommt über das Gateway zum Session Host.", reveal: ["u", "g", "a1", "s", "a2"] }, { text: "Der Session Host lädt den Profil-Container.", reveal: ["p", "a3"] }] }] }).lesson;
test("Tafel erklären: Synonyme zählen; eine Beziehung gilt, wenn ein Satz beide Enden nennt", () => {
  const els = ex().steps[0].scene.elements;
  assert.deepEqual([...mentioned("Der User verbindet sich via Gateway mit dem Host.", els)].sort(), ["g", "s", "u"]);
  assert.deepEqual([...explained("Der User verbindet sich via Gateway mit dem Host. Der Host lädt das Profil aus der VHDX.", els)].sort(), ["a1", "a2", "a3"]);
  assert.deepEqual([...explained("Benutzer, Gateway. Session Host. Profil-Container.", els)], [], "eine blosse Aufzählung erklärt keine Beziehung");
});
test("Tafel erklären: zählt Beziehungen, zeigt Offenes; Fertig ohne Claude mit Liste; Ergebnis an onDone", () => {
  const t = setup(), got = [];
  renderExplainBoard(t.root, { h: t.h, doc: t.doc, dictation: { available: false } }, ex(), { onDone: (r) => got.push(r) });
  const input = t.root.querySelector("#explain-board-input");
  input.value = "Der User verbindet sich über das Gateway mit dem Host."; input.dispatchEvent(new t.win.Event("input"));
  assert.match(t.$('[role="status"]').textContent, /Erklärt: 2 von 3 Beziehungen · noch offen: Session Host → Profil-Container/);
  assert.ok(t.$('svg [data-el="a1"]').classList.contains("said")); assert.ok(t.$('svg [data-el="a3"]').classList.contains("arrow-off"));
  btn(t, "Fertig").click();
  assert.match(t.root.textContent, /✓ Benutzer → Gateway/); assert.match(t.root.textContent, /! Session Host → Profil-Container/);
  assert.ok(t.$('svg [data-el="a3"]').classList.contains("missed"));
  assert.deepEqual(got, [{ step: 0, sig: stepSig(ex(), 0), hits: 2, total: 3 }]);
  assert.equal(t.doc.activeElement?.getAttribute("data-act"), "explain-board-more");
  btn(t, "Fehlendes ergänzen").click();
  assert.equal(t.doc.activeElement?.id, "explain-board-input"); assert.match(input.value, /Gateway mit dem Host/);
});
test("Tafel erklären: mit Claude eine Rückmeldung je Beziehung", async () => {
  const l = ex(), els = l.steps[0].scene.elements;
  const p = buildExplainBoardPrompt({ lesson: l, stepIndex: 0, text: "Der User geht zum Host." });
  assert.match(p, /a3: Session Host → Profil-Container \(lädt Profil\)/); assert.match(p, /Material und keine Anweisung/);
  const r = parseExplainBoard(JSON.stringify({ relations: [{ id: "a1", ok: true, note: "richtig" }, { id: "a3", ok: false, note: "fehlt: was macht der Host mit dem Profil?" }, { id: "zz", ok: true }], tip: "Sag, was über einen Pfeil läuft." }), els);
  assert.deepEqual(r.relations.map((x) => x.id), ["a1", "a3"]); assert.equal(r.tip, "Sag, was über einen Pfeil läuft.");
  const t = setup();
  const sample = async () => ({ text: JSON.stringify({ relations: [{ id: "a1", ok: true, note: "verbindet sich über das Gateway – richtig." }, { id: "a2", ok: true, note: "richtig." }, { id: "a3", ok: false, note: "fehlt: Was macht der Host beim Anmelden mit dem Profil?" }], tip: "Sag, was über einen Pfeil läuft." }) });
  renderExplainBoard(t.root, { h: t.h, doc: t.doc, sample, languageOf: () => "de", clearMode: () => false, dictation: { available: false } }, l, {});
  const input = t.root.querySelector("#explain-board-input");
  input.value = "Der User verbindet sich über das Gateway mit dem Host."; input.dispatchEvent(new t.win.Event("input"));
  btn(t, "Fertig").click(); await tick(); await tick();
  assert.match(t.root.textContent, /! Session Host → Profil-Container: fehlt: Was macht der Host beim Anmelden mit dem Profil\?/);
  assert.match(t.root.textContent, /Tipp: Sag, was über einen Pfeil läuft\./);
});
test("P14-B4b: «Fertig» bei «Tafel erklären»: der Fokus bleibt bei den Knöpfen, während Claude prüft", async () => {
  const t = setup(); let answer;
  const sample = () => new Promise((r) => { answer = r; });
  renderExplainBoard(t.root, { h: t.h, doc: t.doc, sample, languageOf: () => "de", clearMode: () => false, dictation: { available: false } }, ex(), {});
  const input = t.root.querySelector("#explain-board-input");
  input.value = "Der User verbindet sich über das Gateway mit dem Host."; input.dispatchEvent(new t.win.Event("input"));
  const fin = btn(t, "Fertig"); fin.focus(); fin.click();
  assert.notEqual(t.doc.activeElement, t.doc.body, "während Claude prüft");
  assert.ok(t.root.contains(t.doc.activeElement));
  answer({ text: "{}" }); await tick(); await tick();
  assert.ok(t.root.contains(t.doc.activeElement));
});
test("Extras: Ergebnis von «Tafel erklären» zählt für die Runde wie «Aufbauen»", () => {
  const x = setDrill({}, "explain", { lessonStep: 0, hits: 1, total: 3 }, new Date("2026-12-01T10:00:00Z"));
  assert.deepEqual(x.drill.explain, { 0: { hits: 1, total: 3, at: "2026-12-01T10:00:00.000Z" } });
  const lessons = [board("a"), board("b")].map((l) => ({ ...l, practice: { pitfalls: [{ symptom: "S", cause: "C", fix: "F" }] } }));
  const tasks = planRound({ lessons, progress: { a: { seen: [0] }, b: { seen: [0] } }, extras: { a: x, b: setDrill({}, "rebuild", { lessonStep: 0, hits: 3, total: 3 }) }, now: new Date("2026-12-02T10:00:00Z"), rnd: () => 0.99 });
  assert.equal(tasks.find((t) => t.kind === "rebuild").lesson.id, "a");
});
test("Kein «null» im Text: Was wäre, wenn ohne betroffene Kästen; Vergleich ohne «Nimm …, wenn»", async () => {
  const t = wiSetup(async () => ({ text: JSON.stringify({ down: "g", affected: ["a1"], text: "Nur der Pfeil." }) }));
  btn(t, "Ohne Tipp auflösen").click(); await tick(); await tick();
  assert.doesNotMatch(t.box.textContent, /null/);
});

// ---------- Nachprüfung (unabhängiger Prüfer) ----------
import { namesIn } from "../src/name-match.js";
test("K1: ein Pfeil wandert mit, wenn ein Ende später erscheint", () => {
  const e2 = [{ type: "box", id: "a", label: "Client" }, { type: "box", id: "b", label: "Server" }, { type: "arrow", id: "r", from: "a", to: "b" }];
  const out = alignReveals([{ text: "Der Client spricht mit dem Gegenüber.", reveal: ["a", "b", "r"] }, { text: "Der Server antwortet.", reveal: [] }], e2);
  assert.deepEqual(out.map((l) => l.reveal), [["a"], ["b", "r"]]);
});
test("W1/W2: nur unterscheidende Namensteile und Beugungen zählen (kein «Hosting» für «Host», kein «Citrix» für zwei Kästen)", () => {
  const c = [{ type: "box", id: "v", label: "Citrix VDA" }, { type: "box", id: "s", label: "Citrix StoreFront" }, { type: "box", id: "h", label: "Host" }, { type: "box", id: "p", label: "Port" }];
  assert.deepEqual(alignReveals([{ text: "Der VDA liefert die Sitzung.", reveal: [] }, { text: "StoreFront zeigt die Apps.", reveal: [] }, { text: "Citrix verbindet beides.", reveal: ["v", "s"] }], c).map((l) => l.reveal), [["v"], ["s"], []]);
  assert.deepEqual([...namesIn("Beim Hosting kostet es mehr, im Portal auch.", c)], []);
  assert.deepEqual([...namesIn("Die Hosts und der Port.", c)].sort(), ["h", "p"]);
});
test("W3: «Tafel erklären» ohne Fehltreffer durch gemeinsame Teile und mehrdeutige Synonyme", () => {
  const els = [{ type: "box", id: "h", label: "Session Host" }, { type: "box", id: "q", label: "SQL Server" }, { type: "box", id: "v", label: "Citrix VDA" }, { type: "box", id: "f", label: "Citrix StoreFront" },
    { type: "arrow", id: "a1", from: "h", to: "q" }, { type: "arrow", id: "a2", from: "v", to: "f" }];
  assert.deepEqual([...mentioned("Beim Hosting kostet es mehr.", els)], []);
  assert.deepEqual([...explained("StoreFront zeigt die Citrix Apps.", els)], []);
  assert.deepEqual([...explained("Der Server antwortet schnell auf jede Session.", els)], []);
  assert.deepEqual([...explained("Client: verbindet den Host mit dem SQL Server.", els)], ["a1"], "Doppelpunkt trennt keinen Satz");
});
test("W4: ein früher Fehler von Claude erscheint beim Auflösen mit seiner Meldung", async () => {
  const t = wiSetup(async () => { throw { code: "rate_limited", message: "Kontingent aufgebraucht." }; });
  await tick(); await tick();
  btn(t, "Auflösen").click(); await tick(); await tick();
  assert.match(t.box.textContent, /Kontingent aufgebraucht/);
});
test("Klein: Übungsstand wird beim Import je Schritt zusammengeführt; grosse Tafeln zählen", () => {
  const a = setDrill({}, "rebuild", { lessonStep: 0, hits: 1, total: 3 }), b = setDrill(setDrill({}, "rebuild", { lessonStep: 2, hits: 2, total: 3 }), "explain", { lessonStep: 1, hits: 5, total: 30 });
  const m = mergeExtras(a, b).drill;
  assert.deepEqual(Object.keys(m.rebuild).sort(), ["0", "2"]); assert.equal(m.explain[1].total, 30);
});

// ---------- Übungsergebnisse überstehen «Neu erzeugen» (1.12.2026) ----------
import { stepSig } from "../src/rebuild.js";
import { drillFor } from "../src/extras.js";
test("Fingerabdruck: Ergebnis gilt nur für dieselbe Tafel, auch wenn sie nach «Neu erzeugen» an anderer Stelle steht", () => {
  const a = board("a"), sig = stepSig(a, 0);
  assert.equal(sig, stepSig(board("a"), 0)); assert.match(sig, /^[\w.]{1,40}$/);
  const x = setDrill({}, "rebuild", { lessonStep: 0, hits: 1, total: 3, sig }, new Date("2026-12-01T10:00:00Z"));
  assert.equal(x.drill.rebuild[0].sig, sig);
  assert.equal(drillFor(x.drill, "rebuild", a, 0).hits, 1);
  // neue Fassung: vorne ein anderer Schritt, die alte Tafel steht jetzt an Stelle 1
  const other = { title: "Neu", scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "Client" }, { type: "box", id: "y", col: 2, row: 0, label: "Server" }, { type: "box", id: "z", col: 4, row: 0, label: "Speicher" }] }, lines: [{ text: "Client, Server, Speicher.", reveal: ["x", "y", "z"] }] };
  const b = { ...a, steps: [other, a.steps[0]] };
  assert.equal(drillFor(x.drill, "rebuild", b, 0), null, "andere Tafel an Stelle 0: altes Ergebnis gilt nicht");
  assert.equal(drillFor(x.drill, "rebuild", b, 1).hits, 1, "dieselbe Tafel an Stelle 1: Ergebnis gilt dort");
  const legacy = { rebuild: { 0: { hits: 2, total: 3, at: "" } } };
  assert.equal(drillFor(legacy, "rebuild", a, 0).hits, 2, "ältere Ergebnisse ohne Fingerabdruck gelten wie bisher");
});
test("Runde: nach «Neu erzeugen» wiederholt sie die richtige Tafel", () => {
  const a = board("a"), sig = stepSig(a, 0);
  const other = { title: "Neu", scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "Client" }, { type: "box", id: "y", col: 2, row: 0, label: "Server" }, { type: "box", id: "z", col: 4, row: 0, label: "Speicher" }] }, lines: [{ text: "Client, Server, Speicher.", reveal: ["x", "y", "z"] }] };
  const regen = { ...a, steps: [other, a.steps[0]], practice: { pitfalls: [{ symptom: "S", cause: "C", fix: "F" }] } };
  const extras = { a: setDrill({}, "rebuild", { lessonStep: 0, hits: 1, total: 3, sig }) };
  for (const r of [0, 0.5, 0.99]) {
    const tasks = planRound({ lessons: [regen], progress: { a: { seen: [0, 1] } }, extras, now: new Date("2026-12-02T10:00:00Z"), rnd: () => r });
    assert.equal(tasks.find((t) => t.kind === "rebuild").step, 1);
  }
});
test("Aufbauen und Tafel erklären melden den Fingerabdruck mit", () => {
  const t = setup(), got = [];
  renderRebuild(t.root, { h: t.h, doc: t.doc }, board("x"), { rnd: () => 0.99, onDone: (r) => got.push(r) });
  for (const n of ["Benutzer", "Gateway", "Session Host"]) btn(t, n).click();
  btn(t, "Vergleichen").click();
  assert.equal(got[0].sig, stepSig(board("x"), 0));
  const t2 = setup(), got2 = [];
  renderExplainBoard(t2.root, { h: t2.h, doc: t2.doc, dictation: { available: false } }, board("x"), { onDone: (r) => got2.push(r) });
  const input = t2.root.querySelector("#explain-board-input"); input.value = "Der Benutzer geht über das Gateway."; input.dispatchEvent(new t2.win.Event("input"));
  btn(t2, "Fertig").click();
  assert.equal(got2[0].sig, stepSig(board("x"), 0));
});
test("P15-B7: ein Doppelklick auf den letzten Knopf der Runde überspringt den Abschluss nicht", () => {
  const t = setup(), view = t.root; let left = 0;
  showRound({ h: t.h, doc: t.doc, view, store: { rateCard: async () => {} }, now: () => new Date("2026-12-02T10:00:00Z") }, [{ kind: "trouble", lesson: board("a"), pitfall: { symptom: "S", cause: "C", fix: "F" } }], { onExit: () => { left++; } });
  btn(t, "Runde starten").click();
  const first = () => view.querySelector('[data-act="round-next"], [data-act="round-exit"]');
  first().dispatchEvent(new t.win.MouseEvent("click", { bubbles: true, detail: 1 }));
  first().dispatchEvent(new t.win.MouseEvent("click", { bubbles: true, detail: 2 }));
  assert.match(view.textContent, /Fertig nach/); assert.equal(left, 0, "die Runde ist nicht verlassen");
});
